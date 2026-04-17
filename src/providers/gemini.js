import { Provider } from './base.js';

/**
 * Provider configuration metadata.
 */
export const PROVIDER_META = {
  name: 'gemini',
  envVar: 'GEMINI_API_KEY',
  defaultModel: 'gemini-1.5-pro',
  requiresKey: true,
};

/**
 * Google Gemini provider implementation.
 */
export class GeminiProvider extends Provider {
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
   * Sends a completion request to Gemini.
   * @param {string} system - System prompt
   * @param {string} user - User message
   * @returns {Promise<string>} Completion response text
   */
  async complete(system, user) {
    const { GoogleGenerativeAI } = await import('@google/generative-ai');
    const genAI = new GoogleGenerativeAI(this.apiKey);
    const model = genAI.getGenerativeModel({ model: this.model });
    const result = await model.generateContent(`${system}\n\n${user}`);
    return result.response.text();
  }
}