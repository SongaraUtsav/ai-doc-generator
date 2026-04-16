import path from 'path';
import fs from 'fs';
import chalk from 'chalk';

const CONFIG_TEMPLATE = `// .autodoc.config.js
// AutoDoc AI configuration — https://github.com/your-org/autodoc-ai

export default {
  // AI provider: 'claude' | 'openai' | 'gemini' | 'ollama'
  provider: 'claude',

  // Project type: 'auto' | 'typescript' | 'react' | 'react-native' | 'python' | 'dotnet'
  projectType: 'auto',

  // Provider-specific settings (API keys read from env vars by default)
  providers: {
    claude:  { model: 'claude-sonnet-4-20250514' },
    openai:  { model: 'gpt-4o' },
    gemini:  { model: 'gemini-1.5-pro' },
    ollama:  { baseUrl: 'http://localhost:11434', model: 'codellama' },
  },

  // Files to include in parsing
  include: [
    'src/**/*.ts',
    'src/**/*.tsx',
    'src/**/*.js',
    'src/**/*.jsx',
    '**/*.py',
    '**/*.cs',
  ],

  // Files/dirs to always exclude
  exclude: [
    'node_modules/**',
    'dist/**',
    'build/**',
    '.git/**',
    '**/*.test.*',
    '**/*.spec.*',
    '**/__tests__/**',
    'coverage/**',
  ],

  // Output locations (relative to this project's root)
  output: {
    readme:          'README.md',
    apiDocs:         'docs/api.md',
    inlineComments:  true,   // inject JSDoc/docstrings back into source
  },

  // Diff mode: only process files changed since last git commit
  diff: false,
  diffBase: 'main',
};
`;

export async function runInit(projectPath) {
  const configPath = path.join(projectPath, '.autodoc.config.js');

  if (fs.existsSync(configPath)) {
    console.log(chalk.yellow(`Config already exists at ${configPath}`));
    console.log(chalk.gray('Delete it and re-run to regenerate.'));
    return;
  }

  fs.writeFileSync(configPath, CONFIG_TEMPLATE, 'utf8');
  console.log(chalk.green(`\n  Created ${configPath}\n`));
  console.log('Next steps:');
  console.log(chalk.cyan('  1.'), 'Edit .autodoc.config.js to match your project');
  console.log(chalk.cyan('  2.'), 'Set your API key:  export ANTHROPIC_API_KEY=sk-ant-...');
  console.log(chalk.cyan('  3.'), 'Run:               autodoc generate .\n');
}
