/**
 * Claude yardımcısı.
 * ANTHROPIC_API_KEY varsa gerçek Claude çağrısı yapar.
 * Yoksa şablon Türkçe cevap döner.
 */

import Anthropic from '@anthropic-ai/sdk';

const AI_MODEL = process.env.AI_MODEL || 'claude-sonnet-4-6';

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
  /** Kullanıcı mesajı */
  userMessage: string;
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

/** Claude ile cevap üret */
export async function generateReply(opts: ClaudeOptions): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (!apiKey) {
    // Mock cevap
    const contextSummary = opts.contextChunks?.length
      ? `Bilgi tabanında şu konular bulundu: ${opts.contextChunks.slice(0, 2).join(' | ').slice(0, 100)}...`
      : 'Bilgi tabanında ilgili kayıt bulunamadı.';
    return `Merhaba! ${opts.agentName || 'AI Asistan'} olarak mesajınızı aldım. ${contextSummary} [Mock mod — gerçek API key ekleyin]`;
  }

  try {
    const client = new Anthropic({ apiKey });
    const response = await client.messages.create({
      model: AI_MODEL,
      max_tokens: 512,
      system: buildSystemPrompt(opts),
      messages: [{ role: 'user', content: opts.userMessage }],
    });

    const block = response.content[0];
    if (block.type === 'text') return block.text;
    return 'Cevap üretilemedi.';
  } catch (err) {
    console.error('[claude] API hatası:', err);
    return 'Şu an teknik bir sorun yaşıyoruz, lütfen daha sonra tekrar deneyin.';
  }
}
