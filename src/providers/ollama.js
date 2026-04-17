import { Provider } from './base.js';
import { PROVIDER_META } from '../config/constants.js';

const DEFAULT_TIMEOUT = 60000;

export class OllamaProvider extends Provider {
  constructor(cfg) {
    super(cfg, PROVIDER_META.ollama);
    this.baseUrl = cfg.baseUrl ?? PROVIDER_META.ollama.defaultBaseUrl;
    this.model = cfg.model ?? PROVIDER_META.ollama.defaultModel;
    this.timeout = cfg.timeout ?? DEFAULT_TIMEOUT;
  }

  async complete(system, user) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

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
        signal: controller.signal,
      });
    } catch (err) {
      clearTimeout(timeoutId);
      if (err.name === 'AbortError') {
        throw new Error(`Ollama request timed out after ${this.timeout}ms`, { cause: err });
      }
      throw new Error(
        `Cannot reach Ollama at ${this.baseUrl}.\nMake sure Ollama is running: https://ollama.ai`,
        { cause: err }
      );
    }
    clearTimeout(timeoutId);

    if (!res.ok) throw new Error(`Ollama responded ${res.status}: ${await res.text()}`);
    const data = await res.json();
    return data.message?.content ?? '';
  }
}