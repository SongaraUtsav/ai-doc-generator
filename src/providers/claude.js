import { Provider } from './base.js';
import { PROVIDER_META } from '../config/constants.js';

export class ClaudeProvider extends Provider {
  constructor(cfg) {
    super(cfg, PROVIDER_META.claude);
    this.validateApiKey(cfg.apiKey);
    this.apiKey = cfg.apiKey;
    this.model = cfg.model ?? PROVIDER_META.claude.defaultModel;
  }

  async complete(system, user) {
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    const client = new Anthropic({ apiKey: this.apiKey });
    const msg = await client.messages.create({
      model: this.model,
      max_tokens: 4096,
      system,
      messages: [{ role: 'user', content: user }],
    });

    if (!msg?.content?.length) {
      return '';
    }
    const textBlock = msg.content.find(b => b.type === 'text' && b.text);
    return textBlock?.text || msg.content[0]?.text || '';
  }
}