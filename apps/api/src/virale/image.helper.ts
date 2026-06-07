/**
 * Görsel üretim yardımcısı — provider-agnostic.
 * Şu an OpenAI gpt-image-1 destekli. Gemini/Flux eklemek için yeni provider yaz.
 * Mock yok — key yoksa veya üretim başarısızsa hata fırlatır.
 */

export type AspectRatio = '1:1' | '4:5' | '9:16' | '16:9';
export type ImageQuality = 'low' | 'medium' | 'high';

export interface ImageGenInput {
  prompt: string;
  count: number; // 1-8
  aspectRatio: AspectRatio;
  quality: ImageQuality;
}

export interface ImageProvider {
  readonly name: string;
  readonly model: string;
  /** N adet görsel üret, PNG buffer dizisi döndür */
  generate(input: ImageGenInput): Promise<Buffer[]>;
}

// ─── OpenAI gpt-image-1 ───

const OPENAI_SIZE: Record<AspectRatio, string> = {
  '1:1': '1024x1024',
  '4:5': '1024x1536', // portre (en yakın desteklenen)
  '9:16': '1024x1536', // portre
  '16:9': '1536x1024', // manzara
};

class OpenAIImageProvider implements ImageProvider {
  readonly name = 'openai';
  readonly model = 'gpt-image-1';
  private readonly apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async generate(input: ImageGenInput): Promise<Buffer[]> {
    const size = OPENAI_SIZE[input.aspectRatio] ?? '1024x1024';
    const res = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        prompt: input.prompt,
        n: Math.max(1, Math.min(input.count, 8)),
        size,
        quality: input.quality,
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`OpenAI görsel API hatası (${res.status}): ${text.slice(0, 300)}`);
    }

    const json = (await res.json()) as { data?: Array<{ b64_json?: string; url?: string }> };
    const items = json.data ?? [];
    if (!items.length) throw new Error('OpenAI görsel döndürmedi.');

    const buffers: Buffer[] = [];
    for (const item of items) {
      if (item.b64_json) {
        buffers.push(Buffer.from(item.b64_json, 'base64'));
      } else if (item.url) {
        const imgRes = await fetch(item.url);
        buffers.push(Buffer.from(await imgRes.arrayBuffer()));
      }
    }
    if (!buffers.length) throw new Error('OpenAI görsel verisi çözülemedi.');
    return buffers;
  }
}

/** Env'e göre aktif provider'ı döndür. Key yoksa hata. */
export function getImageProvider(): ImageProvider {
  const provider = (process.env.IMAGE_PROVIDER || 'openai').toLowerCase();
  if (provider === 'openai') {
    const key = process.env.OPENAI_API_KEY;
    if (!key) {
      throw new Error(
        'OPENAI_API_KEY tanımlı değil — gerçek görsel üretilemez. apps/api/.env içine ekleyin.',
      );
    }
    return new OpenAIImageProvider(key);
  }
  throw new Error(`Desteklenmeyen görsel sağlayıcı: ${provider}`);
}
