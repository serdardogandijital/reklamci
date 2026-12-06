/**
 * Keşif modülü için Claude çağrısı — JSON çıktı bekler. Mock yok.
 */

import Anthropic from '@anthropic-ai/sdk';

const MODEL = process.env.AI_MODEL || 'claude-sonnet-4-6';

function parseJson<T>(text: string): T {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('AI cevabında JSON yok');
  return JSON.parse(text.slice(start, end + 1)) as T;
}

export async function askJson<T>(system: string, user: string, maxTokens = 3000): Promise<T> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY tanımlı değil.');
  const client = new Anthropic({ apiKey });
  let lastErr: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await client.messages.create({
        model: MODEL,
        max_tokens: maxTokens,
        system: `${system}\nYalnız geçerli JSON döndür; açıklama, markdown veya kod bloğu yazma.`,
        messages: [{ role: 'user', content: user }],
      });
      const block = res.content.find((b) => b.type === 'text');
      if (block?.type === 'text') return parseJson<T>(block.text);
      lastErr = new Error('boş cevap');
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 500 * attempt));
    }
  }
  throw new Error(`AI analizi üretilemedi: ${lastErr instanceof Error ? lastErr.message : String(lastErr)}`);
}
