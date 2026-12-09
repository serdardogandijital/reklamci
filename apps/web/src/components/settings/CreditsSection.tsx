'use client';

import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { PageLoader } from '@/components/ui/Spinner';

interface LedgerRow {
  id: string;
  delta: number;
  balanceAfter: number;
  reason: string;
  note: string | null;
  createdAt: string;
}

interface CreditsData {
  balance: number;
  costs: Record<string, number>;
  history: LedgerRow[];
  isAdmin?: boolean;
}

const REASON: Record<string, string> = {
  welcome: 'Hoş geldin kredisi',
  grant: 'Yönetici yüklemesi',
  purchase: 'Satın alma',
  refund: 'İade',
  'trendyol.optimize': 'Trendyol ilan iyileştirme',
  'trendyol.audit': 'Trendyol kalite puanı',
  'image.generate': 'Görsel üretimi',
  'instagram.audit': 'Instagram karnesi',
  'ads.plan': 'Reklam analizi',
};

const label = (reason: string) => REASON[reason] ?? reason;

function errorMessage(err: unknown): string {
  const msg = (err as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(', ');
  return typeof msg === 'string' ? msg : 'İşlem başarısız.';
}

function GrantForm() {
  const qc = useQueryClient();
  const [email, setEmail] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [result, setResult] = useState<string | null>(null);

  const grant = useMutation({
    mutationFn: () => api.post('/credits/grant', { email: email.trim(), amount: Number(amount), note: note.trim() || undefined }),
    onSuccess: (r) => {
      setResult(`${email.trim()} yeni bakiye: ${(r.data as { balance: number }).balance} kredi`);
      setAmount('');
      setNote('');
      qc.invalidateQueries({ queryKey: ['credits'] });
    },
    onError: (err) => setResult(errorMessage(err)),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setResult(null);
    grant.mutate();
  };

  return (
    <Card>
      <h2 className="mb-1 font-semibold text-slate-900">Kredi yükle (yönetici)</h2>
      <p className="mb-4 text-sm text-slate-500">Kullanıcının e-postasını yaz. Eksi değer krediyi geri alır.</p>
      <form onSubmit={submit} className="grid max-w-xl gap-3 sm:grid-cols-[2fr_1fr]">
        <Input label="E-posta" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Input label="Kredi" type="number" required value={amount} onChange={(e) => setAmount(e.target.value)} />
        <div className="sm:col-span-2">
          <Input label="Not (isteğe bağlı)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
        </div>
        <div className="flex items-center gap-3 sm:col-span-2">
          <Button type="submit" loading={grant.isPending} disabled={!email.trim() || !Number(amount)}>
            Yükle
          </Button>
          {result && <span className="text-sm text-slate-600">{result}</span>}
        </div>
      </form>
    </Card>
  );
}

export function CreditsSection() {
  const { data, isLoading } = useQuery<CreditsData>({
    queryKey: ['credits'],
    queryFn: () => api.get('/credits').then((r) => r.data),
  });

  if (isLoading || !data) return <PageLoader />;

  const paid = Object.entries(data.costs).filter(([, c]) => c > 0);

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-slate-500">Bakiye</p>
            <p className="text-3xl font-bold text-slate-900">{data.balance} kredi</p>
          </div>
          <ul className="flex flex-wrap gap-2 text-xs text-slate-600">
            {paid.map(([k, c]) => (
              <li key={k} className="rounded-full bg-slate-100 px-3 py-1">
                {label(k)}: {c} kredi
              </li>
            ))}
          </ul>
        </div>
      </Card>

      {data.isAdmin && <GrantForm />}

      <Card>
        <h2 className="mb-4 font-semibold text-slate-900">Hareketler</h2>
        {data.history.length === 0 ? (
          <p className="text-sm text-slate-500">Henüz hareket yok.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                  <th className="py-2 pr-4 font-medium">Tarih</th>
                  <th className="py-2 pr-4 font-medium">İşlem</th>
                  <th className="py-2 pr-4 text-right font-medium">Kredi</th>
                  <th className="py-2 text-right font-medium">Bakiye</th>
                </tr>
              </thead>
              <tbody>
                {data.history.map((h) => (
                  <tr key={h.id} className="border-b border-slate-100 last:border-0">
                    <td className="whitespace-nowrap py-2 pr-4 text-slate-500">
                      {new Date(h.createdAt).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })}
                    </td>
                    <td className="py-2 pr-4 text-slate-800">
                      {label(h.reason)}
                      {h.note && <span className="ml-2 text-slate-500">· {h.note}</span>}
                    </td>
                    <td className={`py-2 pr-4 text-right font-medium tabular-nums ${h.delta < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {h.delta > 0 ? `+${h.delta}` : h.delta}
                    </td>
                    <td className="py-2 text-right tabular-nums text-slate-700">{h.balanceAfter}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
