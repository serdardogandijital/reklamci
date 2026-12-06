'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { api } from '@/lib/api';
import { Spinner } from '@/components/ui/Spinner';
import { Card } from '@/components/ui/Card';
import { StatsGrid } from '@/components/karne/StatsGrid';
import { PostsTable } from '@/components/karne/PostsTable';
import { AdvicePanel } from '@/components/karne/AdvicePanel';
import { IgReport, apiError } from '@/components/karne/types';

interface Account {
  id: string;
  username: string;
  igUserId: string;
  status?: string;
}

export default function KarnePage() {
  const [accountId, setAccountId] = useState<string | null>(null);
  const [days, setDays] = useState(30);

  const accounts = useQuery({
    queryKey: ['instagram-accounts'],
    queryFn: () => api.get('/instagram/accounts').then((r) => ((r.data?.accounts ?? r.data) as Account[]).filter((a) => !a.igUserId.startsWith('mock_'))),
  });
  const credits = useQuery({ queryKey: ['credits'], queryFn: () => api.get('/credits').then((r) => r.data as { balance: number; costs: Record<string, number> }) });
  const id = accountId ?? accounts.data?.[0]?.id ?? null;
  const report = useQuery({
    queryKey: ['ig-report', id, days],
    queryFn: () => api.get(`/instagram-report/${id}`, { params: { days }, timeout: 120_000 }).then((r) => r.data as IgReport),
    enabled: !!id,
  });

  if (accounts.isLoading) return <div className="p-6"><Spinner /></div>;
  if (!accounts.data?.length) {
    return (
      <div className="mx-auto max-w-xl p-6">
        <Card>
          <h1 className="mb-2 text-lg font-semibold text-slate-900">Instagram Karnesi</h1>
          <p className="mb-3 text-sm text-slate-600">Karneni görmek için önce Instagram işletme hesabını bağla.</p>
          <Link href="/settings" className="text-sm font-medium text-indigo-600 underline">Ayarlar → Hesap bağla</Link>
        </Card>
      </div>
    );
  }

  const acc = report.data?.account;
  return (
    <div className="mx-auto max-w-6xl p-6">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        {acc?.picture && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={acc.picture} alt="" width={48} height={48} className="h-12 w-12 rounded-full" />
        )}
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-slate-900">Instagram Karnesi</h1>
          <p className="text-sm text-slate-500">
            {acc ? `@${acc.username} · ${new Intl.NumberFormat('tr-TR').format(acc.followers)} takipçi · ${acc.mediaCount} gönderi` : 'Hesabının kendi istatistikleri ve yapay zekâ yorumu'}
          </p>
        </div>
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-medium text-indigo-700">{credits.data?.balance ?? '…'} kredi</span>
        {accounts.data.length > 1 && (
          <select value={id ?? ''} onChange={(e) => setAccountId(e.target.value)} aria-label="Instagram hesabı" className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
            {accounts.data.map((a) => <option key={a.id} value={a.id}>@{a.username}</option>)}
          </select>
        )}
        <div className="flex rounded-lg bg-slate-100 p-1">
          {[7, 30].map((d) => (
            <button key={d} onClick={() => setDays(d)} className={`rounded-md px-3 py-1 text-sm ${days === d ? 'bg-white font-medium text-slate-900 shadow-sm' : 'text-slate-500'}`}>
              {d} gün
            </button>
          ))}
        </div>
      </div>

      {report.isLoading ? (
        <div className="flex items-center gap-3 text-sm text-slate-500"><Spinner /> İstatistikler Instagram'dan alınıyor…</div>
      ) : report.isError ? (
        <p role="alert" className="text-sm text-red-700">{apiError(report.error)}</p>
      ) : report.data ? (
        <div className="flex flex-col gap-5">
          <StatsGrid report={report.data} />
          <AdvicePanel accountId={report.data.account.id} days={days} cost={credits.data?.costs?.['instagram.audit'] ?? 3} />
          <PostsTable report={report.data} />
        </div>
      ) : null}
    </div>
  );
}
