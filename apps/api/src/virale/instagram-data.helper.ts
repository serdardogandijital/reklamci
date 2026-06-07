/**
 * Gerçek Instagram veri çekici — provider-agnostic, mock YOK.
 *
 * - Profil temel verisi (isim, takipçi/takip/post): ücretsiz public OG scrape.
 * - Post caption/metrik + hashtag/video arama: Instagram auth'suz engelliyor →
 *   APIFY_TOKEN varsa Apify ile çekilir, yoksa net hata fırlatır.
 *
 * Apify kurmak için: apps/api/.env içine APIFY_TOKEN ekle.
 */

const UA = 'Mozilla/5.0 (compatible; facebookexternalhit/1.1; +http://www.facebook.com/externalhit_uatext.php)';

export interface IgProfile {
  username: string;
  fullName: string | null;
  followers: number | null;
  following: number | null;
  posts: number | null;
  bio: string | null;
  source: 'scrape' | 'apify';
}

export interface IgPost {
  url: string;
  caption: string | null;
  likes: number | null;
  comments: number | null;
  views: number | null;
  author: string | null;
  thumbnail: string | null;
  source: 'apify';
}

/** "686M", "8,474", "1.2K", "12.345" gibi sayıları parse et */
function parseCount(raw: string | undefined): number | null {
  if (!raw) return null;
  const s = raw.trim().replace(/\s/g, '');
  const m = s.match(/^([\d.,]+)\s*([KMBkmb])?$/);
  if (!m) {
    const digits = s.replace(/[.,]/g, '');
    return /^\d+$/.test(digits) ? Number(digits) : null;
  }
  let num = parseFloat(m[1].replace(/,/g, '')); // 8,474 → 8474 ; 1.2 → 1.2
  // Eğer hem nokta hem virgül yoksa ve sadece nokta binlik ayraçsa zaten işlenmedi; basit tut
  const suffix = (m[2] || '').toUpperCase();
  if (suffix === 'K') num *= 1_000;
  else if (suffix === 'M') num *= 1_000_000;
  else if (suffix === 'B') num *= 1_000_000_000;
  return Math.round(num);
}

function extractMeta(html: string, key: string, attr: 'property' | 'name'): string | null {
  const re = new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`, 'i');
  const m = html.match(re);
  if (!m) return null;
  return m[1]
    .replace(/&quot;/g, '"')
    .replace(/&#064;/g, '@')
    .replace(/&#x2022;/g, '•')
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'");
}

const APIFY_TOKEN = () => process.env.APIFY_TOKEN || '';

/** Apify Instagram Scraper actor çalıştır, sonucu döndür */
async function runApify(input: object): Promise<any[]> {
  const token = APIFY_TOKEN();
  if (!token) throw new Error('APIFY_TOKEN yok');
  // apify/instagram-scraper actor — sync çalıştır, dataset döner
  const res = await fetch(
    `https://api.apify.com/v2/acts/apify~instagram-scraper/run-sync-get-dataset-items?token=${token}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
  );
  if (!res.ok) {
    const t = await res.text().catch(() => '');
    throw new Error(`Apify hatası (${res.status}): ${t.slice(0, 200)}`);
  }
  return (await res.json()) as any[];
}

/** Gerçek profil verisi — Apify varsa zengin, yoksa public scrape (temel) */
export async function fetchProfile(username: string): Promise<IgProfile> {
  const handle = username.replace(/^@/, '').trim();
  if (!handle) throw new Error('Kullanıcı adı boş.');

  // Apify yolu (bio + tam veri)
  if (APIFY_TOKEN()) {
    const items = await runApify({
      directUrls: [`https://www.instagram.com/${handle}/`],
      resultsType: 'details',
      resultsLimit: 1,
    });
    const p = items[0];
    if (p) {
      return {
        username: handle,
        fullName: p.fullName ?? null,
        followers: p.followersCount ?? null,
        following: p.followsCount ?? null,
        posts: p.postsCount ?? null,
        bio: p.biography ?? null,
        source: 'apify',
      };
    }
  }

  // Ücretsiz public OG scrape (isim + sayılar)
  const res = await fetch(`https://www.instagram.com/${handle}/`, {
    headers: { 'User-Agent': UA },
    redirect: 'follow',
  });
  if (!res.ok) throw new Error(`Profil çekilemedi (${res.status}) — @${handle} herkese açık mı?`);
  const html = await res.text();

  const title = extractMeta(html, 'og:title', 'property'); // "Name (@handle) • Instagram..."
  const desc = extractMeta(html, 'og:description', 'property'); // "X Followers, Y Following, Z Posts - ..."
  if (!desc && !title) {
    throw new Error(`@${handle} için veri bulunamadı (gizli hesap veya Instagram engeli olabilir).`);
  }

  const fullName = title ? title.split('(')[0].trim() : null;
  const fm = desc?.match(/([\d.,KMBkmb]+)\s*Followers/);
  const gm = desc?.match(/([\d.,KMBkmb]+)\s*Following/);
  const pm = desc?.match(/([\d.,KMBkmb]+)\s*Posts/);

  return {
    username: handle,
    fullName,
    followers: parseCount(fm?.[1]),
    following: parseCount(gm?.[1]),
    posts: parseCount(pm?.[1]),
    bio: null, // OG scrape bio vermiyor — tam bio için APIFY_TOKEN ekle
    source: 'scrape',
  };
}

