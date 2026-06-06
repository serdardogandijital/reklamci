'use client';

import { useState, type FormEvent } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Settings,
  Instagram,
  Users,
  Key,
  Plug,
  Copy,
  CheckCheck,
  RefreshCw,
} from 'lucide-react';
import { api } from '@/lib/api';
import type { Workspace, InstagramAccount } from '@/lib/types';
import { useAppStore } from '@/store/app';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { PageLoader } from '@/components/ui/Spinner';

type SettingsTab =
  | 'general'
  | 'accounts'
  | 'team'
  | 'api-keys'
  | 'integrations';

const settingsTabs: { id: SettingsTab; label: string; icon: React.ElementType }[] = [
  { id: 'general', label: 'Genel', icon: Settings },
  { id: 'accounts', label: 'Hesaplar', icon: Instagram },
  { id: 'team', label: 'Ekip', icon: Users },
  { id: 'api-keys', label: 'API Keys', icon: Key },
  { id: 'integrations', label: 'Entegrasyonlar', icon: Plug },
];

function GeneralSection() {
  const { data: workspace } = useQuery<Workspace>({
    queryKey: ['workspace'],
    queryFn: () => api.get('/workspace').then((r) => r.data),
  });

  const qc = useQueryClient();
  const [name, setName] = useState(workspace?.name ?? '');

  const update = useMutation({
    mutationFn: (n: string) => api.patch('/workspace', { name: n }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workspace'] }),
  });

  return (
    <Card>
      <h2 className="mb-4 font-semibold text-slate-900">Workspace Ayarları</h2>
      <div className="flex flex-col gap-4 max-w-sm">
        <Input
          label="Workspace Adı"
          value={name || workspace?.name || ''}
          onChange={(e) => setName(e.target.value)}
          placeholder="İşletme adınız"
        />
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-600">Plan:</span>
          <Badge variant={workspace?.plan === 'FREE' ? 'warning' : 'success'}>
            {workspace?.plan ?? 'FREE'}
          </Badge>
        </div>
        <Button
          size="sm"
          className="self-start"
          loading={update.isPending}
          onClick={() => name.trim() && update.mutate(name)}
        >
          Kaydet
        </Button>
      </div>
    </Card>
  );
}

function AccountsSection() {
  const qc = useQueryClient();
  const { accounts } = useAppStore();

  const connect = useMutation({
    mutationFn: () => api.post('/instagram/dev/connect'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['instagram-accounts'] }),
  });

  return (
    <Card>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-semibold text-slate-900">Bağlı Instagram Hesapları</h2>
        <Button
          size="sm"
          variant="secondary"
          loading={connect.isPending}
          onClick={() => connect.mutate()}
        >
          <Instagram className="h-4 w-4" />
          Hesap Bağla
        </Button>
      </div>

      {accounts.length === 0 ? (
        <p className="text-sm text-slate-500">Henüz bağlı hesap yok.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {accounts.map((acc: InstagramAccount) => (
            <div
              key={acc.id}
              className="flex items-center gap-3 rounded-xl border border-slate-100 p-3"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-pink-400 to-purple-500 text-sm font-bold text-white">
                {acc.username.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1">
                <p className="font-medium text-slate-900">@{acc.username}</p>
                <p className="text-xs text-slate-500">{acc.followersCount} takipçi</p>
              </div>
              <Badge variant="success">Bağlı</Badge>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function TeamSection() {
  return (
    <Card>
      <h2 className="mb-4 font-semibold text-slate-900">Ekip Üyeleri</h2>
      <div className="rounded-xl bg-slate-50 p-8 text-center">
        <Users className="mx-auto h-8 w-8 text-slate-300" />
        <p className="mt-2 text-sm font-medium text-slate-600">Pro Plan Gerekli</p>
        <p className="mt-1 text-xs text-slate-400">
          Ekip üyesi davet etmek için Pro plana geç.
        </p>
        <Button size="sm" className="mt-4">
          Pro&apos;ya Yükselt
        </Button>
      </div>
    </Card>
  );
}

function ApiKeysSection() {
  const [copied, setCopied] = useState(false);
  const fakeKey = 'rk_live_xxxxxxxxxxxxxxxxxxxx';

  function handleCopy() {
    navigator.clipboard.writeText(fakeKey).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Card>
      <h2 className="mb-4 font-semibold text-slate-900">API Keys</h2>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          <code className="flex-1 text-sm text-slate-700 font-mono">{fakeKey}</code>
          <button
            onClick={handleCopy}
            className="text-slate-400 hover:text-brand-600 transition-colors"
          >
            {copied ? (
              <CheckCheck className="h-4 w-4 text-green-500" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
          </button>
        </div>
        <Button size="sm" variant="secondary" className="self-start">
          <RefreshCw className="h-4 w-4" />
          Yeni Key Oluştur
        </Button>
      </div>
    </Card>
  );
}

function IntegrationsSection() {
  const integrations = [
    { name: 'Zapier', desc: 'Binlerce uygulamaya bağlan', available: false },
    { name: 'Make (Integromat)', desc: 'Gelişmiş otomasyon senaryoları', available: false },
    { name: 'Webhook', desc: 'Olayları kendi uygulamanıza ilet', available: true },
    { name: 'Shopify', desc: 'E-ticaret entegrasyonu', available: false },
  ];

  return (
    <Card>
      <h2 className="mb-4 font-semibold text-slate-900">Entegrasyonlar</h2>
      <div className="flex flex-col gap-3">
        {integrations.map((int) => (
          <div
            key={int.name}
            className="flex items-center gap-3 rounded-xl border border-slate-100 p-3"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100">
              <Plug className="h-5 w-5 text-slate-400" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-slate-900">{int.name}</p>
              <p className="text-xs text-slate-500">{int.desc}</p>
            </div>
            <Badge variant={int.available ? 'success' : 'default'}>
              {int.available ? 'Hazır' : 'Yakında'}
            </Badge>
          </div>
        ))}
      </div>
    </Card>
  );
}

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const { activeAccountId } = useAppStore();

  const { isLoading } = useQuery<Workspace>({
    queryKey: ['workspace'],
    queryFn: () => api.get('/workspace').then((r) => r.data),
  });

  if (isLoading) return <PageLoader />;

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-500">Platform ayarlarını yönet</p>
      </div>

      <div className="flex gap-6">
        {/* Sol menü */}
        <div className="w-48 flex-shrink-0">
          <nav className="flex flex-col gap-1">
            {settingsTabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <tab.icon className="h-4 w-4" />
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Sağ içerik */}
        <div className="flex-1 min-w-0">
          {activeTab === 'general' && <GeneralSection />}
          {activeTab === 'accounts' && <AccountsSection />}
          {activeTab === 'team' && <TeamSection />}
          {activeTab === 'api-keys' && <ApiKeysSection />}
          {activeTab === 'integrations' && <IntegrationsSection />}
        </div>
      </div>
    </div>
  );
}
