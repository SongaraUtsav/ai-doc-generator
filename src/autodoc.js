#!/usr/bin/env node

import { program } from 'commander';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import chalk from 'chalk';
import { runGenerate }   from './commands/generate.js';
import { runInit }       from './commands/init.js';
import { runConfigure }  from './commands/configure.js';
import { runDoctor }     from './commands/doctor.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '../package.json'), 'utf8'));

program
  .name('autodoc')
  .description('AI-powered documentation generator for any local project')
  .version(pkg.version);

// ─── autodoc generate ────────────────────────────────────────────────────────
program
  .command('generate')
  .alias('gen')
  .description('Generate or update documentation for a project')
  .argument('[path]', 'Path to the project directory', '.')
  .option('-p, --provider <name>', 'AI provider: claude | openai | gemini | ollama') // 'claude'
  .option('-m, --model <name>',    'Override the model for the chosen provider')
  .option('-k, --key <apiKey>',    'API key (overrides env var)')
  .option('-t, --type <type>',     'Project type: auto | typescript | react | react-native | python | dotnet', 'auto')
  .option('-o, --output <dir>',    'Output directory for docs', 'docs')
  .option('--readme <file>',       'README output path', 'README.md')
  .option('--no-inline',           'Skip injecting inline comments into source files')
  .option('--diff',                'Only process files changed since last git commit')
  .option('--base <branch>',       'Base branch for diff comparison', 'main')
  .option('--ollama-url <url>',    'Ollama base URL') // 'http://localhost:11434'
  .option('--config <file>',       'Path to autodoc.config.js (default: <project>/.autodoc.config.js)')
  .option('--dry-run',             'Print what would be generated without writing files')
  .option('--verbose',             'Show detailed logs')
  .action(async (projectPath, options) => {
    // const resolvedPath = path.resolve(process.cwd(), projectPath);
    const normalizedInput = projectPath.trim().replace(/[/\\]+$/, '');
    const resolvedPath = path.isAbsolute(normalizedInput)
      ? path.normalize(normalizedInput)
      : path.resolve(process.cwd(), normalizedInput);
    await runGenerate(resolvedPath, options);
  });

// ─── autodoc init ─────────────────────────────────────────────────────────────
program
  .command('init')
  .description('Scaffold a .autodoc.config.js with defaults (non-interactive)')
  .argument('[path]', 'Project directory', '.')
  .action(async (projectPath) => {
    const normalizedInput = projectPath.trim().replace(/[/\\]+$/, '');
    const resolvedPath = path.isAbsolute(normalizedInput)
      ? path.normalize(normalizedInput)
      : path.resolve(process.cwd(), normalizedInput);
    await runInit(resolvedPath);
  });

// ─── autodoc configure ────────────────────────────────────────────────────────
program
  .command('configure')
  .alias('config')
  .description('Interactive setup wizard — provider, model, output paths, CI')
  .argument('[path]', 'Project directory to configure', '.')
  .action(async (projectPath) => {
    const normalizedInput = projectPath.trim().replace(/[/\\]+$/, '');
    const resolvedPath = path.isAbsolute(normalizedInput)
      ? path.normalize(normalizedInput)
      : path.resolve(process.cwd(), normalizedInput);
    if (!fs.existsSync(resolvedPath)) {
      console.error(chalk.red(`\nError: Path does not exist: ${resolvedPath}\n`));
      process.exit(1);
    }
    await runConfigure(resolvedPath);
  });

// ─── autodoc doctor ───────────────────────────────────────────────────────────
program
  .command('doctor')
  .description('Check environment — Node, git, API keys, Ollama, Python')
  .argument('[path]', 'Project directory to check', '.')
  .action(async (projectPath) => {
    const normalizedInput = projectPath.trim().replace(/[/\\]+$/, '');
    const resolvedPath = path.isAbsolute(normalizedInput)
      ? path.normalize(normalizedInput)
      : path.resolve(process.cwd(), normalizedInput);
    await runDoctor(resolvedPath);
  });

// ─── autodoc providers ────────────────────────────────────────────────────────
program
  .command('providers')
  .description('List supported AI providers and required env vars')
  .action(() => {
    console.log(chalk.bold('\n  Supported providers:\n'));
    const rows = [
      { name: 'claude',  env: 'ANTHROPIC_API_KEY',  model: 'claude-sonnet-4-20250514', note: 'Best quality' },
      { name: 'openai',  env: 'OPENAI_API_KEY',      model: 'gpt-4o',                  note: 'Great alternative' },
      { name: 'gemini',  env: 'GEMINI_API_KEY',       model: 'gemini-1.5-pro',          note: 'Good for large files' },
      { name: 'ollama',  env: '(none — local)',       model: 'codellama',               note: 'Fully offline/private' },
    ];
    rows.forEach(p => {
      const set = p.name !== 'ollama' && process.env[p.env];
      const status = set ? chalk.green(' ✓') : '';
      console.log(
        '  ' + chalk.cyan(p.name.padEnd(10)) +
        chalk.yellow(p.env.padEnd(26)) +
        chalk.gray(p.model.padEnd(34)) +
        chalk.green(p.note) + status
      );
    });
    console.log('\n  Pass --key <apiKey> on the CLI to override any env var.\n');
  });

program.on('command:*', () => {
  console.error(chalk.red(`\nUnknown command: ${program.args.join(' ')}\n`));
  program.help();
});

program.parse();
