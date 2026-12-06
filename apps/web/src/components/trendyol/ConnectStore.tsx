'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { apiError } from './types';

/** Trendyol mağazası bağlama formu. Anahtarlar sunucuda şifreli saklanır. */
export function ConnectStore() {
  const qc = useQueryClient();
  const [form, setForm] = useState({ name: '', sellerId: '', apiKey: '', apiSecret: '' });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  const connect = useMutation({
    mutationFn: () => api.post('/trendyol/stores', form).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['trendyol-stores'] }),
  });

  return (
    <Card className="mx-auto max-w-xl">
      <h2 className="mb-1 text-lg font-semibold text-slate-900">Trendyol mağazanı bağla</h2>
      <p className="mb-4 text-sm text-slate-500">
        Trendyol Satıcı Paneli → Hesap Bilgilerim → Entegrasyon Bilgileri sayfasındaki üç bilgiyi gir. Bağlanınca ürünlerin
        çekilir ve son 30 günün satışları <b>başlangıç ölçümü</b> olarak kaydedilir.
      </p>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          connect.mutate();
        }}
      >
        <Input label="Mağaza adı (isteğe bağlı)" value={form.name} onChange={set('name')} />
        <Input label="Satıcı No (Supplier ID)" value={form.sellerId} onChange={set('sellerId')} inputMode="numeric" required />
        <Input label="API Key" value={form.apiKey} onChange={set('apiKey')} autoComplete="off" required />
        <Input label="API Secret" type="password" value={form.apiSecret} onChange={set('apiSecret')} autoComplete="off" required />
        {connect.isError && <p role="alert" className="text-sm text-red-700">{apiError(connect.error)}</p>}
        <Button type="submit" loading={connect.isPending}>
          {connect.isPending ? 'Ürünler çekiliyor…' : 'Mağazayı Bağla'}
        </Button>
      </form>
    </Card>
  );
}
