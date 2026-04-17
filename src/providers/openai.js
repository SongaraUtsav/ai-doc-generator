import { Provider } from './base.js';

/**
 * Provider configuration metadata.
 */
export const PROVIDER_META = {
  name: 'openai',
  envVar: 'OPENAI_API_KEY',
  defaultModel: 'gpt-4o',
  requiresKey: true,
};

/**
 * OpenAI provider implementation.
 */
export class OpenAIProvider extends Provider {
  /**
   * @param {Object} cfg - Provider configuration with apiKey and model
   * @param {Object} meta - Provider metadata
   */
  constructor(cfg, meta = PROVIDER_META) {
    super(cfg, meta);
    this.validateApiKey(cfg.apiKey);
    this.apiKey = cfg.apiKey;
    this.model = cfg.model ?? meta.defaultModel;
  }

  /**
   * Sends a completion request to OpenAI.
   * @param {string} system - System prompt
   * @param {string} user - User message
   * @returns {Promise<string>} Completion response text
   */
  async complete(system, user) {
    const { default: OpenAI } = await import('openai');
    const client = new OpenAI({ apiKey: this.apiKey });
    const res = await client.chat.completions.create({
      model: this.model,
      messages: this.formatMessages(system, user),
    });
    return res.choices[0].message.content;
  }
}