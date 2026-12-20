'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Download, ExternalLink, RefreshCw, Search, Users } from 'lucide-react';
import { api, downloadFile } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Spinner } from '@/components/ui/Spinner';
import { ErrorBox, fmtDate, fmtNum } from '@/components/kesif/shared';

/** Takipçi kaydı — apps/api/src/ad-radar/ad-radar-followers.model.ts FollowerLead ile aynı alanlar. */
export interface CompetitorLead {
  username: string;
  fullName: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  emailSource: string;
  phoneSource: string;
  emailType: 'b2b' | 'b2c' | 'unknown';
  confidence: Confidence;
  confidenceScore: number;
  followers: number | null;
  isBusiness: boolean;
  isVerified: boolean;
  category: string | null;
  city: string | null;
  bio: string | null;
  profileUrl: string;
  sourceUrl: string | null;
  competitorName: string;
  competitorUsername: string;
  collectedAt: string;
}

type Confidence = 'verified' | 'high' | 'medium' | 'low' | 'none';

export interface FollowerScanRow {
  id: string;
  competitorName: string;
  igUsername: string;
  limit: number;
  deep: boolean;
  status: 'RUNNING' | 'DONE' | 'FAILED';
  stage: string | null;
  followerCount: number;
  error: string | null;
  createdAt: string;
}

interface FollowerScan extends FollowerScanRow {
  followers: CompetitorLead[];
  summary: { total: number; email: number; phone: number; website: number };
}

type ContactFilter = 'any' | 'email' | 'phone' | 'both';
type EmailTypeFilter = 'all' | 'b2b' | 'b2c';
type MinConfFilter = 'none' | 'medium' | 'high' | 'verified';
type SortKey = 'confidence' | 'followers' | 'email';
type ExportFormat = 'csv' | 'xlsx';

/**
 * Reklam Radarı → rakip takipçileri: rakip seç/tara, listele, ara, filtrele, CSV/XLSX indir.
 *
 * API sözleşmesi (apps/api/src/ad-radar/ad-radar-followers.controller.ts):
 * - GET  /ad-radar/followers/scans                 → FollowerScanRow[]
 * - POST /ad-radar/followers/scans { username, name?, limit, deep } → FollowerScanRow (5 kredi)
 * - GET  /ad-radar/followers/scans/:id             → FollowerScan
 * - GET  /ad-radar/followers/scans/:id/export.csv|xlsx → filtrelenmiş dosya
 */
const PATHS = {
  scans: '/ad-radar/followers/scans',
  scan: (id: string) => `/ad-radar/followers/scans/${id}`,
  export: (id: string, format: ExportFormat) => `/ad-radar/followers/scans/${id}/export.${format}`,
} as const;

const VISIBLE_LIMIT = 100;
const LIMITS = [100, 250, 500];

const CONTACT_OPTIONS: { value: ContactFilter; label: string }[] = [
  { value: 'any', label: 'Tümü' },
  { value: 'email', label: 'E-postası olanlar' },
  { value: 'phone', label: 'Telefonu olanlar' },
  { value: 'both', label: 'E-posta ve telefonu olanlar' },
];

const CONFIDENCE_RANK: Record<Confidence, number> = { none: 0, low: 1, medium: 2, high: 3, verified: 4 };
const CONFIDENCE_LABEL: Record<Confidence, string> = {
  verified: 'Doğrulanmış',
  high: 'Yüksek',
  medium: 'Orta',
  low: 'Düşük',
  none: 'Yok',
};

const MIN_CONF_OPTIONS: { value: MinConfFilter; label: string }[] = [
  { value: 'none', label: 'Tümü' },
  { value: 'medium', label: 'Orta ve üzeri' },
  { value: 'high', label: 'Yüksek' },
  { value: 'verified', label: 'Doğrulanmış' },
];

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'confidence', label: 'Güvene göre' },
  { value: 'followers', label: 'Takipçi sayısına göre' },
  { value: 'email', label: 'E-postası olanlar önce' },
];

