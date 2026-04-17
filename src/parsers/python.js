import path from 'path';
import fs from 'fs';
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

/**
 * Python parser implementation.
 */
export class PythonParser extends Parser {
  /**
   * @param {string[]} files - Array of Python file paths
   * @param {string} projectPath - Project root directory
   */
  constructor(files, projectPath) {
    super(files.filter(f => f.endsWith('.py')), projectPath);
  }

  /**
   * Extracts metadata from Python files using AST.
   * @returns {Promise<Array>} Array of metadata entries
   */
  async extract() {
    const { execSync } = await import('child_process');

    const tmpScript = path.join(process.env.TMPDIR ?? '/tmp', '_autodoc_py_extract.py');
    fs.writeFileSync(tmpScript, EXTRACT_SCRIPT, 'utf8');

    try {
      const out = execSync(`python3 "${tmpScript}" ${this.files.map(f => `"${f}"`).join(' ')}`, {
        maxBuffer: 10 * 1024 * 1024,
      }).toString();
      const parsed = JSON.parse(out);
      return parsed.map(entry => ({
        ...entry,
        file: this.relativePath(entry.file),
      }));
    } catch (err) {
      throw new Error(`Python extraction failed: ${err.message}`);
    }
  }
}