import path from 'path';
import { Parser } from './base.js';

/**
 * TypeScript / React / React Native parser.
 */
export class TypeScriptParser extends Parser {
  /**
   * @param {string[]} files - Array of TypeScript file paths
   * @param {string} projectPath - Project root directory
   */
  constructor(files, projectPath) {
    super(files.filter(f => /\.(ts|tsx|js|jsx)$/.test(f)), projectPath);
  }

  /**
   * Extracts metadata from TypeScript source files.
   * @returns {Promise<Array>} Array of metadata entries
   */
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
      const relPath = this.relativePath(sourceFile.getFilePath());
      const entry = { file: relPath, functions: [], classes: [], interfaces: [] };

      for (const fn of sourceFile.getFunctions()) {
        if (!fn.isExported()) continue;
        entry.functions.push({
          name: fn.getName() ?? '(anonymous)',
          params: fn.getParameters().map(p => ({ name: p.getName(), type: p.getType().getText() })),
          returnType: fn.getReturnType().getText(),
          async: fn.isAsync(),
          jsdoc: fn.getJsDocs().map(d => d.getComment()).join('\n'),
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
          jsdoc: parent.getJsDocs?.().map(d => d.getComment()).join('\n') ?? '',
        });
      }

      for (const cls of sourceFile.getClasses()) {
        if (!cls.isExported()) continue;
        entry.classes.push({
          name: cls.getName(),
          jsdoc: cls.getJsDocs().map(d => d.getComment()).join('\n'),
          methods: cls.getMethods().filter(m => m.getScope() === 'public' || !m.getScope()).map(m => ({
            name: m.getName(),
            params: m.getParameters().map(p => ({ name: p.getName(), type: p.getType().getText() })),
            returnType: m.getReturnType().getText(),
            async: m.isAsync(),
            jsdoc: m.getJsDocs().map(d => d.getComment()).join('\n'),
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

    return results;
  }
}

/**
 * React Native parser (extends TS, adds component detection).
 */
export class ReactNativeParser extends TypeScriptParser {
  /**
   * Extracts metadata with React Native component detection.
   * @returns {Promise<Array>} Array of metadata entries
   */
  async extract() {
    const base = await super.extract();
    return base.map(entry => ({
      ...entry,
      rnComponents: entry.functions
        .filter(f => /^[A-Z]/.test(f.name))
        .map(f => f.name),
    }));
  }
}