function slugify(input: string): string {
  const map: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', İ: 'i', Ç: 'c', Ğ: 'g', Ö: 'o', Ş: 's', Ü: 'u' };
  return (
    input
      .toLocaleLowerCase('tr')
      .replace(/[çğıöşüİÇĞÖŞÜ]/g, (ch) => map[ch] ?? ch)
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'rakip'
  );
}

/** Ekrandaki filtrelerle aynı süzgeci sunucuya (indirme ucuna) taşır. */
function toExportParams(
  contact: ContactFilter,
  emailType: EmailTypeFilter,
  minConf: MinConfFilter,
  sort: SortKey,
  q: string,
): Record<string, string> {
  const params: Record<string, string> = { sort };
  if (contact === 'email') {
    params.hasEmail = 'true';
  } else if (contact === 'phone') {
    params.hasPhone = 'true';
    params.includeWithoutEmail = 'true';
  } else if (contact === 'both') {
    params.hasEmail = 'true';
    params.hasPhone = 'true';
  } else {
    // Dışa aktarma varsayılanı yalnız e-postalıdır; "Tümü" için e-postasızlar da dahil edilir.
    params.includeWithoutEmail = 'true';
  }
  if (emailType !== 'all') params.emailType = emailType;
  if (minConf !== 'none') params.minConfidence = minConf;
  if (q.trim()) params.q = q.trim();
  return params;
}

function matchesContact(lead: CompetitorLead, filter: ContactFilter): boolean {
  if (filter === 'email') return !!lead.email;
  if (filter === 'phone') return !!lead.phone;
  if (filter === 'both') return !!lead.email && !!lead.phone;
  return true;
}

function matchesSearch(lead: CompetitorLead, needle: string): boolean {
  if (!needle) return true;
  return [lead.fullName, lead.username, lead.email, lead.phone, lead.website, lead.competitorName].some((value) =>
    (value ?? '').toLocaleLowerCase('tr').includes(needle),
  );
}

function sortLeads(leads: CompetitorLead[], sort: SortKey): CompetitorLead[] {
  return [...leads].sort((a, b) => {
    if (sort === 'followers') return (b.followers ?? 0) - (a.followers ?? 0);
    if (sort === 'email') return (b.email ? 1 : 0) - (a.email ? 1 : 0) || b.confidenceScore - a.confidenceScore;
    return b.confidenceScore - a.confidenceScore || (b.followers ?? 0) - (a.followers ?? 0);
  });
}

function safeUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  return /^https?:\/\//i.test(url) ? url : null;
}

