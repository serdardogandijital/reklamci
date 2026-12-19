'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ListChecks } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { TyProduct, apiError } from './types';
import { TyAttrChange } from './extra-types';
import { AttrDraftCard } from './AttrDraftCard';

function toggleIn(set: Set<string>, id: string): Set<string> {
  const next = new Set(set);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

function ProductPicker({ storeId, cost }: { storeId: string; cost: number }) {
  const qc = useQueryClient();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const list = useQuery({
    queryKey: ['trendyol-products', storeId, 1, ''],
    queryFn: () => api.get(`/trendyol/stores/${storeId}/products`, { params: { page: 1 } }).then((r) => r.data as { items: TyProduct[] }),
  });
  const suggest = useMutation({
    mutationFn: (ids: string[]) =>
      api.post(`/trendyol/stores/${storeId}/attributes/suggest`, { productIds: ids }).then((r) => r.data as { results: Array<{ ok: boolean; error?: string }> }),
    onSuccess: () => {
      setPicked(new Set());
      qc.invalidateQueries({ queryKey: ['trendyol-attr-changes', storeId] });
      qc.invalidateQueries({ queryKey: ['credits'] });
    },
  });
  const few = (p: TyProduct) => p.issues.some((i) => i.code === 'few_attributes');
  const items = [...(list.data?.items ?? [])].sort((a, b) => Number(few(b)) - Number(few(a)));
  const failed = suggest.data?.results.filter((r) => !r.ok) ?? [];

  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h3 className="flex-1 font-semibold text-slate-900">Ürün seç (en düşük puanlılar)</h3>
        <Button size="sm" disabled={!picked.size} loading={suggest.isPending} onClick={() => suggest.mutate([...picked])}>
          <ListChecks className="h-4 w-4" /> {picked.size} ürün için öneri al ({picked.size * cost} kredi)
        </Button>
      </div>
      <p className="mb-3 text-xs text-slate-500">
        Kategorinin zorunlu ve önerilen özelliklerinden boş olanlar bulunur; değerler yalnız Trendyol'un izin verdiği listeden seçilir. Eksik özelliği olmayan ürün için kredi düşmez.
      </p>
      {suggest.isError && <p role="alert" className="mb-2 text-sm text-red-700">{apiError(suggest.error)}</p>}
      {failed.length > 0 && <p role="alert" className="mb-2 text-sm text-amber-700">{failed.length} ürün atlandı: {failed[0].error}</p>}
      {list.isLoading ? <Spinner /> : items.length === 0 ? (
        <p className="py-4 text-center text-sm text-slate-500">Ürün bulunamadı.</p>
      ) : (
        <div className="flex max-h-72 flex-col divide-y divide-slate-100 overflow-y-auto">
          {items.map((p) => (
            <label key={p.id} className="flex cursor-pointer items-center gap-3 py-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={picked.has(p.id)} onChange={() => setPicked(toggleIn(picked, p.id))} />
              <span className="min-w-0 flex-1 truncate">{p.title}</span>
              {few(p) && <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-700">az özellik</span>}
              <span className="shrink-0 text-xs text-slate-400">{p.categoryName ?? '—'}</span>
            </label>
          ))}
        </div>
      )}
    </Card>
  );
}

export function AttributesPanel({ storeId, cost }: { storeId: string; cost: number }) {
  const qc = useQueryClient();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const key = ['trendyol-attr-changes', storeId];
  const list = useQuery({
    queryKey: key,
    queryFn: () => api.get(`/trendyol/stores/${storeId}/changes?type=ATTRIBUTES`).then((r) => r.data as TyAttrChange[]),
  });
  const refresh = useMutation({
    mutationFn: () => api.post(`/trendyol/stores/${storeId}/changes/refresh?type=ATTRIBUTES`).then((r) => r.data as TyAttrChange[]),
    onSuccess: (data) => qc.setQueryData(key, data),
  });
  const apply = useMutation({
    mutationFn: (ids: string[]) => api.post(`/trendyol/stores/${storeId}/attributes/apply`, { changeIds: ids }).then((r) => r.data),
    onSuccess: () => {
      setPicked(new Set());
      qc.invalidateQueries({ queryKey: key });
    },
  });
  const changes = list.data ?? [];

  return (
    <div className="flex flex-col gap-5">
      <ProductPicker storeId={storeId} cost={cost} />
      <Card>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h3 className="flex-1 font-semibold text-slate-900">Özellik önerileri</h3>
          <Button size="sm" variant="secondary" loading={refresh.isPending} onClick={() => refresh.mutate()}>Durumu yenile</Button>
          <Button size="sm" disabled={!picked.size} loading={apply.isPending} onClick={() => apply.mutate([...picked])}>
            {picked.size} ürünün özelliklerini Trendyol'a gönder
          </Button>
        </div>
        <p className="mb-4 text-xs text-slate-500">Önerileri kontrol et, gerekirse değiştir ve kaydet; yalnız seçtiğin ürünler gönderilir. Boş bıraktığın özellik gönderilmez.</p>
        {apply.isError && <p role="alert" className="mb-3 text-sm text-red-700">{apiError(apply.error)}</p>}
        {list.isLoading ? <Spinner /> : changes.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">Henüz öneri yok. Yukarıdan ürün seçip öneri al.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {changes.map((c) => (
              <AttrDraftCard key={c.id + JSON.stringify(c.after.items.map((i) => i.value))} change={c} picked={picked.has(c.id)} onToggle={() => setPicked(toggleIn(picked, c.id))} />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
