/**
 * Business Discovery verisinden saf metrik hesapları (yan etkisiz, test edilebilir).
 */

export interface BdMedia {
  caption?: string | null;
  like_count?: number | null;
  comments_count?: number | null;
  media_type?: string | null;
  media_product_type?: string | null;
  permalink?: string | null;
  timestamp?: string | null;
  thumbnail_url?: string | null;
  media_url?: string | null;
}

export interface BdProfile {
  username: string;
  name?: string | null;
  biography?: string | null;
  website?: string | null;
  followers_count?: number | null;
  follows_count?: number | null;
  media_count?: number | null;
  profile_picture_url?: string | null;
  media?: { data?: BdMedia[] };
}

export interface TopPost {
  permalink: string | null;
  caption: string;
  likes: number;
  comments: number;
  format: string;
  timestamp: string | null;
  thumbnail: string | null;
}

export interface ProfileMetrics {
  sampleSize: number;
  avgLikes: number;
  avgComments: number;
  engagementRate: number | null; // %
  postsPerWeek: number | null;
  lastPostAt: string | null;
  formatMix: Record<string, { count: number; avgEngagement: number }>;
  bestWeekdays: { day: string; avgEngagement: number }[];
  bestHours: { hour: number; avgEngagement: number }[];
  topHashtags: { tag: string; count: number }[];
  mentions: string[];
  topPosts: TopPost[];
}

const DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const TR_OFFSET_MS = 3 * 60 * 60 * 1000; // Türkiye UTC+3, yaz saati yok

function round(n: number, d = 2): number {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}

function formatOf(m: BdMedia): string {
  if (m.media_product_type === 'REELS') return 'REELS';
  return m.media_type ?? 'UNKNOWN';
}

function engagementOf(m: BdMedia): number {
  return (m.like_count ?? 0) + (m.comments_count ?? 0);
}

function groupAvg<K extends string | number>(
  items: BdMedia[],
  keyOf: (m: BdMedia) => K | null,
): Map<K, { count: number; total: number }> {
  const map = new Map<K, { count: number; total: number }>();
  for (const m of items) {
    const k = keyOf(m);
    if (k === null) continue;
    const cur = map.get(k) ?? { count: 0, total: 0 };
    map.set(k, { count: cur.count + 1, total: cur.total + engagementOf(m) });
  }
  return map;
}

function trDate(ts: string | null | undefined): Date | null {
  if (!ts) return null;
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? null : new Date(d.getTime() + TR_OFFSET_MS);
}

export function extractHashtags(text: string): string[] {
  return (text.match(/#[\p{L}\p{N}_]+/gu) ?? []).map((t) => t.slice(1).toLocaleLowerCase('tr'));
}

export function extractMentions(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(/(?:^|[^\w.])@([A-Za-z0-9._]{2,30})/g)) {
    const h = m[1].replace(/\.+$/, '').toLowerCase();
    if (h.length >= 2) out.add(h);
  }
  return [...out];
}

/** İşletmenin KENDİ biyografisinde/web alanında herkese açık yazdığı iletişim bilgisi. */
export function extractPublicContact(bio: string | null | undefined, website?: string | null) {
  const text = `${bio ?? ''} ${website ?? ''}`;
  const email = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/)?.[0] ?? null;
  const phoneRaw =
    text.match(/(?:\+?90[\s-]?)?0?\s?\(?[2-5]\d{2}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}/)?.[0] ?? null;
  let phone: string | null = null;
  if (phoneRaw) {
    const digits = phoneRaw.replace(/\D/g, '').replace(/^90/, '').replace(/^0/, '');
    if (digits.length === 10) phone = `+90${digits}`;
  }
  const wa = text.match(/wa\.me\/(\d{10,15})/)?.[1];
  if (!phone && wa) phone = `+${wa}`;
  return { email, phone };
}

export function computeMetrics(profile: BdProfile): ProfileMetrics {
  const media = profile.media?.data ?? [];
  const n = media.length;
  const followers = profile.followers_count ?? 0;
  const avgLikes = n ? media.reduce((s, m) => s + (m.like_count ?? 0), 0) / n : 0;
  const avgComments = n ? media.reduce((s, m) => s + (m.comments_count ?? 0), 0) / n : 0;

  const dates = media
    .map((m) => (m.timestamp ? new Date(m.timestamp).getTime() : NaN))
    .filter((t) => !Number.isNaN(t))
    .sort((a, b) => a - b);
  let postsPerWeek: number | null = null;
  if (dates.length >= 2) {
    const spanWeeks = Math.max((dates[dates.length - 1] - dates[0]) / (7 * 86400000), 1 / 7);
    postsPerWeek = round((dates.length - 1) / spanWeeks, 1);
  }

  const formatMix: ProfileMetrics['formatMix'] = {};
  for (const [k, v] of groupAvg(media, formatOf)) {
    formatMix[k] = { count: v.count, avgEngagement: round(v.total / v.count, 0) };
  }

  const byDay = groupAvg(media, (m) => trDate(m.timestamp)?.getUTCDay() ?? null);
  const bestWeekdays = [...byDay.entries()]
    .map(([d, v]) => ({ day: DAYS[d], avgEngagement: round(v.total / v.count, 0) }))
    .sort((a, b) => b.avgEngagement - a.avgEngagement)
    .slice(0, 3);

  const byHour = groupAvg(media, (m) => trDate(m.timestamp)?.getUTCHours() ?? null);
  const bestHours = [...byHour.entries()]
    .map(([h, v]) => ({ hour: h, avgEngagement: round(v.total / v.count, 0) }))
    .sort((a, b) => b.avgEngagement - a.avgEngagement)
    .slice(0, 3);

  const tagCount = new Map<string, number>();
  const mentionSet = new Set<string>();
  for (const m of media) {
    const cap = m.caption ?? '';
    for (const t of extractHashtags(cap)) tagCount.set(t, (tagCount.get(t) ?? 0) + 1);
    for (const h of extractMentions(cap)) mentionSet.add(h);
  }
  mentionSet.delete(profile.username.toLowerCase());

  const topPosts: TopPost[] = [...media]
    .sort((a, b) => engagementOf(b) - engagementOf(a))
    .slice(0, 6)
    .map((m) => ({
      permalink: m.permalink ?? null,
      caption: (m.caption ?? '').slice(0, 280),
      likes: m.like_count ?? 0,
      comments: m.comments_count ?? 0,
      format: formatOf(m),
      timestamp: m.timestamp ?? null,
      thumbnail: m.thumbnail_url ?? m.media_url ?? null,
    }));

  return {
    sampleSize: n,
    avgLikes: round(avgLikes, 0),
    avgComments: round(avgComments, 0),
    engagementRate: followers > 0 && n > 0 ? round(((avgLikes + avgComments) / followers) * 100) : null,
    postsPerWeek,
    lastPostAt: dates.length ? new Date(dates[dates.length - 1]).toISOString() : null,
    formatMix,
    bestWeekdays,
    bestHours,
    topHashtags: [...tagCount.entries()]
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 15),
    mentions: [...mentionSet].slice(0, 50),
    topPosts,
  };
}

export const USERNAME_RE = /^[a-z0-9._]{1,30}$/;

/** "@Ad", profil linki vb. → instagram kullanıcı adı; geçersizse null */
export function normalizeUsername(raw: string): string | null {
  const s = raw
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
    .replace(/[/?#].*$/, '')
    .replace(/^@/, '')
    .toLowerCase();
  return USERNAME_RE.test(s) ? s : null;
}
