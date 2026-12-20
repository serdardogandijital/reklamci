/**
 * Reklam Radarı — rakip takipçi listesi dışa aktarma (CSV / XLSX).
 *
 * Sözleşme: docs/reklam-radari-mailerfind-referans.md
 *  - Varsayılan indirme yalnız e-postası olanları içerir (includeWithoutEmail=true tümü).
 *  - CSV: UTF-8 BOM, virgül, CRLF, RFC 4180 kaçışı, formül enjeksiyonuna karşı ' öneki (telefon + korunur).
 *  - XLSX: tek sayfa "Takipçi Listesi", Türkçe başlıklar, donmuş başlık + otomatik filtre.
 *  - Dosya adı: reklam-radari-takipci-{rakipSlug}-{YYYY-MM-DD}.{csv|xlsx}
 */
import { buildXlsx, XLSX_MIME, type Cell } from '../../common/xlsx';

export type ConfidenceLevel = 'verified' | 'high' | 'medium' | 'low' | 'none';
export type ContactFilter = 'any' | 'email' | 'phone' | 'both';
export type LeadExportScope = 'core' | 'full';
export type LeadExportFormat = 'csv' | 'xlsx';
export type LeadExportSort = 'confidence' | 'followers' | 'collectedAt' | 'email';

export const CONFIDENCE_RANK: Record<ConfidenceLevel, number> = { none: 0, low: 1, medium: 2, high: 3, verified: 4 };
export const CONFIDENCE_SCORE: Record<ConfidenceLevel, number> = { verified: 95, high: 80, medium: 60, low: 30, none: 0 };

/** competitorFollowers kaydı (w4) ile yapısal olarak uyumlu takipçi satırı. */
export interface CompetitorFollowerLead {
  competitorName?: string | null;
  competitorUsername?: string | null;
  competitor?: string | null;
  competitors?: string | string[] | null;
  fullName?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  username?: string | null;
  email?: string | null;
  emailType?: string | null;
  emailStatus?: string | null;
  emailSource?: string | null;
  phone?: string | null;
  phoneSource?: string | null;
  website?: string | null;
  emailSourceUrl?: string | null;
  profileUrl?: string | null;
  sourceUrl?: string | null;
  sourceType?: string | null;
  collectedAt?: string | Date | null;
  enrichedAt?: string | Date | null;
  confidence?: ConfidenceLevel | number | string | null;
  confidenceScore?: number | null;
  city?: string | null;
  country?: string | null;
  language?: string | null;
  followers?: number | null;
  following?: number | null;
  posts?: number | null;
  isBusiness?: boolean | number | null;
  isVerified?: boolean | number | null;
  category?: string | null;
  bio?: string | null;
  engagementRate?: number | null;
  scanId?: string | null;
}

export interface LeadExportFilters {
  hasEmail?: boolean;
  hasPhone?: boolean;
  hasWebsite?: boolean;
  includeWithoutEmail?: boolean;
  emailType?: 'all' | 'b2b' | 'b2c' | string;
  minConfidence?: ConfidenceLevel | number | string;
  emailStatus?: string;
  competitor?: string | string[];
  usernameContains?: string;
  bioContains?: string;
  city?: string;
  followersMin?: number;
  followersMax?: number;
  followingMin?: number;
  followingMax?: number;
  isBusiness?: boolean;
  isVerified?: boolean;
  /** Arayüz kısayolu: any | email | phone | both */
  contact?: ContactFilter;
  /** Arayüz arama kutusu: ad, kullanıcı adı, e-posta, telefon, rakip, site */
  q?: string;
  sort?: LeadExportSort;
}

export interface LeadExportOptions {
  scope?: LeadExportScope;
  competitorSlug?: string;
  competitor?: string;
  date?: Date;
}

export interface LeadExportResult {
  filename: string;
  contentType: string;
  disposition: string;
  body: string | Buffer;
  count: number;
  format: LeadExportFormat;
}

export interface DownloadResponse {
  setHeader(name: string, value: string): unknown;
  send(body: unknown): unknown;
}

interface ColumnDef {
  key: string;
  csv: string;
  xlsx: string;
  width: number;
  phone?: boolean;
  numeric?: boolean;
}

