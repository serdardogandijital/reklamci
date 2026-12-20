/** Yalnız geliştirme (SCRAPECREATORS_API_KEY yokken) — canlıda kullanılmaz. */
import type { RadarCompany, RawAd } from './scrapecreators';

export const MOCK_COMPANIES: RadarCompany[] = [
  { pageId: 'demo-1', name: 'Demo Çanta Atölyesi', image: null, likes: 18400, igUsername: 'democanta', igFollowers: 52000, category: 'Shopping' },
  { pageId: 'demo-2', name: 'Demo Deri Dünyası', image: null, likes: 9100, igUsername: 'demoderi', igFollowers: 21000, category: 'Shopping' },
];

const HOOKS = [
  ['Bu çantayı 3 yıldır her gün kullanıyorum', 'VIDEO'],
  ['Kargo bedava, değişim 30 gün', 'IMAGE'],
  ['Hakiki deri mi nasıl anlarsın?', 'VIDEO'],
  ['2 al 1 öde sadece bu hafta', 'IMAGE'],
  ['Annene en güzel hediye', 'DCO'],
  ['Müşterilerimiz ne diyor?', 'VIDEO'],
] as const;

export const MOCK_ADS: RawAd[] = MOCK_COMPANIES.flatMap((c, ci) =>
  Array.from({ length: 14 }, (_, i) => {
    const [hook, format] = HOOKS[(i + ci) % HOOKS.length];
    const days = [3, 8, 15, 31, 64, 120][(i * 7 + ci) % 6];
    return {
      adArchiveId: `${c.pageId}-${i}`,
      pageId: c.pageId,
      pageName: c.name,
      isActive: i % 4 !== 0,
      startDate: new Date(Date.now() - days * 86_400_000).toISOString(),
      endDate: null,
      activeDays: days,
      impressionIndex: i,
      variants: 1 + ((i * 3) % 5),
      platforms: ['facebook', 'instagram'],
      format,
      body: `${hook}. El yapımı, hakiki deri. Sipariş için DM.`,
      title: c.name,
      cta: 'Mesaj gönder',
      linkUrl: null,
      image: null,
      video: null,
    };
  }),
);
