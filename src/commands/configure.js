import path from 'path';
import fs from 'fs';
import { createInterface } from 'readline';
import chalk from 'chalk';

// Minimal readline-based prompt (no extra deps)
function prompt(rl, question) {
  return new Promise(resolve => rl.question(question, resolve));
}

function choose(rl, question, choices) {
  return new Promise(async resolve => {
    console.log(chalk.gray(`  Options: ${choices.map((c, i) => `${i + 1}) ${c}`).join('  ')}`));
    while (true) {
      const raw = await prompt(rl, question);
      const n = parseInt(raw.trim(), 10);
      if (n >= 1 && n <= choices.length) return resolve(choices[n - 1]);
      const direct = choices.find(c => c.toLowerCase() === raw.trim().toLowerCase());
      if (direct) return resolve(direct);
      console.log(chalk.yellow(`  Please enter a number 1–${choices.length} or the option name.`));
    }
  });
}

function yn(rl, question) {
  return new Promise(async resolve => {
    while (true) {
      const raw = await prompt(rl, question + chalk.gray(' (y/n) '));
      if (/^y(es)?$/i.test(raw.trim())) return resolve(true);
      if (/^n(o)?$/i.test(raw.trim()))  return resolve(false);
    }
  });
}

export async function runConfigure(projectPath, cliOptions = {}) {
  console.log(chalk.bold.cyan('\n  AutoDoc AI — setup wizard\n'));

  const rl = createInterface({ input: process.stdin, output: process.stdout });

  try {
    // ── 1. Provider ────────────────────────────────────────────────────────
    console.log(chalk.bold('Step 1/5 — AI provider\n'));
    const provider = await choose(rl,
      chalk.white('Which AI provider do you want to use? '),
      ['claude', 'openai', 'gemini', 'ollama']
    );

    let apiKey = '';
    let ollamaUrl  = 'http://localhost:11434';
    let ollamaModel = 'codellama';

    if (provider === 'ollama') {
      console.log(chalk.gray('\n  Ollama runs fully offline — no API key needed.'));
      const customUrl = await yn(rl, '  Is Ollama running on a custom URL?');
      if (customUrl) {
        ollamaUrl = (await prompt(rl, chalk.white('  Ollama URL: '))).trim() || ollamaUrl;
      }
      console.log(chalk.gray('\n  Popular models: codellama, llama3, mistral, deepseek-coder'));
      const raw = (await prompt(rl, chalk.white('  Model name (default: codellama): '))).trim();
      if (raw) ollamaModel = raw;
    } else {
      const envMap = { claude: 'ANTHROPIC_API_KEY', openai: 'OPENAI_API_KEY', gemini: 'GEMINI_API_KEY' };
      const envVar = envMap[provider];
      const existing = process.env[envVar];

      if (existing) {
        console.log(chalk.green(`\n  Found ${envVar} in environment. ✓`));
        const useExisting = await yn(rl, `  Use existing key (${existing.slice(0, 8)}…)?`);
        if (!useExisting) {
          apiKey = (await prompt(rl, chalk.white(`  Paste your ${envVar}: `))).trim();
        }
      } else {
        console.log(chalk.yellow(`\n  ${envVar} not found in environment.`));
        apiKey = (await prompt(rl, chalk.white(`  Paste your ${provider} API key (or press Enter to set later): `))).trim();
      }
    }

    // ── 2. Model ───────────────────────────────────────────────────────────
    console.log(chalk.bold('\nStep 2/5 — Model\n'));
    const defaultModels = {
      claude: 'claude-sonnet-4-20250514',
      openai: 'gpt-4o',
      gemini: 'gemini-1.5-pro',
      ollama: ollamaModel,
    };
    const defaultModel = defaultModels[provider];

    if (provider !== 'ollama') {
      console.log(chalk.gray(`  Default model: ${defaultModel}`));
      const customModel = await yn(rl, '  Use a different model?');
      var chosenModel = defaultModel;
      if (customModel) {
        chosenModel = (await prompt(rl, chalk.white('  Model name: '))).trim() || defaultModel;
      }
    } else {
      var chosenModel = ollamaModel;
    }

    // ── 3. Project type ────────────────────────────────────────────────────
    console.log(chalk.bold('\nStep 3/5 — Project type\n'));
    const projectType = await choose(rl,
      chalk.white('What kind of project is this? '),
      ['auto', 'typescript', 'react', 'react-native', 'python', 'dotnet']
    );

    // ── 4. Output paths ────────────────────────────────────────────────────
    console.log(chalk.bold('\nStep 4/5 — Output\n'));
    const customOutput = await yn(rl, '  Customise output paths?');
    let readmePath = 'README.md';
    let apiDocsPath = 'docs/api.md';
    let inlineComments = true;

    if (customOutput) {
      const r = (await prompt(rl, chalk.white(`  README path (default: ${readmePath}): `))).trim();
      if (r) readmePath = r;
      const a = (await prompt(rl, chalk.white(`  API docs path (default: ${apiDocsPath}): `))).trim();
      if (a) apiDocsPath = a;
      inlineComments = await yn(rl, '  Inject inline JSDoc/docstrings back into source files?');
    }

    // ── 5. Diff mode & CI ──────────────────────────────────────────────────
    console.log(chalk.bold('\nStep 5/5 — Diff & CI\n'));
    const diffMode  = await yn(rl, '  Enable diff mode by default (only process changed files)?');
    let diffBase = 'main';
    if (diffMode) {
      const base = (await prompt(rl, chalk.white('  Base branch for diff (default: main): '))).trim();
      if (base) diffBase = base;
    }

    const addGithubAction = await yn(rl, '  Add a GitHub Actions workflow file?');

    // ── Generate config ────────────────────────────────────────────────────
    rl.close();

    const configContent = buildConfig({
      provider, chosenModel, projectType,
      readmePath, apiDocsPath, inlineComments,
      diffMode, diffBase, ollamaUrl, ollamaModel,
    });

    const configPath = path.join(projectPath, '.autodoc.config.js');
    const overwrite  = fs.existsSync(configPath)
      ? await confirmOverwrite(configPath)
      : true;

    if (overwrite) {
      fs.writeFileSync(configPath, configContent, 'utf8');
      console.log(chalk.green(`\n  ✓ Created ${configPath}`));
    }

    // ── Write API key to .env if provided ─────────────────────────────────
    if (apiKey) {
      const envMap = { claude: 'ANTHROPIC_API_KEY', openai: 'OPENAI_API_KEY', gemini: 'GEMINI_API_KEY' };
      const envVar = envMap[provider];
      const envPath = path.join(projectPath, '.env');
      const envLine = `${envVar}=${apiKey}\n`;

      let envContent = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
      if (!envContent.includes(envVar)) {
        fs.appendFileSync(envPath, envLine);
        console.log(chalk.green(`  ✓ Wrote ${envVar} to .env`));
        ensureGitignore(projectPath);
      } else {
        console.log(chalk.yellow(`  ${envVar} already in .env — not overwriting`));
      }
    }

    // ── GitHub Actions workflow ────────────────────────────────────────────
    if (addGithubAction) {
      writeGithubWorkflow(projectPath, provider, diffMode);
      console.log(chalk.green(`  ✓ Created .github/workflows/autodoc.yml`));
    }

    // ── Summary ────────────────────────────────────────────────────────────
    console.log(chalk.bold.green('\n  Setup complete!\n'));
    console.log('  Run documentation generation:');
    console.log(chalk.cyan(`    autodoc generate ${projectPath === process.cwd() ? '.' : projectPath}\n`));

    if (apiKey) {
      const envMap = { claude: 'ANTHROPIC_API_KEY', openai: 'OPENAI_API_KEY', gemini: 'GEMINI_API_KEY' };
      console.log(chalk.gray(`  Tip: Add this to your shell profile to persist the API key:`));
      console.log(chalk.gray(`    export ${envMap[provider]}=<your-key>\n`));
    }

  } catch (err) {
    rl.close();
    throw err;
  }
}

