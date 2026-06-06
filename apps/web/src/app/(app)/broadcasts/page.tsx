'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Send, Plus, CheckCircle, Clock, AlertCircle, Radio } from 'lucide-react';
import { api } from '@/lib/api';
import type { Broadcast } from '@/lib/types';
import { useAppStore } from '@/store/app';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageLoader } from '@/components/ui/Spinner';

const statusVariant: Record<string, 'default' | 'success' | 'warning' | 'danger'> = {
  DRAFT: 'default',
  SCHEDULED: 'warning',
  SENDING: 'warning',
  SENT: 'success',
  FAILED: 'danger',
};

const statusLabel: Record<string, string> = {
  DRAFT: 'Taslak',
  SCHEDULED: 'Planlandı',
  SENDING: 'Gönderiliyor',
  SENT: 'Gönderildi',
  FAILED: 'Başarısız',
};

function StatusIcon({ status }: { status: string }) {
  if (status === 'SENT') return <CheckCircle className="h-4 w-4 text-green-500" />;
  if (status === 'FAILED') return <AlertCircle className="h-4 w-4 text-red-500" />;
  if (status === 'SENDING') return <Radio className="h-4 w-4 text-amber-500 animate-pulse" />;
  return <Clock className="h-4 w-4 text-slate-400" />;
}

function BroadcastCard({
  broadcast,
  onSend,
}: {
  broadcast: Broadcast;
  onSend: (id: string) => void;
}) {
  return (
    <Card>
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl bg-brand-100">
            <Send className="h-5 w-5 text-brand-600" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-900">{broadcast.name}</h3>
            <div className="mt-1 flex items-center gap-1.5">
              <StatusIcon status={broadcast.status} />
              <Badge variant={statusVariant[broadcast.status] ?? 'default'}>
                {statusLabel[broadcast.status] ?? broadcast.status}
              </Badge>
            </div>
            <p className="mt-2 line-clamp-2 text-sm text-slate-600">
              {typeof broadcast.message === 'string'
                ? broadcast.message
                : (broadcast.message as any)?.text ?? ''}
            </p>
          </div>
        </div>
        {broadcast.status === 'DRAFT' && (
          <Button size="sm" onClick={() => onSend(broadcast.id)}>
            Gönder
          </Button>
        )}
      </div>

      {broadcast.status !== 'DRAFT' && (
        <div className="mt-4 grid grid-cols-4 gap-2 border-t border-slate-50 pt-3">
          {[
            { label: 'Gönderildi', value: broadcast.sentCount, color: 'text-slate-700' },
            { label: 'İletildi', value: broadcast.deliveredCount, color: 'text-blue-600' },
            { label: 'Okundu', value: broadcast.readCount, color: 'text-green-600' },
            { label: 'Hata', value: broadcast.failedCount, color: 'text-red-600' },
          ].map((stat) => (
            <div key={stat.label} className="text-center">
              <p className={`text-lg font-bold ${stat.color}`}>{stat.value}</p>
              <p className="text-xs text-slate-500">{stat.label}</p>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function NewBroadcastModal({
  accountId,
  onClose,
}: {
  accountId: string;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [segment, setSegment] = useState('all');
  const [error, setError] = useState('');

  const create = useMutation({
    mutationFn: (body: object) => api.post('/broadcasts', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['broadcasts', accountId] });
      onClose();
    },
    onError: () => setError('Broadcast oluşturulamadı.'),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">Yeni Broadcast</h2>
        <div className="flex flex-col gap-4">
          <Input
            label="Broadcast Adı"
            placeholder="örn. Yaz İndirimi Duyurusu"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-slate-700">Mesaj</label>
            <textarea
              className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              rows={4}
              placeholder="Gönderilecek mesajı yaz..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-slate-700">Segment</label>
            <select
              className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              value={segment}
              onChange={(e) => setSegment(e.target.value)}
            >
              <option value="all">Tüm Kontaklar</option>
              <option value="active">Aktif Kullanıcılar</option>
              <option value="new">Son 7 Günde Eklenenler</option>
            </select>
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={onClose}>
              İptal
            </Button>
            <Button
              loading={create.isPending}
              onClick={() =>
                name.trim() &&
                message.trim() &&
                create.mutate({ accountId, name, message, segment })
              }
            >
              Oluştur
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function BroadcastsPage() {
  const { activeAccountId } = useAppStore();
  const qc = useQueryClient();
  const [showNew, setShowNew] = useState(false);

  const { data: broadcasts, isLoading } = useQuery<Broadcast[]>({
    queryKey: ['broadcasts', activeAccountId],
    queryFn: () =>
      api
        .get('/broadcasts', { params: { accountId: activeAccountId } })
        .then((r) => r.data),
    enabled: !!activeAccountId,
  });

  const sendBroadcast = useMutation({
    mutationFn: (id: string) => api.post(`/broadcasts/${id}/send`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['broadcasts', activeAccountId] }),
  });

  if (isLoading) return <PageLoader />;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Broadcasts</h1>
          <p className="mt-1 text-sm text-slate-500">
            Toplu mesaj kampanyaları
          </p>
        </div>
        <Button size="sm" onClick={() => setShowNew(true)} disabled={!activeAccountId}>
          <Plus className="h-4 w-4" />
          Yeni Broadcast
        </Button>
      </div>

      {!broadcasts || broadcasts.length === 0 ? (
        <EmptyState
          icon={Send}
          title="Henüz broadcast yok"
          description="Toplu mesaj kampanyası oluştur ve tüm kontaklarına ulaş."
          action={{ label: 'Broadcast Oluştur', onClick: () => setShowNew(true) }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {broadcasts.map((b) => (
            <BroadcastCard
              key={b.id}
              broadcast={b}
              onSend={(id) => sendBroadcast.mutate(id)}
            />
          ))}
        </div>
      )}

      {showNew && activeAccountId && (
        <NewBroadcastModal
          accountId={activeAccountId}
          onClose={() => setShowNew(false)}
        />
      )}
    </div>
  );
}
