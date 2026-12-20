'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Trash2, ListChecks } from 'lucide-react';
import { api, downloadFile } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageLoader } from '@/components/ui/Spinner';
import { ErrorBox, STATUS_LABEL, fmtNum, fmtPct, fmtDate, type ProspectStatus } from './shared';

interface Prospect {
  id: string;
  username: string;
  name: string | null;
  bio: string | null;
  website: string | null;
  followers: number | null;
  engagementRate: number | null;
  lastPostAt: string | null;
  publicEmail: string | null;
  publicPhone: string | null;
  listName: string;
  status: ProspectStatus;
  notes: string | null;
  source: string;
}

const STATUS_COLOR: Record<ProspectStatus, string> = {
  NEW: 'bg-slate-100 text-slate-700',
  CONTACTED: 'bg-blue-50 text-blue-700',
  TALKING: 'bg-amber-50 text-amber-700',
  WON: 'bg-green-50 text-green-700',
  LOST: 'bg-red-50 text-red-700',
};

export function ProspectList() {
  const qc = useQueryClient();
  const [listName, setListName] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');

  const lists = useQuery({
    queryKey: ['prospect-lists'],
    queryFn: () => api.get('/prospect/lists').then((r) => r.data as { name: string; count: number }[]),
  });

  const rows = useQuery({
    queryKey: ['prospects', listName, status, search],
    queryFn: () =>
      api
        .get('/prospect', { params: { listName: listName || undefined, status: status || undefined, search: search || undefined } })
        .then((r) => r.data as Prospect[]),
  });

  const patch = useMutation({
    mutationFn: (p: { id: string; status?: string; notes?: string }) => api.patch(`/prospect/${p.id}`, p),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['prospects'] }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/prospect/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['prospects'] });
      qc.invalidateQueries({ queryKey: ['prospect-lists'] });
    },
  });

  const exportFile = useMutation({
    mutationFn: (ext: 'csv' | 'xlsx') =>
      downloadFile(`/prospect/export.${ext}`, `lead-${listName || 'tum'}-${new Date().toISOString().slice(0, 10)}.${ext}`, {
        listName: listName || undefined,
      }),
  });

  const data = rows.data ?? [];
  const counts = data.reduce<Record<string, number>>((acc, r) => ({ ...acc, [r.status]: (acc[r.status] ?? 0) + 1 }), {});

  return (
    <div className="flex flex-col gap-4">
      <Card padding="sm">
        <div className="flex flex-wrap items-center gap-2">
          <select className="rounded-lg border border-slate-200 px-2 py-1.5 text-sm" value={listName} onChange={(e) => setListName(e.target.value)} aria-label="Liste">
            <option value="">Tüm listeler</option>
            {(lists.data ?? []).map((l) => (
              <option key={l.name} value={l.name}>
                {l.name} ({l.count})
              </option>
            ))}
          </select>
          <select className="rounded-lg border border-slate-200 px-2 py-1.5 text-sm" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Durum">
            <option value="">Tüm durumlar</option>
            {Object.entries(STATUS_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <input
            className="min-w-40 flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
            placeholder="Ara: kullanıcı, isim, bio"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Button size="sm" variant="secondary" loading={exportFile.isPending && exportFile.variables === 'xlsx'} disabled={!data.length} onClick={() => exportFile.mutate('xlsx')}>
            <Download className="h-4 w-4" /> Excel
          </Button>
          <Button size="sm" variant="ghost" loading={exportFile.isPending && exportFile.variables === 'csv'} disabled={!data.length} onClick={() => exportFile.mutate('csv')}>
            CSV
          </Button>
        </div>
        <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-500">
          {(Object.keys(STATUS_LABEL) as ProspectStatus[]).map((s) => (
            <span key={s}>
              {STATUS_LABEL[s]}: <b className="tabular-nums text-slate-800">{counts[s] ?? 0}</b>
            </span>
          ))}
        </div>
      </Card>

      <ErrorBox error={rows.error ?? patch.error ?? remove.error ?? exportFile.error} />

      {rows.isLoading ? (
        <PageLoader />
      ) : data.length === 0 ? (
        <EmptyState icon={ListChecks} title="Liste boş" description="Lead Bulucu sekmesinden işletme keşfedip listeye ekleyin." />
      ) : (
        <Card padding="none" className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2">Hesap</th>
                <th className="px-2 py-2 text-right">Takipçi</th>
                <th className="px-2 py-2 text-right">Etkileşim</th>
                <th className="px-2 py-2">İletişim</th>
                <th className="px-2 py-2">Durum</th>
                <th className="px-2 py-2">Not</th>
                <th className="px-2 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((r) => (
                <tr key={r.id} className="align-top">
                  <td className="px-4 py-2">
                    <a href={`https://instagram.com/${r.username}`} target="_blank" rel="noreferrer" className="font-medium text-slate-900 hover:underline">
                      @{r.username}
                    </a>
                    <div className="max-w-56 truncate text-xs text-slate-500">{r.name}</div>
                    <div className="text-[11px] text-slate-400">
                      {r.listName} · son paylaşım {fmtDate(r.lastPostAt)}
                    </div>
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums">{fmtNum(r.followers)}</td>
                  <td className="px-2 py-2 text-right tabular-nums">{fmtPct(r.engagementRate)}</td>
                  <td className="px-2 py-2 text-xs text-slate-600">
                    {r.publicPhone && <div>☎ {r.publicPhone}</div>}
                    {r.publicEmail && <div>✉ {r.publicEmail}</div>}
                    {r.website && (
                      <a href={r.website} target="_blank" rel="noreferrer" className="text-brand-600 hover:underline">
                        web
                      </a>
                    )}
                    {!r.publicPhone && !r.publicEmail && !r.website && <span className="text-slate-400">—</span>}
                  </td>
                  <td className="px-2 py-2">
                    <select
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_COLOR[r.status]}`}
                      value={r.status}
                      onChange={(e) => patch.mutate({ id: r.id, status: e.target.value })}
                      aria-label="Durum değiştir"
                    >
                      {Object.entries(STATUS_LABEL).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-2 py-2">
                    <textarea
                      defaultValue={r.notes ?? ''}
                      rows={1}
                      className="w-48 resize-y rounded border border-transparent px-1 py-0.5 text-xs hover:border-slate-200 focus:border-brand-600 focus:outline-none"
                      placeholder="not ekle…"
                      onBlur={(e) => e.target.value !== (r.notes ?? '') && patch.mutate({ id: r.id, notes: e.target.value })}
                    />
                  </td>
                  <td className="px-2 py-2">
                    <button
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      onClick={() => remove.mutate(r.id)}
                      aria-label={`@${r.username} sil`}
                      title="Listeden çıkar"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
