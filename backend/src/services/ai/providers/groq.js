import { AIError, classifyError } from '../types.js';

const REQUEST_TIMEOUT_MS = 30000; // 30 seconds

export class GroqProvider {
  name = 'groq';

  constructor(apiKey, model = 'qwen/qwen3.8-27b') {
    this.apiKey = apiKey;
    this.model = model;
  }

  isAvailable() {
    return Boolean(this.apiKey);
  }

  async generateText(prompt) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.7,
          max_tokens: 8192,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw classifyError(response.status, errText, this.name);
      }

      const data = await response.json();
      const text = data.choices[0]?.message?.content;
      if (typeof text !== 'string') {
        throw new AIError(`${this.name} returned an empty response`, 'INVALID_RESPONSE', this.name, true);
      }
      return text;
    } catch (err) {
      if (err instanceof AIError) throw err;
      if (err instanceof Error && err.name === 'AbortError') {
        throw new AIError(`${this.name} request timed out after ${REQUEST_TIMEOUT_MS}ms`, 'TIMEOUT', this.name, true);
      }
      const msg = err instanceof Error ? err.message : String(err);
      throw new AIError(`${this.name} network error: ${msg}`, 'PROVIDER_ERROR', this.name, true);
    } finally {
      clearTimeout(timeout);
    }
  }

  async generateStructured(_prompt) {
    const text = await this.generateText(_prompt);
    return this.parseJSON(text);
  }

  parseJSON(text) {
    const jsonMatch = text.match(/```json\n?([\s\S]*?)\n?```/);
    const raw = jsonMatch?.[1] ?? text;
    try {
      return JSON.parse(raw.trim());
    } catch {
      throw new AIError(`${this.name} response was not valid JSON`, 'INVALID_RESPONSE', this.name, true);
    }
  }
}
