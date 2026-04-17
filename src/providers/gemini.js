import { Provider } from './base.js';
import { PROVIDER_META } from '../config/constants.js';

export class GeminiProvider extends Provider {
  constructor(cfg) {
    super(cfg, PROVIDER_META.gemini);
    this.validateApiKey(cfg.apiKey);
    this.apiKey = cfg.apiKey;
    this.model = cfg.model ?? PROVIDER_META.gemini.defaultModel;
  }

  async complete(system, user) {
    const { GoogleGenerativeAI } = await import('@google/generative-ai');
    const genAI = new GoogleGenerativeAI(this.apiKey);
    const model = genAI.getGenerativeModel({
      model: this.model,
      systemInstruction: {
        role: 'system',
        parts: [{ text: system }],
      },
    });
    const result = await model.generateContent(user);
    return result.response.text();
  }
}