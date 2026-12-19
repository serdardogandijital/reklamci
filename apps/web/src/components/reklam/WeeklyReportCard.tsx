'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { AdAccount, apiError } from './types';

interface Preview {
  subject: string;
  html: string;
  to: string | null;
  mailEnabled: boolean;
}

export function WeeklyReportCard({ account }: { account: AdAccount }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const enabled = account.weeklyReport !== false;
  const toggle = useMutation({
    mutationFn: () => api.patch(`/ads/accounts/${account.id}/weekly-report`, { enabled: !enabled }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ads-accounts'] }),
  });
  const preview = useQuery({
    queryKey: ['ads-weekly-preview', account.id],
    queryFn: () => api.get(`/ads/accounts/${account.id}/weekly-report/preview`).then((r) => r.data as Preview),
    enabled: open,
  });
  const err = toggle.error ?? preview.error;

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1">
          <h3 className="font-semibold text-slate-900">Haftalık e-posta raporu</h3>
          <p className="text-sm text-slate-500">
            Her pazartesi 09:00'da son 7 günün özeti, önceki haftayla karşılaştırmalı.
            {account.weeklyReportSentAt && ` Son gönderim: ${new Date(account.weeklyReportSentAt).toLocaleString('tr-TR')}.`}
          </p>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" role="switch" aria-checked={enabled} checked={enabled} disabled={toggle.isPending} onChange={() => toggle.mutate()} className="h-4 w-4 accent-indigo-600" />
          {enabled ? 'Açık' : 'Kapalı'}
        </label>
        <Button size="sm" variant="secondary" onClick={() => setOpen(!open)}>{open ? 'Önizlemeyi kapat' : 'Şimdi önizle'}</Button>
      </div>
      {err && <p role="alert" className="mt-2 text-sm text-red-700">{apiError(err)}</p>}
      {open && preview.isLoading && <p className="mt-3 text-sm text-slate-500">Hazırlanıyor…</p>}
      {open && preview.data && (
        <div className="mt-4">
          <p className="mb-2 text-xs text-slate-500">
            Konu: <b>{preview.data.subject}</b> · Alıcı: {preview.data.to ?? '—'}
            {!preview.data.mailEnabled && ' · E-posta gönderimi sunucuda henüz yapılandırılmadı.'}
          </p>
          <iframe title="Haftalık rapor önizlemesi" sandbox="" srcDoc={preview.data.html} className="h-[420px] w-full rounded-lg border border-slate-100 bg-white" />
        </div>
      )}
    </Card>
  );
}