const COLUMNS: ColumnDef[] = [
  { key: 'competitor', csv: 'competitor', xlsx: 'Rakip', width: 22 },
  { key: 'competitorUsername', csv: 'competitor_username', xlsx: 'Rakip Kullanıcı Adı', width: 20 },
  { key: 'competitors', csv: 'competitors', xlsx: 'Rakipler', width: 24 },
  { key: 'fullName', csv: 'full_name', xlsx: 'Ad Soyad', width: 24 },
  { key: 'firstName', csv: 'first_name', xlsx: 'Ad', width: 14 },
  { key: 'lastName', csv: 'last_name', xlsx: 'Soyad', width: 16 },
  { key: 'username', csv: 'username', xlsx: 'Kullanıcı Adı', width: 22 },
  { key: 'email', csv: 'email', xlsx: 'E-posta', width: 30 },
  { key: 'emailType', csv: 'email_type', xlsx: 'E-posta Tipi', width: 13 },
  { key: 'emailStatus', csv: 'email_status', xlsx: 'E-posta Durumu', width: 15 },
  { key: 'emailSource', csv: 'email_source', xlsx: 'E-posta Kaynağı', width: 15 },
  { key: 'phone', csv: 'phone', xlsx: 'Telefon', width: 16, phone: true },
  { key: 'phoneSource', csv: 'phone_source', xlsx: 'Telefon Kaynağı', width: 15 },
  { key: 'website', csv: 'website', xlsx: 'Web Sitesi', width: 26 },
  { key: 'emailSourceUrl', csv: 'email_source_url', xlsx: 'İletişim Kaynak URL', width: 32 },
  { key: 'profileUrl', csv: 'profile_url', xlsx: 'Profil URL', width: 36 },
  { key: 'sourceUrl', csv: 'source_url', xlsx: 'Kaynak URL', width: 36 },
  { key: 'sourceType', csv: 'source_type', xlsx: 'Kaynak Türü', width: 12 },
  { key: 'collectedAt', csv: 'collected_at', xlsx: 'Toplanma Tarihi', width: 22 },
  { key: 'enrichedAt', csv: 'enriched_at', xlsx: 'Zenginleştirme Tarihi', width: 22 },
  { key: 'confidence', csv: 'confidence', xlsx: 'Güven Düzeyi', width: 13 },
  { key: 'confidenceScore', csv: 'confidence_score', xlsx: 'Güven Puanı', width: 12, numeric: true },
  { key: 'city', csv: 'city', xlsx: 'Şehir', width: 14 },
  { key: 'country', csv: 'country', xlsx: 'Ülke', width: 12 },
  { key: 'language', csv: 'language', xlsx: 'Dil', width: 10 },
  { key: 'followers', csv: 'followers', xlsx: 'Takipçi', width: 11, numeric: true },
  { key: 'following', csv: 'following', xlsx: 'Takip Edilen', width: 12, numeric: true },
  { key: 'posts', csv: 'posts', xlsx: 'Gönderi', width: 10, numeric: true },
  { key: 'isBusiness', csv: 'is_business', xlsx: 'İşletme Hesabı', width: 13, numeric: true },
  { key: 'isVerified', csv: 'is_verified', xlsx: 'Doğrulanmış Hesap', width: 15, numeric: true },
  { key: 'category', csv: 'category', xlsx: 'Kategori', width: 16 },
  { key: 'bio', csv: 'bio', xlsx: 'Biyografi', width: 40 },
  { key: 'scanId', csv: 'scan_id', xlsx: 'Tarama No', width: 20 },
];

const COLUMN_BY_KEY: Record<string, ColumnDef> = Object.fromEntries(COLUMNS.map((c) => [c.key, c]));

/** 4.2 — varsayılan indirme (çekirdek) sütun sırası. */
export const CORE_ORDER = [
  'competitor', 'competitorUsername', 'fullName', 'username', 'email', 'phone', 'website',
  'emailSource', 'phoneSource', 'profileUrl', 'sourceUrl', 'collectedAt', 'confidence',
] as const;

