/**
 * Ücretsiz public Instagram profil verisi — mock YOK, üçüncü parti YOK.
 *
 * Sadece public profil sayfasının OG meta etiketlerini okur (isim + takipçi/takip/post).
 * Bağlı hesapla zengin veri (bio, media, insights) için resmi Graph API kullanılır
 * (bkz. InstagramService.getBusinessDiscovery / fetchMedia).
 */

const UA =
  'Mozilla/5.0 (compatible; facebookexternalhit/1.1; +http://www.facebook.com/externalhit_uatext.php)';

export interface IgProfile {
  username: string;
  fullName: string | null;
  followers: number | null;
  following: number | null;
  posts: number | null;
  bio: string | null;
  source: 'scrape' | 'graph';
}

/** "686M", "8,474", "1.2K" gibi sayıları parse et */
function parseCount(raw: string | undefined): number | null {
  if (!raw) return null;
  const s = raw.trim().replace(/\s/g, '');
  const m = s.match(/^([\d.,]+)\s*([KMBkmb])?$/);
  if (!m) {
    const digits = s.replace(/[.,]/g, '');
    return /^\d+$/.test(digits) ? Number(digits) : null;
  }
  let num = parseFloat(m[1].replace(/,/g, ''));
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

/** Ücretsiz public profil verisi (isim + sayılar). Bio gelmez — onun için Graph API. */
export async function fetchProfile(username: string): Promise<IgProfile> {
  const handle = username.replace(/^@/, '').trim();
  if (!handle) throw new Error('Kullanıcı adı boş.');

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
    bio: null,
    source: 'scrape',
  };
}

/** URL profil mi (post/reel değil)? */
export function isProfileUrl(url: string): boolean {
  return !/\/(p|reel|reels|tv)\//i.test(url);
}
