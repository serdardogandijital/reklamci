/**
 * Reklam Radarı — Rakip Takipçileri: ücretsiz, anahtarsız Instagram web kaynağı.
 *
 * Kullanıcının kendi Instagram oturum çereziyle (INSTAGRAM_SESSION_ID / INSTAGRAM_COOKIE) Instagram'ın
 * web istemcisinin kullandığı uçları çağırır; Apify/ScrapeCreators anahtarı gerekmez:
 *  - takipçi listesi : GET /api/v1/friendships/{pk}/followers/?count=50&search_surface=follow_list_page
 *  - profil zenginleştirme : POST /api/graphql (PolarisProfilePageContentQuery, doc_id)
 *  - isteğe bağlı site e-postası : takipçinin web sitesi HTML'inden e-posta çıkarma (deep)
 * Instagram, GraphQL uçlarında tarayıcı TLS parmak izi beklediği için istekler curl-impersonate ile atılır
 * (INSTAGRAM_CURL_BIN, varsayılan /opt/reklamci/bin/curl-impersonate).
 */

import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const IG_BASE = 'https://www.instagram.com';
const IG_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const IG_APP_ID = '936619743392459';
const IG_ASBD_ID = '359341';
const PROFILE_DOC_ID = '29442174885450179';
const DEFAULT_BIN = '/opt/reklamci/bin/curl-impersonate';
const IMPERSONATE = 'chrome150';
const TOKEN_TTL_MS = 10 * 60_000;

const PROFILE_RELAY_FLAGS: Record<string, boolean> = {
  __relay_internal__pv__PolarisCannesGuardianExperienceEnabledrelayprovider: true,
  __relay_internal__pv__PolarisCASB976ProfileEnabledrelayprovider: false,
  __relay_internal__pv__PolarisProfileInformTreatmentBannerEnabledrelayprovider: false,
  __relay_internal__pv__PolarisWebSchoolsEnabledrelayprovider: false,
  __relay_internal__pv__PolarisProfileRingsGradientEnabledrelayprovider: true,
  __relay_internal__pv__PolarisLegalReportEnabledrelayprovider: false,
  __relay_internal__pv__PolarisRepostsConsumptionEnabledrelayprovider: false,
  __relay_internal__pv__PolarisShortDramaEnabledrelayprovider: true,
};

export class IgWebError extends Error {}

export interface IgSession {
  cookie: string;
  csrf: string;
}

export interface IgRawFollower {
  pk: string;
  username: string;
  fullName: string | null;
  isVerified: boolean;
}

function curlBin(): string | null {
  const bin = (process.env.INSTAGRAM_CURL_BIN || DEFAULT_BIN).trim();
  if (bin === 'curl' || existsSync(bin)) return bin;
  return null;
}

export function instagramSession(): IgSession | null {
  const full = process.env.INSTAGRAM_COOKIE?.trim();
  const sid = process.env.INSTAGRAM_SESSION_ID?.trim();
  const csrfEnv = process.env.INSTAGRAM_CSRF_TOKEN?.trim() || '';
  if (full) {
    const csrf = csrfEnv || /(?:^|;\s*)csrftoken=([^;]+)/.exec(full)?.[1] || '';
    return { cookie: full, csrf };
  }
  if (!sid) return null;
  const parts = [`sessionid=${sid}`];
  const dsUserId = process.env.INSTAGRAM_DS_USER_ID?.trim();
  if (dsUserId) parts.push(`ds_user_id=${dsUserId}`);
  if (csrfEnv) parts.push(`csrftoken=${csrfEnv}`);
  return { cookie: parts.join('; '), csrf: csrfEnv };
}

export function instagramWebConfigured(): boolean {
  return !!instagramSession() && !!curlBin();
}

function headerArgs(headers: Record<string, string>): string[] {
  return Object.entries(headers).flatMap(([k, v]) => ['-H', `${k}: ${v}`]);
}

function baseHeaders(session: IgSession, extra: Record<string, string> = {}): Record<string, string> {
  return {
    'user-agent': IG_UA,
    cookie: session.cookie,
    'accept-language': 'tr-TR,tr;q=0.9',
    'x-ig-app-id': IG_APP_ID,
    'x-asbd-id': IG_ASBD_ID,
    'x-csrftoken': session.csrf,
    'x-ig-max-touch-points': '0',
    'x-requested-with': 'XMLHttpRequest',
    ...extra,
  };
}