/** 4.3 — tam indirme sütun sırası. */
export const FULL_ORDER = [
  'competitor', 'competitorUsername', 'competitors', 'fullName', 'firstName', 'lastName', 'username',
  'email', 'emailType', 'emailStatus', 'emailSource', 'phone', 'phoneSource', 'website',
  'emailSourceUrl', 'profileUrl', 'sourceUrl', 'sourceType', 'collectedAt', 'enrichedAt',
  'confidence', 'confidenceScore', 'city', 'country', 'language', 'followers', 'following',
  'posts', 'isBusiness', 'isVerified', 'category', 'bio', 'scanId',
] as const;

export const LEAD_CORE_CSV_HEADERS = CORE_ORDER.map((k) => COLUMN_BY_KEY[k].csv);
export const LEAD_FULL_CSV_HEADERS = FULL_ORDER.map((k) => COLUMN_BY_KEY[k].csv);
export const LEAD_CORE_XLSX_HEADERS = CORE_ORDER.map((k) => COLUMN_BY_KEY[k].xlsx);

export const LEAD_CSV_MIME = 'text/csv; charset=utf-8';
export const LEAD_XLSX_MIME = XLSX_MIME;

const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com', 'googlemail.com', 'hotmail.com', 'hotmail.co.uk', 'hotmail.fr', 'hotmail.de', 'outlook.com',
  'outlook.co.uk', 'outlook.fr', 'live.com', 'live.co.uk', 'msn.com', 'yahoo.com', 'yahoo.co.uk', 'yahoo.fr',
  'ymail.com', 'icloud.com', 'me.com', 'mac.com', 'aol.com', 'protonmail.com', 'proton.me', 'pm.me',
  'gmx.com', 'gmx.net', 'gmx.de', 'mail.com', 'mail.ru', 'yandex.com', 'yandex.ru', 'yandex.com.tr',
  'tutanota.com', 'tuta.com', 'zohomail.com', 'hey.com', 'fastmail.com', 'web.de',
]);

const SOURCES = new Set(['profile', 'website', 'manual', 'none']);
const EMAIL_STATUSES = new Set(['unverified', 'valid', 'invalid', 'unknown']);
const EMAIL_TYPES = new Set(['b2b', 'b2c', 'unknown']);
const SOURCE_TYPES = new Set(['followers', 'following', 'commenters']);

function clean(v: unknown): string {
  if (typeof v === 'string') return v.trim();
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return '';
}

function stripAt(s: string): string {
  return s.replace(/^@+/, '');
}

function trLower(s: string): string {
  return s.toLocaleLowerCase('tr');
}

function iso(v: unknown): string {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? '' : v.toISOString();
  if (typeof v !== 'string' || !v.trim()) return '';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? v.trim() : d.toISOString();
}

function numOrNull(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function flagOrNull(v: unknown): number | null {
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'number' && Number.isFinite(v)) return v ? 1 : 0;
  return null;
}

function sourceOr(v: unknown, fallback: string): string {
  const s = clean(v).toLowerCase();
  return SOURCES.has(s) ? s : fallback;
}

function levelFromScore(score: number): ConfidenceLevel {
  if (score >= 95) return 'verified';
  if (score >= 80) return 'high';
  if (score >= 60) return 'medium';
  if (score >= 30) return 'low';
  return 'none';
}

function deriveEmailType(email: string): string {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'unknown';
  const domain = email.slice(email.lastIndexOf('@') + 1).toLowerCase();
  return FREE_EMAIL_DOMAINS.has(domain) ? 'b2c' : 'b2b';
}

function resolveConfidence(
  raw: CompetitorFollowerLead,
  email: string,
  phone: string,
  emailSource: string,
  phoneSource: string,
): ConfidenceLevel {
  const rawText = typeof raw.confidence === 'string' ? raw.confidence.trim().toLowerCase() : '';
  if (rawText && rawText in CONFIDENCE_RANK) return rawText as ConfidenceLevel;
  if (rawText && /^\d+(\.\d+)?$/.test(rawText)) return levelFromScore(Number(rawText));
  if (typeof raw.confidence === 'number' && Number.isFinite(raw.confidence)) return levelFromScore(raw.confidence);
  if (typeof raw.confidenceScore === 'number' && Number.isFinite(raw.confidenceScore)) return levelFromScore(raw.confidenceScore);
  if (!email && !phone) return 'none';
  const sources = [email ? emailSource : '', phone ? phoneSource : ''].filter(Boolean);
  if (sources.includes('profile')) return 'high';
  if (sources.includes('website')) return 'medium';
  return 'low';
}

