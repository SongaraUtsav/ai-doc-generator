import path from 'path';
import fs from 'fs';
import chalk from 'chalk';
import ora from 'ora';
import { createProvider } from '../providers/index.js';
import { createParser } from '../parsers/index.js';
import { generateDocs } from '../generator.js';
import { writeOutputs } from '../renderer.js';
import { getChangedFiles } from '../diff.js';
import { loadConfig } from '../../config.js';

export async function runGenerate(projectPath, cliOptions) {
  // Merge config file + CLI options (CLI wins)
  const config = await loadConfig(projectPath, cliOptions);

  console.log(chalk.bold.cyan('\n  AutoDoc AI\n'));
  console.log(chalk.gray(`  Project : ${projectPath}`));
  console.log(chalk.gray(`  Provider: ${config.provider}`));
  console.log(chalk.gray(`  Mode    : ${config.diff ? 'diff (incremental)' : 'full'}\n`));

  // Resolve output paths relative to project
  config.output.readme  = path.resolve(projectPath, config.output.readme);
  config.output.apiDocs = path.resolve(projectPath, config.output.apiDocs);

  // ── 1. Detect changed files if diff mode ────────────────────────────────
  let targetFiles = null;
  if (config.diff) {
    const spinner = ora('Detecting changed files via git diff…').start();
    targetFiles = getChangedFiles(projectPath, config.diffBase);
    if (targetFiles.length === 0) {
      spinner.succeed(chalk.yellow('No changed files detected. Nothing to update.'));
      return;
    }
    spinner.succeed(`${targetFiles.length} changed file(s) detected`);
    if (cliOptions.verbose) targetFiles.forEach(f => console.log(chalk.gray(`    ${f}`)));
  }

  // ── 2. Create provider ───────────────────────────────────────────────────
  let provider;
  try {
    provider = createProvider(config);
  } catch (err) {
    console.error(chalk.red(`\nProvider error: ${err.message}`));
    console.error(chalk.yellow('Run `autodoc providers` to see required env vars.'));
    process.exit(1);
  }

  // ── 3. Parse source files ────────────────────────────────────────────────
  const parseSpinner = ora('Parsing source files…').start();
  let metadata;
  try {
    const parser = await createParser(config, projectPath, targetFiles);
    metadata = await parser.extract();
    parseSpinner.succeed(`Parsed ${metadata.length} file(s)`);
  } catch (err) {
    parseSpinner.fail('Parsing failed');
    console.error(chalk.red(err.message));
    if (cliOptions.verbose) console.error(err.stack);
    process.exit(1);
  }

  if (metadata.length === 0) {
    console.log(chalk.yellow('\nNo source files found matching the include patterns. Check your --type or add a .autodoc.config.js.\n'));
    return;
  }

  // ── 4. Generate docs via LLM ─────────────────────────────────────────────
  const llmSpinner = ora(`Calling ${config.provider} (${config.model})…`).start();
  let docs;
  try {
    docs = await generateDocs(metadata, provider, {
      projectType: config.projectType,
      projectPath,
      diffMode: config.diff,
      verbose: cliOptions.verbose,
      onBatch: (i, total) => { llmSpinner.text = `Calling ${config.provider} — batch ${i}/${total}…`; },
    });
    llmSpinner.succeed('Documentation generated');
  } catch (err) {
    llmSpinner.fail('LLM call failed');
    console.error(chalk.red(err.message));
    if (cliOptions.verbose) console.error(err.stack);
    process.exit(1);
  }

  // ── 5. Write outputs ─────────────────────────────────────────────────────
  if (config.dryRun) {
    console.log(chalk.yellow('\n[Dry run] Would write:\n'));
    console.log(chalk.gray(`  ${config.output.readme}`));
    console.log(chalk.gray(`  ${config.output.apiDocs}`));
    console.log('\nREADME preview:\n');
    console.log(docs.readme.slice(0, 800) + '\n…\n');
    return;
  }

  const writeSpinner = ora('Writing documentation files…').start();
  try {
    const written = await writeOutputs(docs, config, projectPath);
    writeSpinner.succeed('Files written');
    written.forEach(f => console.log(chalk.green(`  ✓ ${path.relative(process.cwd(), f)}`)));
  } catch (err) {
    writeSpinner.fail('Write failed');
    console.error(chalk.red(err.message));
    process.exit(1);
  }

  console.log(chalk.bold.green('\n  Done!\n'));
}
