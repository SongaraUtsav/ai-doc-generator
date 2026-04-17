import path from 'path';
import fs from 'fs';

/**
   * Base parser class for extracting code metadata.
   */
export class Parser {
  /**
   * @param {string[]} files - Array of file paths to parse
   * @param {string} projectPath - Project root directory
   * @param {boolean} [verbose=false] - Enable verbose output
   */
  constructor(files, projectPath, verbose = false) {
    this.files = files;
    this.projectPath = projectPath;
    this.verbose = verbose;
  }

  /**
   * Extracts metadata from source files.
   * @returns {Promise<Array>} Array of metadata entries
   */
  async extract() {
    throw new Error('extract() must be implemented by subclass');
  }

  /**
   * Filters files by extension.
   * @param {string[]} files - Array of file paths
   * @param {string[]} extensions - Array of extensions (e.g., ['.ts', '.tsx'])
   * @returns {string[]} Filtered file paths
   */
  filterByExtension(files, extensions) {
    return files.filter(f => extensions.some(ext => f.endsWith(ext)));
  }

  /**
   * Makes a path relative to project path.
   * @param {string} filePath - Absolute file path
   * @returns {string} Relative path
   */
  relativePath(filePath) {
    return path.relative(this.projectPath, filePath);
  }
}