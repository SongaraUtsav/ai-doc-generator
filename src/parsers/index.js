import path from 'path';
import fs from 'fs';
import { glob } from 'glob';

// ─── Factory ──────────────────────────────────────────────────────────────────

export async function createParser(config, projectPath, targetFiles = null) {
  const type = config.projectType === 'auto'
    ? detectProjectType(projectPath)
    : config.projectType;

  // Resolve include globs relative to the project path
  const files = targetFiles
    ? targetFiles.map(f => path.resolve(projectPath, f)).filter(f => fs.existsSync(f))
    : await resolveFiles(config, projectPath);

  switch (type) {
    case 'react-native': return new ReactNativeParser(files, projectPath);
    case 'react':        return new TypeScriptParser(files, projectPath);
    case 'typescript':   return new TypeScriptParser(files, projectPath);
    case 'python':       return new PythonParser(files, projectPath);
    case 'dotnet':       return new DotNetParser(files, projectPath);
    default:             return new TypeScriptParser(files, projectPath);
  }
}

async function resolveFiles(config, projectPath) {
  const results = [];
  for (const pattern of config.include) {
    const found = await glob(pattern, {
      cwd: projectPath,
      ignore: config.exclude,
      absolute: true,
    });
    results.push(...found);
  }
  return [...new Set(results)];
}

function detectProjectType(projectPath) {
  const pkgPath = path.join(projectPath, 'package.json');
  if (fs.existsSync(pkgPath)) {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    if (deps['react-native']) return 'react-native';
    if (deps['react'])        return 'react';
    return 'typescript';
  }
  const csproj = glob.sync('**/*.csproj', { cwd: projectPath });
  if (csproj.length) return 'dotnet';
  const pyFiles = glob.sync('**/*.py',    { cwd: projectPath, ignore: ['**/node_modules/**'] });
  if (pyFiles.length) return 'python';
  return 'typescript';
}

// ─── TypeScript / React / React Native parser ─────────────────────────────────

class TypeScriptParser {
  constructor(files, projectPath) {
    this.files       = files.filter(f => /\.(ts|tsx|js|jsx)$/.test(f));
    this.projectPath = projectPath;
  }

  async extract() {
    const { Project } = await import('ts-morph');

    const project = new Project({
      skipAddingFilesFromTsConfig: true,
      compilerOptions: { allowJs: true, allowSyntheticDefaultImports: true },
    });

    this.files.forEach(f => {
      try { project.addSourceFileAtPath(f); } catch {}
    });

    const results = [];

    for (const sourceFile of project.getSourceFiles()) {
      const relPath = path.relative(this.projectPath, sourceFile.getFilePath());
      const entry = { file: relPath, functions: [], classes: [], interfaces: [] };

      // Top-level functions
      for (const fn of sourceFile.getFunctions()) {
        if (!fn.isExported()) continue;
        entry.functions.push({
          name:       fn.getName() ?? '(anonymous)',
          params:     fn.getParameters().map(p => ({ name: p.getName(), type: p.getType().getText() })),
          returnType: fn.getReturnType().getText(),
          async:      fn.isAsync(),
          jsdoc:      fn.getJsDocs().map(d => d.getComment()).join('\n'),
        });
      }

      // Arrow functions / exported const functions
      for (const decl of sourceFile.getVariableDeclarations()) {
        const init = decl.getInitializer();
        if (!init) continue;
        if (!['ArrowFunction', 'FunctionExpression'].includes(init.getKindName())) continue;
        const parent = decl.getVariableStatement();
        if (!parent?.isExported()) continue;
        entry.functions.push({
          name:       decl.getName(),
          params:     init.getParameters?.().map(p => ({ name: p.getName(), type: p.getType().getText() })) ?? [],
          returnType: init.getReturnType?.().getText() ?? 'unknown',
          async:      init.isAsync?.() ?? false,
          jsdoc:      parent.getJsDocs?.().map(d => d.getComment()).join('\n') ?? '',
        });
      }

      // Classes
      for (const cls of sourceFile.getClasses()) {
        if (!cls.isExported()) continue;
        entry.classes.push({
          name:    cls.getName(),
          jsdoc:   cls.getJsDocs().map(d => d.getComment()).join('\n'),
          methods: cls.getMethods().filter(m => m.getScope() === 'public' || !m.getScope()).map(m => ({
            name:       m.getName(),
            params:     m.getParameters().map(p => ({ name: p.getName(), type: p.getType().getText() })),
            returnType: m.getReturnType().getText(),
            async:      m.isAsync(),
            jsdoc:      m.getJsDocs().map(d => d.getComment()).join('\n'),
          })),
        });
      }

      // Interfaces
      for (const iface of sourceFile.getInterfaces()) {
        if (!iface.isExported()) continue;
        entry.interfaces.push({
          name:       iface.getName(),
          properties: iface.getProperties().map(p => ({ name: p.getName(), type: p.getType().getText() })),
        });
      }

      if (entry.functions.length || entry.classes.length || entry.interfaces.length) {
        results.push(entry);
      }
    }

    return results;
  }
}

