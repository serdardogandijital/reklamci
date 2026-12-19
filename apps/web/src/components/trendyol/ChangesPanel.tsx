'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { TyChange, apiError } from './types';

const statusStyle: Record<TyChange['status'], [string, string]> = {
  DRAFT: ['Taslak', 'bg-slate-100 text-slate-700'],
  SENT: ['Trendyol onayında', 'bg-amber-100 text-amber-800'],
  APPLIED: ['Yayında', 'bg-green-100 text-green-800'],
  FAILED: ['Reddedildi', 'bg-red-100 text-red-800'],
};

function strip(html: string | null): string {
  return (html ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function DraftCard({ change, picked, onToggle }: { change: TyChange; picked: boolean; onToggle: () => void }) {
  const qc = useQueryClient();
  const [title, setTitle] = useState(change.after.title);
  const [label, style] = statusStyle[change.status];
  const save = useMutation({
    mutationFn: () => api.patch(`/trendyol/changes/${change.id}`, { title }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['trendyol-changes'] }),
  });
  const isDraft = change.status === 'DRAFT';

  return (
    <div className="rounded-xl border border-slate-100 p-4">
      <div className="mb-3 flex items-center gap-3">
        {isDraft && <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={picked} onChange={onToggle} aria-label="Yayınlamak için seç" />}
        <span className={`rounded-full px-2 py-1 text-xs font-medium ${style}`}>{label}</span>
        {change.error && <span className="text-xs text-red-700">{change.error}</span>}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase text-slate-400">Şu anki</p>
          <p className="text-sm font-medium text-slate-700">{change.before.title}</p>
          <p className="mt-2 line-clamp-6 text-xs text-slate-500">{strip(change.before.description) || 'Açıklama yok'}</p>
        </div>
        <div>
          <p className="mb-1 text-xs font-semibold uppercase text-indigo-500">Önerilen</p>
          {isDraft ? (
            <div className="flex gap-2">
              <textarea value={title} maxLength={100} rows={2} onChange={(e) => setTitle(e.target.value)} aria-label="Önerilen başlık" className="w-full resize-none rounded-lg border border-slate-200 px-2 py-1 text-sm font-medium" />
              {title !== change.after.title && <Button size="sm" variant="secondary" loading={save.isPending} onClick={() => save.mutate()}>Kaydet</Button>}
            </div>
          ) : (
            <p className="text-sm font-medium text-slate-900">{change.after.title}</p>
          )}
          <p className="mt-1 text-xs text-slate-400">{title.length} / 100 karakter</p>
          <p className="mt-2 line-clamp-6 text-xs text-slate-600">{strip(change.after.description)}</p>
          {change.after.reasons && change.after.reasons.length > 0 && (
            <ul className="mt-2 list-disc pl-4 text-xs text-slate-500">
              {change.after.reasons.map((r) => <li key={r}>{r}</li>)}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

export function ChangesPanel({ storeId }: { storeId: string }) {
  const qc = useQueryClient();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const key = ['trendyol-changes', storeId];

  const list = useQuery({ queryKey: key, queryFn: () => api.get(`/trendyol/stores/${storeId}/changes?type=CONTENT`).then((r) => r.data as TyChange[]) });
  const refresh = useMutation({
    mutationFn: () => api.post(`/trendyol/stores/${storeId}/changes/refresh?type=CONTENT`).then((r) => r.data as TyChange[]),
    onSuccess: (data) => qc.setQueryData(key, data),
  });
  const apply = useMutation({
    mutationFn: (ids: string[]) => api.post(`/trendyol/stores/${storeId}/apply`, { changeIds: ids }).then((r) => r.data),
    onSuccess: () => {
      setPicked(new Set());
      qc.invalidateQueries({ queryKey: key });
      qc.invalidateQueries({ queryKey: ['trendyol-products', storeId] });
    },
  });

  const changes = list.data ?? [];
  const drafts = changes.filter((c) => c.status === 'DRAFT');
  const toggle = (id: string) => {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked(next);
  };

  if (list.isLoading) return <Spinner />;
  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h3 className="font-semibold text-slate-900">İyileştirmeler</h3>
        <div className="flex-1" />
        <Button size="sm" variant="secondary" loading={refresh.isPending} onClick={() => refresh.mutate()}>Durumu yenile</Button>
        {drafts.length > 0 && (
          <Button size="sm" variant="secondary" onClick={() => setPicked(new Set(drafts.map((d) => d.id)))}>Tüm taslakları seç</Button>
        )}
        <Button size="sm" disabled={picked.size === 0} loading={apply.isPending} onClick={() => apply.mutate([...picked])}>
          {picked.size} taslağı Trendyol'da yayınla
        </Button>
      </div>
      <p className="mb-4 text-xs text-slate-500">
        Yayınladığın başlık ve açıklamalar Trendyol içerik onayından geçer; başlıkların yansıması birkaç saat sürebilir.
      </p>
      {apply.isError && <p role="alert" className="mb-3 text-sm text-red-700">{apiError(apply.error)}</p>}
      {changes.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">Henüz iyileştirme yok. Ürünler sekmesinden ürün seçip başlat.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {changes.map((c) => <DraftCard key={c.id + c.after.title} change={c} picked={picked.has(c.id)} onToggle={() => toggle(c.id)} />)}
        </div>
      )}
    </Card>
  );
}
