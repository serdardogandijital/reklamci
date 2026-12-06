'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { AvailableAccount, apiError } from './types';

/** Meta'da erişilebilen reklam hesaplarından seçip bağlama. */
export function AccountPicker({ onDone }: { onDone: () => void }) {
  const qc = useQueryClient();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');

  const list = useQuery({
    queryKey: ['ads-available'],
    queryFn: () => api.get('/ads/available').then((r) => r.data as AvailableAccount[]),
    retry: false,
  });
  const connect = useMutation({
    mutationFn: () => api.post('/ads/accounts', { actIds: [...picked] }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ads-accounts'] });
      onDone();
    },
  });

  if (list.isLoading) return <Spinner />;
  if (list.isError) {
    return (
      <Card className="mx-auto max-w-xl">
        <h2 className="mb-2 text-lg font-semibold text-slate-900">Meta reklam hesabını bağla</h2>
        <p className="mb-3 text-sm text-red-700">{apiError(list.error)}</p>
        <a href="/settings" className="text-sm font-medium text-indigo-600 underline">Ayarlar → Hesaplar'a git</a>
      </Card>
    );
  }

  const rows = (list.data ?? []).filter((a) => !a.connected && a.name.toLocaleLowerCase('tr').includes(search.toLocaleLowerCase('tr')));
  const toggle = (id: string) => {
    const next = new Set(picked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked(next);
  };

  return (
    <Card className="mx-auto max-w-2xl">
      <h2 className="mb-1 text-lg font-semibold text-slate-900">Reklam hesabı seç</h2>
      <p className="mb-3 text-sm text-slate-500">Seçtiğin hesabın son 30 günü başlangıç ölçümü olarak kaydedilir.</p>
      <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Hesap ara…" className="mb-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
      <div className="max-h-80 overflow-y-auto rounded-lg border border-slate-100">
        {rows.map((a) => (
          <label key={a.actId} className="flex cursor-pointer items-center gap-3 border-b border-slate-50 px-3 py-2 text-sm last:border-0">
            <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={picked.has(a.actId)} onChange={() => toggle(a.actId)} />
            <span className="flex-1 truncate font-medium text-slate-900">{a.name}</span>
            <span className="text-xs text-slate-400">{a.business ?? ''} · {a.currency}</span>
            {!a.active && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">pasif</span>}
          </label>
        ))}
        {rows.length === 0 && <p className="p-4 text-center text-sm text-slate-500">Bağlanacak hesap bulunamadı.</p>}
      </div>
      {connect.isError && <p role="alert" className="mt-3 text-sm text-red-700">{apiError(connect.error)}</p>}
      <div className="mt-4 flex justify-end">
        <Button disabled={picked.size === 0} loading={connect.isPending} onClick={() => connect.mutate()}>
          {picked.size} hesabı bağla
        </Button>
      </div>
    </Card>
  );
}
