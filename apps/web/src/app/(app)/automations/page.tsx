'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Sparkles,
  Zap,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Users,
  TrendingUp,
} from 'lucide-react';
import { api } from '@/lib/api';
import type { Automation } from '@/lib/types';
import { useAppStore } from '@/store/app';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageLoader } from '@/components/ui/Spinner';

const triggerLabels: Record<string, string> = {
  DM_KEYWORD: 'DM Anahtar Kelime',
  COMMENT_TO_DM: 'Yorum → DM',
  STORY_REPLY: 'Story Yanıtı',
  WELCOME: 'Karşılama',
  DEFAULT_REPLY: 'Varsayılan Yanıt',
};

function AutomationCard({
  automation,
  onToggle,
  onDelete,
}: {
  automation: Automation;
  onToggle: (id: string, active: boolean) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <Card className="hover:shadow-md transition-shadow cursor-pointer">
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl bg-brand-100">
            <Zap className="h-5 w-5 text-brand-600" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-900">{automation.name}</h3>
            <Badge variant="default" className="mt-1">
              {triggerLabels[automation.triggerType] ?? automation.triggerType}
            </Badge>
            {automation.keywords && automation.keywords.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {automation.keywords.map((kw) => (
                  <span
                    key={kw}
                    className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onToggle(automation.id, !automation.isActive)}
            className="text-slate-400 hover:text-brand-600 transition-colors"
            title={automation.isActive ? 'Devre dışı bırak' : 'Etkinleştir'}
          >
            {automation.isActive ? (
              <ToggleRight className="h-6 w-6 text-green-500" />
            ) : (
              <ToggleLeft className="h-6 w-6" />
            )}
          </button>
          <button
            onClick={() => onDelete(automation.id)}
            className="text-slate-400 hover:text-red-500 transition-colors"
            title="Sil"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-4 flex gap-4 text-xs text-slate-500">
        <span className="flex items-center gap-1">
          <Users className="h-3.5 w-3.5" />
          {automation.usersCount} kullanıcı
        </span>
        <span className="flex items-center gap-1">
          <TrendingUp className="h-3.5 w-3.5" />
          {automation.conversions} dönüşüm
        </span>
      </div>
    </Card>
  );
}

function NewAutomationModal({
  accountId,
  onClose,
}: {
  accountId: string;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [keywords, setKeywords] = useState('');
  const [reply, setReply] = useState('');
  const [error, setError] = useState('');

  const create = useMutation({
    mutationFn: (body: object) => api.post('/automations', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['automations', accountId] });
      onClose();
    },
    onError: () => setError('Otomasyon oluşturulamadı.'),
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    create.mutate({
      accountId,
      name,
      triggerType: 'DM_KEYWORD',
      keywords: keywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean),
      flow: {
        nodes: [
          {
            id: '1',
            type: 'message',
            data: { text: reply },
            position: { x: 0, y: 0 },
          },
        ],
        edges: [],
      },
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">Yeni Otomasyon</h2>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input
            label="Otomasyon Adı"
            placeholder="örn. Fiyat sorusu yanıtı"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <Input
            label="Anahtar Kelimeler (virgülle ayır)"
            placeholder="fiyat, ücret, ne kadar"
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
          />
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-slate-700">Yanıt Mesajı</label>
            <textarea
              className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none transition-all focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              rows={3}
              placeholder="Merhaba! Fiyatlarımız için..."
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              required
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={onClose}>
              İptal
            </Button>
            <Button type="submit" loading={create.isPending}>
              Oluştur
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AIGenerateModal({
  accountId,
  onClose,
}: {
  accountId: string;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [prompt, setPrompt] = useState('');
  const [error, setError] = useState('');

  const generate = useMutation({
    mutationFn: (body: object) => api.post('/automations/generate', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['automations', accountId] });
      onClose();
    },
    onError: () => setError('AI otomasyon üretemedi.'),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-brand-600" />
          <h2 className="text-lg font-semibold text-slate-900">AI ile Oluştur</h2>
        </div>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-slate-700">Ne tür otomasyon istiyorsun?</label>
            <textarea
              className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none transition-all focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
              rows={3}
              placeholder="örn. Fiyat soran kullanıcılara otomatik fiyat listesi gönder"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={onClose}>
              İptal
            </Button>
            <Button
              loading={generate.isPending}
              onClick={() => generate.mutate({ accountId, prompt })}
            >
              Üret
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AutomationsPage() {
  const { activeAccountId } = useAppStore();
  const qc = useQueryClient();
  const [showNew, setShowNew] = useState(false);
  const [showAI, setShowAI] = useState(false);

  const { data: automations, isLoading } = useQuery<Automation[]>({
    queryKey: ['automations', activeAccountId],
    queryFn: () =>
      api
        .get('/automations', { params: { accountId: activeAccountId } })
        .then((r) => r.data),
    enabled: !!activeAccountId,
  });

  const toggle = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.patch(`/automations/${id}`, { isActive }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['automations', activeAccountId] }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/automations/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['automations', activeAccountId] }),
  });

  if (isLoading) return <PageLoader />;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Automations</h1>
          <p className="mt-1 text-sm text-slate-500">DM ve yorum otomasyonlarını yönet</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowAI(true)}
            disabled={!activeAccountId}
          >
            <Sparkles className="h-4 w-4" />
            AI ile Oluştur
          </Button>
          <Button size="sm" onClick={() => setShowNew(true)} disabled={!activeAccountId}>
            <Plus className="h-4 w-4" />
            Yeni
          </Button>
        </div>
      </div>

      {!automations || automations.length === 0 ? (
        <EmptyState
          icon={Zap}
          title="Henüz otomasyon yok"
          description="İlk otomasyonunu oluştur ve mesajlaşmayı otomatikleştir."
          action={{ label: 'Otomasyon Oluştur', onClick: () => setShowNew(true) }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {automations.map((a) => (
            <AutomationCard
              key={a.id}
              automation={a}
              onToggle={(id, isActive) => toggle.mutate({ id, isActive })}
              onDelete={(id) => remove.mutate(id)}
            />
          ))}
        </div>
      )}

      {showNew && activeAccountId && (
        <NewAutomationModal accountId={activeAccountId} onClose={() => setShowNew(false)} />
      )}
      {showAI && activeAccountId && (
        <AIGenerateModal accountId={activeAccountId} onClose={() => setShowAI(false)} />
      )}
    </div>
  );
}
