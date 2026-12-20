/**
 * Reklam Radarı — Rakip Takipçileri: veri modeli, filtre, güven düzeyi, CSV/XLSX biçimlendirme.
 * Saf fonksiyonlar (ağ yok); rakip takipçileri listesi hedef modeli docs/reklam-radari-mailerfind-referans.md'ye dayanır.
 */

import { buildXlsx, type Cell } from '../common/xlsx';

export type EmailSource = 'profile' | 'website' | 'manual' | 'none';
export type Confidence = 'verified' | 'high' | 'medium' | 'low' | 'none';
export type EmailType = 'b2b' | 'b2c' | 'unknown';

export interface FollowerProfileData {
  fullName: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  emailSource: EmailSource;
  phoneSource: EmailSource;
  emailSourceUrl: string | null;
  bio: string | null;
  followers: number | null;
  following: number | null;
  posts: number | null;
  isBusiness: boolean;
  isVerified: boolean;
  category: string | null;
  city: string | null;
}

export const EMPTY_PROFILE: FollowerProfileData = {
  fullName: null,
  email: null,
  phone: null,
  website: null,
  emailSource: 'none',
  phoneSource: 'none',
  emailSourceUrl: null,
  bio: null,
  followers: null,
  following: null,
  posts: null,
  isBusiness: false,
  isVerified: false,
  category: null,
  city: null,
};

export interface FollowerLead extends FollowerProfileData {
  competitorName: string;
  competitorUsername: string;
  username: string;
  profileUrl: string;
  sourceUrl: string;
  collectedAt: string;
  enrichedAt: string | null;
  confidence: Confidence;
  confidenceScore: number;
  emailType: EmailType;
  emailStatus: 'unverified' | 'valid' | 'invalid' | 'unknown';
  scanId: string;
}

const FREE_MAIL = new Set([
  'gmail.com', 'googlemail.com', 'hotmail.com', 'hotmail.fr', 'outlook.com', 'outlook.fr', 'live.com', 'msn.com',
  'yahoo.com', 'yahoo.fr', 'icloud.com', 'me.com', 'aol.com', 'mail.ru', 'yandex.ru', 'yandex.com', 'proton.me', 'protonmail.com', 'gmx.com',
]);

export function emailTypeOf(email: string | null): EmailType {
  if (!email) return 'unknown';
  const domain = email.toLowerCase().split('@')[1] ?? '';
  if (!domain) return 'unknown';
  return FREE_MAIL.has(domain) ? 'b2c' : 'b2b';
}

const CONFIDENCE_SCORE: Record<Confidence, number> = { verified: 100, high: 80, medium: 60, low: 30, none: 0 };
const CONFIDENCE_RANK: Record<Confidence, number> = { none: 0, low: 1, medium: 2, high: 3, verified: 4 };

export function confidenceOf(emailSource: EmailSource, phoneSource: EmailSource, emailStatus: FollowerLead['emailStatus'] = 'unverified'): Confidence {
  if (emailStatus === 'valid' && (emailSource !== 'none' || phoneSource !== 'none')) return 'verified';
  const rank = (s: EmailSource): number => (s === 'profile' || s === 'manual' ? 3 : s === 'website' ? 2 : 0);
  const best = Math.max(rank(emailSource), rank(phoneSource));
  if (best === 3) return 'high';
  if (best === 2) return 'medium';
  if (best === 1) return 'low';
  return 'none';
}

export function makeLead(
  raw: { username: string; isVerified?: boolean },
  p: FollowerProfileData,
  ctx: { competitorName: string; competitorUsername: string; sourceUrl: string; scanId: string; collectedAt: string; enrichedAt: string | null },
): FollowerLead {
  const email = p.email ? p.email.trim().toLowerCase() : null;
  const confidence = confidenceOf(p.emailSource, p.phoneSource);
  return {
    ...p,
    email: email || null,
    competitorName: ctx.competitorName,
    competitorUsername: ctx.competitorUsername,
    username: raw.username,
    profileUrl: `https://www.instagram.com/${raw.username}/`,
    sourceUrl: ctx.sourceUrl,
    collectedAt: ctx.collectedAt,
    enrichedAt: ctx.enrichedAt,
    confidence,
    confidenceScore: confidence === 'verified' ? 98 : CONFIDENCE_SCORE[confidence],
    emailType: emailTypeOf(email),
    emailStatus: confidence === 'verified' ? 'valid' : 'unverified',
    isVerified: Boolean(raw.isVerified || p.isVerified),
    scanId: ctx.scanId,
  };
}

