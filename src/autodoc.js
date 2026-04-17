#!/usr/bin/env node

import { program } from 'commander';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import chalk from 'chalk';
import { runGenerate } from './commands/generate.js';
import { runInit } from './commands/init.js';
import { runConfigure } from './commands/configure.js';
import { runDoctor } from './commands/doctor.js';
import { PROVIDER_META, VALID_PROVIDERS, PROJECT_TYPES } from './config/constants.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '../package.json'), 'utf8'));

function resolveProjectPath(input, validate = false) {
  const trimmed = input.trim();
  const stripped = trimmed.replace(/[/\\]+$/, '');
  const normalizedOrTrimmed = stripped !== '' ? stripped : trimmed;
  const resolved = path.isAbsolute(normalizedOrTrimmed)
    ? path.normalize(normalizedOrTrimmed)
    : path.resolve(process.cwd(), normalizedOrTrimmed);

  if (validate && !fs.existsSync(resolved)) {
    console.error(chalk.red(`\nError: Path does not exist: ${resolved}\n`));
    process.exit(1);
  }
  return resolved;
}

program
  .name('autodoc')
  .description('AI-powered documentation generator for any local project')
  .version(pkg.version);

program
  .command('generate')
  .alias('gen')
  .description('Generate or update documentation for a project')
  .argument('[path]', 'Path to the project directory', '.')
  .option('-p, --provider <name>', `AI provider: ${VALID_PROVIDERS.join(' | ')}`)
  .option('-m, --model <name>', 'Override the model for the chosen provider')
  .option('-k, --key <apiKey>', 'API key (overrides env var)')
  .option('-t, --type <type>', `Project type: ${PROJECT_TYPES.join(' | ')}`, 'auto')
  .option('-o, --output <dir>', 'Output directory for docs', 'docs')
  .option('--readme <file>', 'README output path', 'README.md')
  .option('--no-inline', 'Skip injecting inline comments into source files')
  .option('--diff', 'Only process files changed since last git commit')
  .option('--base <branch>', 'Base branch for diff comparison', 'main')
  .option('--ollama-url <url>', 'Ollama base URL')
  .option('--config <file>', 'Path to autodoc.config.js (default: <project>/.autodoc.config.js)')
  .option('--dry-run', 'Print what would be generated without writing files')
  .option('--verbose', 'Show detailed logs')
  .action(async (projectPath, options) => {
    await runGenerate(resolveProjectPath(projectPath), options);
  });

program
  .command('init')
  .description('Scaffold a .autodoc.config.js with defaults (non-interactive)')
  .argument('[path]', 'Project directory', '.')
  .action(async (projectPath) => {
    await runInit(resolveProjectPath(projectPath));
  });

program
  .command('configure')
  .alias('config')
  .description('Interactive setup wizard — provider, model, output paths, CI')
  .argument('[path]', 'Project directory to configure', '.')
  .action(async (projectPath) => {
    const resolvedPath = resolveProjectPath(projectPath, true);
    await runConfigure(resolvedPath);
  });

program
  .command('doctor')
  .description('Check environment — Node, git, API keys, Ollama, Python')
  .argument('[path]', 'Project directory to check', '.')
  .action(async (projectPath) => {
    await runDoctor(resolveProjectPath(projectPath));
  });

program
  .command('providers')
  .description('List supported AI providers and required env vars')
  .action(() => {
    console.log(chalk.bold('\n  Supported providers:\n'));
    const notes = {
      claude: 'Best quality',
      openai: 'Great alternative',
      gemini: 'Good for large files',
      nvidia: 'NVIDIA NIM',
      ollama: 'Fully offline/private',
    };
    for (const name of VALID_PROVIDERS) {
      const meta = PROVIDER_META[name];
      const env = meta.envVar || '(none — local)';
      const set = meta.envVar && process.env[meta.envVar];
      const status = set ? chalk.green(' ✓') : '';
      const note = notes[name] || '';
      console.log(
        '  ' + chalk.cyan(name.padEnd(10)) +
        chalk.yellow(env.padEnd(26)) +
        chalk.gray(meta.defaultModel.padEnd(34)) +
        chalk.green(note) + status
      );
    }
    console.log('\n  Pass --key <apiKey> on the CLI to override any env var.\n');
  });

program.on('command:*', () => {
  console.error(chalk.red(`\nUnknown command: ${program.args.join(' ')}\n`));
  program.help();
});

program.parse();