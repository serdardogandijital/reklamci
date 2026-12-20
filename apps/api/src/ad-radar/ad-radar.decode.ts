/**
 * Reklam Radarı çözümleme: her reklamı hook / teklif / açı / format olarak etiketler,
 * kazanan sinyali puanlar (yayında kalma süresi + kopya sayısı + gösterim sırası),
 * teklif kümelerini ve içgörüleri çıkarır. AI çağrısı enjekte edilir → test edilebilir.
 */

import type { RawAd } from './scrapecreators';

export const OFFERS = [
  'İndirim / kampanya',
  'Ücretsiz kargo / iade',
  'Paket / çoklu alım',
  'Hediye / sezon',
  'Sosyal kanıt / yorum',
  'Uzman / otorite',
  'Problem-çözüm',
  'Ürün tanıtımı / özellik',
  'Yaşam tarzı / marka',
  'Kıtlık / aciliyet',
  'Diğer',
] as const;
export type Offer = (typeof OFFERS)[number];

export interface DecodedAd extends RawAd {
  hook: string;
  offer: Offer;
  angle: string;
  score: number; // 0-100 kazanan puanı
  winner: boolean;
}

export interface RadarAnalysis {
  summary: string;
  offers: { offer: Offer; count: number; share: number; avgDays: number; winners: number }[];
  formats: { format: string; count: number; avgDays: number }[];
  brands: { pageId: string; name: string; ads: number; active: number; medianDays: number; topOffer: Offer | null }[];
  insights: string[];
  ideas: { hook: string; offer: string; format: string; why: string }[];
  medianDays: number;
}

export type AskJson = <T>(system: string, user: string, maxTokens?: number) => Promise<T>;

const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};

/**
 * Kazanan puanı: Reklam kütüphanesi harcama vermez. Uzun süre yayında kalan, çok kopyası olan
 * ve gösterim sırasında önde olan reklam para kazandırıyordur. Marka içinde göreli hesaplanır.
 */
export function scoreAds<T extends RawAd>(ads: T[]): (T & { score: number; winner: boolean })[] {
  const byBrand = new Map<string, T[]>();
  for (const a of ads) byBrand.set(a.pageId, [...(byBrand.get(a.pageId) ?? []), a]);
  const out: (T & { score: number; winner: boolean })[] = [];
  for (const list of byBrand.values()) {
    const maxDays = Math.max(...list.map((a) => a.activeDays), 1);
    const maxVar = Math.max(...list.map((a) => a.variants), 1);
    const n = list.length;
    for (const a of list) {
      const days = Math.log1p(a.activeDays) / Math.log1p(maxDays);
      const vars = maxVar > 1 ? Math.log1p(a.variants - 1) / Math.log1p(maxVar - 1) : 0;
      const imp = a.impressionIndex === null || n < 2 ? 0.5 : 1 - Math.min(a.impressionIndex, n - 1) / (n - 1);
      const score = Math.round(100 * (0.55 * days + 0.25 * vars + 0.2 * imp));
      out.push({ ...a, score, winner: a.isActive && a.activeDays >= 21 && score >= 60 });
    }
  }
  return out;
}

const CHUNK = 40;

/** AI ile hook/teklif/açı etiketleme — 40'lık parçalar, eksik/bozuk cevapta güvenli varsayılan. */
export async function labelAds(ads: RawAd[], ask: AskJson): Promise<Map<string, { hook: string; offer: Offer; angle: string }>> {
  const labels = new Map<string, { hook: string; offer: Offer; angle: string }>();
  for (let i = 0; i < ads.length; i += CHUNK) {
    const part = ads.slice(i, i + CHUNK);
    const items = part.map((a, j) => ({ i: j, format: a.format, title: a.title, text: a.body.slice(0, 500), cta: a.cta }));
    try {
      const res = await ask<{ ads: { i: number; hook: string; offer: string; angle: string }[] }>(
        'Sen bir performans reklamcılığı analistisin. Türkçe yaz.',
        `Aşağıdaki Meta reklamlarının her biri için:\n- hook: reklamın ilk cümlesindeki dikkat çekici vaat (en çok 10 kelime, metinden çıkar, uydurma)\n` +
          `- offer: şu listeden TAM OLARAK biri: ${OFFERS.join(' | ')}\n- angle: reklamın psikolojik açısı, 2-4 kelime\n` +
          `JSON: {"ads":[{"i":0,"hook":"…","offer":"…","angle":"…"}]}\n\n${JSON.stringify(items)}`,
        4000,
      );
      for (const r of res.ads ?? []) {
        const ad = part[r.i];
        if (!ad) continue;
        const offer = (OFFERS as readonly string[]).includes(r.offer) ? (r.offer as Offer) : 'Diğer';
        labels.set(ad.adArchiveId, { hook: String(r.hook ?? '').slice(0, 160), offer, angle: String(r.angle ?? '').slice(0, 60) });
      }
    } catch {
      // parça etiketlenemezse reklamlar "Diğer" kalır; tarama düşmez
    }
  }
  return labels;
}

