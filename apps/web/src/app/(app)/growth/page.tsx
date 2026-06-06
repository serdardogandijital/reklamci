'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Trophy,
  MessageCircle,
  MousePointer,
  Link2,
  Plus,
  ToggleLeft,
  ToggleRight,
  TrendingUp,
} from 'lucide-react';
import { api } from '@/lib/api';
import type { GrowthTool } from '@/lib/types';
import { useAppStore } from '@/store/app';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageLoader } from '@/components/ui/Spinner';

type GrowthType = 'GAMIFICATION' | 'AUTO_REPLY_COMMENT' | 'WELCOME_BUTTONS' | 'REFERRAL_LINK';

const tabs: { id: GrowthType; label: string; icon: React.ElementType }[] = [
  { id: 'GAMIFICATION', label: 'Gamification', icon: Trophy },
  { id: 'AUTO_REPLY_COMMENT', label: 'Yorum Yanıtlayıcı', icon: MessageCircle },
  { id: 'WELCOME_BUTTONS', label: 'Karşılama Butonları', icon: MousePointer },
  { id: 'REFERRAL_LINK', label: 'Referral Linkleri', icon: Link2 },
];

function GrowthToolCard({
  tool,
  onToggle,
}: {
  tool: GrowthTool;
  onToggle: (id: string, active: boolean) => void;
}) {
  const tabInfo = tabs.find((t) => t.id === tool.type);
  const Icon = tabInfo?.icon ?? TrendingUp;

  return (
    <Card className="hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-100">
            <Icon className="h-5 w-5 text-brand-600" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-900">{tool.name}</h3>
            <Badge variant={tool.isActive ? 'success' : 'default'} className="mt-1">
              {tool.isActive ? 'Aktif' : 'Pasif'}
            </Badge>
          </div>
        </div>
        <button
          onClick={() => onToggle(tool.id, !tool.isActive)}
          className="text-slate-400 hover:text-brand-600 transition-colors"
        >
          {tool.isActive ? (
            <ToggleRight className="h-6 w-6 text-green-500" />
          ) : (
            <ToggleLeft className="h-6 w-6" />
          )}
        </button>
      </div>

      {/* Config önizleme */}
      {Object.keys(tool.config).length > 0 && (
        <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
          {Object.entries(tool.config).map(([k, v]) => (
            <div key={k} className="flex justify-between">
              <span className="font-medium text-slate-500">{k}</span>
              <span>{String(v)}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function NewToolModal({
  type,
  accountId,
  onClose,
}: {
  type: GrowthType;
  accountId: string;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [replyText, setReplyText] = useState('');
  const [error, setError] = useState('');

  const create = useMutation({
    mutationFn: (body: object) => api.post('/growth', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['growth', accountId, type] });
      onClose();
    },
    onError: () => setError('Araç oluşturulamadı.'),
  });

  const tabInfo = tabs.find((t) => t.id === type);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center gap-2">
          {tabInfo && <tabInfo.icon className="h-5 w-5 text-brand-600" />}
          <h2 className="text-lg font-semibold text-slate-900">
            Yeni {tabInfo?.label}
          </h2>
        </div>
        <div className="flex flex-col gap-4">
          <Input
            label="Araç Adı"
            placeholder="Araç adı..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          {type === 'AUTO_REPLY_COMMENT' && (
            <div className="flex flex-col gap-1">
              <label className="text-sm font-medium text-slate-700">Yanıt Metni</label>
              <textarea
                className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
                rows={3}
                placeholder="Yorumlara verilecek otomatik yanıt..."
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
              />
            </div>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={onClose}>
              İptal
            </Button>
            <Button
              loading={create.isPending}
              onClick={() =>
                name.trim() &&
                create.mutate({
                  accountId,
                  name,
                  type,
                  config: replyText ? { replyText } : {},
                })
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

export default function GrowthPage() {
  const { activeAccountId } = useAppStore();
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<GrowthType>('GAMIFICATION');
  const [showNew, setShowNew] = useState(false);

  const { data: tools, isLoading } = useQuery<GrowthTool[]>({
    queryKey: ['growth', activeAccountId, activeTab],
    queryFn: () =>
      api
        .get('/growth', { params: { accountId: activeAccountId, type: activeTab } })
        .then((r) => r.data),
    enabled: !!activeAccountId,
  });

  const toggle = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.patch(`/growth/${id}`, { isActive }),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ['growth', activeAccountId, activeTab] }),
  });

  if (isLoading) return <PageLoader />;

  const activeTabInfo = tabs.find((t) => t.id === activeTab)!;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Growth Tools</h1>
          <p className="mt-1 text-sm text-slate-500">Büyüme araçlarını yönet</p>
        </div>
        <Button size="sm" onClick={() => setShowNew(true)} disabled={!activeAccountId}>
          <Plus className="h-4 w-4" />
          Yeni
        </Button>
      </div>

      {/* Tab bar */}
      <div className="mb-6 flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex flex-shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Araç listesi */}
      {!tools || tools.length === 0 ? (
        <EmptyState
          icon={activeTabInfo.icon}
          title={`Henüz ${activeTabInfo.label} aracı yok`}
          description="Yeni bir araç oluştur ve kullanmaya başla."
          action={{ label: 'Araç Oluştur', onClick: () => setShowNew(true) }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((t) => (
            <GrowthToolCard
              key={t.id}
              tool={t}
              onToggle={(id, isActive) => toggle.mutate({ id, isActive })}
            />
          ))}
        </div>
      )}

      {showNew && activeAccountId && (
        <NewToolModal
          type={activeTab}
          accountId={activeAccountId}
          onClose={() => setShowNew(false)}
        />
      )}
    </div>
  );
}
