import path from 'path';
import { Parser } from './base.js';

function getJsDocs(docs) {
  return docs.map(d => d.getCommentText()).filter(Boolean).join('\n');
}

function isComponentName(name) {
  return /^[A-Z][a-z]/.test(name) && !/^[A-Z0-9_]+$/.test(name);
}

export class TypeScriptParser extends Parser {
  constructor(files, projectPath, verbose = false) {
    super(files.filter(f => /\.(ts|tsx|js|jsx)$/.test(f)), projectPath, verbose);
  }

  async extract() {
    const { Project } = await import('ts-morph');

    const project = new Project({
      skipAddingFilesFromTsConfig: true,
      compilerOptions: { allowJs: true, allowSyntheticDefaultImports: true },
    });

    const warnings = [];

    this.files.forEach(f => {
      try { project.addSourceFileAtPath(f); } catch (err) {
        warnings.push(`Failed to parse ${f}: ${err.message}`);
      }
    });

    const results = [];

    for (const sourceFile of project.getSourceFiles()) {
      const relPath = this.relativePath(sourceFile.getFilePath());
      const entry = { file: relPath, functions: [], classes: [], interfaces: [] };

      for (const fn of sourceFile.getFunctions()) {
        if (!fn.isExported()) continue;
        entry.functions.push({
          name: fn.getName() ?? '(anonymous)',
          params: fn.getParameters().map(p => ({ name: p.getName(), type: p.getType().getText() })),
          returnType: fn.getReturnType().getText(),
          async: fn.isAsync(),
          jsdoc: getJsDocs(fn.getJsDocs()),
        });
      }

      for (const decl of sourceFile.getVariableDeclarations()) {
        const init = decl.getInitializer();
        if (!init) continue;
        if (!['ArrowFunction', 'FunctionExpression'].includes(init.getKindName())) continue;
        const parent = decl.getVariableStatement();
        if (!parent?.isExported()) continue;
        entry.functions.push({
          name: decl.getName(),
          params: init.getParameters?.().map(p => ({ name: p.getName(), type: p.getType().getText() })) ?? [],
          returnType: init.getReturnType?.().getText() ?? 'unknown',
          async: init.isAsync?.() ?? false,
          jsdoc: getJsDocs(parent.getJsDocs?.() || []),
        });
      }

      for (const cls of sourceFile.getClasses()) {
        if (!cls.isExported()) continue;
        entry.classes.push({
          name: cls.getName(),
          jsdoc: getJsDocs(cls.getJsDocs()),
          methods: cls.getMethods().filter(m => m.getScope() === 'public').map(m => ({
            name: m.getName(),
            params: m.getParameters().map(p => ({ name: p.getName(), type: p.getType().getText() })),
            returnType: m.getReturnType().getText(),
            async: m.isAsync(),
            jsdoc: getJsDocs(m.getJsDocs()),
          })),
        });
      }

      for (const iface of sourceFile.getInterfaces()) {
        if (!iface.isExported()) continue;
        entry.interfaces.push({
          name: iface.getName(),
          properties: iface.getProperties().map(p => ({ name: p.getName(), type: p.getType().getText() })),
        });
      }

      if (entry.functions.length || entry.classes.length || entry.interfaces.length) {
        results.push(entry);
      }
    }

    return { entries: results, warnings };
  }
}

export class ReactNativeParser extends TypeScriptParser {
  async extract() {
    const base = await super.extract();
    return {
      entries: base.entries.map(entry => ({
        ...entry,
        rnComponents: entry.functions
          .filter(f => isComponentName(f.name))
          .map(f => f.name),
      })),
      warnings: base.warnings,
    };
  }
}