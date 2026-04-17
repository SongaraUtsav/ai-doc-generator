import { PROVIDER_META, VALID_PROVIDERS } from '../config/constants.js';
import { ClaudeProvider } from './claude.js';
import { OpenAIProvider } from './openai.js';
import { GeminiProvider } from './gemini.js';
import { NvidiaProvider } from './nvidia.js';
import { OllamaProvider } from './ollama.js';

const PROVIDER_REGISTRY = {
  claude: ClaudeProvider,
  openai: OpenAIProvider,
  gemini: GeminiProvider,
  nvidia: NvidiaProvider,
  ollama: OllamaProvider,
};

export function createProvider(config) {
  const providerName = config.provider;
  if (!VALID_PROVIDERS.includes(providerName)) {
    throw new Error(`Unknown provider: "${providerName}". Valid: ${VALID_PROVIDERS.join(', ')}`);
  }

  const ProviderClass = PROVIDER_REGISTRY[providerName];
  if (!ProviderClass) {
    throw new Error(`Provider "${providerName}" not registered`);
  }

  const providerCfg = config.providers?.[providerName] || {};
  return new ProviderClass(providerCfg);
}

export { PROVIDER_META, VALID_PROVIDERS } from '../config/constants.js';