import path from 'path';
import fs from 'fs';
import { pathToFileURL } from 'url';

const DEFAULTS = {
  provider: 'claude',
  projectType: 'auto',
  providers: {
    claude:  { model: 'claude-sonnet-4-20250514' },
    openai:  { model: 'gpt-4o' },
    gemini:  { model: 'gemini-1.5-pro' },
    ollama:  { baseUrl: 'http://localhost:11434', model: 'codellama' },
  },
  include: [
    'src/**/*.ts', 'src/**/*.tsx', 'src/**/*.js', 'src/**/*.jsx',
    '**/*.py', '**/*.cs',
  ],
  exclude: [
    'node_modules/**', 'dist/**', 'build/**', '.git/**',
    '**/*.test.*', '**/*.spec.*', '**/__tests__/**', 'coverage/**',
  ],
  output: {
    readme:         'README.md',
    apiDocs:        'docs/api.md',
    inlineComments: true,
  },
  diff:     false,
  diffBase: 'main',
};

export async function loadConfig(projectPath, cliOptions = {}) {
  // 1. Start with defaults
  let config = structuredClone(DEFAULTS);

  // 2. Load project-level config file if present
  const configCandidates = [
    cliOptions.config,
    path.join(projectPath, '.autodoc.config.js'),
    path.join(projectPath, 'autodoc.config.js'),
  ].filter(Boolean);

  for (const candidate of configCandidates) {
    if (fs.existsSync(candidate)) {
      const fileConfig = (await import(pathToFileURL(path.resolve(candidate)).href)).default;
      config = deepMerge(config, fileConfig);
      break;
    }
  }

  // 3. CLI flags override everything
  if (cliOptions.provider)   config.provider   = cliOptions.provider;
  if (cliOptions.type)       config.projectType = cliOptions.type;
  if (cliOptions.diff)       config.diff        = true;
  if (cliOptions.base)       config.diffBase    = cliOptions.base;
  if (cliOptions.dryRun)     config.dryRun      = true;
  if (cliOptions.verbose)    config.verbose     = true;
  if (cliOptions.inline === false) config.output.inlineComments = false;

  if (cliOptions.output) {
    config.output.apiDocs = path.join(cliOptions.output, 'api.md');
  }
  if (cliOptions.readme) config.output.readme = cliOptions.readme;

  // 4. Resolve API keys: CLI --key > env var > config file key
  const providerCfg = config.providers[config.provider];
  const envMap = {
    claude: 'ANTHROPIC_API_KEY',
    openai: 'OPENAI_API_KEY',
    gemini: 'GEMINI_API_KEY',
  };
  if (cliOptions.key) {
    providerCfg.apiKey = cliOptions.key;
  } else if (envMap[config.provider] && process.env[envMap[config.provider]]) {
    providerCfg.apiKey = process.env[envMap[config.provider]];
  }

  if (cliOptions.ollamaUrl) config.providers.ollama.baseUrl = cliOptions.ollamaUrl;
  if (cliOptions.model)     providerCfg.model = cliOptions.model;

  // Expose flat fields for convenience
  config.model       = providerCfg.model;
  config.apiKey      = providerCfg.apiKey;
  config.ollamaUrl   = config.providers.ollama?.baseUrl;

  // Validate
  if (config.provider !== 'ollama' && !config.apiKey) {
    throw new Error(
      `No API key for provider "${config.provider}".\n` +
      `Set ${envMap[config.provider]} or pass --key <apiKey>.`
    );
  }

  return config;
}

function deepMerge(base, override) {
  const result = { ...base };
  for (const key of Object.keys(override)) {
    if (override[key] && typeof override[key] === 'object' && !Array.isArray(override[key])) {
      result[key] = deepMerge(base[key] ?? {}, override[key]);
    } else {
      result[key] = override[key];
    }
  }
  return result;
}
