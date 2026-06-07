/**
 * Claude yardımcısı.
 * Gerçek Claude çağrısı yapar — mock/fake cevap YOK.
 * Key yoksa veya 3 denemede başarısız olursa hata fırlatır.
 * Çok turlu sohbeti (history) destekler.
 */

import Anthropic from '@anthropic-ai/sdk';

const AI_MODEL = process.env.AI_MODEL || 'claude-sonnet-4-6';

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface ClaudeOptions {
  /** AI agent'ın adı */
  agentName?: string;
  /** AI agent'ın rolü */
  role?: string;
  /** Ses tonu */
  tone?: string;
  /** Ek talimatlar */
  instructions?: string;
  /** Dil kodu */
  language?: string;
  /** RAG'dan gelen bağlam metinleri */
  contextChunks?: string[];
  /** Önceki sohbet geçmişi (çok turlu hafıza) */
  history?: ChatTurn[];
  /** Kullanıcı mesajı */
  userMessage: string;
  /** Maksimum çıktı token'ı (DM için kısa, sohbet için uzun) */
  maxTokens?: number;
}

function buildSystemPrompt(opts: ClaudeOptions): string {
  const lang = opts.language || 'tr';
  const name = opts.agentName || 'AI Asistan';
  const role = opts.role || 'müşteri hizmetleri temsilcisi';
  const tone = opts.tone || 'profesyonel ve yardımsever';

  let system = `Sen ${name} adlı bir Instagram DM asistanısın.\n`;
  system += `Rolün: ${role}.\n`;
  system += `Ses tonu: ${tone}.\n`;
  if (opts.instructions) system += `Özel talimatlar: ${opts.instructions}\n`;
  system += `Her zaman ${lang === 'tr' ? 'Türkçe' : lang} cevap ver.\n`;
  system += 'Kısa, doğal ve samimi cevaplar ver. Uzun paragraflar yazma.\n';

  if (opts.contextChunks && opts.contextChunks.length > 0) {
    system += '\n--- Bilgi Tabanından İlgili Bilgiler ---\n';
    system += opts.contextChunks.join('\n\n');
    system += '\n--- Bilgi Tabanı Sonu ---\n';
    system += 'Yukarıdaki bilgileri kullanarak soruya cevap ver. Bilgi tabanında yoksa dürüstçe belirt.\n';
  }

  return system;
}

/** Claude ile cevap üret — gerçek, retry'lı, mock yok */
export async function generateReply(opts: ClaudeOptions): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error('ANTHROPIC_API_KEY tanımlı değil — AI cevabı üretilemez.');
  }

  const client = new Anthropic({ apiKey });
  const messages: ChatTurn[] = [
    ...(opts.history ?? []),
    { role: 'user', content: opts.userMessage },
  ];

  let lastErr: unknown = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await client.messages.create({
        model: AI_MODEL,
        max_tokens: opts.maxTokens ?? 512,
        system: buildSystemPrompt(opts),
        messages,
      });
      const block = response.content[0];
      if (block?.type === 'text' && block.text.trim()) return block.text;
      lastErr = new Error('boş cevap');
    } catch (err) {
      lastErr = err;
      console.error(`[claude] API hatası (deneme ${attempt}):`, err);
      await new Promise((r) => setTimeout(r, 400 * attempt));
    }
  }
  throw new Error(`Claude cevabı 3 denemede üretilemedi: ${String(lastErr)}`);
}