export interface LeadFilters {
  /** Serbest arama: ad, kullanıcı adı, e-posta, telefon, web sitesi ve rakip adında birlikte arar. */
  q?: string;
  hasEmail?: boolean;
  hasPhone?: boolean;
  hasWebsite?: boolean;
  emailType?: EmailType | 'all';
  minConfidence?: Confidence;
  usernameContains?: string;
  bioContains?: string;
  city?: string;
  followersMin?: number;
  followersMax?: number;
  isBusiness?: boolean;
  isVerified?: boolean;
  includeWithoutEmail?: boolean;
  sort?: 'confidence' | 'followers' | 'collectedAt' | 'email';
}

export function filterLeads(leads: FollowerLead[], f: LeadFilters, forExport = false): FollowerLead[] {
  const q = (f.usernameContains ?? '').trim().toLocaleLowerCase('tr');
  const bioQ = (f.bioContains ?? '').trim().toLocaleLowerCase('tr');
  const cityQ = (f.city ?? '').trim().toLocaleLowerCase('tr');
  const anyQ = (f.q ?? '').trim().toLocaleLowerCase('tr');
  const minRank = f.minConfidence ? CONFIDENCE_RANK[f.minConfidence] : 0;
  const exportEmail = forExport && !f.includeWithoutEmail;

  const out = leads.filter((l) => {
    if (exportEmail && !l.email) return false;
    if (f.hasEmail !== undefined && Boolean(l.email) !== f.hasEmail) return false;
    if (f.hasPhone !== undefined && Boolean(l.phone) !== f.hasPhone) return false;
    if (f.hasWebsite !== undefined && Boolean(l.website) !== f.hasWebsite) return false;
    if (f.emailType && f.emailType !== 'all' && l.emailType !== f.emailType) return false;
    if (minRank && CONFIDENCE_RANK[l.confidence] < minRank) return false;
    if (q && !l.username.toLocaleLowerCase('tr').includes(q)) return false;
    if (bioQ && !(l.bio ?? '').toLocaleLowerCase('tr').includes(bioQ)) return false;
    if (cityQ && !(l.city ?? '').toLocaleLowerCase('tr').includes(cityQ)) return false;
    if (
      anyQ &&
      ![l.fullName, l.username, l.email, l.phone, l.website, l.competitorName].some((v) =>
        (v ?? '').toLocaleLowerCase('tr').includes(anyQ),
      )
    ) return false;
    if (f.followersMin !== undefined && (l.followers ?? 0) < f.followersMin) return false;
    if (f.followersMax !== undefined && (l.followers ?? 0) > f.followersMax) return false;
    if (f.isBusiness !== undefined && l.isBusiness !== f.isBusiness) return false;
    if (f.isVerified !== undefined && l.isVerified !== f.isVerified) return false;
    return true;
  });

  const sort = f.sort ?? 'confidence';
  return out.sort((a, b) => {
    if (sort === 'followers') return (b.followers ?? 0) - (a.followers ?? 0);
    if (sort === 'collectedAt') return b.collectedAt.localeCompare(a.collectedAt);
    if (sort === 'email') return (b.email ? 1 : 0) - (a.email ? 1 : 0) || b.confidenceScore - a.confidenceScore;
    return b.confidenceScore - a.confidenceScore || (b.followers ?? 0) - (a.followers ?? 0);
  });
}

// ─── Dışa aktarma ──────────────────────────────────────────────────────────

export const CSV_CORE_HEADERS = [
  'competitor', 'competitor_username', 'full_name', 'username', 'email', 'phone', 'website',
  'email_source', 'phone_source', 'profile_url', 'source_url', 'collected_at', 'confidence',
];

export const CSV_FULL_HEADERS = [
  'competitor', 'competitor_username', 'competitors', 'full_name', 'first_name', 'last_name', 'username', 'email',
  'email_type', 'email_status', 'email_source', 'phone', 'phone_source', 'website', 'email_source_url', 'profile_url',
  'source_url', 'source_type', 'collected_at', 'enriched_at', 'confidence', 'confidence_score', 'city', 'country',
  'language', 'followers', 'following', 'posts', 'is_business', 'is_verified', 'category', 'bio', 'scan_id',
];

