import path from 'path';
import fs from 'fs';
import { glob } from 'glob';
import { TypeScriptParser, ReactNativeParser } from './typescript.js';
import { PythonParser } from './python.js';
import { DotNetParser } from './dotnet.js';

const PROJECT_TYPE_MAP = {
  'react-native': ReactNativeParser,
  'react': ReactNativeParser,
  'typescript': TypeScriptParser,
  'python': PythonParser,
  'dotnet': DotNetParser,
};

/**
 * Detects project type from project files.
 * @param {string} projectPath - Project root directory
 * @returns {string} Detected project type
 */
function detectProjectType(projectPath) {
  const pkgPath = path.join(projectPath, 'package.json');
  if (fs.existsSync(pkgPath)) {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    if (deps['react-native']) return 'react-native';
    if (deps['react']) return 'react';
    return 'typescript';
  }
  const csproj = glob.sync('**/*.csproj', { cwd: projectPath });
  if (csproj.length) return 'dotnet';
  const pyFiles = glob.sync('**/*.py', { cwd: projectPath, ignore: ['**/node_modules/**'] });
  if (pyFiles.length) return 'python';
  return 'typescript';
}

/**
 * Resolves files matching include patterns.
 * @param {Object} config - Configuration object with include and exclude
 * @param {string} projectPath - Project root directory
 * @returns {Promise<string[]>} Array of resolved file paths
 */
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

/**
 * Creates a parser instance based on configuration.
 * @param {Object} config - Configuration object
 * @param {string} projectPath - Project root directory
 * @param {string[]|null} targetFiles - Specific files to parse (null for all)
 * @returns {Promise<Parser>} Parser instance
 */
export async function createParser(config, projectPath, targetFiles = null) {
  const type = config.projectType === 'auto'
    ? detectProjectType(projectPath)
    : config.projectType;

  const files = targetFiles
    ? targetFiles.map(f => path.resolve(projectPath, f)).filter(f => fs.existsSync(f))
    : await resolveFiles(config, projectPath);

  const ParserClass = PROJECT_TYPE_MAP[type] || TypeScriptParser;
  return new ParserClass(files, projectPath, config.verbose);
}