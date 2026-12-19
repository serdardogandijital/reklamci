'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { TyAlerts, TyPriceAlert, TyStockAlert } from './extra-types';
import { tl } from './types';

function StockList({ title, tone, data }: { title: string; tone: string; data: { count: number; items: TyStockAlert[] } }) {
  if (!data.count) return null;
  return (
    <div>
      <p className={`mb-1 text-sm font-semibold ${tone}`}>{title}: {data.count} ürün</p>
      <ul className="flex flex-col gap-1 text-xs text-slate-600">
        {data.items.slice(0, 5).map((i) => (
          <li key={i.id} className="flex gap-2"><span className="w-10 shrink-0 font-medium">{i.quantity} ad.</span><span className="truncate">{i.title}</span></li>
        ))}
      </ul>
    </div>
  );
}

function PriceList({ data }: { data: { count: number; items: TyPriceAlert[] } }) {
  if (!data.count) return null;
  return (
    <div>
      <p className="mb-1 text-sm font-semibold text-indigo-700">Fiyatı değişen (son 7 gün): {data.count} ürün</p>
      <ul className="flex flex-col gap-1 text-xs text-slate-600">
        {data.items.slice(0, 5).map((i) => (
          <li key={i.id} className="flex gap-2">
            <span className="shrink-0 font-medium">{tl(i.before)} → {tl(i.after)}</span>
            <span className={i.changePct >= 0 ? 'text-green-700' : 'text-red-700'}>{i.changePct >= 0 ? '+' : ''}{i.changePct}%</span>
            <span className="truncate">{i.title}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Ücretsiz stok/fiyat uyarıları — son senkronlanmış ürün verisinden. */
export function AlertsCard({ storeId }: { storeId: string }) {
  const q = useQuery({
    queryKey: ['trendyol-alerts', storeId],
    queryFn: () => api.get(`/trendyol/stores/${storeId}/alerts`).then((r) => r.data as TyAlerts),
  });
  const d = q.data;
  if (!d || (!d.outOfStock.count && !d.lowStock.count && !d.priceChanged.count)) return null;
  return (
    <Card className="border-amber-200">
      <h3 className="mb-3 flex items-center gap-2 font-semibold text-slate-900">
        <AlertTriangle className="h-4 w-4 text-amber-600" /> Stok ve fiyat uyarıları
      </h3>
      <div className="grid gap-4 md:grid-cols-3">
        <StockList title="Stoku bitti" tone="text-red-700" data={d.outOfStock} />
        <StockList title="Stoku az (5'ten az)" tone="text-amber-700" data={d.lowStock} />
        <PriceList data={d.priceChanged} />
      </div>
      <p className="mt-3 text-xs text-slate-400">Uyarılar son ürün senkronuna göre hesaplanır; ücretsizdir.</p>
    </Card>
  );
}
