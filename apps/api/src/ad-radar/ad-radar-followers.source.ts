/**
 * Reklam Radarı — Rakip Takipçileri veri kaynakları.
 *  - Takipçi listesi: Apify "Instagram Followers and Following Scraper" (APIFY_TOKEN). ScrapeCreators'un IG takipçi ucu yok.
 *  - E-posta / telefon: ScrapeCreators Instagram profil ucu (herkese açık bio + iletişim alanları, SCRAPECREATORS_API_KEY)
 *    ve profile'da e-posta yoksa isteğe bağlı olarak /v1/find-creator-emails (kendi sitesinden herkese açık e-posta).
 * Anahtar yoksa geliştirmede örnek veri döner; canlıda açık hata verir.
 */

import axios from 'axios';
import { extractPublicContact } from '../prospect/metrics';
import { type EmailSource, type FollowerProfileData, EMPTY_PROFILE } from './ad-radar-followers.model';
import { IgWebError, igFetchFollowers, igFindWebsiteEmail, igProfileByPk, instagramWebConfigured } from './instagram-web';

const APIFY_ACTOR = 'apify~instagram-followers-following-scraper';
const SC_BASE = 'https://api.scrapecreators.com';

export class FollowerSourceError extends Error {}

function apifyToken(): string | null {
  return process.env.APIFY_TOKEN?.trim() || null;
}

function scKey(): string | null {
  return process.env.SCRAPECREATORS_API_KEY?.trim() || null;
}

export function followersConfigured(): boolean {
  return instagramWebConfigured() || (!!apifyToken() && !!scKey()) || process.env.NODE_ENV !== 'production';
}

export function missingFollowerKeys(): string[] {
  if (instagramWebConfigured()) return [];
  const missing: string[] = ['INSTAGRAM_SESSION_ID'];
  if (!apifyToken()) missing.push('APIFY_TOKEN');
  if (!scKey()) missing.push('SCRAPECREATORS_API_KEY');
  return missing;
}

