'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { AdsAdvice, apiError } from './types';

const sev = { high: 'bg-red-500', medium: 'bg-amber-500', low: 'bg-slate-400' } as const;
const typeLabel: Record<string, string> = {
  pause: 'Durdur', budget_up: 'Bütçe artır', budget_down: 'Bütçe azalt', creative: 'Kreatif', audience: 'Hedef kitle', other: 'Diğer',
};

export function AdvicePanel({ accountId, days, cost }: { accountId: string; days: number; cost: number }) {
  const qc = useQueryClient();
  const analyze = useMutation({
    mutationFn: () => api.post(`/ads/accounts/${accountId}/analyze`, { days }).then((r) => r.data as { advice: AdsAdvice }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['credits'] }),
  });
  const a = analyze.data?.advice;

  return (
    <Card>
      <div className="mb-3 flex items-center gap-3">
        <h3 className="flex-1 font-semibold text-slate-900">Yapay zekâ analizi</h3>
        <Button size="sm" loading={analyze.isPending} onClick={() => analyze.mutate()}>
          <Sparkles className="h-4 w-4" /> {a ? 'Yeniden analiz et' : 'Hesabı analiz et'} ({cost} kredi)
        </Button>
      </div>
      {analyze.isError && <p role="alert" className="text-sm text-red-700">{apiError(analyze.error)}</p>}
      {!a && !analyze.isPending && <p className="text-sm text-slate-500">Son {days} günün rakamlarına göre neyin işe yaradığını, neyin para yaktığını ve sıradaki adımları çıkarır.</p>}
      {a && (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-slate-700">{a.summary}</p>
          <div>
            <p className="mb-2 text-xs font-semibold uppercase text-slate-400">Tespitler</p>
            <ul className="flex flex-col gap-2">
              {a.findings.map((f) => (
                <li key={f.title} className="flex gap-3 text-sm">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${sev[f.severity] ?? sev.low}`} />
                  <span><b className="text-slate-900">{f.title}.</b> <span className="text-slate-600">{f.detail}</span></span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="mb-2 text-xs font-semibold uppercase text-slate-400">Yapılacaklar (öncelik sırasıyla)</p>
            <ol className="flex flex-col gap-2">
              {a.actions.map((x, i) => (
                <li key={x.title} className="rounded-lg border border-slate-100 p-3 text-sm">
                  <p className="font-medium text-slate-900">
                    {i + 1}. {x.title} <span className="ml-1 rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-normal text-indigo-700">{typeLabel[x.type] ?? x.type}</span>
                  </p>
                  <p className="mt-1 text-slate-600">{x.why}</p>
                  {x.campaign && <p className="mt-1 text-xs text-slate-400">Kampanya: {x.campaign}</p>}
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </Card>
  );
}
