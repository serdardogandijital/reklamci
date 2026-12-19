'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LayoutGrid, ListChecks, MessageCircleQuestion, Package, RefreshCw, Sparkles } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { ConnectStore } from '@/components/trendyol/ConnectStore';
import { OverviewPanel } from '@/components/trendyol/OverviewPanel';
import { ProductsPanel } from '@/components/trendyol/ProductsPanel';
import { ChangesPanel } from '@/components/trendyol/ChangesPanel';
import { AttributesPanel } from '@/components/trendyol/AttributesPanel';
import { QnaPanel } from '@/components/trendyol/QnaPanel';
import { TyOverview, TyStore, apiError } from '@/components/trendyol/types';

type Tab = 'overview' | 'products' | 'changes' | 'attributes' | 'qna';
const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: 'overview', label: 'Genel Bakış', icon: LayoutGrid },
  { id: 'products', label: 'Ürünler', icon: Package },
  { id: 'changes', label: 'İyileştirmeler', icon: Sparkles },
  { id: 'attributes', label: 'Eksik Özellikler', icon: ListChecks },
  { id: 'qna', label: 'Sorular', icon: MessageCircleQuestion },
];

export default function TrendyolPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('overview');
  const [adding, setAdding] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);

  const stores = useQuery({ queryKey: ['trendyol-stores'], queryFn: () => api.get('/trendyol/stores').then((r) => r.data as TyStore[]) });
  const credits = useQuery({
    queryKey: ['credits'],
    queryFn: () => api.get('/credits').then((r) => r.data as { balance: number; costs: Record<string, number> }),
  });
  const storeId = activeId ?? stores.data?.[0]?.id ?? null;

  const overview = useQuery({
    queryKey: ['trendyol-overview', storeId],
    queryFn: () => api.get(`/trendyol/stores/${storeId}`).then((r) => r.data as TyOverview),
    enabled: !!storeId,
  });
  const sync = useMutation({
    mutationFn: () => api.post(`/trendyol/stores/${storeId}/sync`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['trendyol-overview', storeId] });
      qc.invalidateQueries({ queryKey: ['trendyol-products', storeId] });
    },
  });

  if (stores.isLoading) return <div className="p-6"><Spinner /></div>;
  const hasStore = (stores.data?.length ?? 0) > 0;

  return (
    <div className="mx-auto max-w-6xl p-6">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-slate-900">Trendyol</h1>
          <p className="text-sm text-slate-500">İlanlarını puanla, eksikleri tek tıkla düzelt, satışa etkisini ölç.</p>
        </div>
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-medium text-indigo-700">{credits.data?.balance ?? '…'} kredi</span>
        {hasStore && (stores.data?.length ?? 0) > 1 && (
          <select value={storeId ?? ''} onChange={(e) => setActiveId(e.target.value)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
            {stores.data?.map((s) => <option key={s.id} value={s.id}>{s.name ?? s.sellerId}</option>)}
          </select>
        )}
        {hasStore && (
          <>
            <Button size="sm" variant="secondary" loading={sync.isPending} onClick={() => sync.mutate()}>
              <RefreshCw className="h-4 w-4" /> Ürünleri yenile
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setAdding(!adding)}>{adding ? 'Vazgeç' : 'Mağaza ekle'}</Button>
          </>
        )}
      </div>
      {sync.isError && <p role="alert" className="mb-3 text-sm text-red-700">{apiError(sync.error)}</p>}

      {!hasStore || adding ? (
        <ConnectStore />
      ) : (
        <>
          <div className="mb-5 flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                  tab === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </div>
          {tab === 'overview' && (overview.data ? <OverviewPanel data={overview.data} storeId={storeId as string} /> : <Spinner />)}
          {tab === 'products' && storeId && (
            <ProductsPanel storeId={storeId} costPerProduct={credits.data?.costs?.['trendyol.optimize'] ?? 1} onDrafted={() => setTab('changes')} />
          )}
          {tab === 'changes' && storeId && <ChangesPanel storeId={storeId} />}
          {tab === 'attributes' && storeId && <AttributesPanel storeId={storeId} cost={credits.data?.costs?.['trendyol.attributes'] ?? 1} />}
          {tab === 'qna' && storeId && <QnaPanel storeId={storeId} cost={credits.data?.costs?.['trendyol.qna'] ?? 1} />}
        </>
      )}
    </div>
  );
}
