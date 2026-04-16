// ─── Provider factory ─────────────────────────────────────────────────────────

export function createProvider(config) {
  const providerCfg = config.providers[config.provider];
  switch (config.provider) {
    case 'claude':  return new ClaudeProvider(providerCfg);
    case 'openai':  return new OpenAIProvider(providerCfg);
    case 'gemini':  return new GeminiProvider(providerCfg);
    case 'ollama':  return new OllamaProvider(providerCfg);
    default: throw new Error(`Unknown provider: "${config.provider}". Valid: claude, openai, gemini, ollama`);
  }
}

// ─── Claude ───────────────────────────────────────────────────────────────────
class ClaudeProvider {
  constructor({ apiKey, model }) {
    if (!apiKey) throw new Error('Claude requires ANTHROPIC_API_KEY');
    this.apiKey = apiKey;
    this.model  = model ?? 'claude-sonnet-4-20250514';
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
    return msg.content[0].text;
  }
}

// ─── OpenAI ───────────────────────────────────────────────────────────────────
class OpenAIProvider {
  constructor({ apiKey, model }) {
    if (!apiKey) throw new Error('OpenAI requires OPENAI_API_KEY');
    this.apiKey = apiKey;
    this.model  = model ?? 'gpt-4o';
  }

  async complete(system, user) {
    const { default: OpenAI } = await import('openai');
    const client = new OpenAI({ apiKey: this.apiKey });
    const res = await client.chat.completions.create({
      model: this.model,
      messages: [
        { role: 'system', content: system },
        { role: 'user',   content: user },
      ],
    });
    return res.choices[0].message.content;
  }
}

// ─── Gemini ───────────────────────────────────────────────────────────────────
class GeminiProvider {
  constructor({ apiKey, model }) {
    if (!apiKey) throw new Error('Gemini requires GEMINI_API_KEY');
    this.apiKey = apiKey;
    this.model  = model ?? 'gemini-1.5-pro';
  }

  async complete(system, user) {
    const { GoogleGenerativeAI } = await import('@google/generative-ai');
    const genAI = new GoogleGenerativeAI(this.apiKey);
    const model = genAI.getGenerativeModel({ model: this.model });
    const result = await model.generateContent(`${system}\n\n${user}`);
    return result.response.text();
  }
}

// ─── Ollama (fully offline) ───────────────────────────────────────────────────
class OllamaProvider {
  constructor({ baseUrl, model }) {
    this.baseUrl = baseUrl ?? 'http://localhost:11434';
    this.model   = model   ?? 'codellama';
  }

  async complete(system, user) {
    let res;
    try {
      res = await fetch(`${this.baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.model,
          stream: false,
          messages: [
            { role: 'system', content: system },
            { role: 'user',   content: user },
          ],
        }),
      });
    } catch (err) {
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
