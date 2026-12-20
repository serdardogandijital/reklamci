/**
 * ScrapeCreators — Meta Reklam Kütüphanesi verisi (resmi API Türkiye'deki ticari reklamları vermiyor).
 * Doküman: https://docs.scrapecreators.com · istek başı 1 kredi · 4xx/5xx ücretsiz.
 * Anahtar: SCRAPECREATORS_API_KEY. Yoksa geliştirmede örnek veri döner, canlıda açık hata verir.
 */

import axios from 'axios';
import { MOCK_ADS, MOCK_COMPANIES } from './ad-radar.mock';

const BASE = 'https://api.scrapecreators.com/v1/facebook/adLibrary';

export interface RadarCompany {
  pageId: string;
  name: string;
  image: string | null;
  likes: number | null;
  igUsername: string | null;
  igFollowers: number | null;
  category: string | null;
}

export interface RawAd {
  adArchiveId: string;
  pageId: string;
  pageName: string;
  isActive: boolean;
  startDate: string | null; // ISO
  endDate: string | null;
  activeDays: number;
  impressionIndex: number | null; // kütüphanedeki gösterim sırası (küçük = daha çok gösterim)
  variants: number; // collation_count: aynı kreatifin kopya sayısı
  platforms: string[];
  format: string; // VIDEO | IMAGE | DCO | CAROUSEL ...
  body: string;
  title: string;
  cta: string;
  linkUrl: string | null;
  image: string | null;
  video: string | null;
}

export class RadarSourceError extends Error {}

function key(): string | null {
  return process.env.SCRAPECREATORS_API_KEY?.trim() || null;
}

export function radarConfigured(): boolean {
  return !!key() || process.env.NODE_ENV !== 'production';
}

async function get<T>(path: string, params: Record<string, string>): Promise<T> {
  try {
    const { data } = await axios.get<T>(`${BASE}${path}`, {
      params,
      headers: { 'x-api-key': key() as string },
      timeout: 60_000,
    });
    return data;
  } catch (err) {
    const status = axios.isAxiosError(err) ? err.response?.status : undefined;
    if (status === 401 || status === 403) throw new RadarSourceError('Reklam kütüphanesi anahtarı geçersiz.');
    if (status === 402) throw new RadarSourceError('Reklam kütüphanesi kredisi bitti.');
    throw new RadarSourceError('Reklam kütüphanesine ulaşılamadı, biraz sonra tekrar deneyin.');
  }
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export async function searchCompanies(query: string): Promise<RadarCompany[]> {
  if (!key()) return MOCK_COMPANIES.filter((c) => c.name.toLowerCase().includes(query.toLowerCase().slice(0, 3)));
  const data = await get<{ searchResults?: Record<string, unknown>[] }>('/search/companies', { query });
  return (data.searchResults ?? [])
    .filter((r) => !r.page_is_deleted && r.page_id)
    .slice(0, 12)
    .map((r) => ({
      pageId: String(r.page_id),
      name: str(r.name),
      image: str(r.image_uri) || null,
      likes: num(r.likes),
      igUsername: str(r.ig_username) || null,
      igFollowers: num(r.ig_followers),
      category: str(r.category) || null,
    }));
}

function epochIso(v: unknown): string | null {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) && n > 0 ? new Date(n * 1000).toISOString() : null;
}

export function normalizeAd(r: Record<string, any>, now = Date.now()): RawAd {
  const s = (r.snapshot ?? {}) as Record<string, any>;
  const card = Array.isArray(s.cards) && s.cards.length ? s.cards[0] : {};
  const start = epochIso(r.start_date);
  const end = r.is_active ? null : epochIso(r.end_date);
  const endMs = end ? Date.parse(end) : now;
  const activeDays = start ? Math.max(1, Math.round((endMs - Date.parse(start)) / 86_400_000)) : 1;
  const video = s.videos?.[0] ?? (card?.video_hd_url || card?.video_sd_url ? card : null);
  return {
    adArchiveId: String(r.ad_archive_id),
    pageId: String(r.page_id ?? s.page_id ?? ''),
    pageName: str(r.page_name) || str(s.page_name),
    isActive: !!r.is_active,
    startDate: start,
    endDate: end,
    activeDays,
    impressionIndex: num(r.impressions_with_index?.impressions_index),
    variants: num(r.collation_count) ?? 1,
    platforms: Array.isArray(r.publisher_platform) ? r.publisher_platform.map(String) : [],
    format: str(s.display_format) || 'UNKNOWN',
    body: (str(s.body?.text) || str(card?.body)).slice(0, 2000),
    title: (str(s.title) || str(card?.title)).slice(0, 300),
    cta: str(s.cta_text) || str(card?.cta_text),
    linkUrl: str(s.link_url) || str(card?.link_url) || null,
    image:
      str(s.images?.[0]?.resized_image_url) ||
      str(s.images?.[0]?.original_image_url) ||
      str(card?.resized_image_url) ||
      str(video?.video_preview_image_url) ||
      null,
    video: str(video?.video_sd_url) || str(video?.video_hd_url) || null,
  };
}

/** Bir markanın reklamları; `pages` kadar sayfa (istek) çeker. */
export async function companyAds(pageId: string, country: string, pages: number): Promise<RawAd[]> {
  if (!key()) return MOCK_ADS.filter((a) => a.pageId === pageId);
  const out: RawAd[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < pages; i++) {
    const params: Record<string, string> = { pageId, country, status: 'ALL', trim: 'false' };
    if (cursor) params.cursor = cursor;
    const data = await get<{ results?: Record<string, any>[]; cursor?: string }>('/company/ads', params);
    const results = data.results ?? [];
    out.push(...results.filter((r) => r.ad_archive_id).map((r) => normalizeAd(r)));
    if (!data.cursor || !results.length || data.cursor === cursor) break;
    cursor = data.cursor;
  }
  return out;
}
