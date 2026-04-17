import path from 'path';
import fs from 'fs';
import os from 'os';
import { Parser } from './base.js';

const EXTRACT_SCRIPT = `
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

    for node in tree.body:
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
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

async function findPythonInterpreter() {
  const { execFileSync } = await import('child_process');
  const candidates = [
    process.env.PYTHON,
    'python3',
    'python',
    'py -3',
  ].filter(Boolean);

  for (const candidate of candidates) {
    try {
      const parts = candidate.split(/\s+/);
      execFileSync(parts[0], [...parts.slice(1), '-c', 'print(1)'], { stdio: 'ignore' });
      return { cmd: parts[0], args: parts.slice(1) };
    } catch {
      continue;
    }
  }
  throw new Error('No Python interpreter found. Set PYTHON env var or install python3/python.');
}

export class PythonParser extends Parser {
  constructor(files, projectPath) {
    super(files.filter(f => f.endsWith('.py')), projectPath);
  }

  async extract() {
    const { execFileSync } = await import('child_process');

    let python;
    try {
      python = await findPythonInterpreter();
    } catch (err) {
      throw new Error(`Python interpreter not found: ${err.message}`);
    }

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'autodoc-'));
    const tmpScript = path.join(tmpDir, '_autodoc_py_extract.py');

    await fs.promises.writeFile(tmpScript, EXTRACT_SCRIPT, 'utf8');

    try {
      const out = execFileSync(python.cmd, [...python.args, tmpScript, ...this.files], {
        maxBuffer: 10 * 1024 * 1024,
        encoding: 'utf8',
      }).toString();
      const parsed = JSON.parse(out);
      return parsed.map(entry => ({
        ...entry,
        file: this.relativePath(entry.file),
      }));
    } catch (err) {
      const stderr = err.stderr?.toString?.() || '';
      const msg = stderr.trim() || err.message;
      throw new Error(`Python extraction failed: ${msg}`);
    } finally {
      try {
        await fs.promises.unlink(tmpScript);
      } catch {}
      try {
        await fs.promises.rm(tmpDir, { recursive: true, force: true });
      } catch {}
    }
  }
}