export interface RawFollower {
  username: string;
  fullName: string | null;
  isVerified: boolean;
  /** Instagram sayısal kullanıcı kimliği (profil GraphQL zenginleştirmesi için). */
  pk?: string | null;
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const cleanUsername = (v: unknown) => str(v).replace(/^@/, '').toLowerCase();

function apifyError(err: unknown): FollowerSourceError {
  const status = axios.isAxiosError(err) ? err.response?.status : undefined;
  if (status === 401 || status === 403) return new FollowerSourceError('Apify anahtarı geçersiz veya yetkisiz.');
  if (status === 402) return new FollowerSourceError('Apify kredisi bitti.');
  return new FollowerSourceError('Takipçi kaynağına ulaşılamadı, biraz sonra tekrar deneyin.');
}

/** Rakibin takipçi listesini çeker (Apify senkron çalıştırma). */
export async function fetchFollowers(username: string, limit: number): Promise<RawFollower[]> {
  if (instagramWebConfigured()) {
    try {
      const rows = await igFetchFollowers(username, limit);
      return rows.map((r) => ({ username: r.username, fullName: r.fullName, isVerified: r.isVerified, pk: r.pk }));
    } catch (err) {
      if (err instanceof IgWebError) throw new FollowerSourceError(err.message);
      throw err;
    }
  }
  const token = apifyToken();
  if (!token) return mockFollowers(username, limit);
  let data: unknown;
  try {
    const res = await axios.post(
      `https://api.apify.com/v2/acts/${APIFY_ACTOR}/run-sync-get-dataset-items`,
      { usernames: [username], dataToScrape: 'followers', resultsLimit: limit },
      { params: { token, format: 'json', clean: 'true' }, timeout: 240_000, maxBodyLength: Infinity },
    );
    data = res.data;
  } catch (err) {
    throw apifyError(err);
  }
  const items = Array.isArray(data) ? data : Array.isArray((data as { items?: unknown[] })?.items) ? (data as { items: unknown[] }).items : [];
  const seen = new Set<string>();
  const out: RawFollower[] = [];
  for (const item of items) {
    const r = (item ?? {}) as Record<string, unknown>;
    const u = cleanUsername(r.username ?? r.userName ?? r.handle);
    if (!/^[a-z0-9._]{1,30}$/.test(u) || seen.has(u)) continue;
    seen.add(u);
    out.push({ username: u, fullName: str(r.full_name ?? r.fullName ?? r.name) || null, isVerified: Boolean(r.is_verified ?? r.verified) });
    if (out.length >= limit) break;
  }
  return out;
}

function pickString(obj: Record<string, unknown>, keys: string[]): string | null {
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return null;
}

/** ScrapeCreators profil yanıtını (data.user ya da user) bizim lead modeline çevirir. */
export function normalizeProfile(user: Record<string, unknown>): FollowerProfileData {
  const bio = pickString(user, ['biography', 'bio']);
  const website = pickString(user, ['external_url', 'website', 'externalUrl', 'bio_link']) ?? firstBioLink(user);
  const emailField = pickString(user, ['public_email', 'business_email', 'contact_email', 'email', 'businessEmail', 'publicEmail']);
  const phoneField = pickString(user, ['public_phone_number', 'business_phone_number', 'contact_phone_number', 'phone_number', 'business_phone', 'publicPhoneNumber']);
  const fromBio = extractPublicContact(bio, website);
  const email = (emailField || fromBio.email)?.toLowerCase() || null;
  const phone = phoneField ? normalizePhone(phoneField) : fromBio.phone;
  const emailSource: EmailSource = email ? 'profile' : 'none';
  const phoneSource: EmailSource = phone ? 'profile' : 'none';
  const category = pickString(user, ['category_name', 'category', 'business_category_name']);
  const city = pickString(user, ['city_name', 'city']);
  return {
    ...EMPTY_PROFILE,
    fullName: pickString(user, ['full_name', 'fullName', 'name']),
    email,
    phone,
    website,
    emailSource,
    phoneSource,
    bio,
    followers: num(user.follower_count ?? user.followers_count ?? (user.edge_followed_by as { count?: unknown } | undefined)?.count),
    following: num(user.following_count ?? user.follows_count ?? (user.edge_follow as { count?: unknown } | undefined)?.count),
    posts: num(user.media_count ?? user.post_count ?? (user.edge_owner_to_timeline_media as { count?: unknown } | undefined)?.count),
    isBusiness: Boolean(user.is_business ?? user.isBusiness ?? user.is_professional_account ?? user.business_category_name),
    isVerified: Boolean(user.is_verified ?? user.isVerified),
    category,
    city,
  };
}

function firstBioLink(user: Record<string, unknown>): string | null {
  const links = user.bio_links;
  if (!Array.isArray(links)) return null;
  for (const l of links) {
    const u = pickString((l ?? {}) as Record<string, unknown>, ['url', 'link', 'href']);
    if (u) return u;
  }
  return null;
}

export function normalizePhone(raw: string): string | null {
  const wa = raw.match(/wa\.me\/(\d{10,15})/)?.[1];
  if (wa) return `+${wa}`;
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 10 && digits.startsWith('5')) return `+90${digits}`;
  if (digits.length === 11 && digits.startsWith('05')) return `+90${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith('90')) return `+${digits}`;
  return raw.startsWith('+') ? `+${digits}` : digits.length >= 10 ? `+${digits}` : null;
}

async function scGet<T>(path: string, params: Record<string, string>): Promise<T> {
  try {
    const { data } = await axios.get<T>(`${SC_BASE}${path}`, {
      params,
      headers: { 'x-api-key': scKey() as string },
      timeout: 30_000,
    });
    return data;
  } catch (err) {
    const status = axios.isAxiosError(err) ? err.response?.status : undefined;
    if (status === 401 || status === 403) throw new FollowerSourceError('Reklam kütüphanesi anahtarı geçersiz.');
    if (status === 402) throw new FollowerSourceError('Reklam kütüphanesi kredisi bitti.');
    throw new FollowerSourceError('Profil kaynağına ulaşılamadı.');
  }
}

/** Takipçinin herkese açık profilini çeker; e-posta yoksa ve site varsa isteğe bağlı olarak siteden e-posta arar. */
export async function enrichFollower(username: string, deep: boolean, isVerified = false, pk?: string | null): Promise<FollowerProfileData> {
  if (instagramWebConfigured()) {
    if (!pk) return { ...EMPTY_PROFILE, isVerified };
    try {
      const user = await igProfileByPk(pk, username);
      let profile = normalizeProfile(user);
      profile.isVerified = profile.isVerified || isVerified;
      if (deep && !profile.email && profile.website) {
        const found = await igFindWebsiteEmail(profile.website);
        if (found) profile = { ...profile, email: found.email, emailSource: 'website', emailSourceUrl: found.sourceUrl };
      }
      return profile;
    } catch (err) {
      if (err instanceof IgWebError) throw new FollowerSourceError(err.message);
      throw err;
    }
  }
  if (!scKey()) return mockProfile(username, isVerified);
  const res = await scGet<Record<string, unknown>>('/v1/instagram/profile', { handle: username, trim: 'true' });
  const data = (res.data ?? res) as Record<string, unknown>;
  const user = (data.user ?? data) as Record<string, unknown>;
  let profile = normalizeProfile(user);
  profile.isVerified = profile.isVerified || isVerified;

  if (deep && !profile.email && profile.website) {
    const found = await scGet<{ emails?: { email?: string; sourceUrl?: string }[] }>('/v1/find-creator-emails', {
      platform: 'instagram',
      handle: username,
    }).catch(() => null);
    const first = (found?.emails ?? []).find((e) => typeof e?.email === 'string' && e.email.includes('@'));
    if (first?.email) {
      profile = {
        ...profile,
        email: first.email.trim().toLowerCase(),
        emailSource: 'website',
        emailSourceUrl: first.sourceUrl ?? profile.website,
      };
    }
  }
  return profile;
}

// ─── Geliştirme örnek verisi ───────────────────────────────────────────────

const MOCK_NAMES = [
  ['ayse.leather', 'Ayşe Kaya', 'ayse@leatherstudio.com.tr', '+905321112233', 'leatherstudio.com.tr'],
  ['mehmet.tas', 'Mehmet Taş', 'mehmettas@gmail.com', null, null],
  ['ceren.aksesuar', 'Ceren Aksesuar', 'info@cerenaksesuar.com', '+902121234567', 'cerenaksesuar.com'],
  ['burak.kids', 'Burak Çocuk Giyim', 'siparis@burakkids.com', null, 'burakkids.com'],
  ['elif.handmade', 'Elif El Yapımı', null, null, 'elifhandmade.shop'],
  ['can.denim', 'Can Denim', 'can@candenim.co', '+905551234567', 'candenim.co'],
  ['zeynep.co', 'Zeynep Co', 'hello@zeynep.co', null, 'zeynep.co'],
  ['emre.outlet', 'Emre Outlet', null, null, null],
  ['selin.bags', 'Selin Çanta', 'selin@selinbags.com', '+905337654321', 'selinbags.com'],
  ['tolga.store', 'Tolga Mağaza', 'tolga.store@hotmail.com', null, null],
  ['deniz.kosu', 'Deniz Koşu', 'deniz@denizkosu.com', null, 'denizkosu.com'],
  ['ece.minimal', 'Ece Minimal', 'ece@minimal.com.tr', '+902165554433', 'minimal.com.tr'],
  ['onur.tech', 'Onur Tech', 'onur@onurtech.io', null, 'onurtech.io'],
  ['melis.home', 'Melis Ev', null, null, null],
  ['serkan.auto', 'Serkan Oto', 'serkan@serkanoto.com', '+902123334455', 'serkanoto.com'],
  ['ipek.cocuk', 'İpek Çocuk', 'ipek@ipekcocuk.com', null, 'ipekcocuk.com'],
];

function mockFollowers(username: string, limit: number): RawFollower[] {
  return Array.from({ length: Math.min(limit, MOCK_NAMES.length) }, (_, i) => ({
    username: MOCK_NAMES[i][0] ?? "",
    fullName: MOCK_NAMES[i][1] ?? null,
    isVerified: i === 0,
  }));
}

function mockProfile(username: string, isVerified: boolean): FollowerProfileData {
  const row = MOCK_NAMES.find((r) => r[0] === username);
  if (!row) return { ...EMPTY_PROFILE, isVerified };
  const [, fullName, email, phone, website] = row;
  return {
    ...EMPTY_PROFILE,
    fullName,
    email: email || null,
    phone: phone || null,
    website: website || null,
    emailSource: email ? 'profile' : 'none',
    phoneSource: phone ? 'profile' : 'none',
    bio: website ? `El yapımı ürünler · ${website}` : 'Kişisel hesap',
    followers: 1200 + (username.length * 137) % 8000,
    following: 300 + (username.length * 17) % 500,
    posts: 80 + (username.length * 7) % 400,
    isBusiness: Boolean(website),
    isVerified,
    category: website ? 'Shopping' : null,
    city: 'İstanbul',
  };
}
