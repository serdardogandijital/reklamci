'use client';

import { Fragment, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { AdsReport, Campaign, apiError, money, num, resultLabel } from './types';
import { AdSetRows } from './AdSetRows';

function Row({ c, accountId, currency }: { c: Campaign; accountId: string; currency: string }) {
  const qc = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const [open, setOpen] = useState(false);
  const [budget, setBudget] = useState(c.dailyBudget !== null ? String(c.dailyBudget) : '');
  const done = () => qc.invalidateQueries({ queryKey: ['ads-report', accountId] });
  const active = c.status === 'ACTIVE';

  const toggle = useMutation({
    mutationFn: () => api.post(`/ads/accounts/${accountId}/campaigns/${c.id}/status`, { active: !active }).then((r) => r.data),
    onSuccess: () => { setConfirming(false); done(); },
  });
  const saveBudget = useMutation({
    mutationFn: () => api.post(`/ads/accounts/${accountId}/campaigns/${c.id}/budget`, { dailyBudget: Number(budget) }).then((r) => r.data),
    onSuccess: done,
  });
  const m = c.metrics;
  const err = toggle.error ?? saveBudget.error;

  return (
    <Fragment>
    <tr className="border-t border-slate-100 align-top">
      <td className="py-3 pr-3">
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex max-w-xs items-center gap-1 text-left font-medium text-slate-900" title={`${c.name} — reklam setlerini göster`}>
          {open ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
          <span className="truncate">{c.name}</span>
        </button>
        <p className="text-xs text-slate-400">{c.effectiveStatus === 'ACTIVE' ? '🟢 Yayında' : c.effectiveStatus === 'PAUSED' ? '⏸ Duraklatıldı' : c.effectiveStatus}</p>
        {err && <p role="alert" className="mt-1 max-w-xs text-xs text-red-700">{apiError(err)}</p>}
      </td>
      <td className="py-3 pr-3 text-right">{money(m.spend, currency)}</td>
      <td className="py-3 pr-3 text-right">{num(m.results)} <span className="text-xs text-slate-400">{resultLabel[m.resultType]}</span></td>
      <td className="py-3 pr-3 text-right">{m.results ? money(m.costPerResult, currency) : '—'}</td>
      <td className="py-3 pr-3 text-right">{m.purchases ? `${m.roas}x` : '—'}</td>
      <td className="py-3 pr-3 text-right">%{m.ctr}</td>
      <td className="py-3 pr-3">
        {c.dailyBudget !== null ? (
          <div className="flex items-center gap-1">
            <input value={budget} onChange={(e) => setBudget(e.target.value)} inputMode="decimal" aria-label="Günlük bütçe" className="w-20 rounded border border-slate-200 px-2 py-1 text-right text-sm" />
            {Number(budget) !== c.dailyBudget && Number(budget) > 0 && (
              <Button size="sm" variant="secondary" loading={saveBudget.isPending} onClick={() => saveBudget.mutate()}>Kaydet</Button>
            )}
          </div>
        ) : (
          <span className="text-xs text-slate-400" title="Bütçe reklam seti düzeyinde tanımlı">reklam setinde</span>
        )}
      </td>
      <td className="py-3 text-right">
        {confirming ? (
          <div className="flex justify-end gap-1">
            <Button size="sm" variant={active ? 'danger' : 'primary'} loading={toggle.isPending} onClick={() => toggle.mutate()}>{active ? 'Evet, durdur' : 'Evet, başlat'}</Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>Vazgeç</Button>
          </div>
        ) : (
          <Button size="sm" variant="secondary" onClick={() => setConfirming(true)}>{active ? 'Durdur' : 'Başlat'}</Button>
        )}
      </td>
    </tr>
    {open && (
      <tr className="bg-slate-50/60">
        <td colSpan={8} className="px-6 py-3">
          <p className="mb-2 text-xs font-semibold uppercase text-slate-400">Reklam setleri</p>
          <AdSetRows accountId={accountId} campaignId={c.id} />
        </td>
      </tr>
    )}
    </Fragment>
  );
}

export function CampaignTable({ report }: { report: AdsReport }) {
  return (
    <Card>
      <h3 className="mb-3 font-semibold text-slate-900">Kampanyalar</h3>
      {report.campaigns.length === 0 ? (
        <p className="text-sm text-slate-500">Bu dönemde harcaması olan ya da yayında kampanya yok.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="text-xs text-slate-500">
                <th className="pb-2 text-left font-medium">Kampanya</th>
                <th className="pb-2 pr-3 text-right font-medium">Harcama</th>
                <th className="pb-2 pr-3 text-right font-medium">Sonuç</th>
                <th className="pb-2 pr-3 text-right font-medium">Sonuç başı</th>
                <th className="pb-2 pr-3 text-right font-medium">ROAS</th>
                <th className="pb-2 pr-3 text-right font-medium">CTR</th>
                <th className="pb-2 text-left font-medium">Günlük bütçe</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {report.campaigns.map((c) => <Row key={c.id} c={c} accountId={report.account.id} currency={report.account.currency} />)}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