async function runCurl(args: string[], timeoutSec = 30): Promise<string> {
  const bin = curlBin();
  if (!bin) throw new IgWebError('Ücretsiz Instagram kaynağı için curl-impersonate ikilisi bulunamadı (INSTAGRAM_CURL_BIN).');
  const impersonate = bin === 'curl' ? [] : ['--impersonate', IMPERSONATE];
  try {
    const { stdout } = await execFileAsync(
      bin,
      ['-s', '--compressed', '--max-time', String(timeoutSec), ...impersonate, ...args],
      { maxBuffer: 32 * 1024 * 1024 },
    );
    return stdout;
  } catch {
    throw new IgWebError("Instagram'a ulaşılamadı, biraz sonra tekrar deneyin.");
  }
}

function randomGroup(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

const webSessionId = () => `${randomGroup()}:${randomGroup()}:${randomGroup()}`;

interface IgTokens {
  claim: string;
  lsd: string;
  dtsg: string;
  html: string;
  at: number;
}

let tokenCache: IgTokens | null = null;

async function fetchClaim(session: IgSession): Promise<string> {
  const out = await runCurl([
    '-i',
    '-X',
    'POST',
    `${IG_BASE}/api/v1/web/fxcal/ig_sso_users/`,
    ...headerArgs(
      baseHeaders(session, {
        accept: '*/*',
        'content-type': 'application/x-www-form-urlencoded',
        'x-ig-www-claim': '0',
        referer: `${IG_BASE}/`,
      }),
    ),
    '-d',
    '',
  ]);
  const claim = /^x-ig-set-www-claim:\s*(\S+)/im.exec(out)?.[1];
  if (!claim) {
    throw new IgWebError('Instagram oturumu geçersiz veya süresi dolmuş; INSTAGRAM_SESSION_ID ayarını yenileyin.');
  }
  return claim;
}

async function loadTokens(session: IgSession, username: string, force = false): Promise<IgTokens> {
  if (!force && tokenCache && Date.now() - tokenCache.at < TOKEN_TTL_MS) return tokenCache;
  const claim = await fetchClaim(session);
  const html = await runCurl([
    ...headerArgs(baseHeaders(session, { accept: 'text/html,application/xhtml+xml', referer: `${IG_BASE}/` })),
    `${IG_BASE}/${encodeURIComponent(username)}/`,
  ]);
  const lsd = /"LSD",\[\],\{"token":"([^"]+)"/.exec(html)?.[1];
  const dtsg = /"DTSGInitialData",\[\],\{"token":"([^"]+)"/.exec(html)?.[1];
  if (!lsd || !dtsg) throw new IgWebError('Instagram oturum belirteçleri alınamadı.');
  tokenCache = { claim, lsd, dtsg, html, at: Date.now() };
  return tokenCache;
}

