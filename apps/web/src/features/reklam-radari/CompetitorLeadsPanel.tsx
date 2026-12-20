'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Download, ExternalLink, RefreshCw, Search, Users } from 'lucide-react';
import { api, downloadFile } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import { ErrorBox, fmtDate } from '@/components/kesif/shared';

/** Rakip takipçi kaydı — apps/api/src/features/reklam-radari/competitorFollowers.ts tipiyle aynı alanlar. */
export interface CompetitorLead {
  fullName: string | null;
  username: string;
  email: string | null;
  phone: string | null;
  sourceUrl: string | null;
  competitor: string;
  collectedAt: string | null;
  /** 0–1 arası puan ya da 'verified' | 'high' | 'medium' | 'low' | 'none' etiketi. */
  confidence: number | string | null;
}

export interface CompetitorOption {
  username: string;
  name?: string | null;
  followers?: number | null;
  lastCollectedAt?: string | null;
}

type ContactFilter = 'any' | 'email' | 'phone' | 'both';
type ExportFormat = 'csv' | 'xlsx';

/**
 * Reklam Radarı → rakip takipçilerini listele, ara, iletişim bilgisine göre filtrele, CSV/XLSX indir.
 *
 * API sözleşmesi (tek yerden değiştirilebilir):
 * - GET /ad-radar/competitors                              → CompetitorOption[] | { items }
 * - GET /ad-radar/competitors/leads?competitor=<username>&contact=any → CompetitorLead[] | { items }
 * - GET /ad-radar/competitors/leads/export.csv|xlsx        → filtrelenmiş dosya (competitor, q, contact)
 */
const PATHS = {
  competitors: '/ad-radar/competitors',
  leads: '/ad-radar/competitors/leads',
  exportCsv: '/ad-radar/competitors/leads/export.csv',
  exportXlsx: '/ad-radar/competitors/leads/export.xlsx',
} as const;

const VISIBLE_LIMIT = 100;

const CONTACT_OPTIONS: { value: ContactFilter; label: string }[] = [
  { value: 'any', label: 'Tümü' },
  { value: 'email', label: 'E-postası olanlar' },
  { value: 'phone', label: 'Telefonu olanlar' },
  { value: 'both', label: 'E-posta ve telefonu olanlar' },
];

function toArray<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  const items = (data as { items?: unknown } | null)?.items;
  return Array.isArray(items) ? (items as T[]) : [];
}

