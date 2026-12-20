/**
 * Reklam Radarı — rakip takipçi toplama ve iletişim zenginleştirme servisi.
 *
 * SÖZLEŞME (kısa)
 * ───────────────
 * Girdi: rakip sosyal hesap URL'si (Instagram, TikTok, X, YouTube, Facebook, LinkedIn) veya `@kullanici`.
 * Çıktı: herkese açık takipçi listesi → `CompetitorFollower[]`.
 *
 * Kayıt: { fullName, username, email, phone, sourceUrl, competitor, collectedAt, confidence }
 *  - email      : küçük harfe normalize + doğrulanmış; yok/geçersizse null
 *  - phone      : E.164'e yaklaştırılmış (+905321234567); yok/geçersizse null
 *  - sourceUrl  : verinin alındığı herkese açık URL (takipçi profili, yoksa rakip profil URL'si)
 *  - competitor : rakip kullanıcı adı (@ olmadan, küçük harf)
 *  - collectedAt: ISO-8601 toplama zamanı
 *  - confidence : güven düzeyi — verified | high | medium | low | none
 *                 (profile'dan gelen iletişim = high, sağlayıcı "verified" derse = verified,
 *                  iletişim yoksa = none; sıralama: verified > high > medium > low > none)
 *
 * Sağlayıcı adaptörü (dış servis anahtarı):
 *  - COMPETITOR_FOLLOWERS_API_URL (+ isteğe bağlı COMPETITOR_FOLLOWERS_API_KEY) → HTTP JSON adaptörü.
 *    İstek:  GET <url>?platform=instagram&username=rakip&limit=500
 *            (anahtar varsa x-api-key ve Authorization: Bearer başlıkları)
 *    Yanıt:  [{ fullName, username, email, phone, sourceUrl, confidence }] veya
 *            { followers: [...] } / { data: [...] } / { leads: [...] }
 *  - SCRAPECREATORS_API_KEY → TikTok için ScrapeCreators takipçi uç noktası (Instagram'ı desteklemez).
 *  - Hiçbiri yoksa collectCompetitorFollowers FollowerProviderNotConfiguredError fırlatır;
 *    test/elle içe aktarma için createStaticProvider(records) kullanılabilir.
 */

export type SocialPlatform = 'instagram' | 'tiktok' | 'x' | 'youtube' | 'facebook' | 'linkedin';

export interface CompetitorAccount {
  platform: SocialPlatform;
  username: string;
  profileUrl: string;
}

export interface CompetitorFollower {
  fullName: string | null;
  username: string | null;
  email: string | null;
  phone: string | null;
  sourceUrl: string | null;
  competitor: string;
  collectedAt: string;
  confidence: ConfidenceLevel;
}

/** Kısa takma ad — dışarıdan içe aktaranlar için. */
export type CompetitorFollowerLead = CompetitorFollower;

/** Güven düzeyi: verified > high (profil) > medium (web sitesi) > low > none. */
export type ConfidenceLevel = 'verified' | 'high' | 'medium' | 'low' | 'none';

export type ConfidenceLabel = 'yüksek' | 'orta' | 'düşük';

export class CompetitorUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CompetitorUrlError';
  }
}

export class FollowerProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FollowerProviderError';
  }
}

export class FollowerProviderNotConfiguredError extends FollowerProviderError {
  constructor(message: string) {
    super(message);
    this.name = 'FollowerProviderNotConfiguredError';
  }
}

// ─── Rakip URL çözümleme ─────────────────────────────────────────────────────

const IG_RESERVED = new Set(['p', 'reel', 'reels', 'explore', 'stories', 'tv', 'accounts', 'direct', 'about', 'developer', 'legal']);
const X_RESERVED = new Set(['home', 'explore', 'search', 'i', 'intent', 'share', 'hashtag', 'settings', 'login', 'signup', 'messages', 'notifications']);
const FB_RESERVED = new Set(['ads', 'groups', 'watch', 'share', 'events', 'marketplace', 'gaming', 'pages', 'login', 'help', 'privacy', 'policies']);
const TIKTOK_RESERVED = new Set(['video', 'tag', 'discover', 'foryou', 'music', 'live']);

