/**
 * Instagram Insights yanıtlarını sade rapora çevirir — saf fonksiyonlar.
 */
export interface RawInsight {
  name: string;
  total_value?: { value?: number };
  values?: Array<{ value?: number; end_time?: string }>;
}

export interface PostRow {
  id: string;
  type: 'REELS' | 'FEED' | 'STORY' | 'CAROUSEL' | string;
  caption: string;
  permalink: string | null;
  thumbnail: string | null;
  timestamp: string;
  likes: number;
  comments: number;
  reach: number;
  views: number;
  saves: number;
  shares: number;
  interactions: number;
  engagementRate: number; // etkileşim / erişim (%)
}

const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};

/** metric_type=total_value yanıtı → { reach: 123, ... } */
export function totals(rows: RawInsight[] | undefined): Record<string, number> {
  return Object.fromEntries((rows ?? []).map((r) => [r.name, n(r.total_value?.value)]));
}

/** period=day zaman serisi → [{date, value}] */
export function series(rows: RawInsight[] | undefined, name: string): Array<{ date: string; value: number }> {
  const row = (rows ?? []).find((r) => r.name === name);
  return (row?.values ?? []).map((v) => ({ date: String(v.end_time ?? '').slice(0, 10), value: n(v.value) }));
}

export function metric(rows: RawInsight[] | undefined, name: string): number {
  const row = (rows ?? []).find((r) => r.name === name);
  return n(row?.values?.[0]?.value);
}

export function engagementRate(interactions: number, reach: number): number {
  return reach ? Math.round((interactions / reach) * 1000) / 10 : 0;
}

/** Gönderi tipini sadeleştir: Reels / Carousel / Fotoğraf-Video */
export function postType(mediaType: string, productType?: string): PostRow['type'] {
  if (productType === 'REELS') return 'REELS';
  if (mediaType === 'CAROUSEL_ALBUM') return 'CAROUSEL';
  if (productType === 'STORY') return 'STORY';
  return 'FEED';
}

/** Tip bazında ortalama erişim ve etkileşim oranı — AI'ya ve ekrana. */
export function byType(posts: PostRow[]) {
  const groups = new Map<string, PostRow[]>();
  for (const p of posts) groups.set(p.type, [...(groups.get(p.type) ?? []), p]);
  return [...groups.entries()].map(([type, list]) => ({
    type,
    count: list.length,
    avgReach: Math.round(list.reduce((s, p) => s + p.reach, 0) / list.length),
    avgEngagementRate: Math.round((list.reduce((s, p) => s + p.engagementRate, 0) / list.length) * 10) / 10,
  }));
}
