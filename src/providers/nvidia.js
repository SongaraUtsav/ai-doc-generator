import { Provider } from './base.js';
import { PROVIDER_META } from '../config/constants.js';

export class NvidiaProvider extends Provider {
  constructor(cfg) {
    super(cfg, PROVIDER_META.nvidia);
    this.validateApiKey(cfg.apiKey);
    this.apiKey = cfg.apiKey;
    this.model = cfg.model ?? PROVIDER_META.nvidia.defaultModel;
    this.baseUrl = cfg.baseUrl ?? PROVIDER_META.nvidia.defaultBaseUrl;
  }

  async complete(system, user) {
    const { default: OpenAI } = await import('openai');
    const client = new OpenAI({
      apiKey: this.apiKey,
      baseURL: this.baseUrl,
    });
    const res = await client.chat.completions.create({
      model: this.model,
      messages: this.formatMessages(system, user),
    });

    if (!res.choices?.length || !res.choices[0]?.message?.content) {
      return '';
    }
    return res.choices[0].message.content;
  }
}