'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { apiError, money } from './types';
import { AdSetRow } from './plan-types';

function BudgetEditor({ s, accountId, campaignId }: { s: AdSetRow; accountId: string; campaignId: string }) {
  const qc = useQueryClient();
  const [value, setValue] = useState(s.dailyBudget !== null ? String(s.dailyBudget) : '');
  const save = useMutation({
    mutationFn: () => api.post(`/ads/accounts/${accountId}/adsets/${s.id}/budget`, { dailyBudget: Number(value) }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ads-adsets', accountId, campaignId] }),
  });
  if (s.dailyBudget === null) {
    return <span className="text-xs text-slate-400">{s.lifetimeBudget !== null ? `toplam ${money(s.lifetimeBudget)}` : 'kampanya bütçesi'}</span>;
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex items-center gap-1">
        <input value={value} onChange={(e) => setValue(e.target.value)} inputMode="decimal" aria-label={`${s.name} günlük bütçe`} className="w-20 rounded border border-slate-200 px-2 py-1 text-right text-sm" />
        {Number(value) !== s.dailyBudget && Number(value) > 0 && (
          <Button size="sm" variant="secondary" loading={save.isPending} onClick={() => save.mutate()}>Kaydet</Button>
        )}
      </div>
      {save.isError && <p role="alert" className="text-xs text-red-700">{apiError(save.error)}</p>}
    </div>
  );
}

export function AdSetRows({ accountId, campaignId }: { accountId: string; campaignId: string }) {
  const q = useQuery({
    queryKey: ['ads-adsets', accountId, campaignId],
    queryFn: () => api.get(`/ads/accounts/${accountId}/campaigns/${campaignId}/adsets`).then((r) => r.data as AdSetRow[]),
  });
  if (q.isLoading) return <Spinner />;
  if (q.isError) return <p role="alert" className="text-xs text-red-700">{apiError(q.error)}</p>;
  if (!q.data?.length) return <p className="text-xs text-slate-500">Bu kampanyada reklam seti yok.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {q.data.map((s) => (
        <li key={s.id} className="flex flex-wrap items-center gap-3 text-sm">
          <span className="min-w-[200px] flex-1 truncate text-slate-800" title={s.name}>{s.name}</span>
          <span className="text-xs text-slate-400">{s.effectiveStatus === 'ACTIVE' ? '🟢 Yayında' : s.effectiveStatus === 'PAUSED' ? '⏸ Duraklatıldı' : s.effectiveStatus}</span>
          <BudgetEditor s={s} accountId={accountId} campaignId={campaignId} />
        </li>
      ))}
    </ul>
  );
}
