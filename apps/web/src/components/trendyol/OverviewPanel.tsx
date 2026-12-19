'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { TyImpact, TyOverview, tl } from './types';
import { AlertsCard } from './AlertsCard';

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card padding="sm">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-xl font-semibold text-slate-900">{value}</p>
      {hint && <p className="text-xs text-slate-400">{hint}</p>}
    </Card>
  );
}

function Delta({ v }: { v: number | null | undefined }) {
  if (v === null || v === undefined) return <span className="text-slate-400">—</span>;
  const up = v >= 0;
  return <span className={up ? 'font-semibold text-green-700' : 'font-semibold text-red-700'}>{up ? '+' : ''}{v}%</span>;
}

const sevColor = { high: 'bg-red-500', medium: 'bg-amber-500', low: 'bg-slate-400' } as const;

export function OverviewPanel({ data, storeId }: { data: TyOverview; storeId: string }) {
  const impact = useQuery({
    queryKey: ['trendyol-impact', storeId],
    queryFn: () => api.get(`/trendyol/stores/${storeId}/impact`).then((r) => r.data as TyImpact),
    staleTime: 10 * 60 * 1000,
  });
  const b = data.baseline;

  return (
    <div className="flex flex-col gap-5">
      <AlertsCard storeId={storeId} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Ürün" value={String(data.stats.productCount)} hint={`${data.stats.activeCount} satışta · ${data.stats.zeroStock} stoksuz`} />
        <Stat label="Ortalama ilan puanı" value={`${data.stats.avgScore} / 100`} hint={b ? `Başlangıç: ${b.avgScore}` : undefined} />
        <Stat label="Ürün başına görsel" value={String(data.stats.avgImages)} hint={b ? `Başlangıç: ${b.avgImages}` : undefined} />
        <Stat label="Yayınlanan iyileştirme" value={String(data.appliedChanges)} />
      </div>

      {b && (
        <Card>
          <h3 className="mb-1 font-semibold text-slate-900">Başlangıç ölçümü</h3>
          <p className="mb-3 text-xs text-slate-500">
            {new Date(b.takenAt).toLocaleDateString('tr-TR')} tarihinde, bizden önceki son 30 gün
          </p>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div><p className="text-xs text-slate-500">Sipariş</p><p className="text-lg font-semibold">{b.orders}</p></div>
            <div><p className="text-xs text-slate-500">Satılan adet</p><p className="text-lg font-semibold">{b.units}</p></div>
            <div><p className="text-xs text-slate-500">Ciro</p><p className="text-lg font-semibold">{tl(b.revenue)}</p></div>
          </div>
        </Card>
      )}

      <Card>
        <div className="mb-1 flex items-center gap-3">
          <h3 className="flex-1 font-semibold text-slate-900">Etki raporu</h3>
          <Link href={`/trendyol/rapor?store=${storeId}`} className="flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-800">
            <FileText className="h-4 w-4" /> Müşteri raporu (PDF)
          </Link>
        </div>
        <p className="mb-3 text-xs text-slate-500">Bağlandığın günden önceki ve sonraki aynı uzunluktaki dönemlerin Trendyol sipariş verisiyle karşılaştırması.</p>
        {impact.isLoading && <Spinner />}
        {impact.data && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500">
                  <th className="py-2">Dönem</th><th>Sipariş</th><th>Adet</th><th>Ciro</th>
                </tr>
              </thead>
              <tbody>
                {impact.data.windows.map((w) => (
                  <tr key={w.days} className="border-t border-slate-100">
                    <td className="py-2 font-medium">{w.days} gün</td>
                    {w.ready && w.before && w.after ? (
                      <>
                        <td>{w.before.orders} → {w.after.orders} <Delta v={w.change?.orders} /></td>
                        <td>{w.before.units} → {w.after.units} <Delta v={w.change?.units} /></td>
                        <td>{tl(w.before.revenue)} → {tl(w.after.revenue)} <Delta v={w.change?.revenue} /></td>
                      </>
                    ) : (
                      <td colSpan={3} className="text-slate-400">
                        {w.readyAt ? `${new Date(w.readyAt).toLocaleDateString('tr-TR')} tarihinde hazır olacak` : 'Bekleniyor'}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-slate-400">
              Not: {impact.data.unavailable.join(', ')} verilerini Trendyol satıcı API'si paylaşmıyor; bu rapor sipariş, adet ve ciro üzerinden hesaplanır.
            </p>
          </div>
        )}
      </Card>

      <Card>
        <h3 className="mb-3 font-semibold text-slate-900">En sık görülen eksikler</h3>
        {data.topIssues.length === 0 ? (
          <p className="text-sm text-slate-500">Eksik bulunmadı.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {data.topIssues.map((i) => (
              <li key={i.code} className="flex items-start gap-3 text-sm">
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${sevColor[i.severity]}`} />
                <span className="w-12 shrink-0 font-semibold text-slate-900">{i.count}</span>
                <span className="text-slate-600">{i.message}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