export function aggregate(ads: DecodedAd[], brandNames: Map<string, string>) {
  const offers = OFFERS.map((offer) => {
    const xs = ads.filter((a) => a.offer === offer);
    return {
      offer,
      count: xs.length,
      share: ads.length ? Math.round((100 * xs.length) / ads.length) : 0,
      avgDays: xs.length ? Math.round(xs.reduce((s, a) => s + a.activeDays, 0) / xs.length) : 0,
      winners: xs.filter((a) => a.winner).length,
    };
  })
    .filter((o) => o.count)
    .sort((a, b) => b.winners - a.winners || b.count - a.count);

  const fmt = new Map<string, DecodedAd[]>();
  for (const a of ads) fmt.set(a.format, [...(fmt.get(a.format) ?? []), a]);
  const formats = [...fmt.entries()]
    .map(([format, xs]) => ({ format, count: xs.length, avgDays: Math.round(xs.reduce((s, a) => s + a.activeDays, 0) / xs.length) }))
    .sort((a, b) => b.count - a.count);

  const brands = [...brandNames.entries()].map(([pageId, name]) => {
    const xs = ads.filter((a) => a.pageId === pageId);
    const top = OFFERS.map((o) => ({ o, n: xs.filter((a) => a.offer === o).length })).sort((a, b) => b.n - a.n)[0];
    return {
      pageId,
      name,
      ads: xs.length,
      active: xs.filter((a) => a.isActive).length,
      medianDays: median(xs.map((a) => a.activeDays)),
      topOffer: top && top.n ? top.o : null,
    };
  });
  return { offers, formats, brands, medianDays: median(ads.map((a) => a.activeDays)) };
}

export async function writeInsights(
  ads: DecodedAd[],
  agg: ReturnType<typeof aggregate>,
  myContext: string | null,
  ask: AskJson,
): Promise<Pick<RadarAnalysis, 'summary' | 'insights' | 'ideas'>> {
  const winners = [...ads].sort((a, b) => b.score - a.score).slice(0, 15);
  const res = await ask<Pick<RadarAnalysis, 'summary' | 'insights' | 'ideas'>>(
    'Sen kıdemli bir Meta reklam stratejistisin. Türkçe, net ve sayılara dayalı yaz. Uydurma veri kullanma.',
    `Rakip reklam taraması özeti:\n${JSON.stringify({ markalar: agg.brands, teklifler: agg.offers, formatlar: agg.formats, medyanGun: agg.medianDays })}\n\n` +
      `En güçlü kazanan sinyali veren reklamlar (uzun süre yayında + çok kopya):\n${JSON.stringify(
        winners.map((a) => ({ marka: a.pageName, gun: a.activeDays, kopya: a.variants, format: a.format, teklif: a.offer, hook: a.hook, metin: a.body.slice(0, 220) })),
      )}\n\n` +
      (myContext ? `Kullanıcının kendi işi: ${myContext}\n\n` : '') +
      'JSON döndür: {"summary":"3-4 cümle: bu nişte ne kazanıyor","insights":["5-7 madde: hangi teklif/hook/format uzun yaşıyor, neyi kimse yapmıyor (boşluk)"],' +
      '"ideas":[{"hook":"kullanıcının markası için yeni hook","offer":"teklif türü","format":"VIDEO|IMAGE|CAROUSEL","why":"hangi rakip verisine dayanıyor"}]} — ideas 6 adet, fiyat yazma.',
    3000,
  );
  return {
    summary: String(res.summary ?? ''),
    insights: Array.isArray(res.insights) ? res.insights.map(String).slice(0, 8) : [],
    ideas: Array.isArray(res.ideas) ? res.ideas.slice(0, 8) : [],
  };
}