function text(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function normalizeCompetitor(item: unknown): CompetitorOption | null {
  if (typeof item === 'string') {
    const username = item.trim().replace(/^@/, '');
    return username ? { username } : null;
  }
  if (!item || typeof item !== 'object') return null;
  const raw = item as Record<string, unknown>;
  const username = text(raw.username)?.replace(/^@/, '');
  if (!username) return null;
  return {
    username,
    name: text(raw.name),
    followers: typeof raw.followers === 'number' ? raw.followers : null,
    lastCollectedAt: text(raw.lastCollectedAt),
  };
}

function normalizeLead(item: unknown): CompetitorLead | null {
  if (!item || typeof item !== 'object') return null;
  const raw = item as Record<string, unknown>;
  const username = text(raw.username)?.replace(/^@/, '');
  if (!username) return null;
  return {
    fullName: text(raw.fullName),
    username,
    email: text(raw.email)?.toLowerCase() ?? null,
    phone: text(raw.phone),
    sourceUrl: text(raw.sourceUrl),
    competitor: text(raw.competitor) ?? '',
    collectedAt: text(raw.collectedAt),
    confidence: typeof raw.confidence === 'number' || typeof raw.confidence === 'string' ? raw.confidence : null,
  };
}

function hasEmail(lead: CompetitorLead): boolean {
  return !!lead.email;
}

function hasPhone(lead: CompetitorLead): boolean {
  return !!lead.phone;
}

function matchesContact(lead: CompetitorLead, filter: ContactFilter): boolean {
  if (filter === 'email') return hasEmail(lead);
  if (filter === 'phone') return hasPhone(lead);
  if (filter === 'both') return hasEmail(lead) && hasPhone(lead);
  return true;
}

function matchesSearch(lead: CompetitorLead, needle: string): boolean {
  if (!needle) return true;
  return [lead.fullName, lead.username, lead.email, lead.phone, lead.competitor].some((value) =>
    (value ?? '').toLocaleLowerCase('tr-TR').includes(needle),
  );
}

function safeUrl(url: string | null): string | null {
  if (!url) return null;
  return /^https?:\/\//i.test(url) ? url : null;
}

const CONFIDENCE_LABEL: Record<string, string> = {
  verified: 'Doğrulanmış',
  high: 'Yüksek',
  medium: 'Orta',
  low: 'Düşük',
  none: 'Yok',
};

function confidenceLabel(confidence: CompetitorLead['confidence']): string {
  if (typeof confidence === 'number') return `%${Math.round(confidence <= 1 ? confidence * 100 : confidence)}`;
  if (typeof confidence === 'string') return CONFIDENCE_LABEL[confidence.toLowerCase()] ?? confidence;
  return '—';
}

export function CompetitorLeadsPanel() {
  const [competitor, setCompetitor] = useState('');
  const [q, setQ] = useState('');
  const [contact, setContact] = useState<ContactFilter>('any');

  const competitorsQuery = useQuery({
    queryKey: ['ad-radar-competitors'],
    queryFn: () =>
      api
        .get(PATHS.competitors)
        .then((r) => toArray<unknown>(r.data).map(normalizeCompetitor).filter((c): c is CompetitorOption => c !== null)),
  });

  const options = competitorsQuery.data ?? [];
  const activeCompetitor = competitor || options[0]?.username || '';
  const selectedMeta = options.find((o) => o.username === activeCompetitor);

  const leadsQuery = useQuery({
    queryKey: ['ad-radar-competitor-leads', activeCompetitor],
    enabled: !!activeCompetitor,
    queryFn: () =>
      api
        .get(PATHS.leads, { params: { competitor: activeCompetitor, contact: 'any' } })
        .then((r) => toArray<unknown>(r.data).map(normalizeLead).filter((l): l is CompetitorLead => l !== null)),
  });

  const exportFile = useMutation({
    mutationFn: (format: ExportFormat) => {
      // contact her zaman gönderilir: dışa aktarma varsayılanı 'email' olduğundan 'any' açıkça iletilmeli.
      const params: Record<string, unknown> = { contact };
      if (activeCompetitor) params.competitor = activeCompetitor;
      if (q.trim()) params.q = q.trim();
      const slug = activeCompetitor.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'rakip';
      const filename = `reklam-radari-takipci-${slug}-${new Date().toISOString().slice(0, 10)}.${format}`;
      return downloadFile(format === 'csv' ? PATHS.exportCsv : PATHS.exportXlsx, filename, params);
    },
  });

  const needle = q.trim().toLocaleLowerCase('tr-TR');
  const filtered = useMemo(
    () => (leadsQuery.data ?? []).filter((lead) => matchesContact(lead, contact) && matchesSearch(lead, needle)),
    [leadsQuery.data, contact, needle],
  );

  const stats = useMemo(
    () => ({
      total: filtered.length,
      email: filtered.filter(hasEmail).length,
      phone: filtered.filter(hasPhone).length,
    }),
    [filtered],
  );

  const filtersActive = !!needle || contact !== 'any';
  const visible = filtered.slice(0, VISIBLE_LIMIT);
  const totalLeads = leadsQuery.data?.length ?? 0;

  function clearFilters() {
    setQ('');
    setContact('any');
  }

  function refresh() {
    void competitorsQuery.refetch();
    if (activeCompetitor) void leadsQuery.refetch();
  }

  return (
    <section aria-labelledby="competitor-leads-heading" className="flex flex-col gap-4">
      <Card>
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <Users aria-hidden="true" className="h-4 w-4 text-brand-600" />
          <h2 id="competitor-leads-heading" className="font-semibold text-slate-900">
            Rakip takipçileri
          </h2>
          <div className="flex-1" />
          <Button type="button" size="sm" variant="ghost" onClick={refresh} aria-label="Takipçi listesini yenile">
            <RefreshCw aria-hidden="true" className={`h-4 w-4 ${leadsQuery.isFetching ? 'animate-spin' : ''}`} /> Yenile
          </Button>
        </div>
        <p className="mb-4 text-sm text-slate-500">
          Rakip hesapların takipçilerini ad, kullanıcı adı, e-posta ve telefon bilgisiyle listeleyin; filtreleyip CSV veya Excel
          olarak indirin.
        </p>

        <div className="flex flex-wrap items-end gap-3">
          <label htmlFor="competitor-leads-competitor" className="flex flex-col gap-1">
            <span className="text-sm font-medium text-slate-700">Rakip</span>
            <select
              id="competitor-leads-competitor"
              className="min-w-56 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900"
              value={activeCompetitor}
              onChange={(e) => setCompetitor(e.target.value)}
              disabled={!options.length}
            >
              {options.length === 0 && <option value="">Rakip yok</option>}
              {options.map((option) => (
                <option key={option.username} value={option.username}>
                  @{option.username}
                  {option.name ? ` · ${option.name}` : ''}
                </option>
              ))}
            </select>
          </label>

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
                placeholder="Ad, kullanıcı adı, e-posta veya telefon"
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

          {filtersActive && (
            <Button type="button" size="sm" variant="ghost" onClick={clearFilters}>
              Filtreleri temizle
            </Button>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            loading={exportFile.isPending && exportFile.variables === 'xlsx'}
            disabled={!filtered.length}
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
            disabled={!filtered.length}
            onClick={() => exportFile.mutate('csv')}
            aria-label="Takipçi listesini CSV olarak indir"
          >
            <Download aria-hidden="true" className="h-4 w-4" /> CSV indir
          </Button>
          <span className="text-xs text-slate-500">Görünen filtrelerle aynı sonuçları indirir.</span>
        </div>

        {exportFile.error && (
          <div role="alert" className="mt-3">
            <ErrorBox error={exportFile.error} />
          </div>
        )}
      </Card>

      {competitorsQuery.isLoading ? (
        <Card>
          <div role="status" className="flex items-center justify-center gap-3 py-10 text-sm text-slate-600">
            <Spinner /> Rakipler yükleniyor…
          </div>
        </Card>
      ) : competitorsQuery.error ? (
        <div role="alert">
          <ErrorBox error={competitorsQuery.error} />
        </div>
      ) : !options.length ? (
        <Card>
          <EmptyState
            icon={Users}
            title="Henüz rakip takipçisi yok"
            description="Rakip hesapların takipçileri toplandığında ad, e-posta ve telefon bilgileriyle burada listelenir."
          />
        </Card>
      ) : leadsQuery.isLoading ? (
        <Card>
          <div role="status" className="flex items-center justify-center gap-3 py-10 text-sm text-slate-600">
            <Spinner /> Takipçi listesi yükleniyor…
          </div>
        </Card>
      ) : leadsQuery.error ? (
        <div role="alert">
          <ErrorBox error={leadsQuery.error} />
        </div>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="border-b border-slate-100 px-4 py-3">
            <p role="status" aria-live="polite" className="text-sm text-slate-600">
              <b className="tabular-nums text-slate-900">{stats.total.toLocaleString('tr-TR')}</b> takipçi ·{' '}
              {stats.email.toLocaleString('tr-TR')} e-posta · {stats.phone.toLocaleString('tr-TR')} telefon
              {selectedMeta?.lastCollectedAt ? ` · son toplama ${fmtDate(selectedMeta.lastCollectedAt)}` : ''}
            </p>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={filtersActive || totalLeads > 0 ? Search : Users}
              title={filtersActive ? 'Filtreye uyan takipçi yok' : 'Bu rakibin takipçi listesi boş'}
              description={
                filtersActive
                  ? 'Arama veya iletişim bilgisi filtresini değiştirin.'
                  : 'Takipçi toplama servisi bu rakip için henüz veri döndürmedi.'
              }
              action={filtersActive ? { label: 'Filtreleri temizle', onClick: clearFilters } : undefined}
            />
          ) : (
            <div className="overflow-x-auto" aria-busy={leadsQuery.isFetching}>
              <table className="w-full min-w-[960px] text-sm">
                <caption className="sr-only">
                  @{activeCompetitor} rakibinin takipçileri: ad, kullanıcı adı, e-posta, telefon, kaynak, güven, toplanma
                </caption>
                <thead className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-2">
                      Ad
                    </th>
                    <th scope="col" className="px-2 py-2">
                      Kullanıcı adı
                    </th>
                    <th scope="col" className="px-2 py-2">
                      E-posta
                    </th>
                    <th scope="col" className="px-2 py-2">
                      Telefon
                    </th>
                    <th scope="col" className="px-2 py-2">
                      Kaynak
                    </th>
                    <th scope="col" className="px-2 py-2">
                      Güven
                    </th>
                    <th scope="col" className="px-2 py-2">
                      Toplanma
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {visible.map((lead, index) => {
                    const sourceUrl = safeUrl(lead.sourceUrl);
                    return (
                      <tr key={`${lead.username}-${index}`} className="align-top">
                        <td className="px-4 py-2">{lead.fullName || '—'}</td>
                        <th scope="row" className="px-2 py-2 text-left font-medium">
                          <a
                            href={`https://instagram.com/${encodeURIComponent(lead.username)}`}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="text-slate-900 hover:underline"
                          >
                            @{lead.username}
                          </a>
                        </th>
                        <td className="px-2 py-2">
                          {lead.email ? (
                            <a href={`mailto:${lead.email}`} className="text-brand-700 hover:underline">
                              {lead.email}
                            </a>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-2 py-2">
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
                        <td className="px-2 py-2">
                          {sourceUrl ? (
                            <a
                              href={sourceUrl}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="inline-flex items-center gap-1 text-brand-700 hover:underline"
                            >
                              Kaynak <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                            </a>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-2 py-2 text-xs text-slate-600">{confidenceLabel(lead.confidence)}</td>
                        <td className="px-2 py-2 text-xs text-slate-600">{fmtDate(lead.collectedAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {filtered.length > VISIBLE_LIMIT && (
                <p className="px-4 py-2 text-xs text-slate-500">
                  İlk {VISIBLE_LIMIT} takipçi gösteriliyor. İndirme, filtreye uyan {filtered.length.toLocaleString('tr-TR')} kaydın
                  tamamını içerir.
                </p>
              )}
            </div>
          )}
        </Card>
      )}
    </section>
  );
}