/** URL'den profil mi post mu olduğunu anla */
export function isProfileUrl(url: string): boolean {
  return !/\/(p|reel|reels|tv)\//i.test(url);
}

/** Gerçek post/reel verisi — sadece Apify (Instagram auth'suz engelliyor) */
export async function fetchPost(url: string): Promise<IgPost> {
  if (!APIFY_TOKEN()) {
    throw new Error(
      'Post/Reel içeriği Instagram tarafından auth\'suz engelleniyor. Otomatik analiz için apps/api/.env içine APIFY_TOKEN ekleyin, ya da caption metnini elle yapıştırın.',
    );
  }
  const items = await runApify({ directUrls: [url], resultsType: 'posts', resultsLimit: 1 });
  const p = items[0];
  if (!p) throw new Error('Post verisi çekilemedi.');
  return {
    url,
    caption: p.caption ?? null,
    likes: p.likesCount ?? null,
    comments: p.commentsCount ?? null,
    views: p.videoViewCount ?? p.videoPlayCount ?? null,
    author: p.ownerUsername ?? null,
    thumbnail: p.displayUrl ?? null,
    source: 'apify',
  };
}

/** Niş/sorguya göre gerçek video/post arama — sadece Apify */
export async function searchPosts(query: string, limit = 12): Promise<IgPost[]> {
  if (!APIFY_TOKEN()) {
    throw new Error(
      'Video/içerik arama gerçek Instagram verisi gerektirir. apps/api/.env içine APIFY_TOKEN ekleyin.',
    );
  }
  const hashtag = query.replace(/[^a-zA-Z0-9çğıöşüÇĞİÖŞÜ]/g, '');
  const items = await runApify({
    search: query,
    searchType: 'hashtag',
    hashtags: [hashtag],
    resultsType: 'posts',
    resultsLimit: limit,
  });
  return items.map((p) => ({
    url: p.url ?? '',
    caption: p.caption ?? null,
    likes: p.likesCount ?? null,
    comments: p.commentsCount ?? null,
    views: p.videoViewCount ?? p.videoPlayCount ?? null,
    author: p.ownerUsername ?? null,
    thumbnail: p.displayUrl ?? null,
    source: 'apify' as const,
  }));
}

/** Bir hesabın son N postunu çek (best/weak karşılaştırması için) — sadece Apify */
export async function fetchAccountPosts(username: string, limit = 12): Promise<IgPost[]> {
  if (!APIFY_TOKEN()) {
    throw new Error(
      'İçerik karşılaştırması hesabın gerçek post metriklerini gerektirir. apps/api/.env içine APIFY_TOKEN ekleyin.',
    );
  }
  const handle = username.replace(/^@/, '').trim();
  const items = await runApify({
    directUrls: [`https://www.instagram.com/${handle}/`],
    resultsType: 'posts',
    resultsLimit: limit,
  });
  return items.map((p) => ({
    url: p.url ?? '',
    caption: p.caption ?? null,
    likes: p.likesCount ?? null,
    comments: p.commentsCount ?? null,
    views: p.videoViewCount ?? p.videoPlayCount ?? null,
    author: p.ownerUsername ?? handle,
    thumbnail: p.displayUrl ?? null,
    source: 'apify' as const,
  }));
}
