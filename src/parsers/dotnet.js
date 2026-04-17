import fs from 'fs';
import { Parser } from './base.js';

/**
 * .NET / C# parser implementation.
 */
export class DotNetParser extends Parser {
  /**
   * @param {string[]} files - Array of C# file paths
   * @param {string} projectPath - Project root directory
   */
  constructor(files, projectPath) {
    super(files.filter(f => f.endsWith('.cs')), projectPath);
  }

  /**
   * Extracts metadata from C# files using regex.
   * @returns {Promise<Array>} Array of metadata entries
   */
  async extract() {
    return this.files.map(filePath => {
      const src = fs.readFileSync(filePath, 'utf8');
      const relPath = this.relativePath(filePath);
      const methods = [];
      const classes = [];

      const methodRe = /((?:[ \t]*\/\/\/[^\n]*\n)*)\s*(public|protected|internal)[^;\{]*?\s(\w+)\s*\(([^)]*)\)/g;
      let match;
      while ((match = methodRe.exec(src)) !== null) {
        methods.push({
          name: match[3],
          params: match[4].split(',').map(p => p.trim()).filter(Boolean),
          xmlDoc: match[1].replace(/[ \t]*\/\/\/\s?/g, '').trim(),
          access: match[2],
        });
      }

      const classRe = /(?:public|internal)\s+(?:abstract\s+|sealed\s+)?class\s+(\w+)/g;
      while ((match = classRe.exec(src)) !== null) {
        classes.push({ name: match[1] });
      }

      return { file: relPath, methods, classes };
    }).filter(e => e.methods.length || e.classes.length);
  }
}