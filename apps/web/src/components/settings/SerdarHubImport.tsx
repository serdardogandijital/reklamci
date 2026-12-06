'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link2 } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';

function errText(e: unknown): string {
  const x = e as { response?: { data?: { message?: string } }; message?: string };
  return x?.response?.data?.message ?? x?.message ?? 'bilinmeyen hata';
}

interface SystemAccount {
  igUserId: string;
  username: string;
  name: string | null;
  followersCount: number | null;
  pageName: string;
  connected: boolean;
  otherWorkspace: boolean;
}

/** Operatörün SerdarHub (Meta app) erişimindeki IG hesaplarını tek tıkla bağlar. */
export function SerdarHubImport() {
  const qc = useQueryClient();
  const [picked, setPicked] = useState<Set<string>>(new Set());

  const list = useQuery({
    queryKey: ['serdarhub-accounts'],
    queryFn: () => api.get('/instagram/system/accounts').then((r) => r.data as SystemAccount[]),
    retry: false,
  });

  const imp = useMutation({
    mutationFn: (ids: string[]) =>
      api.post('/instagram/system/import', { igUserIds: ids }).then((r) => r.data as { imported: string[]; skipped: string[] }),
    onSuccess: () => {
      setPicked(new Set());
      qc.invalidateQueries({ queryKey: ['serdarhub-accounts'] });
      qc.invalidateQueries({ queryKey: ['instagram-accounts'] });
    },
  });

  // 403/400: operatör değil ya da token yok → kartı hiç gösterme; diğer hatalarda göster
  const status = (list.error as { response?: { status?: number } } | null)?.response?.status;
  if (status === 403 || status === 400) return null;
  if (list.isError) {
    return (
      <Card>
        <p className="text-sm text-red-700">SerdarHub hesapları alınamadı: {errText(list.error)}</p>
        <Button size="sm" variant="secondary" className="mt-2" onClick={() => list.refetch()}>Tekrar dene</Button>
      </Card>
    );
  }
  if (!list.data) return null;

  const open = list.data.filter((a) => !a.connected && !a.otherWorkspace);

  return (
    <Card>
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-semibold text-slate-900">
          <Link2 className="h-4 w-4 text-brand-600" /> SerdarHub'dan hesap bağla
        </h2>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" disabled={!open.length} loading={imp.isPending} onClick={() => imp.mutate(open.map((a) => a.igUserId))}>
            Hepsini bağla ({open.length})
          </Button>
          <Button size="sm" disabled={!picked.size} loading={imp.isPending} onClick={() => imp.mutate([...picked])}>
            Seçilenleri bağla ({picked.size})
          </Button>
        </div>
      </div>
      <p className="mb-3 text-sm text-slate-500">Meta uygulamanın gördüğü işletme hesapları. Bağlanan hesap OAuth gerektirmez, token süresizdir.</p>
      {imp.data && (
        <p className="mb-3 text-sm text-green-700">
          {imp.data.imported.length} hesap bağlandı{imp.data.skipped.length ? `, ${imp.data.skipped.length} başka workspace'te olduğu için atlandı` : ''}.
        </p>
      )}
      <ul className="grid max-h-80 gap-1 overflow-y-auto sm:grid-cols-2">
        {list.data.map((a) => (
          <li key={a.igUserId}>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50">
              <input
                type="checkbox"
                className="h-4 w-4 accent-brand-600"
                disabled={a.connected || a.otherWorkspace}
                checked={a.connected || picked.has(a.igUserId)}
                onChange={(e) => {
                  const next = new Set(picked);
                  if (e.target.checked) next.add(a.igUserId);
                  else next.delete(a.igUserId);
                  setPicked(next);
                }}
              />
              <span className="font-medium text-slate-900">@{a.username}</span>
              <span className="truncate text-xs text-slate-500">{a.followersCount?.toLocaleString('tr-TR')} takipçi</span>
              {a.connected && <Badge variant="success">bağlı</Badge>}
              {a.otherWorkspace && <Badge>başka workspace</Badge>}
            </label>
          </li>
        ))}
      </ul>
    </Card>
  );
}
