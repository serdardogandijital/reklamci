'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { apiError } from './types';
import { AdDraft, GOAL_LABEL, Goal } from './plan-types';

const field = 'rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20';

export function PlanForm({ accountId, cost, onCreated }: { accountId: string; cost: number; onCreated: (d: AdDraft) => void }) {
  const qc = useQueryClient();
  const [goal, setGoal] = useState<Goal>('sales');
  const [budget, setBudget] = useState('300');
  const [product, setProduct] = useState('');
  const [url, setUrl] = useState('');
  const [ig, setIg] = useState('');
  const [note, setNote] = useState('');

  const create = useMutation({
    mutationFn: () =>
      api
        .post(`/ads/accounts/${accountId}/drafts`, {
          goal,
          dailyBudget: Number(budget),
          product,
          url: url || undefined,
          igProfile: ig || undefined,
          audienceNote: note || undefined,
        })
        .then((r) => r.data as { draft: AdDraft }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['credits'] });
      qc.invalidateQueries({ queryKey: ['ads-drafts', accountId] });
      onCreated(r.draft);
    },
  });

  const needsUrl = goal === 'sales' || goal === 'traffic';
  return (
    <Card>
      <h3 className="mb-1 font-semibold text-slate-900">AI ile kampanya planla</h3>
      <p className="mb-4 text-sm text-slate-500">Hedefini ve bütçeni yaz; yapay zekâ kampanya, hedef kitle ve reklam metinlerini hazırlasın. Önce önizler, sonra Meta'da duraklatılmış olarak oluşturursun.</p>
      <form
        className="grid gap-4 md:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="plan-goal" className="text-sm font-medium text-slate-700">Hedef</label>
          <select id="plan-goal" value={goal} onChange={(e) => setGoal(e.target.value as Goal)} className={field}>
            {(Object.keys(GOAL_LABEL) as Goal[]).map((g) => <option key={g} value={g}>{GOAL_LABEL[g]}</option>)}
          </select>
        </div>
        <Input id="plan-budget" label="Günlük bütçe (TL)" inputMode="numeric" value={budget} onChange={(e) => setBudget(e.target.value)} required />
        <div className="flex flex-col gap-1 md:col-span-2">
          <label htmlFor="plan-product" className="text-sm font-medium text-slate-700">Ürün / hizmet</label>
          <textarea id="plan-product" rows={3} value={product} onChange={(e) => setProduct(e.target.value)} required minLength={10} maxLength={1500} placeholder="Ne satıyorsun, fiyatı, öne çıkan özelliği, kampanya varsa…" className={field} />
        </div>
        <Input id="plan-url" label={needsUrl ? 'Hedef URL' : 'Hedef URL (isteğe bağlı)'} type="url" value={url} onChange={(e) => setUrl(e.target.value)} required={needsUrl} placeholder="https://" />
        <Input id="plan-ig" label={goal === 'followers' ? 'Instagram profili' : 'Instagram profili (isteğe bağlı)'} value={ig} onChange={(e) => setIg(e.target.value)} required={goal === 'followers'} placeholder="@kullaniciadi" />
        <div className="flex flex-col gap-1 md:col-span-2">
          <label htmlFor="plan-note" className="text-sm font-medium text-slate-700">Hedef kitle notu (isteğe bağlı)</label>
          <input id="plan-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Ör. 25-40 yaş kadın, İstanbul ağırlıklı, anneler" className={field} />
        </div>
        <div className="flex items-center gap-3 md:col-span-2">
          <Button type="submit" loading={create.isPending}><Sparkles className="h-4 w-4" /> Plan oluştur ({cost} kredi)</Button>
          {create.isPending && <span className="text-sm text-slate-500">Plan hazırlanıyor, ilgi alanları Meta'da doğrulanıyor…</span>}
        </div>
        {create.isError && <p role="alert" className="text-sm text-red-700 md:col-span-2">{apiError(create.error)}</p>}
      </form>
    </Card>
  );
}