export function profileIdFromHtml(html: string): string | null {
  return /"profile_id":"(\d+)"/.exec(html)?.[1] ?? null;
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const cleanUsername = (v: unknown) => str(v).replace(/^@/, '').toLowerCase();
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Rakibin takipçi listesini Instagram web API'sinden çeker (ücretsiz, oturum çereziyle). */
export async function igFetchFollowers(username: string, limit: number): Promise<IgRawFollower[]> {
  const session = instagramSession();
  if (!session) throw new IgWebError('Instagram oturumu tanımlı değil.');
  const tokens = await loadTokens(session, username);
  const pk = profileIdFromHtml(tokens.html);
  if (!pk) throw new IgWebError(`@${username} için takipçi listesi alınamadı (hesap bulunamadı ya da gizli).`);

  const out: IgRawFollower[] = [];
  const seen = new Set<string>();
  let maxId: string | null = null;
  const wsid = webSessionId();
  for (let page = 0; page < 80 && out.length < limit; page++) {
    const query = `count=50&search_surface=follow_list_page${maxId ? `&max_id=${encodeURIComponent(maxId)}` : ''}`;
    const url = `${IG_BASE}/api/v1/friendships/${pk}/followers/?${query}`;
    const text = await runCurl([
      ...headerArgs(
        baseHeaders(session, {
          accept: '*/*',
          referer: `${IG_BASE}/${username}/`,
          'x-ig-www-claim': tokens.claim,
          'x-web-session-id': wsid,
        }),
      ),
      url,
    ]);
    let data: { users?: Record<string, unknown>[]; has_more?: boolean; next_max_id?: string };
    try {
      data = JSON.parse(text);
    } catch {
      throw new IgWebError('Takipçi listesi alınamadı (Instagram beklenen yanıtı vermedi), biraz sonra tekrar deneyin.');
    }
    const users = Array.isArray(data.users) ? data.users : [];
    for (const u of users) {
      const uname = cleanUsername(u.username);
      if (!/^[a-z0-9._]{1,30}$/.test(uname) || seen.has(uname)) continue;
      seen.add(uname);
      out.push({ pk: str(u.pk ?? u.pk_id ?? u.id), username: uname, fullName: str(u.full_name) || null, isVerified: Boolean(u.is_verified) });
      if (out.length >= limit) break;
    }
    if (!data.has_more || !data.next_max_id || data.next_max_id === maxId) break;
    maxId = data.next_max_id;
    await sleep(250);
  }
  return out;
}

/** Takipçinin profil verisini GraphQL persisted query ile çeker (bio, site, kategori, sayılar...). */
export async function igProfileByPk(pk: string, username: string): Promise<Record<string, unknown>> {
  const session = instagramSession();
  if (!session) throw new IgWebError('Instagram oturumu tanımlı değil.');
  for (let attempt = 0; attempt < 2; attempt++) {
    const tokens = await loadTokens(session, username, attempt > 0);
    const variables = { enable_integrity_filters: true, ...PROFILE_RELAY_FLAGS, id: pk };
    const body = [
      ['av', '0'],
      ['__d', 'www'],
      ['__user', '0'],
      ['__a', '1'],
      ['doc_id', PROFILE_DOC_ID],
      ['variables', JSON.stringify(variables)],
      ['server_timestamps', 'true'],
      ['fb_api_caller_class', 'RelayModern'],
      ['fb_api_req_friendly_name', 'PolarisProfilePageContentQuery'],
      ['lsd', tokens.lsd],
      ['fb_dtsg', tokens.dtsg],
    ]
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join('&');
    const stdout = await runCurl([
      '-X',
      'POST',
      `${IG_BASE}/api/graphql`,
      '--data-binary',
      body,
      ...headerArgs(
        baseHeaders(session, {
          accept: '*/*',
          'content-type': 'application/x-www-form-urlencoded',
          referer: `${IG_BASE}/${username}/`,
          'x-fb-lsd': tokens.lsd,
          'x-fb-friendly-name': 'PolarisProfilePageContentQuery',
          'x-ig-www-claim': tokens.claim,
        }),
      ),
    ]);
    try {
      const parsed = JSON.parse(stdout) as { data?: { user?: Record<string, unknown> } };
      if (parsed?.data?.user) return parsed.data.user;
    } catch {
      // yanıt JSON değil (ör. oturum/moderasyon sayfası) — belirteçleri yenileyip bir kez daha dene
    }
  }
  throw new IgWebError('Profil bilgisi alınamadı.');
}

/** Takipçinin web sitesinden herkese açık e-posta adresini çıkarır (derin tarama). */
export async function igFindWebsiteEmail(website: string): Promise<{ email: string; sourceUrl: string } | null> {
  try {
    const html = await runCurl(
      [
        '-L',
        '--max-time',
        '15',
        ...headerArgs({ accept: 'text/html,application/xhtml+xml', 'accept-language': 'tr-TR,tr;q=0.9' }),
        website,
      ],
      20,
    );
    const candidates = html.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi) ?? [];
    const badTld = /\.(png|jpe?g|gif|webp|svg|css|js)$/i;
    const skip = /(sentry|wixpress|example\.|domain\.|yourdomain|@email\.com|@site\.com|\.png|@2x)/i;
    const found = candidates.map((e) => e.toLowerCase()).find((e) => !badTld.test(e) && !skip.test(e) && e.length <= 80);
    return found ? { email: found, sourceUrl: website } : null;
  } catch {
    return null;
  }
}