function sourceLabel(url: string): string {
  return url.replace(/^https?:\/\//i, '').replace(/\/$/, '').slice(0, 40);
}

export function CompetitorLeadsPanel() {
  const qc = useQueryClient();
  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const [limit, setLimit] = useState(100);
  const [deep, setDeep] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const [q, setQ] = useState('');
  const [contact, setContact] = useState<ContactFilter>('any');
  const [emailType, setEmailType] = useState<EmailTypeFilter>('all');
  const [minConf, setMinConf] = useState<MinConfFilter>('none');
  const [sort, setSort] = useState<SortKey>('confidence');

  const scansQuery = useQuery({
    queryKey: ['radar-follower-scans'],
    queryFn: () => api.get(PATHS.scans).then((r) => r.data as FollowerScanRow[]),
  });

  const scanQuery = useQuery({
    queryKey: ['radar-follower-scan', openId],
    enabled: !!openId,
    queryFn: () => api.get(PATHS.scan(openId as string)).then((r) => r.data as FollowerScan),
    refetchInterval: (query) => (query.state.data?.status === 'RUNNING' ? 3000 : false),
  });

  const startScan = useMutation({
    mutationFn: () =>
      api
        .post(PATHS.scans, { username: username.trim(), name: name.trim() || undefined, limit, deep })
        .then((r) => r.data as FollowerScanRow),
    onSuccess: (scan) => {
      setOpenId(scan.id);
      void qc.invalidateQueries({ queryKey: ['radar-follower-scans'] });
      void qc.invalidateQueries({ queryKey: ['credits'] });
    },
  });

  const exportFile = useMutation({
    mutationFn: (format: ExportFormat) => {
      if (!openId || !scanQuery.data) throw new Error('İndirilecek rakip seçili değil.');
      const scan = scanQuery.data;
      const date = new Date().toISOString().slice(0, 10);
      const filename = `reklam-radari-takipci-${slugify(scan.competitorName || scan.igUsername)}-${date}.${format}`;
      return downloadFile(PATHS.export(openId, format), filename, toExportParams(contact, emailType, minConf, sort, q));
    },
  });

  // İlk tarama geldiğinde otomatik seç.
  useEffect(() => {
    if (!openId && scansQuery.data?.length) setOpenId(scansQuery.data[0].id);
  }, [scansQuery.data, openId]);

  const status = scanQuery.data?.status;
  useEffect(() => {
    if (status && status !== 'RUNNING') void qc.invalidateQueries({ queryKey: ['radar-follower-scans'] });
  }, [status, qc]);

  const scans = scansQuery.data ?? [];
  const current = scanQuery.data;
  const leads = current?.followers ?? [];
  const needle = q.trim().toLocaleLowerCase('tr');

  const filtered = useMemo(() => {
    const out = leads.filter(
      (lead) =>
        matchesContact(lead, contact) &&
        matchesSearch(lead, needle) &&
        (emailType === 'all' || lead.emailType === emailType) &&
        (minConf === 'none' || CONFIDENCE_RANK[lead.confidence] >= CONFIDENCE_RANK[minConf]),
    );
    return sortLeads(out, sort);
  }, [leads, contact, needle, emailType, minConf, sort]);

  const stats = useMemo(
    () => ({
      total: filtered.length,
      email: filtered.filter((l) => !!l.email).length,
      phone: filtered.filter((l) => !!l.phone).length,
    }),
    [filtered],
  );

  const filtersActive = !!needle || contact !== 'any' || emailType !== 'all' || minConf !== 'none' || sort !== 'confidence';
  const canExport = !!current && current.status === 'DONE' && filtered.length > 0;

  function clearFilters() {
    setQ('');
    setContact('any');
    setEmailType('all');
    setMinConf('none');
    setSort('confidence');
  }

  function submitScan(e: React.FormEvent) {
    e.preventDefault();
    if (username.trim().length >= 2 && !startScan.isPending) startScan.mutate();
  }

  return (
    <section aria-labelledby="competitor-leads-heading" className="flex flex-col gap-4">
      <Card>
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <Users aria-hidden="true" className="h-4 w-4 text-brand-600" />
          <h2 id="competitor-leads-heading" className="font-semibold text-slate-900">
            Rakip Takipçileri
          </h2>
          <div className="flex-1" />
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => void scansQuery.refetch()}
            aria-label="Rakip taramalarını yenile"
          >
            <RefreshCw aria-hidden="true" className={`h-4 w-4 ${scansQuery.isFetching ? 'animate-spin' : ''}`} /> Yenile
          </Button>
        </div>
        <p className="mb-4 text-sm text-slate-500">
          Bir rakibin Instagram takipçilerini çeker; herkese açık profilden ad, e-posta, telefon ve web sitesi bilgisini
          bulur. Listeyi filtreleyin, CSV veya Excel olarak indirin.
        </p>

        <form onSubmit={submitScan} className="flex flex-wrap items-end gap-3" aria-label="Rakip takipçi taraması">
          <div className="w-56">
            <Input
              id="competitor-leads-username"
              label="Rakip Instagram kullanıcı adı"
              placeholder="ör. mavi"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="off"
              required
              minLength={2}
            />
          </div>
          <div className="w-48">
            <Input
              id="competitor-leads-name"
              label="Görünen ad (isteğe bağlı)"
              placeholder="ör. Mavi Jeans"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="off"
            />
          </div>
          <label htmlFor="competitor-leads-limit" className="flex flex-col gap-1">
            <span className="text-sm font-medium text-slate-700">Takipçi sayısı</span>
            <select
              id="competitor-leads-limit"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900"
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
            >
              {LIMITS.map((n) => (
                <option key={n} value={n}>
                  İlk {n}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 pb-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={deep}
              onChange={(e) => setDeep(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            Web sitesinden e-posta da bul
          </label>
          <Button
            type="submit"
            loading={startScan.isPending}
            disabled={username.trim().length < 2}
            aria-label="Rakibin takipçilerini getir (5 kredi)"
          >
            <Users aria-hidden="true" className="h-4 w-4" /> Takipçileri getir · 5 kredi
          </Button>
        </form>
        {startScan.error && (
          <div role="alert" className="mt-3">
            <ErrorBox error={startScan.error} />
          </div>
        )}
      </Card>

      {scansQuery.isLoading ? (
        <Card>
          <div role="status" className="flex items-center justify-center gap-3 py-10 text-sm text-slate-600">
            <Spinner /> Rakipler yükleniyor…
          </div>
        </Card>
      ) : scansQuery.error ? (
        <div role="alert">
          <ErrorBox error={scansQuery.error} />
        </div>
      ) : scans.length === 0 ? (
        <Card>
          <EmptyState
            icon={Users}
            title="Henüz rakip takipçisi taranmadı"
            description="Yukarıdan bir rakibin Instagram kullanıcı adını yazıp takipçilerini getirin; ad, e-posta ve telefon bilgileri burada listelenir."
          />
        </Card>
      ) : (
        <>
          <Card>
            <h3 id="competitor-leads-select-heading" className="mb-2 text-sm font-medium text-slate-700">
              Rakip seçimi
            </h3>
            <div role="group" aria-labelledby="competitor-leads-select-heading" className="flex gap-2 overflow-x-auto pb-1">
              {scans.map((scan) => {
                const active = openId === scan.id;
                return (
                  <button
                    key={scan.id}
                    type="button"
                    onClick={() => setOpenId(scan.id)}
                    aria-pressed={active}
                    className={`shrink-0 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                      active ? 'border-brand-600 bg-white' : 'border-slate-200 bg-slate-50 hover:bg-white'
                    }`}
                  >
                    <span className="block font-medium text-slate-800">@{scan.igUsername}</span>
                    <span className="flex items-center gap-1 text-slate-500">
                      <Clock aria-hidden="true" className="h-3 w-3" /> {fmtDate(scan.createdAt)} ·{' '}
                      {scan.status === 'DONE' ? `${fmtNum(scan.followerCount)} takipçi` : scan.status === 'RUNNING' ? 'sürüyor' : 'başarısız'}
                    </span>
                  </button>
                );
              })}
            </div>
          </Card>

          {scanQuery.isLoading ? (
            <Card>
              <div role="status" className="flex items-center justify-center gap-3 py-10 text-sm text-slate-600">
                <Spinner /> Takipçi listesi yükleniyor…
              </div>
            </Card>
          ) : scanQuery.error ? (
            <div role="alert" className="flex flex-col gap-2">
              <ErrorBox error={scanQuery.error} />
              <div>
                <Button type="button" size="sm" variant="secondary" onClick={() => void scanQuery.refetch()}>
                  Tekrar dene
                </Button>
              </div>
            </div>
          ) : current ? (
            <Card>
              <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-700">
                  @{current.igUsername} · {current.competitorName}
                </span>
                {current.status === 'DONE' && (
                  <>
                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">
                      {fmtNum(current.summary.total)} takipçi
                    </span>
                    <span className="rounded-full bg-sky-50 px-3 py-1 text-sky-700">
                      {fmtNum(current.summary.email)} e-posta
                    </span>
                    <span className="rounded-full bg-violet-50 px-3 py-1 text-violet-700">
                      {fmtNum(current.summary.phone)} telefon
                    </span>
                  </>
                )}
              </div>

              {current.status === 'RUNNING' && (
                <div role="status" aria-live="polite" className="flex items-center gap-2 py-6 text-sm text-slate-600">
                  <Spinner /> {current.stage ?? 'Takipçiler getiriliyor…'}
                </div>
              )}

              {current.status === 'FAILED' && (
                <div role="alert" className="flex flex-col gap-3">
                  <p className="rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {current.error ?? 'Tarama tamamlanamadı.'}
                  </p>
                  <div>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setUsername(current.igUsername);
                        setName(current.competitorName === `@${current.igUsername}` ? '' : current.competitorName);
                      }}
                    >
                      Rakip bilgilerini forma doldur
                    </Button>
                  </div>
                </div>
              )}

              {current.status === 'DONE' && (
                <>
                  <div className="mb-3 flex flex-wrap items-end gap-3">
                    <label htmlFor="competitor-leads-search" className="flex min-w-56 flex-1 flex-col gap-1">
                      <span className="text-sm font-medium text-slate-700">Ara</span>
                      <span className="relative block">
                        <Search
                          aria-hidden="true"
                          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                        />
                        <input
                          id="competitor-leads-search"
                          type="search"
                          className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
                          placeholder="Ad, kullanıcı adı, e-posta, telefon veya site"
                          value={q}
                          onChange={(e) => setQ(e.target.value)}
                        />
                      </span>
                    </label>

                    <label htmlFor="competitor-leads-contact" className="flex flex-col gap-1">
                      <span className="text-sm font-medium text-slate-700">İletişim bilgisi</span>
                      <select
                        id="competitor-leads-contact"
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900"
                        value={contact}
                        onChange={(e) => setContact(e.target.value as ContactFilter)}
                      >
                        {CONTACT_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label htmlFor="competitor-leads-email-type" className="flex flex-col gap-1">
                      <span className="text-sm font-medium text-slate-700">E-posta tipi</span>
                      <select
                        id="competitor-leads-email-type"
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900"
                        value={emailType}
                        onChange={(e) => setEmailType(e.target.value as EmailTypeFilter)}
                      >
                        <option value="all">Tümü</option>
                        <option value="b2b">Kurumsal (B2B)</option>
                        <option value="b2c">Ücretsiz e-posta (B2C)</option>
                      </select>
                    </label>

                    <label htmlFor="competitor-leads-min-confidence" className="flex flex-col gap-1">
                      <span className="text-sm font-medium text-slate-700">Güven</span>
                      <select
                        id="competitor-leads-min-confidence"
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900"
                        value={minConf}
                        onChange={(e) => setMinConf(e.target.value as MinConfFilter)}
                      >
                        {MIN_CONF_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label htmlFor="competitor-leads-sort" className="flex flex-col gap-1">
                      <span className="text-sm font-medium text-slate-700">Sıralama</span>
                      <select
                        id="competitor-leads-sort"
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900"
                        value={sort}
                        onChange={(e) => setSort(e.target.value as SortKey)}
                      >
                        {SORT_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    {filtersActive && (
                      <Button type="button" size="sm" variant="ghost" onClick={clearFilters}>
                        Filtreleri temizle
                      </Button>
                    )}
                  </div>

                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      loading={exportFile.isPending && exportFile.variables === 'xlsx'}
                      disabled={!canExport}
                      onClick={() => exportFile.mutate('xlsx')}
                      aria-label="Takipçi listesini Excel olarak indir"
                    >
                      <Download aria-hidden="true" className="h-4 w-4" /> Excel indir
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      loading={exportFile.isPending && exportFile.variables === 'csv'}
                      disabled={!canExport}
                      onClick={() => exportFile.mutate('csv')}
                      aria-label="Takipçi listesini CSV olarak indir"
                    >
                      <Download aria-hidden="true" className="h-4 w-4" /> CSV indir
                    </Button>
                    <p role="status" aria-live="polite" className="text-sm text-slate-600">
                      <b className="tabular-nums text-slate-900">{stats.total.toLocaleString('tr-TR')}</b> takipçi ·{' '}
                      {stats.email.toLocaleString('tr-TR')} e-posta · {stats.phone.toLocaleString('tr-TR')} telefon
                    </p>
                  </div>

                  {exportFile.error && (
                    <div role="alert" className="mb-3">
                      <ErrorBox error={exportFile.error} />
                    </div>
                  )}

                  {filtered.length === 0 ? (
                    <EmptyState
                      icon={filtersActive || leads.length > 0 ? Search : Users}
                      title={filtersActive ? 'Filtreye uyan takipçi yok' : 'Bu rakibin takipçi listesi boş'}
                      description={
                        filtersActive
                          ? 'Arama veya filtreleri değiştirin.'
                          : 'Takipçi taraması bu rakip için henüz kişi döndürmedi.'
                      }
                      action={filtersActive ? { label: 'Filtreleri temizle', onClick: clearFilters } : undefined}
                    />
                  ) : (
                    <div className="overflow-x-auto" aria-busy={scanQuery.isFetching}>
                      <table className="w-full min-w-[960px] text-left text-sm">
                        <caption className="sr-only">
                          @{current.igUsername} rakibinin takipçileri: ad, kullanıcı adı, e-posta, telefon, kaynak, güven ve
                          takipçi sayısı
                        </caption>
                        <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                          <tr>
                            <th scope="col" className="px-3 py-2">
                              Ad
                            </th>
                            <th scope="col" className="px-3 py-2">
                              Kullanıcı adı
                            </th>
                            <th scope="col" className="px-3 py-2">
                              E-posta
                            </th>
                            <th scope="col" className="px-3 py-2">
                              Telefon
                            </th>
                            <th scope="col" className="px-3 py-2">
                              Kaynak
                            </th>
                            <th scope="col" className="px-3 py-2">
                              Güven
                            </th>
                            <th scope="col" className="px-3 py-2">
                              Takipçi
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-slate-700">
                          {filtered.slice(0, VISIBLE_LIMIT).map((lead) => {
                            const profileUrl = safeUrl(lead.profileUrl) ?? `https://www.instagram.com/${encodeURIComponent(lead.username)}/`;
                            const website = safeUrl(lead.website);
                            const sourceUrl = safeUrl(lead.sourceUrl);
                            return (
                              <tr key={lead.username} className="align-top">
                                <td className="px-3 py-2">
                                  {lead.fullName || '—'}
                                  {lead.isVerified && (
                                    <span className="ml-1 text-xs text-sky-600" aria-label="Doğrulanmış hesap">
                                      ✓
                                    </span>
                                  )}
                                </td>
                                <th scope="row" className="px-3 py-2 font-medium">
                                  <a
                                    href={profileUrl}
                                    target="_blank"
                                    rel="noreferrer noopener"
                                    className="text-slate-900 hover:underline"
                                  >
                                    @{lead.username}
                                  </a>
                                </th>
                                <td className="px-3 py-2">
                                  {lead.email ? (
                                    <a href={`mailto:${lead.email}`} className="text-brand-700 hover:underline">
                                      {lead.email}
                                    </a>
                                  ) : (
                                    <span className="text-slate-400">—</span>
                                  )}
                                </td>
                                <td className="px-3 py-2">
                                  {lead.phone ? (
                                    <a
                                      href={`tel:${lead.phone.replace(/[^\d+]/g, '')}`}
                                      className="text-slate-700 hover:underline"
                                    >
                                      {lead.phone}
                                    </a>
                                  ) : (
                                    <span className="text-slate-400">—</span>
                                  )}
                                </td>
                                <td className="px-3 py-2">
                                  {website ? (
                                    <a
                                      href={website}
                                      target="_blank"
                                      rel="noreferrer noopener"
                                      className="inline-flex items-center gap-1 text-brand-700 hover:underline"
                                    >
                                      {sourceLabel(website)} <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                                    </a>
                                  ) : sourceUrl ? (
                                    <a
                                      href={sourceUrl}
                                      target="_blank"
                                      rel="noreferrer noopener"
                                      className="inline-flex items-center gap-1 text-slate-600 hover:underline"
                                    >
                                      Profil <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                                    </a>
                                  ) : (
                                    <span className="text-slate-400">—</span>
                                  )}
                                </td>
                                <td className="px-3 py-2 text-xs text-slate-600">{CONFIDENCE_LABEL[lead.confidence]}</td>
                                <td className="px-3 py-2 tabular-nums text-slate-600">{fmtNum(lead.followers)}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      {filtered.length > VISIBLE_LIMIT && (
                        <p className="px-3 py-2 text-xs text-slate-500">
                          İlk {VISIBLE_LIMIT} takipçi gösteriliyor. İndirme, filtreye uyan{' '}
                          {filtered.length.toLocaleString('tr-TR')} kaydın tamamını içerir.
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}
            </Card>
          ) : null}
        </>
      )}
    </section>
  );
}
