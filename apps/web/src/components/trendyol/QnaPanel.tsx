'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageCircleQuestion, Send } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { apiError } from './types';
import { TyAnswerDraft, TyQnaState } from './extra-types';

const PLACEHOLDER = /\[[^\]]{1,80}\]/;

/** Tek cevap: düzenle → "Gönder" → ikinci adımda açık onay → yalnız bu soru gönderilir. */
function AnswerCard({ draft, storeId }: { draft: TyAnswerDraft; storeId: string }) {
  const qc = useQueryClient();
  const [text, setText] = useState(draft.draft);
  const [confirming, setConfirming] = useState(false);
  const send = useMutation({
    mutationFn: () => api.post(`/trendyol/stores/${storeId}/qna/answers/${draft.id}/send`, { text, confirm: true }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['trendyol-qna', storeId] }),
    onSettled: () => setConfirming(false),
  });
  const sent = draft.status === 'SENT';
  const blocked = PLACEHOLDER.test(text) || text.trim().length < 10 || text.length > 2000;

  return (
    <div className="rounded-xl border border-slate-100 p-4">
      <p className="text-xs text-slate-400">{draft.productName ?? '—'} · {draft.askedAt ? new Date(draft.askedAt).toLocaleDateString('tr-TR') : ''}</p>
      <p className="mb-2 text-sm font-medium text-slate-900">“{draft.questionText}”</p>
      {sent ? (
        <p className="rounded-lg bg-green-50 p-2 text-sm text-green-800">Gönderildi: {draft.draft}</p>
      ) : (
        <>
          <textarea value={text} rows={3} maxLength={2000} aria-label="Cevap taslağı" onChange={(e) => { setText(e.target.value); setConfirming(false); }}
            className="w-full rounded-lg border border-slate-200 px-2 py-1 text-sm" />
          {PLACEHOLDER.test(text) && <p className="text-xs text-amber-700">Köşeli parantezli alanı gerçek bilgiyle doldur; doldurulmadan gönderilemez.</p>}
          {draft.error && <p className="text-xs text-red-700">{draft.error}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {!confirming ? (
              <Button size="sm" variant="secondary" disabled={blocked} onClick={() => setConfirming(true)}><Send className="h-4 w-4" /> Gönder…</Button>
            ) : (
              <>
                <span className="text-xs font-medium text-red-700">Bu cevap müşteriye Trendyol'da yayınlanacak ve geri alınamaz.</span>
                <Button size="sm" loading={send.isPending} onClick={() => send.mutate()}>Evet, bu cevabı gönder</Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>Vazgeç</Button>
              </>
            )}
            <span className="text-xs text-slate-400">{text.length} / 2000</span>
          </div>
          {send.isError && <p role="alert" className="mt-1 text-sm text-red-700">{apiError(send.error)}</p>}
        </>
      )}
    </div>
  );
}

export function QnaPanel({ storeId, cost }: { storeId: string; cost: number }) {
  const qc = useQueryClient();
  const key = ['trendyol-qna', storeId];
  const state = useQuery({ queryKey: key, queryFn: () => api.get(`/trendyol/stores/${storeId}/qna`).then((r) => r.data as TyQnaState) });
  const analyze = useMutation({
    mutationFn: () => api.post(`/trendyol/stores/${storeId}/qna/analyze`).then((r) => r.data as TyQnaState),
    onSuccess: (data) => {
      qc.setQueryData(key, data);
      qc.invalidateQueries({ queryKey: ['credits'] });
    },
  });
  if (state.isLoading) return <Spinner />;
  const a = state.data?.analysis;
  const drafts = state.data?.drafts ?? [];

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <div className="flex-1">
            <h3 className="font-semibold text-slate-900">Müşteri soruları</h3>
            <p className="text-xs text-slate-500">
              {a ? `${new Date(a.createdAt).toLocaleString('tr-TR')} · ${a.questionCount} soru, ${a.waitingCount} cevap bekliyor` : 'Son 4 haftanın soruları analiz edilir; cevapsızlar önceliklidir.'}
            </p>
          </div>
          <Button size="sm" loading={analyze.isPending} onClick={() => analyze.mutate()}>
            <MessageCircleQuestion className="h-4 w-4" /> {a ? 'Yeniden analiz et' : 'Soruları analiz et'} ({cost} kredi)
          </Button>
        </div>
        {analyze.isError && <p role="alert" className="mb-2 text-sm text-red-700">{apiError(analyze.error)}</p>}
        {a && a.themes.length > 0 && (
          <div className="grid gap-3 md:grid-cols-2">
            {a.themes.map((t) => (
              <div key={t.title} className="rounded-xl bg-slate-50 p-3">
                <p className="text-sm font-semibold text-slate-900">{t.title} <span className="font-normal text-slate-500">· {t.count} soru</span></p>
                <p className="mt-1 text-sm text-indigo-800">Öneri: {t.suggestion}</p>
                {t.examples.length > 0 && <p className="mt-1 text-xs text-slate-500">Örn: {t.examples.join(' · ')}</p>}
              </div>
            ))}
          </div>
        )}
      </Card>
      {drafts.length > 0 && (
        <Card>
          <h3 className="mb-1 font-semibold text-slate-900">Cevap taslakları</h3>
          <p className="mb-4 text-xs text-slate-500">Her cevap ayrı onayla, tek tek gönderilir. Göndermeden önce bilgilerin doğru olduğundan emin ol.</p>
          <div className="flex flex-col gap-3">
            {drafts.map((d) => <AnswerCard key={d.id + d.status} draft={d} storeId={storeId} />)}
          </div>
        </Card>
      )}
    </div>
  );
}