// ─── Config file builder ──────────────────────────────────────────────────────
function buildConfig({ provider, chosenModel, projectType, readmePath, apiDocsPath,
                        inlineComments, diffMode, diffBase, ollamaUrl, ollamaModel }) {
  return `// .autodoc.config.js — generated by \`autodoc configure\`
// Docs: https://github.com/your-org/autodoc-ai

export default {
  provider: '${provider}',
  projectType: '${projectType}',

  providers: {
    claude:  { model: '${provider === 'claude'  ? chosenModel : 'claude-sonnet-4-20250514'}' },
    openai:  { model: '${provider === 'openai'  ? chosenModel : 'gpt-4o'}' },
    gemini:  { model: '${provider === 'gemini'  ? chosenModel : 'gemini-1.5-pro'}' },
    ollama:  { baseUrl: '${ollamaUrl}', model: '${ollamaModel}' },
  },

  include: [
    'src/**/*.ts', 'src/**/*.tsx',
    'src/**/*.js', 'src/**/*.jsx',
    '**/*.py',
    '**/*.cs',
  ],

  exclude: [
    'node_modules/**', 'dist/**', 'build/**', '.git/**',
    '**/*.test.*', '**/*.spec.*', '**/__tests__/**', 'coverage/**',
  ],

  output: {
    readme:         '${readmePath}',
    apiDocs:        '${apiDocsPath}',
    inlineComments: ${inlineComments},
  },

  diff:     ${diffMode},
  diffBase: '${diffBase}',
};
`;
}