function normalizeLead(raw: CompetitorFollowerLead): Record<string, Cell> {
  const competitorName = clean(raw.competitorName);
  const rawCompetitor = clean(raw.competitor);
  const competitor = competitorName || rawCompetitor;
  // w4 kaydı yalnızca `competitor` (kullanıcı adı) taşır; görünen ad yoksa rakip kullanıcı adı olarak da kullanılır.
  const competitorUsername =
    stripAt(clean(raw.competitorUsername)) || (rawCompetitor && !competitorName ? stripAt(rawCompetitor) : '');
  const username = stripAt(clean(raw.username));
  const fullName = clean(raw.fullName);
  const parts = fullName ? fullName.split(/\s+/) : [];
  const firstName = clean(raw.firstName) || (parts[0] ?? '');
  const lastName = clean(raw.lastName) || (parts.length > 1 ? parts.slice(1).join(' ') : '');
  const email = clean(raw.email).toLowerCase();
  const phone = clean(raw.phone);
  const website = clean(raw.website);
  const emailSource = sourceOr(raw.emailSource, email ? 'profile' : 'none');
  const phoneSource = sourceOr(raw.phoneSource, phone ? 'profile' : 'none');
  const level = resolveConfidence(raw, email, phone, emailSource, phoneSource);
  const explicitScore = numOrNull(raw.confidenceScore);
  const score = explicitScore === null ? CONFIDENCE_SCORE[level] : Math.max(0, Math.min(100, Math.round(explicitScore)));
  const emailTypeRaw = clean(raw.emailType).toLowerCase();
  const emailType = EMAIL_TYPES.has(emailTypeRaw) ? emailTypeRaw : deriveEmailType(email);
  const emailStatusRaw = clean(raw.emailStatus).toLowerCase();
  const emailStatus = EMAIL_STATUSES.has(emailStatusRaw) ? emailStatusRaw : 'unverified';
  const sourceTypeRaw = clean(raw.sourceType).toLowerCase();
  const sourceType = SOURCE_TYPES.has(sourceTypeRaw) ? sourceTypeRaw : 'followers';
  const competitors = Array.isArray(raw.competitors)
    ? raw.competitors.map(clean).filter(Boolean).join(';')
    : clean(raw.competitors) || competitorUsername;
  const profileUrl = clean(raw.profileUrl) || (username ? `https://www.instagram.com/${username}/` : '');
  const collectedAt = iso(raw.collectedAt);
  return {
    competitor,
    competitorUsername,
    competitors,
    fullName,
    firstName,
    lastName,
    username,
    email,
    emailType,
    emailStatus,
    emailSource,
    phone,
    phoneSource,
    website,
    emailSourceUrl: clean(raw.emailSourceUrl),
    profileUrl,
    sourceUrl: clean(raw.sourceUrl),
    sourceType,
    collectedAt,
    enrichedAt: iso(raw.enrichedAt),
    confidence: level,
    confidenceScore: score,
    city: clean(raw.city),
    country: clean(raw.country),
    language: clean(raw.language),
    followers: numOrNull(raw.followers),
    following: numOrNull(raw.following),
    posts: numOrNull(raw.posts),
    isBusiness: flagOrNull(raw.isBusiness),
    isVerified: flagOrNull(raw.isVerified),
    category: clean(raw.category),
    bio: clean(raw.bio),
    scanId: clean(raw.scanId),
  };
}

interface SelectedLead {
  raw: CompetitorFollowerLead;
  cells: Record<string, Cell>;
  rank: number;
  score: number;
  collectedMs: number;
}

function toList(value: string | string[] | undefined): string[] {
  if (Array.isArray(value)) return value.map(String);
  return value ? [value] : [];
}

function normCompetitor(s: string): string {
  return trLower(stripAt(s.trim()));
}

