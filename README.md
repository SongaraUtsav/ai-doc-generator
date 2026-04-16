# autodoc-ai

> AI-powered documentation generator for any local project — TypeScript, React, React Native, Python, .NET, Node.js.

[![npm version](https://img.shields.io/npm/v/autodoc-ai)](https://www.npmjs.com/package/autodoc-ai)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18-green)](https://nodejs.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

## Features

- Pass **any local project path** — works across all your repos with zero setup
- **4 AI providers**: Claude, OpenAI, Gemini, Ollama (fully offline for private code)
- **Auto-detects** project type from `package.json`, file extensions, `.csproj`
- **Diff mode** — only regenerates docs for files changed since last commit
- Injects **inline JSDoc / docstrings** back into source files
- Outputs `README.md` + `docs/api.md`
- Interactive `configure` wizard + `doctor` environment checker

---

## Install

```bash
npm install -g autodoc-ai

# Or run without installing
npx autodoc-ai generate ./my-project
```

---

## Quick start

```bash
# 1. Interactive setup — picks provider, model, output paths, creates CI workflow
autodoc configure ./my-project

# 2. Verify your environment
autodoc doctor ./my-project

# 3. Generate docs
autodoc generate ./my-project
```

Or use CLI flags directly:

```bash
# Claude
export ANTHROPIC_API_KEY=sk-ant-...
autodoc generate ./my-project

# OpenAI
export OPENAI_API_KEY=sk-...
autodoc generate ./my-project --provider openai

# Ollama — fully offline, no API key needed
autodoc generate ./my-project --provider ollama --model codellama

# Incremental — only process changed files
autodoc generate ./my-project --diff

# Preview without writing files
autodoc generate ./my-project --dry-run --verbose
```

---

## All commands

| Command | Alias | Description |
|---------|-------|-------------|
| `autodoc generate [path]` | `gen` | Generate or update docs |
| `autodoc configure [path]` | `config` | Interactive setup wizard |
| `autodoc init [path]` | | Scaffold config file (non-interactive) |
| `autodoc doctor [path]` | | Check Node, git, API keys, Ollama, Python |
| `autodoc providers` | | List providers and env var status |

---

## `generate` options

```
autodoc generate [path] [options]

  -p, --provider <n>      claude | openai | gemini | ollama  (default: claude)
  -m, --model <n>         Override model
  -k, --key <apiKey>      API key (overrides env var)
  -t, --type <type>       auto | typescript | react | react-native | python | dotnet
  -o, --output <dir>      Docs output directory  (default: docs/)
      --readme <file>     README path  (default: README.md)
      --no-inline         Skip injecting inline comments
      --diff              Incremental — changed files only
      --base <branch>     Base branch for diff  (default: main)
      --ollama-url <url>  Ollama URL  (default: http://localhost:11434)
      --config <file>     Custom config file path
      --dry-run           Preview without writing files
      --verbose           Detailed logs
```

---

## Per-project config

```js
// .autodoc.config.js  (generate with: autodoc configure ./my-project)
export default {
  provider: 'ollama',
  projectType: 'react',
  providers: {
    claude: { model: 'claude-sonnet-4-20250514' },
    openai: { model: 'gpt-4o' },
    gemini: { model: 'gemini-1.5-pro' },
    ollama: { baseUrl: 'http://localhost:11434', model: 'codellama' },
  },
  include: ['src/**/*.tsx', 'src/**/*.ts'],
  exclude: ['**/*.test.*', 'node_modules/**'],
  output: { readme: 'README.md', apiDocs: 'docs/api.md', inlineComments: true },
  diff: false,
  diffBase: 'main',
};
```

CLI flags always override config file values.

---

## Env vars

| Provider | Variable            |
|----------|---------------------|
| Claude   | `ANTHROPIC_API_KEY` |
| OpenAI   | `OPENAI_API_KEY`    |
| Gemini   | `GEMINI_API_KEY`    |
| Ollama   | *(none)*            |

---

## GitHub Actions

`autodoc configure` can generate this automatically. Manual version:

```yaml
name: Auto-update docs
on:
  push:
    branches: [main]
  pull_request:
jobs:
  autodoc:
    runs-on: ubuntu-latest
    permissions:
      contents: write
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: npm install -g autodoc-ai
      - env:
          ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
        run: autodoc generate . --diff
      - run: |
          git config user.name "AutoDoc Bot"
          git config user.email "bot@autodoc"
          git add README.md docs/ || true
          git diff --cached --quiet || git commit -m "docs: auto-update [skip ci]"
          git push
```

---

## Supported project types

| Type | Auto-detected via | Parses |
|------|-------------------|--------|
| `typescript` | `package.json` (no react) | `.ts`, `.js` exported functions, classes, interfaces |
| `react` | `react` in deps | `.tsx`, `.jsx` + component detection |
| `react-native` | `react-native` in deps | `.tsx`, `.jsx` + RN component names |
| `python` | `*.py` present | functions, classes, async, docstrings |
| `dotnet` | `*.csproj` present | C# public methods, XML doc comments |
| `auto` | *(default)* | Tries all strategies above |

---

## Publishing to npm

See [PUBLISHING.md](PUBLISHING.md) for full instructions, including the GitHub Actions release workflow.
