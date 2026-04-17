import { Provider } from './base.js';

/**
 * Provider configuration metadata.
 */
export const PROVIDER_META = {
  name: 'claude',
  envVar: 'ANTHROPIC_API_KEY',
  defaultModel: 'claude-sonnet-4-20250514',
  requiresKey: true,
};

/**
 * Anthropic Claude provider implementation.
 */
export class ClaudeProvider extends Provider {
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
   * Sends a completion request to Claude.
   * @param {string} system - System prompt
   * @param {string} user - User message
   * @returns {Promise<string>} Completion response text
   */
  async complete(system, user) {
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    const client = new Anthropic({ apiKey: this.apiKey });
    const msg = await client.messages.create({
      model: this.model,
      max_tokens: 4096,
      system,
      messages: [{ role: 'user', content: user }],
    });
    return msg.content[0].text;
  }
}