function matches(
  cells: Record<string, Cell>,
  rank: number,
  score: number,
  filters: LeadExportFilters,
): boolean {
  const text = (key: string) => String(cells[key] ?? '');
  const email = text('email');
  const phone = text('phone');
  const website = text('website');

  if (filters.contact === 'email' || filters.contact === 'both') {
    if (!email) return false;
  }
  if (filters.contact === 'phone' || filters.contact === 'both') {
    if (!phone) return false;
  }
  if (filters.contact === undefined) {
    const emailFilter = filters.hasEmail === true || filters.includeWithoutEmail !== true;
    if (emailFilter && !email) return false;
  }
  if (filters.hasEmail === true && !email) return false;
  if (filters.hasPhone === true && !phone) return false;
  if (filters.hasWebsite === true && !website) return false;

  const emailType = (filters.emailType ?? '').trim().toLowerCase();
  if ((emailType === 'b2b' || emailType === 'b2c') && text('emailType') !== emailType) return false;

  if (filters.emailStatus && text('emailStatus') !== filters.emailStatus.trim().toLowerCase()) return false;

  if (filters.minConfidence !== undefined && filters.minConfidence !== null && filters.minConfidence !== '') {
    if (typeof filters.minConfidence === 'number') {
      if (score < filters.minConfidence) return false;
    } else {
      const lv = String(filters.minConfidence).trim().toLowerCase() as ConfidenceLevel;
      if (lv in CONFIDENCE_RANK && rank < CONFIDENCE_RANK[lv]) return false;
    }
  }

  const competitors = toList(filters.competitor).map(normCompetitor).filter(Boolean);
  if (competitors.length) {
    const cu = normCompetitor(text('competitorUsername'));
    const cn = normCompetitor(text('competitor'));
    if (!competitors.some((c) => c === cu || c === cn)) return false;
  }

  const usernameContains = filters.usernameContains?.trim();
  if (usernameContains && !trLower(text('username')).includes(trLower(usernameContains))) return false;

  const bioContains = filters.bioContains?.trim();
  if (bioContains && !trLower(text('bio')).includes(trLower(bioContains))) return false;

  const city = filters.city?.trim();
  if (city && !trLower(text('city')).includes(trLower(city))) return false;

  const followers = cells.followers;
  if (filters.followersMin !== undefined) {
    if (typeof followers !== 'number' || followers < filters.followersMin) return false;
  }
  if (filters.followersMax !== undefined) {
    if (typeof followers !== 'number' || followers > filters.followersMax) return false;
  }
  const following = cells.following;
  if (filters.followingMin !== undefined) {
    if (typeof following !== 'number' || following < filters.followingMin) return false;
  }
  if (filters.followingMax !== undefined) {
    if (typeof following !== 'number' || following > filters.followingMax) return false;
  }

  if (filters.isBusiness !== undefined) {
    if ((cells.isBusiness === 1) !== filters.isBusiness) return false;
  }
  if (filters.isVerified !== undefined) {
    if ((cells.isVerified === 1) !== filters.isVerified) return false;
  }

  const q = filters.q?.trim();
  if (q) {
    const needle = trLower(q);
    const haystack = ['fullName', 'username', 'email', 'phone', 'competitor', 'competitorUsername', 'website']
      .map((k) => trLower(text(k)))
      .join(' ');
    if (!haystack.includes(needle)) return false;
  }
  return true;
}

function compareLeads(a: SelectedLead, b: SelectedLead, sort: LeadExportSort = 'confidence'): number {
  switch (sort) {
    case 'followers': {
      const fa = typeof a.cells.followers === 'number' ? a.cells.followers : -1;
      const fb = typeof b.cells.followers === 'number' ? b.cells.followers : -1;
      return fb - fa || b.score - a.score;
    }
    case 'collectedAt':
      return b.collectedMs - a.collectedMs || b.score - a.score;
    case 'email':
      return String(a.cells.email ?? '').localeCompare(String(b.cells.email ?? ''), 'tr') || b.score - a.score;
    default:
      return (
        b.score - a.score ||
        b.rank - a.rank ||
        String(a.cells.username ?? '').localeCompare(String(b.cells.username ?? ''), 'tr')
      );
  }
}