// ─── GitHub Actions workflow builder ─────────────────────────────────────────
function writeGithubWorkflow(projectPath, provider, diffMode) {
  const workflowDir = path.join(projectPath, '.github', 'workflows');
  fs.mkdirSync(workflowDir, { recursive: true });

  const secretMap = {
    claude: 'ANTHROPIC_API_KEY',
    openai: 'OPENAI_API_KEY',
    gemini: 'GEMINI_API_KEY',
    ollama: null,
  };
  const secret = secretMap[provider];
  const envBlock = secret
    ? `        env:\n          ${secret}: \${{ secrets.${secret} }}`
    : `        # Ollama: configure self-hosted runner with Ollama installed`;

  const workflow = `name: AutoDoc — update documentation
on:
  push:
    branches: [main, develop]
  pull_request:

jobs:
  autodoc:
    runs-on: ubuntu-latest
    permissions:
      contents: write

    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0        # required for git diff across branches

      - uses: actions/setup-node@v4
        with:
          node-version: '20'

      - name: Install autodoc-ai
        run: npm install -g autodoc-ai

      - name: Generate docs
${envBlock}
        run: autodoc generate . ${diffMode ? '--diff' : '--full'}

      - name: Commit updated docs
        run: |
          git config user.name  "AutoDoc Bot"
          git config user.email "autodoc-bot@users.noreply.github.com"
          git add README.md docs/ || true
          git diff --cached --quiet || git commit -m "docs: auto-update [skip ci]"
          git push
`;
  fs.writeFileSync(path.join(workflowDir, 'autodoc.yml'), workflow, 'utf8');
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function ensureGitignore(projectPath) {
  const gitignorePath = path.join(projectPath, '.gitignore');
  const content = fs.existsSync(gitignorePath) ? fs.readFileSync(gitignorePath, 'utf8') : '';
  if (!content.includes('.env')) {
    fs.appendFileSync(gitignorePath, '\n.env\n');
    console.log(chalk.gray('  Added .env to .gitignore'));
  }
}

async function confirmOverwrite(configPath) {
  const rl2 = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => {
    rl2.question(chalk.yellow(`  .autodoc.config.js already exists. Overwrite? (y/n) `), ans => {
      rl2.close();
      resolve(/^y/i.test(ans.trim()));
    });
  });
}