// ─── React Native parser (extends TS, adds component detection) ───────────────

class ReactNativeParser extends TypeScriptParser {
  async extract() {
    const base = await super.extract();
    // Tag files that export React Native components (return JSX, extend Component, etc.)
    return base.map(entry => ({
      ...entry,
      rnComponents: entry.functions
        .filter(f => /^[A-Z]/.test(f.name))   // PascalCase = likely component
        .map(f => f.name),
    }));
  }
}

// ─── Python parser ────────────────────────────────────────────────────────────

class PythonParser {
  constructor(files, projectPath) {
    this.files       = files.filter(f => f.endsWith('.py'));
    this.projectPath = projectPath;
  }

  async extract() {
    const { execSync } = await import('child_process');

    const script = `
import ast, json, sys

def extract(path):
    with open(path, encoding='utf-8', errors='replace') as f:
        src = f.read()
    try:
        tree = ast.parse(src)
    except SyntaxError as e:
        return {"file": path, "error": str(e), "functions": [], "classes": []}

    funcs = []
    classes = []

    for node in ast.walk(tree):
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            if not any(isinstance(n, ast.ClassDef) for n in ast.walk(tree) if node in ast.walk(n)):
                funcs.append({
                    "name": node.name,
                    "args": [a.arg for a in node.args.args],
                    "docstring": ast.get_docstring(node) or "",
                    "async": isinstance(node, ast.AsyncFunctionDef),
                    "private": node.name.startswith('_'),
                })
        elif isinstance(node, ast.ClassDef):
            methods = []
            for item in node.body:
                if isinstance(item, (ast.FunctionDef, ast.AsyncFunctionDef)):
                    methods.append({
                        "name": item.name,
                        "args": [a.arg for a in item.args.args],
                        "docstring": ast.get_docstring(item) or "",
                        "async": isinstance(item, ast.AsyncFunctionDef),
                    })
            classes.append({
                "name": node.name,
                "docstring": ast.get_docstring(node) or "",
                "methods": methods,
            })

    return {"file": path, "functions": funcs, "classes": classes}

print(json.dumps([extract(p) for p in sys.argv[1:]]))
`;

    const tmpScript = path.join(process.env.TMPDIR ?? '/tmp', '_autodoc_py_extract.py');
    fs.writeFileSync(tmpScript, script, 'utf8');

    try {
      const out = execSync(`python3 "${tmpScript}" ${this.files.map(f => `"${f}"`).join(' ')}`, {
        maxBuffer: 10 * 1024 * 1024,
      }).toString();
      const parsed = JSON.parse(out);
      // Make paths relative
      return parsed.map(entry => ({
        ...entry,
        file: path.relative(this.projectPath, entry.file),
      }));
    } catch (err) {
      throw new Error(`Python extraction failed: ${err.message}`);
    }
  }
}

// ─── .NET / C# parser ─────────────────────────────────────────────────────────

class DotNetParser {
  constructor(files, projectPath) {
    this.files       = files.filter(f => f.endsWith('.cs'));
    this.projectPath = projectPath;
  }

  async extract() {
    return this.files.map(filePath => {
      const src     = fs.readFileSync(filePath, 'utf8');
      const relPath = path.relative(this.projectPath, filePath);
      const methods = [];
      const classes = [];

      // Parse XML doc comments + method signatures
      const methodRe = /((?:[ \t]*\/\/\/[^\n]*\n)*)\s*(public|protected|internal)[^;\{]*?\s(\w+)\s*\(([^)]*)\)/g;
      let match;
      while ((match = methodRe.exec(src)) !== null) {
        methods.push({
          name:    match[3],
          params:  match[4].split(',').map(p => p.trim()).filter(Boolean),
          xmlDoc:  match[1].replace(/[ \t]*\/\/\/\s?/g, '').trim(),
          access:  match[2],
        });
      }

      // Parse class names
      const classRe = /(?:public|internal)\s+(?:abstract\s+|sealed\s+)?class\s+(\w+)/g;
      while ((match = classRe.exec(src)) !== null) {
        classes.push({ name: match[1] });
      }

      return { file: relPath, methods, classes };
    }).filter(e => e.methods.length || e.classes.length);
  }
}
