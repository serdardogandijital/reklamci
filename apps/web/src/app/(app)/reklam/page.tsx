'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { AccountPicker } from '@/components/reklam/AccountPicker';
import { ReportView } from '@/components/reklam/ReportView';
import { CampaignTable } from '@/components/reklam/CampaignTable';
import { AdvicePanel } from '@/components/reklam/AdvicePanel';
import { AdAccount, AdsReport, apiError } from '@/components/reklam/types';

const RANGES = [7, 14, 30, 90];

export default function ReklamPage() {
  const [adding, setAdding] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [days, setDays] = useState(30);

  const accounts = useQuery({ queryKey: ['ads-accounts'], queryFn: () => api.get('/ads/accounts').then((r) => r.data as AdAccount[]) });
  const credits = useQuery({
    queryKey: ['credits'],
    queryFn: () => api.get('/credits').then((r) => r.data as { balance: number; costs: Record<string, number> }),
  });
  const accountId = activeId ?? accounts.data?.[0]?.id ?? null;
  const report = useQuery({
    queryKey: ['ads-report', accountId, days],
    queryFn: () => api.get(`/ads/accounts/${accountId}/report`, { params: { days } }).then((r) => r.data as AdsReport),
    enabled: !!accountId && !adding,
  });

  if (accounts.isLoading) return <div className="p-6"><Spinner /></div>;
  const has = (accounts.data?.length ?? 0) > 0;

  return (
    <div className="mx-auto max-w-6xl p-6">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-slate-900">Reklam</h1>
          <p className="text-sm text-slate-500">Meta reklamlarını tek ekrandan izle, analiz ettir, yönet.</p>
        </div>
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-medium text-indigo-700">{credits.data?.balance ?? '…'} kredi</span>
        {has && !adding && (
          <>
            <select value={accountId ?? ''} onChange={(e) => setActiveId(e.target.value)} aria-label="Reklam hesabı" className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
              {accounts.data?.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <div className="flex rounded-lg bg-slate-100 p-1">
              {RANGES.map((d) => (
                <button key={d} onClick={() => setDays(d)} className={`rounded-md px-3 py-1 text-sm ${days === d ? 'bg-white font-medium text-slate-900 shadow-sm' : 'text-slate-500'}`}>
                  {d} gün
                </button>
              ))}
            </div>
          </>
        )}
        {has && <Button size="sm" variant="ghost" onClick={() => setAdding(!adding)}>{adding ? 'Vazgeç' : 'Hesap ekle'}</Button>}
      </div>

      {!has || adding ? (
        <AccountPicker onDone={() => setAdding(false)} />
      ) : report.isLoading ? (
        <Spinner />
      ) : report.isError ? (
        <p role="alert" className="text-sm text-red-700">{apiError(report.error)}</p>
      ) : report.data ? (
        <div className="flex flex-col gap-5">
          <ReportView report={report.data} />
          <AdvicePanel accountId={report.data.account.id} days={days} cost={credits.data?.costs?.['ads.plan'] ?? 3} />
          <CampaignTable report={report.data} />
        </div>
      ) : null}
    </div>
  );
}
