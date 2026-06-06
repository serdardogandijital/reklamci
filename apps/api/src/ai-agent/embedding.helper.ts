/**
 * Embedding yardımcısı.
 * OPENAI_API_KEY varsa text-embedding-3-small kullanır (1536 dim).
 * Yoksa metinden deterministik hash-tabanlı 1536-float vektör üretir.
 */

import OpenAI from 'openai';

const VECTOR_DIM = 1536;

/** Basit deterministik hash — seed olarak kullanılır */
function hashCode(str: string): number {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h) ^ str.charCodeAt(i);
    h = h >>> 0; // unsigned 32-bit
  }
  return h;
}

/** Deterministik mock vektör üretir (normalize edilmiş) */
export function mockEmbedding(text: string): number[] {
  const seed = hashCode(text);
  const vec: number[] = [];
  let s = seed;
  for (let i = 0; i < VECTOR_DIM; i++) {
    // LCG parametreleri
    s = ((s * 1664525) + 1013904223) >>> 0;
    vec.push((s / 0xffffffff) * 2 - 1);
  }
  // L2 normalize
  const norm = Math.sqrt(vec.reduce((a, v) => a + v * v, 0));
  return vec.map(v => v / (norm || 1));
}

/** OpenAI embedding veya mock */
export async function generateEmbedding(text: string): Promise<number[]> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return mockEmbedding(text);
  }
  try {
    const client = new OpenAI({ apiKey });
    const res = await client.embeddings.create({
      model: 'text-embedding-3-small',
      input: text,
    });
    return res.data[0].embedding;
  } catch (err) {
    console.warn('[embedding] OpenAI embedding hatası, mock kullanılıyor:', err);
    return mockEmbedding(text);
  }
}

/** Metni ~500 karakterlik chunk'lara böl (kelime sınırında) */
export function chunkText(text: string, maxLen = 500): string[] {
  const words = text.split(/\s+/);
  const chunks: string[] = [];
  let current = '';

  for (const word of words) {
    if ((current + ' ' + word).length > maxLen && current.length > 0) {
      chunks.push(current.trim());
      current = word;
    } else {
      current = current ? current + ' ' + word : word;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks.filter(c => c.length > 0);
}

/** Vektörü pgvector literal formatına çevir */
export function vectorToSql(embedding: number[]): string {
  return '[' + embedding.join(',') + ']';
}
