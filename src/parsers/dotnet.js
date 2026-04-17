import fs from 'fs';
import { Parser } from './base.js';

function normalizeSource(src) {
  return src
    .replace(/\[[\w.]+\]/g, '')
    .replace(/\s*=>\s*\{?[^}]*\}?;?/g, ' ;');
}

function extractMethods(src) {
  const methods = [];
  const normalized = normalizeSource(src);

  const methodRe = /((?:[ \t]*\/\/\/[^\n]*\n)*)\s*(?:(public|private|protected|internal|static|sealed|virtual|override|abstract)\s+)*(?:\w+\.)?\w+[<>,>\w]*\s+(\w+)\s*\(([^)]*)\)(?!\s*=>)[^;{]*/g;

  let match;
  while ((match = methodRe.exec(normalized)) !== null) {
    methods.push({
      name: match[3],
      params: match[4].split(',').map(p => p.trim()).filter(Boolean),
      xmlDoc: match[1].replace(/[ \t]*\/\/\/\s?/g, '').trim(),
      access: match[2] || 'public',
    });
  }
  return methods;
}

function extractClasses(src) {
  const classes = [];
  const classRe = /(?:(?:public|private|protected|internal|static|partial|sealed)\s+)*(?:record\s+|class\s+|struct\s+)(\w+)/g;

  let match;
  while ((match = classRe.exec(src)) !== null) {
    classes.push({ name: match[1] });
  }
  return classes;
}

export class DotNetParser extends Parser {
  constructor(files, projectPath) {
    super(files.filter(f => f.endsWith('.cs')), projectPath);
  }

  async extract() {
    const filesAsync = this.files.map(async filePath => {
      try {
        const src = await fs.promises.readFile(filePath, 'utf8');
        const relPath = this.relativePath(filePath);
        return {
          file: relPath,
          methods: extractMethods(src),
          classes: extractClasses(src),
        };
      } catch (err) {
        return {
          file: this.relativePath(filePath),
          methods: [],
          classes: [],
          error: err.message,
        };
      }
    });
    const results = await Promise.all(filesAsync);
    return results.filter(e => (e.methods?.length || e.classes?.length) && !e.error);
  }
}