'use client';

import { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, Plus, Instagram } from 'lucide-react';
import { api, connectInstagramAccount } from '@/lib/api';
import type { InstagramAccount } from '@/lib/types';
import { useAppStore } from '@/store/app';
import { cn } from '@/lib/cn';

export function AccountSelector() {
  const qc = useQueryClient();
  const { activeAccountId, accounts, setActiveAccountId, setAccounts } = useAppStore();

  const { data } = useQuery<InstagramAccount[]>({
    queryKey: ['instagram-accounts'],
    queryFn: () =>
      api.get('/instagram/accounts').then((r) => {
        const d = r.data;
        return Array.isArray(d) ? d : (d?.accounts ?? d?.data ?? []);
      }),
  });

  useEffect(() => {
    if (Array.isArray(data)) {
      setAccounts(data);
      if (data.length > 0 && !activeAccountId) {
        setActiveAccountId(data[0].id);
      }
    }
  }, [data, activeAccountId, setAccounts, setActiveAccountId]);

  const connect = useMutation({
    mutationFn: connectInstagramAccount,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['instagram-accounts'] }),
  });

  const list = Array.isArray(accounts) ? accounts : [];
  const activeAccount = list.find((a) => a.id === activeAccountId);

  return (
    <div className="flex items-center gap-2">
      {/* Hesap seçici */}
      <div className="relative">
        <button
          className={cn(
            'flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors',
            list.length === 0 && 'opacity-50',
          )}
          onClick={() => {
            if (list.length > 1) {
              const currentIdx = list.findIndex((a) => a.id === activeAccountId);
              const nextIdx = (currentIdx + 1) % list.length;
              setActiveAccountId(list[nextIdx].id);
            }
          }}
        >
          <Instagram className="h-4 w-4 text-pink-500" />
          <span className="max-w-[140px] truncate">
            {activeAccount ? `@${activeAccount.username}` : 'Hesap seç'}
          </span>
          {list.length > 1 && <ChevronDown className="h-3.5 w-3.5 text-slate-400" />}
        </button>
      </div>

      {/* Hesap bağla */}
      <button
        onClick={() => connect.mutate()}
        disabled={connect.isPending}
        className="flex items-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-500 hover:border-brand-400 hover:text-brand-600 transition-colors disabled:opacity-50"
      >
        <Plus className="h-3.5 w-3.5" />
        Hesap Bağla
      </button>
      {connect.error && (
        <p role="alert" className="max-w-56 text-xs text-red-700">{connect.error.message}</p>
      )}
    </div>
  );
}
