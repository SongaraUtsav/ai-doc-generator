/**
 * Base provider class with common functionality.
 */
export class Provider {
  /**
   * @param {Object} cfg - Provider-specific configuration
   * @param {Object} meta - Provider metadata from PROVIDER_CONFIG
   */
  constructor(cfg, meta) {
    this.cfg = cfg;
    this.meta = meta;
  }

  /**
   * Validates that required API key is present.
   * @param {string} apiKey - The API key to validate
   * @throws {Error} If API key is missing
   */
  validateApiKey(apiKey) {
    if (this.meta.requiresKey && !apiKey) {
      throw new Error(`${this.meta.name} requires ${this.meta.envVar}`);
    }
  }

  /**
   * Formats messages for the LLM API.
   * @param {string} system - System prompt
   * @param {string} user - User message
   * @returns {Array} Formatted messages array
   */
  formatMessages(system, user) {
    return [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ];
  }
}