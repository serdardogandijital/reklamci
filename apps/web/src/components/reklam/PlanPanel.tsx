'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { apiError } from './types';
import { AdDraft, GOAL_LABEL, STATUS_LABEL } from './plan-types';
import { PlanForm } from './PlanForm';
import { DraftEditor } from './DraftEditor';

export function PlanPanel({ accountId, cost }: { accountId: string; cost: number }) {
  const [selected, setSelected] = useState<string | null>(null);
  const drafts = useQuery({
    queryKey: ['ads-drafts', accountId],
    queryFn: () => api.get(`/ads/accounts/${accountId}/drafts`).then((r) => r.data as AdDraft[]),
  });
  const current = drafts.data?.find((d) => d.id === selected) ?? null;

  return (
    <div className="flex flex-col gap-5">
      <PlanForm accountId={accountId} cost={cost} onCreated={(d) => setSelected(d.id)} />
      {current && <DraftEditor draft={current} accountId={accountId} />}
      <Card>
        <h3 className="mb-3 font-semibold text-slate-900">Taslaklar</h3>
        {drafts.isLoading ? (
          <Spinner />
        ) : drafts.isError ? (
          <p role="alert" className="text-sm text-red-700">{apiError(drafts.error)}</p>
        ) : !drafts.data?.length ? (
          <p className="text-sm text-slate-500">Henüz taslak yok.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {drafts.data.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => setSelected(d.id)}
                  className={`flex w-full items-center gap-3 py-2.5 text-left text-sm ${d.id === selected ? 'font-semibold text-indigo-700' : 'text-slate-800'}`}
                >
                  <span className="flex-1 truncate">{d.plan.campaignName}</span>
                  <span className="text-xs text-slate-500">{GOAL_LABEL[d.input.goal]} · {d.input.dailyBudget} TL</span>
                  <span className="text-xs text-slate-500">{STATUS_LABEL[d.status]}</span>
                  <span className="text-xs text-slate-400">{new Date(d.createdAt).toLocaleDateString('tr-TR')}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
