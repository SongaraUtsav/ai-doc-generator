import { ClaudeProvider, PROVIDER_META as CLAUDE_META } from './claude.js';
import { OpenAIProvider, PROVIDER_META as OPENAI_META } from './openai.js';
import { GeminiProvider, PROVIDER_META as GEMINI_META } from './gemini.js';
import { OllamaProvider, PROVIDER_META as OLLAMA_META } from './ollama.js';

const PROVIDER_CONFIG = {
  claude: CLAUDE_META,
  openai: OPENAI_META,
  gemini: GEMINI_META,
  ollama: OLLAMA_META,
};

const VALID_PROVIDERS = Object.keys(PROVIDER_CONFIG);

/**
 * Creates an LLM provider instance based on configuration.
 * @param {Object} config - Provider configuration object
 * @returns {Provider} Provider instance
 * @throws {Error} If provider name is invalid or API key is missing
 */
export function createProvider(config) {
  const providerName = config.provider;
  if (!VALID_PROVIDERS.includes(providerName)) {
    throw new Error(`Unknown provider: "${providerName}". Valid: ${VALID_PROVIDERS.join(', ')}`);
  }

  const cfg = PROVIDER_CONFIG[providerName];
  const providerCfg = config.providers[providerName];

  switch (providerName) {
    case 'claude':
      return new ClaudeProvider(providerCfg, cfg);
    case 'openai':
      return new OpenAIProvider(providerCfg, cfg);
    case 'gemini':
      return new GeminiProvider(providerCfg, cfg);
    case 'ollama':
      return new OllamaProvider(providerCfg, cfg);
  }
}