import { askJson } from '../prospect/ai';
import { stripHtml } from './listing-score';

export interface ListingDraft {
  title: string;
  description: string;
  reasons: string[];
}

const SYSTEM = `Sen Trendyol'da satış artırmaya odaklı bir ilan editörüsün. Türkçe yazarsın.
Kurallar:
- Yalnız verilen bilgileri kullan; ölçü, malzeme, adet, sertifika, garanti gibi verilmemiş hiçbir özelliği UYDURMA.
- Başlık: 60-95 karakter (95'i ASLA aşma); marka + ürün tipi + ayırt edici özellik (malzeme/renk/ölçü/adet) + kullanım alanı. Tamamı büyük harf olmasın, emoji ve "en ucuz/1 numara/kampanya" gibi iddia veya fiyat yazma. Başlığın sonuna karakter sayısı YAZMA.
- Açıklama: sade HTML (yalnız <p>, <ul>, <li>, <b>). Sırasıyla: 2 cümlelik fayda odaklı giriş, "Ürün Özellikleri" madde listesi, "Kullanım ve Bakım" (yalnız bilgi varsa), "Paket İçeriği" (adet biliniyorsa). 600-1500 karakter.
- Müşterinin en sık sorduğu konuları (kaç adet, ölçü, malzeme) verideki bilgiyle netleştir; bilgi yoksa o konuya girme.
- Sağlık/tedavi iddiası, rakip marka adı, iletişim bilgisi, link yazma.
Çıktı JSON: {"title": string, "description": string, "reasons": string[]} — reasons: yaptığın 2-4 değişikliğin kısa gerekçesi.`;

/** 100 karakteri aşan başlığı kelime sınırından keser (yarım kelime bırakmaz). */
export function clampTitle(raw: string, max = 100): string {
  let t = raw.replace(/\s+/g, ' ').trim();
  // Model bazen başlığın sonuna kendi karakter sayımını ekliyor ("... 72") → at
  const tail = t.match(/^(.*\S)\s(\d{2,3})$/);
  if (tail && tail[1].length >= 40 && Math.abs(Number(tail[2]) - tail[1].length) <= 4) t = tail[1];
  if (t.length <= max) return t;
  const cut = t.slice(0, max + 1);
  return cut.slice(0, cut.lastIndexOf(' ')).trim();
}

export async function draftListing(p: {
  title: string;
  description?: string | null;
  brand?: string | null;
  categoryName?: string | null;
  attributes: Array<{ attributeName?: string; attributeValue?: string }>;
  issues: Array<{ message: string }>;
}): Promise<ListingDraft> {
  const attrs = p.attributes
    .filter((a) => a.attributeName && a.attributeValue)
    .map((a) => `${a.attributeName}: ${a.attributeValue}`)
    .join('; ');
  const user = [
    `Marka: ${p.brand ?? '-'}`,
    `Kategori: ${p.categoryName ?? '-'}`,
    `Mevcut başlık: ${p.title}`,
    `Mevcut açıklama: ${stripHtml(p.description ?? '').slice(0, 3000) || '-'}`,
    `Özellikler: ${attrs || '-'}`,
    `Tespit edilen eksikler: ${p.issues.map((i) => i.message).join(' | ') || '-'}`,
  ].join('\n');
  const out = await askJson<ListingDraft>(SYSTEM, user, 2500);
  const title = clampTitle(String(out.title ?? ''));
  const description = String(out.description ?? '').trim();
  if (title.length < 10 || description.length < 100) throw new Error('AI geçerli bir ilan üretemedi.');
  return { title, description, reasons: Array.isArray(out.reasons) ? out.reasons.map(String).slice(0, 5) : [] };
}