export const XLSX_HEADERS = [
  'Rakip', 'Rakip Kullanıcı Adı', 'Ad Soyad', 'Kullanıcı Adı', 'E-posta', 'Telefon', 'Web Sitesi',
  'E-posta Kaynağı', 'Telefon Kaynağı', 'Profil URL', 'Kaynak URL', 'Toplanma Tarihi', 'Güven Düzeyi',
  'E-posta Tipi', 'Güven Puanı', 'Takipçi', 'Takip Edilen', 'Gönderi', 'İşletme Hesabı', 'Doğrulanmış Hesap', 'Kategori', 'Biyografi', 'Şehir',
];

function splitName(full: string | null): [string, string] {
  const parts = (full ?? '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return ['', ''];
  if (parts.length === 1) return [parts[0], ''];
  return [parts[0], parts.slice(1).join(' ')];
}

function coreCells(l: FollowerLead): string[] {
  return [
    l.competitorName, l.competitorUsername, l.fullName ?? '', l.username, l.email ?? '', l.phone ?? '', l.website ?? '',
    l.emailSource, l.phoneSource, l.profileUrl, l.sourceUrl, l.collectedAt, l.confidence,
  ];
}

function fullCells(l: FollowerLead): string[] {
  const [first, last] = splitName(l.fullName);
  return [
    l.competitorName, l.competitorUsername, l.competitorUsername, l.fullName ?? '', first, last, l.username, l.email ?? '',
    l.emailType, l.emailStatus, l.emailSource, l.phone ?? '', l.phoneSource, l.website ?? '', l.emailSourceUrl ?? '',
    l.profileUrl, l.sourceUrl, 'followers', l.collectedAt, l.enrichedAt ?? '', l.confidence, String(l.confidenceScore),
    l.city ?? '', '', '', l.followers != null ? String(l.followers) : '', l.following != null ? String(l.following) : '',
    l.posts != null ? String(l.posts) : '', l.isBusiness ? '1' : '0', l.isVerified ? '1' : '0', l.category ?? '', l.bio ?? '', l.scanId,
  ];
}

/** CSV hücresi: formül enjeksiyonuna karşı metin alanları korunur; telefon '+' işaretiyle başlayabildiği için ham bırakılır. */
export function csvCell(value: string, isPhone = false): string {
  const safe = !isPhone && /^[\s\uFEFF]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function followersCsv(leads: FollowerLead[], full = false): string {
  const headers = full ? CSV_FULL_HEADERS : CSV_CORE_HEADERS;
  const lines = leads.map((l) => {
    const cells = full ? fullCells(l) : coreCells(l);
    return cells.map((c) => csvCell(c, c === l.phone && !!l.phone)).join(',');
  });
  return '\uFEFF' + [headers.join(','), ...lines].join('\r\n') + '\r\n';
}

export function followersXlsx(leads: FollowerLead[]): Buffer {
  const rows: Cell[][] = leads.map((l) => [
    l.competitorName, l.competitorUsername, l.fullName ?? '', l.username, l.email ?? '', l.phone ?? '', l.website ?? '',
    l.emailSource, l.phoneSource, l.profileUrl, l.sourceUrl, l.collectedAt, l.confidence,
    l.emailType, l.confidenceScore, l.followers ?? '', l.following ?? '', l.posts ?? '',
    l.isBusiness ? 1 : 0, l.isVerified ? 1 : 0, l.category ?? '', l.bio ?? '', l.city ?? '',
  ]);
  return buildXlsx('Takipçi Listesi', XLSX_HEADERS, rows, [22, 20, 24, 20, 28, 16, 24, 14, 14, 38, 38, 22, 12, 10, 11, 11, 12, 10, 12, 14, 16, 40, 14]);
}

export function slugify(input: string): string {
  const map: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', İ: 'i', Ç: 'c', Ğ: 'g', Ö: 'o', Ş: 's', Ü: 'u' };
  return input.toLocaleLowerCase('tr').replace(/[çğıöşüİÇĞÖŞÜ]/g, (ch) => map[ch] ?? ch).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'rakip';
}
