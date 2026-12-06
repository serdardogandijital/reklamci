'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { TyProduct, apiError } from './types';

interface Page {
  items: TyProduct[];
  total: number;
  page: number;
  pages: number;
}

function scoreColor(s: number | null) {
  if (s === null) return 'bg-slate-100 text-slate-600';
  if (s >= 85) return 'bg-green-100 text-green-800';
  if (s >= 65) return 'bg-amber-100 text-amber-800';
  return 'bg-red-100 text-red-800';
}

const statusLabel: Record<string, string> = { DRAFT: 'Taslak hazır', SENT: 'Trendyol onayında', APPLIED: 'Yayında', FAILED: 'Reddedildi' };

export function ProductsPanel({ storeId, costPerProduct, onDrafted }: { storeId: string; costPerProduct: number; onDrafted: () => void }) {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());

  const list = useQuery({
    queryKey: ['trendyol-products', storeId, page, search],
    queryFn: () => api.get(`/trendyol/stores/${storeId}/products`, { params: { page, search: search || undefined } }).then((r) => r.data as Page),
  });

  const optimize = useMutation({
    mutationFn: (ids: string[]) =>
      api.post(`/trendyol/stores/${storeId}/optimize`, { productIds: ids }).then((r) => r.data as { results: Array<{ ok: boolean; error?: string }> }),
    onSuccess: () => {
      setPicked(new Set());
      qc.invalidateQueries({ queryKey: ['trendyol-products', storeId] });
      qc.invalidateQueries({ queryKey: ['trendyol-changes', storeId] });
      qc.invalidateQueries({ queryKey: ['credits'] });
      onDrafted();
    },
  });

  const toggle = (id: string) => {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked(next);
  };
  const items = list.data?.items ?? [];
  const failed = optimize.data?.results.filter((r) => !r.ok) ?? [];

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="Ürün ara…"
          className="w-56 rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
        <Button size="sm" variant="secondary" onClick={() => setPicked(new Set(items.slice(0, 25).map((i) => i.id)))}>
          Sayfadaki ilk 25'i seç
        </Button>
        <div className="flex-1" />
        <Button size="sm" disabled={picked.size === 0} loading={optimize.isPending} onClick={() => optimize.mutate([...picked])}>
          <Sparkles className="h-4 w-4" />
          {picked.size} ürünü iyileştir ({picked.size * costPerProduct} kredi)
        </Button>
      </div>
      <p className="mb-3 text-xs text-slate-500">
        En düşük puanlı ürünler üstte. İyileştirme başlık ve açıklama için taslak üretir; sen onaylamadan Trendyol'a hiçbir şey gönderilmez.
      </p>
      {optimize.isError && <p role="alert" className="mb-3 text-sm text-red-700">{apiError(optimize.error)}</p>}
      {failed.length > 0 && <p role="alert" className="mb-3 text-sm text-red-700">{failed.length} ürün üretilemedi: {failed[0].error} (kredisi iade edildi)</p>}

      {list.isLoading ? (
        <Spinner />
      ) : (
        <div className="flex flex-col divide-y divide-slate-100">
          {items.map((p) => {
            const last = p.changes[0];
            return (
              <label key={p.id} className="flex cursor-pointer items-start gap-3 py-3">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-indigo-600" checked={picked.has(p.id)} onChange={() => toggle(p.id)} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.images[0] ? <img src={p.images[0]} alt="" loading="lazy" className="h-14 w-14 rounded-lg object-cover" /> : <div className="h-14 w-14 rounded-lg bg-slate-100" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">{p.title}</p>
                  <p className="text-xs text-slate-500">
                    {p.categoryName ?? '—'} · {p.images.length} görsel · stok {p.quantity}
                    {p.salePrice ? ` · ${p.salePrice} TL` : ''}
                  </p>
                  {p.issues.length > 0 && <p className="mt-1 truncate text-xs text-amber-700">{p.issues.map((i) => i.message).join(' · ')}</p>}
                </div>
                {last && <span className="shrink-0 rounded-full bg-indigo-50 px-2 py-1 text-xs text-indigo-700">{statusLabel[last.status]}</span>}
                <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-semibold ${scoreColor(p.score)}`}>{p.score ?? '—'}</span>
              </label>
            );
          })}
          {items.length === 0 && <p className="py-6 text-center text-sm text-slate-500">Ürün bulunamadı.</p>}
        </div>
      )}

      {(list.data?.pages ?? 1) > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Önceki</Button>
          <span className="text-slate-500">{page} / {list.data?.pages} · {list.data?.total} ürün</span>
          <Button size="sm" variant="secondary" disabled={page >= (list.data?.pages ?? 1)} onClick={() => setPage(page + 1)}>Sonraki</Button>
        </div>
      )}
    </Card>
  );
}
