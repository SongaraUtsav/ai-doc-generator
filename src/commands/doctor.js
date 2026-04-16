import path from 'path';
import fs from 'fs';
import { execSync } from 'child_process';
import chalk from 'chalk';

export async function runDoctor(projectPath) {
  console.log(chalk.bold.cyan('\n  AutoDoc AI — environment check\n'));

  const checks = [];
  let allPassed = true;

  // ── Node version ───────────────────────────────────────────────────────
  const nodeVer = process.version;
  const nodeMajor = parseInt(nodeVer.slice(1));
  checks.push({
    label: `Node.js version (${nodeVer})`,
    pass:  nodeMajor >= 18,
    fix:   'Install Node.js 18+ from https://nodejs.org',
  });

  // ── git available ──────────────────────────────────────────────────────
  let gitOk = false, gitVer = '';
  try { gitVer = execSync('git --version').toString().trim(); gitOk = true; } catch {}
  checks.push({
    label: `git ${gitVer}`,
    pass:  gitOk,
    fix:   'Install git from https://git-scm.com',
  });

  // ── project path is a git repo ─────────────────────────────────────────
  let isGitRepo = false;
  try {
    execSync('git rev-parse --git-dir', { cwd: projectPath, stdio: 'pipe' });
    isGitRepo = true;
  } catch {}
  checks.push({
    label: `${projectPath} is a git repository`,
    pass:  isGitRepo,
    fix:   `Run: git init ${projectPath}  (required for --diff mode)`,
    warn:  true,   // warning, not fatal
  });

  // ── .autodoc.config.js present ────────────────────────────────────────
  const configPath = path.join(projectPath, '.autodoc.config.js');
  const hasConfig  = fs.existsSync(configPath);
  checks.push({
    label: `.autodoc.config.js found at ${configPath}`,
    pass:  hasConfig,
    fix:   `Run: autodoc configure ${projectPath}`,
    warn:  true,
  });

  // ── provider API keys ─────────────────────────────────────────────────
  const providers = [
    { name: 'Claude',  env: 'ANTHROPIC_API_KEY' },
    { name: 'OpenAI',  env: 'OPENAI_API_KEY' },
    { name: 'Gemini',  env: 'GEMINI_API_KEY' },
  ];

  let anyKeyFound = false;
  for (const p of providers) {
    const val = process.env[p.env];
    if (val) {
      anyKeyFound = true;
      checks.push({
        label: `${p.env} is set (${val.slice(0, 8)}…)`,
        pass:  true,
      });
    }
  }
  if (!anyKeyFound) {
    checks.push({
      label: 'No cloud provider API key found',
      pass:  false,
      fix:   'Set ANTHROPIC_API_KEY, OPENAI_API_KEY, or GEMINI_API_KEY — or use Ollama (no key needed)',
      warn:  true,
    });
  }

  // ── Ollama reachability (optional) ────────────────────────────────────
  let ollamaUp = false;
  try {
    const res = await fetch('http://localhost:11434/api/tags', { signal: AbortSignal.timeout(2000) });
    ollamaUp = res.ok;
  } catch {}
  checks.push({
    label: `Ollama running at http://localhost:11434 ${ollamaUp ? '' : '(not running)'}`,
    pass:  ollamaUp,
    fix:   'Start Ollama: https://ollama.ai — only needed if using --provider ollama',
    warn:  true,
  });

  // ── Python available (for Python projects) ────────────────────────────
  let pythonOk = false, pythonVer = '';
  try {
    pythonVer = execSync('python3 --version 2>&1').toString().trim();
    pythonOk  = true;
  } catch {}
  checks.push({
    label: `Python 3 (${pythonVer || 'not found'}) — needed for Python projects`,
    pass:  pythonOk,
    fix:   'Install Python 3 from https://python.org — only needed for Python project parsing',
    warn:  true,
  });

  // ── Print results ──────────────────────────────────────────────────────
  for (const c of checks) {
    if (c.pass) {
      console.log(chalk.green('  ✓ ') + chalk.white(c.label));
    } else if (c.warn) {
      console.log(chalk.yellow('  ⚠ ') + chalk.white(c.label));
      console.log(chalk.gray(`      Fix: ${c.fix}`));
    } else {
      console.log(chalk.red('  ✗ ') + chalk.white(c.label));
      console.log(chalk.gray(`      Fix: ${c.fix}`));
      allPassed = false;
    }
  }

  console.log('');
  if (allPassed) {
    console.log(chalk.bold.green('  All checks passed. Ready to run!\n'));
  } else {
    console.log(chalk.bold.red('  Some required checks failed. Fix the above issues before running.\n'));
    process.exit(1);
  }
}
