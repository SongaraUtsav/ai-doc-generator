import path from 'path';
import { PROVIDER_META, VALID_PROVIDERS, DEFAULT_CONFIG, PROJECT_TYPES } from './src/config/constants.js';

function deepMerge(base, override) {
  const result = { ...base };
  for (const key of Object.keys(override || {})) {
    if (override[key] && typeof override[key] === 'object' && !Array.isArray(override[key])) {
      result[key] = deepMerge(base[key], override[key]);
    } else {
      result[key] = override[key];
    }
  }
  return result;
}

export async function loadConfig(projectPath, cliOptions = {}) {
  let config = structuredClone(DEFAULT_CONFIG);
  config.providers = {};

  for (const name of VALID_PROVIDERS) {
    config.providers[name] = {
      model: PROVIDER_META[name].defaultModel,
      ...(PROVIDER_META[name].defaultBaseUrl && { baseUrl: PROVIDER_META[name].defaultBaseUrl }),
    };
  }

  await loadProjectConfig(projectPath, cliOptions, config);
  applyCliOptions(config, cliOptions);

  const providerMeta = PROVIDER_META[config.provider];
  if (providerMeta?.requiresKey && !config.providers[config.provider]?.apiKey) {
    throw new Error(
      `No API key for provider "${config.provider}".\n` +
      `Set ${providerMeta.envVar} or pass --key <apiKey>.`
    );
  }

  config.model = config.providers[config.provider]?.model;
  config.apiKey = config.providers[config.provider]?.apiKey;
  config.ollamaUrl = config.providers.ollama?.baseUrl;

  return config;
}

async function loadProjectConfig(projectPath, cliOptions, config) {
  const configCandidates = [
    cliOptions.config,
    `${projectPath}/.autodoc.config.js`,
    `${projectPath}/autodoc.config.js`,
  ].filter(Boolean);

  let pathToFileURL;
  try {
    const url = await import('url');
    pathToFileURL = url.pathToFileURL;
  } catch {
    return;
  }

  for (const candidate of configCandidates) {
    try {
      const { default: fileConfig } = await import(pathToFileURL(candidate).href);
      config = deepMerge(config, fileConfig);
      break;
    } catch (err) {
      if (err.code === 'ERR_PACKAGE_PATH_NOT_FOUND' || err.code === 'ENOENT') continue;
      console.error(`Error loading config ${candidate}: ${err.message}`);
    }
  }
}

function applyCliOptions(config, cliOptions) {
  if (cliOptions.provider) {
    if (!VALID_PROVIDERS.includes(cliOptions.provider)) {
      throw new Error(`Unknown provider: "${cliOptions.provider}". Valid: ${VALID_PROVIDERS.join(', ')}`);
    }
    config.provider = cliOptions.provider;
  }
  if (cliOptions.type) config.projectType = cliOptions.type;
  if (cliOptions.diff) config.diff = true;
  if (cliOptions.base) config.diffBase = cliOptions.base;
  if (cliOptions.dryRun) config.dryRun = true;
  if (cliOptions.verbose) config.verbose = true;
  if (cliOptions.inline === false) config.output.inlineComments = false;

  if (cliOptions.output) {
    config.output.apiDocs = path.join(cliOptions.output, 'api.md');
  }
  if (cliOptions.readme) config.output.readme = cliOptions.readme;

  const providerMeta = PROVIDER_META[config.provider];
  const providerCfg = config.providers[config.provider];

  if (cliOptions.key) {
    providerCfg.apiKey = cliOptions.key;
  } else if (providerMeta?.envVar && process.env[providerMeta.envVar]) {
    providerCfg.apiKey = process.env[providerMeta.envVar];
  }

  if (cliOptions.ollamaUrl) config.providers.ollama.baseUrl = cliOptions.ollamaUrl;
  if (cliOptions.model) providerCfg.model = cliOptions.model;
}