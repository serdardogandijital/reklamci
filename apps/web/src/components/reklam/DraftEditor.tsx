'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { apiError } from './types';
import { AdDraft, AdPlan, GOAL_LABEL, PublishResult, STATUS_LABEL } from './plan-types';
import { PlanFields } from './PlanFields';

function ResultBox({ r }: { r: PublishResult }) {
  return (
    <div className={`rounded-lg p-3 text-sm ${r.ok ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-900'}`} role="status">
      {r.ok ? (
        <p className="font-medium">Meta'da duraklatılmış olarak oluşturuldu. Kampanya tablosundaki Başlat düğmesiyle yayına alabilirsin.</p>
      ) : (
        <p className="font-medium">Oluşturma tamamlanamadı: {r.error}</p>
      )}
      <ul className="mt-2 list-inside list-disc text-xs">
        {r.campaignId && <li>Kampanya: {r.campaignId}</li>}
        {r.adSetIds.length > 0 && <li>Reklam setleri: {r.adSetIds.join(', ')}</li>}
        {r.adIds.length > 0 && <li>Reklamlar: {r.adIds.join(', ')}</li>}
      </ul>
      {!r.ok && r.campaignId && <p className="mt-2 text-xs">Oluşan nesneler Reklam Yöneticisi'nde duraklatılmış durumda; gerekirse oradan silebilirsin.</p>}
      {r.warnings.map((w) => <p key={w} className="mt-2 text-xs text-amber-800">⚠ {w}</p>)}
    </div>
  );
}

export function DraftEditor({ draft, accountId }: { draft: AdDraft; accountId: string }) {
  const qc = useQueryClient();
  const [plan, setPlan] = useState<AdPlan>(draft.plan);
  const [confirming, setConfirming] = useState(false);
  useEffect(() => setPlan(draft.plan), [draft.id, draft.plan]);
  const dirty = JSON.stringify(plan) !== JSON.stringify(draft.plan);
  const locked = draft.status === 'PUBLISHED' || draft.status === 'PUBLISHING' || !!draft.metaCampaignId;
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['ads-drafts', accountId] });
    qc.invalidateQueries({ queryKey: ['ads-report', accountId] });
  };

  const save = useMutation({
    mutationFn: () => api.patch(`/ads/drafts/${draft.id}`, { plan }).then((r) => r.data as AdDraft),
    onSuccess: refresh,
  });
  const publish = useMutation({
    mutationFn: async () => {
      if (dirty) await api.patch(`/ads/drafts/${draft.id}`, { plan });
      return api.post(`/ads/drafts/${draft.id}/publish`).then((r) => r.data as AdDraft);
    },
    onSuccess: () => { setConfirming(false); refresh(); },
  });
  const err = save.error ?? publish.error;

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h3 className="flex-1 font-semibold text-slate-900">Plan önizlemesi</h3>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{GOAL_LABEL[draft.input.goal]} · {draft.input.dailyBudget} TL/gün</span>
        <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs text-indigo-700">{STATUS_LABEL[draft.status]}</span>
      </div>
      <PlanFields plan={plan} onChange={setPlan} readOnly={locked} />
      {draft.result && <div className="mt-4"><ResultBox r={draft.result} /></div>}
      {err && <p role="alert" className="mt-3 text-sm text-red-700">{apiError(err)}</p>}
      {!locked && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {dirty && <Button variant="secondary" loading={save.isPending} onClick={() => save.mutate()}>Değişiklikleri kaydet</Button>}
          {confirming ? (
            <>
              <span className="text-sm text-slate-600">Kampanya, reklam setleri ve reklamlar <b>duraklatılmış</b> oluşturulacak; harcama başlamaz.</span>
              <Button loading={publish.isPending} onClick={() => publish.mutate()}>Evet, oluştur</Button>
              <Button variant="ghost" onClick={() => setConfirming(false)}>Vazgeç</Button>
            </>
          ) : (
            <Button onClick={() => setConfirming(true)}>Meta'da duraklatılmış olarak oluştur</Button>
          )}
        </div>
      )}
    </Card>
  );
}