/** Rakip sosyal hesap URL'sini (`@kullanici` veya çıplak kullanıcı adı da olur) platform + kanonik profile çevirir. */
export function parseCompetitorUrl(input: string): CompetitorAccount {
  const raw = (input ?? '').trim();
  if (!raw) throw new CompetitorUrlError('Rakip hesap adresi boş.');

  let candidate = raw;
  if (candidate.startsWith('@')) {
    candidate = `https://www.instagram.com/${candidate.slice(1)}`;
  } else if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(candidate)) {
    if (/^(?:www\.)?(?:instagram|tiktok|x|twitter|youtube|facebook|linkedin)\.com\//i.test(candidate)) {
      candidate = `https://${candidate}`;
    } else if (/^[a-z0-9._]{1,30}$/i.test(candidate)) {
      candidate = `https://www.instagram.com/${candidate}`;
    } else {
      candidate = `https://${candidate}`;
    }
  }

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    throw new CompetitorUrlError('Rakip hesap adresi geçersiz.');
  }
  const host = url.hostname.toLowerCase().replace(/^(?:www|m|mobile)\./, '');
  const segs = url.pathname.split('/').filter(Boolean).map((s) => decodeURIComponent(s));
  const first = (segs[0] ?? '').toLowerCase();

  if (host === 'instagram.com') {
    if (!first || IG_RESERVED.has(first) || !/^[a-z0-9._]{1,30}$/.test(first) || first.startsWith('.') || first.endsWith('.')) {
      throw new CompetitorUrlError('Geçerli bir Instagram profil adresi girin (örn. https://www.instagram.com/marka/).');
    }
    return { platform: 'instagram', username: first, profileUrl: `https://www.instagram.com/${first}/` };
  }

  if (host === 'tiktok.com') {
    const rawName = segs[0]?.startsWith('@') ? segs[0].slice(1) : segs.length === 1 ? segs[0] : '';
    const name = rawName.toLowerCase();
    if (!name || TIKTOK_RESERVED.has(name) || !/^[a-z0-9._]{1,24}$/.test(name)) {
      throw new CompetitorUrlError('Geçerli bir TikTok profil adresi girin (örn. https://www.tiktok.com/@marka).');
    }
    return { platform: 'tiktok', username: name, profileUrl: `https://www.tiktok.com/@${name}` };
  }

  if (host === 'x.com' || host === 'twitter.com') {
    if (!first || X_RESERVED.has(first) || !/^[a-z0-9_]{1,15}$/.test(first)) {
      throw new CompetitorUrlError('Geçerli bir X (Twitter) profil adresi girin (örn. https://x.com/marka).');
    }
    return { platform: 'x', username: first, profileUrl: `https://x.com/${first}` };
  }

  if (host === 'youtube.com') {
    const firstRaw = segs[0] ?? '';
    if (firstRaw.startsWith('@')) {
      const name = firstRaw.slice(1).toLowerCase();
      if (/^[a-z0-9._-]{2,60}$/.test(name)) return { platform: 'youtube', username: name, profileUrl: `https://www.youtube.com/@${name}` };
    } else if (first === 'channel' && segs[1] && /^[A-Za-z0-9_-]{10,60}$/.test(segs[1])) {
      return { platform: 'youtube', username: segs[1], profileUrl: `https://www.youtube.com/channel/${segs[1]}` };
    } else if ((first === 'c' || first === 'user') && segs[1] && /^[a-z0-9._-]{2,60}$/i.test(segs[1])) {
      return { platform: 'youtube', username: segs[1].toLowerCase(), profileUrl: `https://www.youtube.com/${first}/${segs[1].toLowerCase()}` };
    }
    throw new CompetitorUrlError('Geçerli bir YouTube kanal adresi girin (örn. https://www.youtube.com/@marka).');
  }

  if (host === 'facebook.com') {
    if (!first || FB_RESERVED.has(first) || !/^[a-z0-9.]{3,60}$/.test(first)) {
      throw new CompetitorUrlError('Geçerli bir Facebook sayfa adresi girin (örn. https://www.facebook.com/marka).');
    }
    return { platform: 'facebook', username: first, profileUrl: `https://www.facebook.com/${first}` };
  }

  if (host === 'linkedin.com') {
    const kind = first;
    const slug = (segs[1] ?? '').toLowerCase();
    if ((kind === 'company' || kind === 'in' || kind === 'school') && /^[a-z0-9._-]{2,80}$/.test(slug)) {
      return { platform: 'linkedin', username: slug, profileUrl: `https://www.linkedin.com/${kind}/${slug}/` };
    }
    throw new CompetitorUrlError('Geçerli bir LinkedIn sayfa adresi girin (örn. https://www.linkedin.com/company/marka).');
  }

  throw new CompetitorUrlError('Desteklenmeyen bağlantı. Instagram, TikTok, X, YouTube, Facebook veya LinkedIn adresi girin.');
}

