'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { IgAdvice, apiError } from './types';

const formatLabel: Record<string, string> = { reels: 'Reels', carousel: 'Carousel', post: 'Gönderi', story: 'Hikâye' };

function Score({ v }: { v: number }) {
  const color = v >= 75 ? 'text-green-700 bg-green-50' : v >= 50 ? 'text-amber-700 bg-amber-50' : 'text-red-700 bg-red-50';
  return <span className={`rounded-xl px-4 py-2 text-3xl font-bold ${color}`}>{v}<span className="text-base font-medium">/100</span></span>;
}

export function AdvicePanel({ accountId, days, cost }: { accountId: string; days: number; cost: number }) {
  const qc = useQueryClient();
  const run = useMutation({
    mutationFn: () => api.post(`/instagram-report/${accountId}/analyze`, { days }, { timeout: 180_000 }).then((r) => r.data as { advice: IgAdvice }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['credits'] }),
  });
  const a = run.data?.advice;

  return (
    <Card>
      <div className="mb-3 flex items-center gap-3">
        <h3 className="flex-1 font-semibold text-slate-900">Profil karnesi ve içerik fikirleri</h3>
        <Button size="sm" loading={run.isPending} onClick={() => run.mutate()}>
          <Sparkles className="h-4 w-4" /> {a ? 'Yeniden değerlendir' : 'Karnemi çıkar'} ({cost} kredi)
        </Button>
      </div>
      {run.isPending && <p className="text-sm text-slate-500">Gönderilerin tek tek inceleniyor; yaklaşık bir dakika sürer…</p>}
      {run.isError && <p role="alert" className="text-sm text-red-700">{apiError(run.error)}</p>}
      {!a && !run.isPending && (
        <p className="text-sm text-slate-500">Son {days} günün rakamlarına bakıp profilinin puanını, hatalarını, neyin işe yaradığını ve sana özel 8 içerik fikri (Reels kancalarıyla) çıkarır.</p>
      )}
      {a && (
        <div className="flex flex-col gap-5">
          <div className="flex items-start gap-4">
            <Score v={a.score} />
            <p className="text-sm text-slate-700">{a.summary}</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase text-green-700">İyi gidenler</p>
              <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-slate-700">
                {a.strengths.map((s) => <li key={s}>{s}</li>)}
              </ul>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase text-red-700">Hatalar ve çözümü</p>
              <ul className="flex flex-col gap-2 text-sm">
                {a.mistakes.map((m) => (
                  <li key={m.title}><b className="text-slate-900">{m.title}.</b> <span className="text-slate-600">{m.fix}</span></li>
                ))}
              </ul>
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs font-semibold uppercase text-slate-400">Sana özel içerik fikirleri</p>
            <div className="grid gap-3 md:grid-cols-2">
              {a.ideas.map((i) => (
                <div key={i.title} className="rounded-lg border border-slate-100 p-3 text-sm">
                  <p className="font-medium text-slate-900">
                    <span className="mr-2 rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-normal text-indigo-700">{formatLabel[i.format] ?? i.format}</span>
                    {i.title}
                  </p>
                  <p className="mt-1 text-slate-700">“{i.hook}”</p>
                  <p className="mt-1 text-xs text-slate-500">{i.why}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700"><b>Haftalık plan:</b> {a.weeklyPlan}</div>
        </div>
      )}
    </Card>
  );
}