function selectLeads(leads: readonly CompetitorFollowerLead[], filters: LeadExportFilters = {}): SelectedLead[] {
  const rows: SelectedLead[] = leads.map((raw) => {
    const cells = normalizeLead(raw);
    const level = String(cells.confidence ?? 'none') as ConfidenceLevel;
    const score = typeof cells.confidenceScore === 'number' ? cells.confidenceScore : CONFIDENCE_SCORE[level] ?? 0;
    const collected = String(cells.collectedAt ?? '');
    return {
      raw,
      cells,
      rank: CONFIDENCE_RANK[level] ?? 0,
      score,
      collectedMs: collected ? Date.parse(collected) || 0 : 0,
    };
  });
  return rows
    .filter((row) => matches(row.cells, row.rank, row.score, filters))
    .sort((a, b) => compareLeads(a, b, filters.sort));
}

/** Filtrelenmiş takipçi listesi (varsayılan: yalnız e-postası olanlar). */
export function filterLeads<T extends CompetitorFollowerLead>(
  leads: readonly T[],
  filters: LeadExportFilters = {},
): T[] {
  return selectLeads(leads, filters).map((row) => row.raw as T);
}

function csvCell(value: Cell, phoneLike = false): string {
  if (value === null || value === undefined) return '""';
  const s = String(value);
  if (s === '') return '""';
  const untouchedPhone = phoneLike && /^\+\d[\d\s().-]*$/.test(s);
  const guarded = !untouchedPhone && /^[\s\uFEFF]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(s) ? `'${s}` : s;
  return `"${guarded.replace(/"/g, '""')}"`;
}

function renderCsv(selected: SelectedLead[], scope: LeadExportScope): string {
  const order = scope === 'full' ? [...FULL_ORDER] : [...CORE_ORDER];
  const header = order.map((k) => COLUMN_BY_KEY[k].csv).join(',');
  const lines = selected.map((row) =>
    order.map((k) => csvCell(row.cells[k] ?? null, COLUMN_BY_KEY[k].phone === true)).join(','),
  );
  return '\uFEFF' + [header, ...lines].join('\r\n') + '\r\n';
}

function renderXlsx(selected: SelectedLead[], scope: LeadExportScope): Buffer {
  const order = scope === 'full' ? [...FULL_ORDER] : [...CORE_ORDER];
  const header = order.map((k) => COLUMN_BY_KEY[k].xlsx);
  const rows: Cell[][] = selected.map((row) => order.map((k) => row.cells[k] ?? null));
  const widths = order.map((k) => COLUMN_BY_KEY[k].width);
  return buildXlsx('Takipçi Listesi', header, rows, widths, { autoFilter: true });
}

function slugify(input: string): string {
  return trLower(stripAt(input.trim()))
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export function leadExportFilename(
  format: LeadExportFormat,
  options: { competitorSlug?: string; competitor?: string; date?: Date } = {},
): string {
  const slug = slugify(options.competitorSlug || options.competitor || '') || 'rakip';
  const date = (options.date ?? new Date()).toISOString().slice(0, 10);
  return `reklam-radari-takipci-${slug}-${date}.${format === 'xlsx' ? 'xlsx' : 'csv'}`;
}

export function buildLeadExport(
  leads: readonly CompetitorFollowerLead[],
  format: LeadExportFormat,
  filters: LeadExportFilters = {},
  options: LeadExportOptions = {},
): LeadExportResult {
  const selected = selectLeads(leads, filters);
  const filename = leadExportFilename(format, options);
  const scope = options.scope ?? 'core';
  if (format === 'xlsx') {
    return {
      filename,
      contentType: LEAD_XLSX_MIME,
      disposition: `attachment; filename="${filename}"`,
      body: renderXlsx(selected, scope),
      count: selected.length,
      format,
    };
  }
  return {
    filename,
    contentType: LEAD_CSV_MIME,
    disposition: `attachment; filename="${filename}"`,
    body: renderCsv(selected, scope),
    count: selected.length,
    format,
  };
}

export function buildLeadCsv(
  leads: readonly CompetitorFollowerLead[],
  filters: LeadExportFilters = {},
  options: LeadExportOptions = {},
): string {
  return buildLeadExport(leads, 'csv', filters, options).body as string;
}

export function buildLeadXlsx(
  leads: readonly CompetitorFollowerLead[],
  filters: LeadExportFilters = {},
  options: LeadExportOptions = {},
): Buffer {
  return buildLeadExport(leads, 'xlsx', filters, options).body as Buffer;
}

/** Express yanıtına indirme başlıklarını yazıp gövdeyi gönderir. */
export function sendLeadExport(
  res: DownloadResponse,
  leads: readonly CompetitorFollowerLead[],
  format: LeadExportFormat,
  filters: LeadExportFilters = {},
  options: LeadExportOptions = {},
): LeadExportResult {
  const result = buildLeadExport(leads, format, filters, options);
  res.setHeader('Content-Type', result.contentType);
  res.setHeader('Content-Disposition', result.disposition);
  res.send(result.body);
  return result;
}

function qStr(v: unknown): string | undefined {
  if (Array.isArray(v)) return v.length ? String(v[0]) : undefined;
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return undefined;
}

function qList(v: unknown): string[] {
  if (Array.isArray(v)) {
    return v
      .flatMap((x) => String(x).split(','))
      .map((s) => s.trim())
      .filter(Boolean);
  }
  const s = qStr(v);
  return s
    ? s
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean)
    : [];
}

