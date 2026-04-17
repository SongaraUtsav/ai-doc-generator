import { Provider } from './base.js';

/**
 * Provider configuration metadata.
 */
export const PROVIDER_META = {
  name: 'ollama',
  envVar: null,
  defaultModel: 'codellama',
  requiresKey: false,
  defaultBaseUrl: 'http://localhost:11434',
};

/**
 * Ollama provider implementation (fully offline).
 */
export class OllamaProvider extends Provider {
  /**
   * @param {Object} cfg - Provider configuration with baseUrl and model
   * @param {Object} meta - Provider metadata
   */
  constructor(cfg, meta = PROVIDER_META) {
    super(cfg, meta);
    this.baseUrl = cfg.baseUrl ?? meta.defaultBaseUrl;
    this.model = cfg.model ?? meta.defaultModel;
  }

  /**
   * Sends a completion request to Ollama.
   * @param {string} system - System prompt
   * @param {string} user - user message
   * @returns {Promise<string>} Completion response text
   */
  async complete(system, user) {
    let res;
    try {
      res = await fetch(`${this.baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.model,
          stream: false,
          messages: this.formatMessages(system, user),
        }),
      });
    } catch {
      throw new Error(
        `Cannot reach Ollama at ${this.baseUrl}.\n` +
        'Make sure Ollama is running: https://ollama.ai'
      );
    }
    if (!res.ok) throw new Error(`Ollama responded ${res.status}: ${await res.text()}`);
    const data = await res.json();
    return data.message?.content ?? '';
  }
}