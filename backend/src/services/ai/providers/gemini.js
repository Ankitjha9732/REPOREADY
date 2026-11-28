import { AIError, classifyError } from '../types.js';

const REQUEST_TIMEOUT_MS = 30000; // 30 seconds

export class GeminiProvider {
  name = 'gemini';

  constructor(apiKey, model = 'gemini-3.6-flash') {
    this.apiKey = apiKey;
    this.model = model;
  }

  isAvailable() {
    return Boolean(this.apiKey);
  }

  async generateText(prompt) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.7, maxOutputTokens: 8192 },
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw classifyError(response.status, errText, this.name);
      }

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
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