function qBool(v: unknown): boolean | undefined {
  const s = qStr(v)?.trim().toLowerCase();
  if (!s) return undefined;
  if (['true', '1', 'yes', 'evet'].includes(s)) return true;
  if (['false', '0', 'no', 'hayir'].includes(s)) return false;
  return undefined;
}

function qNum(v: unknown): number | undefined {
  const s = qStr(v)?.trim();
  if (!s) return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

/** Uç nokta sorgu parametrelerini (Express req.query) LeadExportFilters'a çevirir. */
export function parseLeadExportFilters(query: Record<string, unknown>): LeadExportFilters {
  const filters: LeadExportFilters = {};
  const hasEmail = qBool(query.hasEmail);
  if (hasEmail !== undefined) filters.hasEmail = hasEmail;
  const hasPhone = qBool(query.hasPhone);
  if (hasPhone !== undefined) filters.hasPhone = hasPhone;
  const hasWebsite = qBool(query.hasWebsite);
  if (hasWebsite !== undefined) filters.hasWebsite = hasWebsite;
  const includeWithoutEmail = qBool(query.includeWithoutEmail);
  if (includeWithoutEmail !== undefined) filters.includeWithoutEmail = includeWithoutEmail;

  const contact = qStr(query.contact)?.trim().toLowerCase();
  if (contact === 'any' || contact === 'email' || contact === 'phone' || contact === 'both') filters.contact = contact;

  const emailType = qStr(query.emailType)?.trim().toLowerCase();
  if (emailType === 'all' || emailType === 'b2b' || emailType === 'b2c') filters.emailType = emailType;

  const minConfidence = qStr(query.minConfidence)?.trim();
  if (minConfidence) {
    const n = Number(minConfidence);
    if (Number.isFinite(n)) filters.minConfidence = n;
    else if (minConfidence.toLowerCase() in CONFIDENCE_RANK) filters.minConfidence = minConfidence.toLowerCase();
  }

  const emailStatus = qStr(query.emailStatus)?.trim().toLowerCase();
  if (emailStatus && EMAIL_STATUSES.has(emailStatus)) filters.emailStatus = emailStatus;

  const competitor = qList(query.competitor);
  if (competitor.length) filters.competitor = competitor.length === 1 ? competitor[0] : competitor;

  for (const key of ['usernameContains', 'bioContains', 'city'] as const) {
    const value = qStr(query[key])?.trim();
    if (value) filters[key] = value;
  }

  for (const key of ['followersMin', 'followersMax', 'followingMin', 'followingMax'] as const) {
    const n = qNum(query[key]);
    if (n !== undefined) filters[key] = n;
  }

  const isBusiness = qBool(query.isBusiness);
  if (isBusiness !== undefined) filters.isBusiness = isBusiness;
  const isVerified = qBool(query.isVerified);
  if (isVerified !== undefined) filters.isVerified = isVerified;

  const q = qStr(query.q ?? query.query ?? query.search)?.trim();
  if (q) filters.q = q;

  const sort = qStr(query.sort)?.trim();
  if (sort === 'confidence' || sort === 'followers' || sort === 'collectedAt' || sort === 'email') filters.sort = sort;

  return filters;
}