function followerProfileUrl(platform: SocialPlatform | undefined, username: string | null): string | null {
  if (!platform || !username) return null;
  if (platform === 'instagram') return `https://www.instagram.com/${username}/`;
  if (platform === 'tiktok') return `https://www.tiktok.com/@${username}`;
  if (platform === 'x') return `https://x.com/${username}`;
  if (platform === 'facebook') return `https://www.facebook.com/${username}`;
  return null;
}

// ─── Normalizasyon ───────────────────────────────────────────────────────────

const EMAIL_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

/** E-postayı küçük harfe indirger, `Ad Soyad <mail@site.com>` / `mailto:` sarmalını açar; geçersizse null. */
export function normalizeEmail(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  let value = raw.trim();
  if (!value) return null;
  const angle = value.match(/<([^<>]+)>/);
  if (angle) value = angle[1].trim();
  value = value.replace(/^mailto:/i, '').trim().toLowerCase();
  value = value.replace(/^[<'"(\[]+/, '').replace(/[>'")\].,;:]+$/, '');
  if (!value || value.length > 254 || !EMAIL_RE.test(value)) return null;
  return value;
}

const DIAL_CODES: Record<string, string> = {
  TR: '90',
  US: '1',
  GB: '44',
  DE: '49',
  NL: '31',
  AZ: '994',
  FR: '33',
  ES: '34',
  IT: '39',
  RU: '7',
};

/** Telefonu E.164 biçimine yaklaştırır (+905321234567). TR yerel biçimleri (05xx, 5xx, 0xxx, 90xxx) destekler; geçersizse null. */
export function normalizePhone(raw: string | null | undefined, defaultCountry = 'TR'): string | null {
  if (typeof raw !== 'string') return null;
  let value = raw.trim();
  if (!value) return null;
  value = value.replace(/^tel:/i, '').trim();

  const wa = value.match(/(?:wa\.me\/|api\.whatsapp\.com\/send\/?\?phone=|phone=)\+?(\d{8,15})/i);
  if (wa) value = wa[1];

  const trimmed = value.trim();
  let digits = trimmed.replace(/\D/g, '');
  if (!digits) return null;

  if (trimmed.startsWith('+')) {
    if (digits.length < 8 || digits.length > 15) return null;
    // +90 (0) 532 ... → fazladan trunk sıfırını at
    if (digits.startsWith('900') && digits.length === 13) digits = `90${digits.slice(3)}`;
    return `+${digits}`;
  }

  if (digits.startsWith('00')) {
    const rest = digits.slice(2);
    return rest.length >= 8 && rest.length <= 15 ? `+${rest}` : null;
  }

  const country = (defaultCountry || 'TR').toUpperCase();
  const cc = DIAL_CODES[country] ?? '90';

  if (digits.startsWith(cc)) {
    const national = digits.slice(cc.length);
    if (cc === '90') {
      if (digits.length === 12 && /^[2-5]\d{9}$/.test(national)) return `+${digits}`;
    } else if (digits.length >= cc.length + 6 && digits.length <= 15) {
      return `+${digits}`;
    }
  }

  if (digits.startsWith('0')) digits = digits.slice(1);
  if (cc === '90') {
    return /^[2-5]\d{9}$/.test(digits) ? `+90${digits}` : null;
  }
  if (digits.length >= 6 && digits.length + cc.length <= 15) return `+${cc}${digits}`;
  return null;
}

/** Metin/biyografya içinden e-posta ve telefon çıkarır (sağlayıcı adaptörleri için). */
export function extractContactFromText(text: string | null | undefined, defaultCountry = 'TR'): { email: string | null; phone: string | null } {
  if (typeof text !== 'string' || !text.trim()) return { email: null, phone: null };
  const email = normalizeEmail(text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/)?.[0] ?? null);
  let phone: string | null = null;
  for (const match of text.matchAll(/(?:\+|00)?\d[\d\s().-]{6,18}\d/g)) {
    phone = normalizePhone(match[0], defaultCountry);
    if (phone) break;
  }
  return { email, phone };
}

const CONFIDENCE_RANK: Record<ConfidenceLevel, number> = { verified: 4, high: 3, medium: 2, low: 1, none: 0 };

export function confidenceRank(level: ConfidenceLevel | null | undefined): number {
  return level ? (CONFIDENCE_RANK[level] ?? 0) : 0;
}

/** Sıralama/filtre için düzey etiketi: verified+high → yüksek, medium → orta, low+none → düşük. */
export function confidenceLabel(level: ConfidenceLevel): ConfidenceLabel {
  if (level === 'verified' || level === 'high') return 'yüksek';
  if (level === 'medium') return 'orta';
  return 'düşük';
}

function numericConfidence(n: number): ConfidenceLevel {
  if (n >= 0.9) return 'high';
  if (n >= 0.6) return 'medium';
  if (n > 0) return 'low';
  return 'none';
}

/** Sağlayıcının verdiği confidence değerini (düzey adı veya 0–1 / 0–100 sayı) düzeye çevirir. */
function toConfidenceLevel(value: unknown): ConfidenceLevel | null {
  if (typeof value === 'string') {
    const t = value.trim().toLowerCase();
    if (!t) return null;
    if (t === 'verified' || t === 'doğrulanmış' || t === 'dogrulanmis') return 'verified';
    if (t === 'high' || t === 'yüksek') return 'high';
    if (t === 'medium' || t === 'orta') return 'medium';
    if (t === 'low' || t === 'düşük') return 'low';
    if (t === 'none' || t === 'yok') return 'none';
    const n = Number(t.replace('%', ''));
    if (Number.isFinite(n)) return numericConfidence(t.endsWith('%') || n > 1 ? n / 100 : n);
    return null;
  }
  if (typeof value === 'number' && Number.isFinite(value)) return numericConfidence(value > 1 ? value / 100 : value);
  return null;
}

function deriveConfidence(email: string | null, phone: string | null): ConfidenceLevel {
  return email || phone ? 'high' : 'none';
}

// ─── Kayıt üretimi ───────────────────────────────────────────────────────────

/** Sağlayıcıdan gelen ham takipçi kaydı (alan adları esnek okunur). */
export interface RawFollowerInput {
  fullName?: string | null;
  username?: string | null;
  email?: string | null;
  phone?: string | null;
  sourceUrl?: string | null;
  confidence?: number | string | null;
}

export interface BuildFollowerContext {
  competitor: string;
  profileUrl: string;
  platform?: SocialPlatform;
  collectedAt?: string | Date;
  defaultCountry?: string;
}

function validHttpUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const raw = value.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function isoDate(value: string | Date | undefined): string {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? new Date().toISOString() : value.toISOString();
  if (typeof value === 'string' && value.trim()) {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  return new Date().toISOString();
}

/** Ham takipçi kaydını CompetitorFollower sözleşmesine dönüştürür (normalize + kaynak URL + güven düzeyi). */
export function buildFollower(raw: RawFollowerInput, ctx: BuildFollowerContext): CompetitorFollower {
  const usernameRaw = typeof raw.username === 'string' ? raw.username.trim().replace(/^@+/, '').toLowerCase() : '';
  const username = /^[a-z0-9._-]{1,60}$/.test(usernameRaw) ? usernameRaw : null;
  const fullNameRaw = typeof raw.fullName === 'string' ? raw.fullName.replace(/\s+/g, ' ').trim() : '';
  const fullName = fullNameRaw ? fullNameRaw.slice(0, 120) : null;
  const email = normalizeEmail(raw.email);
  const phone = normalizePhone(raw.phone, ctx.defaultCountry);
  const sourceUrl = validHttpUrl(raw.sourceUrl) ?? followerProfileUrl(ctx.platform, username) ?? validHttpUrl(ctx.profileUrl);
  const competitor = ctx.competitor.trim().replace(/^@+/, '').toLowerCase();
  const explicit = toConfidenceLevel(raw.confidence);
  return {
    fullName,
    username,
    email,
    phone,
    sourceUrl,
    competitor,
    collectedAt: isoDate(ctx.collectedAt),
    confidence: explicit ?? deriveConfidence(email, phone),
  };
}

/** Aynı e-posta / kullanıcı adı / telefona sahip kayıtları tekilleştirir; eksik alanları birleştirir, yüksek güveni korur. */
export function dedupeFollowers(records: CompetitorFollower[]): CompetitorFollower[] {
  const out: CompetitorFollower[] = [];
  const index = new Map<string, number>();
  const keysOf = (r: CompetitorFollower): string[] =>
    [
      r.username ? `u:${r.username.toLowerCase()}` : '',
      r.email ? `e:${r.email.toLowerCase()}` : '',
      r.phone ? `p:${r.phone}` : '',
    ].filter(Boolean);

  for (const record of records) {
    const keys = keysOf(record);
    const hit = keys.map((k) => index.get(k)).find((i): i is number => i !== undefined);
    if (hit === undefined) {
      const pos = out.length;
      out.push(record);
      for (const k of keys) index.set(k, pos);
      continue;
    }
    const prev = out[hit];
    const merged: CompetitorFollower = {
      ...prev,
      fullName: prev.fullName ?? record.fullName,
      username: prev.username ?? record.username,
      email: prev.email ?? record.email,
      phone: prev.phone ?? record.phone,
      sourceUrl: prev.sourceUrl ?? record.sourceUrl,
      confidence: confidenceRank(record.confidence) > confidenceRank(prev.confidence) ? record.confidence : prev.confidence,
    };
    out[hit] = merged;
    for (const k of keysOf(merged)) index.set(k, hit);
  }
  return out.sort((a, b) => confidenceRank(b.confidence) - confidenceRank(a.confidence) || (a.username ?? '').localeCompare(b.username ?? ''));
}

// ─── Sağlayıcı adaptörleri ───────────────────────────────────────────────────

export interface FollowerQuery {
  platform: SocialPlatform;
  username: string;
  profileUrl: string;
  limit: number;
}

export interface FollowerProvider {
  readonly name: string;
  isConfigured(): boolean;
  fetchFollowers(query: FollowerQuery): Promise<RawFollowerInput[]>;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function pickString(o: Record<string, unknown>, names: string[]): string | null {
  for (const name of names) {
    const v = o[name];
    if (typeof v === 'string' && v.trim()) return v.trim();
    if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  }
  return null;
}

/** Farklı sağlayıcı alan adlarını (snake_case / camelCase / contact alt nesnesi) tek biçime indirger. */
function pickRawFollower(item: unknown): RawFollowerInput {
  const o = asRecord(item);
  const contact = asRecord(o.contact);
  const pick = (names: string[]) => pickString(o, names) ?? pickString(contact, names);
  const confidenceRaw = o.confidence ?? o.confidence_score ?? o.confidenceScore ?? o.score ?? contact.confidence ?? null;
  return {
    fullName: pick(['fullName', 'full_name', 'name', 'display_name', 'displayName']),
    username: pick(['username', 'user_name', 'userName', 'handle', 'screen_name', 'screenName', 'unique_id', 'uniqueId']),
    email: pick(['email', 'mail', 'email_address', 'emailAddress', 'contact_email']),
    phone: pick(['phone', 'phone_number', 'phoneNumber', 'tel', 'telephone', 'mobile', 'whatsapp']),
    sourceUrl: pick(['sourceUrl', 'source_url', 'profile_url', 'profileUrl', 'url', 'profile_link']),
    confidence: typeof confidenceRaw === 'number' || typeof confidenceRaw === 'string' ? confidenceRaw : null,
  };
}

function extractList(body: unknown): unknown[] {
  if (Array.isArray(body)) return body;
  const o = asRecord(body);
  for (const key of ['followers', 'data', 'leads', 'results', 'items']) {
    if (Array.isArray(o[key])) return o[key] as unknown[];
  }
  return [];
}

async function fetchJson(fetchImpl: typeof fetch, url: string, headers: Record<string, string>, timeoutMs: number): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let res: Response;
    try {
      res = await fetchImpl(url, { method: 'GET', headers, signal: controller.signal });
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      throw new FollowerProviderError(`Takipçi servisine ulaşılamadı: ${reason}`);
    }
    if (!res.ok) throw new FollowerProviderError(`Takipçi servisi hata döndü (HTTP ${res.status}).`);
    try {
      return await res.json();
    } catch {
      throw new FollowerProviderError('Takipçi servisi geçerli JSON döndürmedi.');
    }
  } finally {
    clearTimeout(timer);
  }
}

export interface HttpFollowerProviderOptions {
  endpoint?: string;
  apiKey?: string | null;
  name?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/** Yapılandırılabilir HTTP JSON adaptörü: COMPETITOR_FOLLOWERS_API_URL (+ COMPETITOR_FOLLOWERS_API_KEY). */
export function createHttpFollowerProvider(options: HttpFollowerProviderOptions = {}): FollowerProvider {
  const endpointOf = () => (options.endpoint ?? process.env.COMPETITOR_FOLLOWERS_API_URL ?? '').trim();
  const keyOf = () => (options.apiKey ?? process.env.COMPETITOR_FOLLOWERS_API_KEY ?? '').trim();
  const fetchImpl = options.fetchImpl ?? fetch;
  return {
    name: options.name ?? 'http',
    isConfigured: () => !!endpointOf(),
    async fetchFollowers(query) {
      const endpoint = endpointOf();
      if (!endpoint) throw new FollowerProviderNotConfiguredError('COMPETITOR_FOLLOWERS_API_URL tanımlı değil.');
      let url: URL;
      try {
        url = new URL(endpoint);
      } catch {
        throw new FollowerProviderError('COMPETITOR_FOLLOWERS_API_URL geçerli bir adres değil.');
      }
      url.searchParams.set('platform', query.platform);
      url.searchParams.set('username', query.username);
      url.searchParams.set('limit', String(query.limit));
      const headers: Record<string, string> = { Accept: 'application/json' };
      const apiKey = keyOf();
      if (apiKey) {
        headers['x-api-key'] = apiKey;
        headers.Authorization = `Bearer ${apiKey}`;
      }
      const body = await fetchJson(fetchImpl, url.toString(), headers, options.timeoutMs ?? 30_000);
      return extractList(body).map(pickRawFollower);
    },
  };
}

function fromScrapeCreatorsFollower(item: unknown): RawFollowerInput | null {
  const o = asRecord(item);
  const username = pickString(o, ['unique_id', 'uniqueId', 'username']);
  if (!username) return null;
  const bio = [pickString(o, ['signature', 'bio']), pickString(o, ['bio_url', 'bioUrl'])].filter(Boolean).join(' ');
  const { email, phone } = extractContactFromText(bio);
  return {
    username,
    fullName: pickString(o, ['nickname', 'full_name', 'fullName']),
    email,
    phone,
    sourceUrl: `https://www.tiktok.com/@${username.toLowerCase()}`,
    confidence: email || phone ? 'high' : 'none',
  };
}

/** ScrapeCreators TikTok takipçi adaptörü — SCRAPECREATORS_API_KEY ile; yalnız TikTok. */
export function createScrapeCreatorsProvider(apiKey?: string, fetchImpl: typeof fetch = fetch): FollowerProvider {
  const keyOf = () => (apiKey ?? process.env.SCRAPECREATORS_API_KEY ?? '').trim();
  return {
    name: 'scrapecreators',
    isConfigured: () => !!keyOf(),
    async fetchFollowers(query) {
      if (query.platform !== 'tiktok') {
        throw new FollowerProviderError('ScrapeCreators yalnız TikTok takipçilerini destekler; Instagram için COMPETITOR_FOLLOWERS_API_URL tanımlayın.');
      }
      const key = keyOf();
      if (!key) throw new FollowerProviderNotConfiguredError('SCRAPECREATORS_API_KEY tanımlı değil.');
      const url = new URL('https://api.scrapecreators.com/v1/tiktok/user/followers');
      url.searchParams.set('handle', query.username);
      const body = await fetchJson(fetchImpl, url.toString(), { Accept: 'application/json', 'x-api-key': key }, 60_000);
      return extractList(body).map(fromScrapeCreatorsFollower).filter((x): x is RawFollowerInput => !!x);
    },
  };
}

/** Sabit kayıtlarla çalışan adaptör (test / elle içe aktarma). */
export function createStaticProvider(records: RawFollowerInput[], options: { name?: string } = {}): FollowerProvider {
  const copy = [...records];
  return {
    name: options.name ?? 'static',
    isConfigured: () => true,
    async fetchFollowers(query) {
      return copy.slice(0, Math.max(0, query.limit));
    },
  };
}

/** Sıra: verilen sağlayıcı → HTTP adaptörü (env) → TikTok ise ScrapeCreators → yoksa null. */
export function resolveFollowerProvider(
  account: Pick<CompetitorAccount, 'platform'>,
  options: { provider?: FollowerProvider | null; fetchImpl?: typeof fetch } = {},
): FollowerProvider | null {
  if (options.provider) return options.provider;
  if (options.provider === null) return null;
  const http = createHttpFollowerProvider({ fetchImpl: options.fetchImpl });
  if (http.isConfigured()) return http;
  if (account.platform === 'tiktok') {
    const scrapeCreators = createScrapeCreatorsProvider(undefined, options.fetchImpl);
    if (scrapeCreators.isConfigured()) return scrapeCreators;
  }
  return null;
}

// ─── Toplama akışı ───────────────────────────────────────────────────────────

export interface CollectCompetitorFollowersOptions {
  provider?: FollowerProvider | null;
  limit?: number;
  now?: Date | string;
  defaultCountry?: string;
  fetchImpl?: typeof fetch;
}

export interface CompetitorFollowersResult {
  competitor: CompetitorAccount;
  provider: string;
  collectedAt: string;
  followers: CompetitorFollower[];
  stats: { total: number; withEmail: number; withPhone: number };
}

/**
 * Rakip sosyal hesap URL'sinden herkese açık takipçi listesini toplar, iletişim bilgilerini
 * normalize eder, tekilleştirir ve kaynak URL + güven düzeyiyle birlikte döndürür.
 * Dış servis anahtarı yoksa FollowerProviderNotConfiguredError fırlatır.
 */
export async function collectCompetitorFollowers(
  input: string | CompetitorAccount,
  options: CollectCompetitorFollowersOptions = {},
): Promise<CompetitorFollowersResult> {
  const account = typeof input === 'string' ? parseCompetitorUrl(input) : input;
  const provider = resolveFollowerProvider(account, { provider: options.provider, fetchImpl: options.fetchImpl });
  if (!provider || !provider.isConfigured()) {
    throw new FollowerProviderNotConfiguredError(
      'Rakip takipçi toplama servisi etkin değil: COMPETITOR_FOLLOWERS_API_URL (+ COMPETITOR_FOLLOWERS_API_KEY) veya TikTok için SCRAPECREATORS_API_KEY tanımlayın.',
    );
  }
  const limit = Math.max(1, Math.min(5000, Math.floor(options.limit ?? 500)));
  const collectedAt = isoDate(options.now);

  let raw: RawFollowerInput[];
  try {
    raw = await provider.fetchFollowers({ ...account, limit });
  } catch (err) {
    if (err instanceof FollowerProviderError) throw err;
    throw new FollowerProviderError(`Takipçiler alınamadı: ${err instanceof Error ? err.message : String(err)}`);
  }

  const followers = dedupeFollowers(
    raw
      .map((row) =>
        buildFollower(row, {
          competitor: account.username,
          profileUrl: account.profileUrl,
          platform: account.platform,
          collectedAt,
          defaultCountry: options.defaultCountry,
        }),
      )
      .filter((f) => !!(f.username || f.email || f.phone)),
  );

  return {
    competitor: account,
    provider: provider.name,
    collectedAt,
    followers,
    stats: {
      total: followers.length,
      withEmail: followers.filter((f) => !!f.email).length,
      withPhone: followers.filter((f) => !!f.phone).length,
    },
  };
}
