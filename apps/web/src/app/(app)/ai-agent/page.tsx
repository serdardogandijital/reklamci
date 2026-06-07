'use client';

import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Bot,
  Plus,
  BookOpen,
  Send,
  CheckCircle,
  Clock,
  AlertCircle,
} from 'lucide-react';
import { api } from '@/lib/api';
import type { AiAgent, TrainingStatus } from '@/lib/types';
import { useAppStore } from '@/store/app';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageLoader, Spinner } from '@/components/ui/Spinner';

const statusLabels: Record<string, string> = {
  IDLE: 'Hazır',
  PENDING: 'Bekliyor',
  ANALYZING: 'Analiz Ediliyor',
  BUILDING_KB: 'Bilgi Tabanı Oluşturuluyor',
  TRAINING: 'Eğitiliyor',
  READY: 'Hazır',
  ERROR: 'Hata',
};

const statusVariant: Record<string, 'default' | 'success' | 'warning' | 'danger'> = {
  IDLE: 'default',
  PENDING: 'warning',
  ANALYZING: 'warning',
  BUILDING_KB: 'warning',
  TRAINING: 'warning',
  READY: 'success',
  ERROR: 'danger',
};

function StatusIcon({ status }: { status: string }) {
  if (status === 'READY')
    return <CheckCircle className="h-4 w-4 text-green-500" />;
  if (status === 'ERROR')
    return <AlertCircle className="h-4 w-4 text-red-500" />;
  if (['PENDING', 'ANALYZING', 'BUILDING_KB', 'TRAINING'].includes(status))
    return <Spinner size="sm" />;
  return <Clock className="h-4 w-4 text-slate-400" />;
}

function TrainingPanel({ agentId }: { agentId: string }) {
  const qc = useQueryClient();
  const [docText, setDocText] = useState('');
  const [step, setStep] = useState(1);
  const [polling, setPolling] = useState(false);
  const [trainingStatus, setTrainingStatus] = useState<TrainingStatus | null>(null);

  const addDoc = useMutation({
    mutationFn: (rawText: string) =>
      api.post(`/ai-agent/${agentId}/documents`, { rawText }),
    onSuccess: () => {
      setDocText('');
      qc.invalidateQueries({ queryKey: ['ai-agents'] });
    },
  });

  const startTraining = useMutation({
    mutationFn: () => api.post(`/ai-agent/${agentId}/train`),
    onSuccess: () => {
      setStep(3);
      setPolling(true);
    },
  });

  // Poll status
  useEffect(() => {
    if (!polling) return;
    const interval = setInterval(async () => {
      try {
        const { data } = await api.get<TrainingStatus>(`/ai-agent/${agentId}/status`);
        setTrainingStatus(data);
        if (data.status === 'READY' || data.status === 'ERROR') {
          setPolling(false);
          qc.invalidateQueries({ queryKey: ['ai-agents'] });
        }
      } catch {
        // sessiz geç
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [polling, agentId, qc]);

  const steps = [
    { n: 1, label: 'Belge Ekle' },
    { n: 2, label: 'Eğit' },
    { n: 3, label: 'Tamamlandı' },
  ];

  return (
    <div className="mt-4">
      {/* Step indicator */}
      <div className="mb-6 flex items-center gap-2">
        {steps.map((s, i) => (
          <div key={s.n} className="flex items-center gap-2">
            <div
              className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                step >= s.n
                  ? 'bg-brand-600 text-white'
                  : 'bg-slate-100 text-slate-400'
              }`}
            >
              {s.n}
            </div>
            <span
              className={`text-sm ${step >= s.n ? 'font-medium text-slate-900' : 'text-slate-400'}`}
            >
              {s.label}
            </span>
            {i < steps.length - 1 && <div className="mx-2 h-px w-8 bg-slate-200" />}
          </div>
        ))}
      </div>

      {/* Adım 1: Belge ekle */}
      {step === 1 && (
        <div className="flex flex-col gap-3">
          <label className="text-sm font-medium text-slate-700">
            Bilgi Belgesi Ekle
          </label>
          <textarea
            className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
            rows={5}
            placeholder="Ürün bilgilerinizi, SSS cevaplarınızı veya iş bilgilerinizi buraya yapıştırın..."
            value={docText}
            onChange={(e) => setDocText(e.target.value)}
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              loading={addDoc.isPending}
              onClick={() => docText.trim() && addDoc.mutate(docText)}
            >
              <BookOpen className="h-4 w-4" />
              Belge Ekle
            </Button>
            <Button size="sm" onClick={() => setStep(2)}>
              Devam Et →
            </Button>
          </div>
        </div>
      )}

      {/* Adım 2: Eğit */}
      {step === 2 && (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-slate-600">
            Eklenen belgelerle AI ajansını eğitmeye hazırsın.
            Eğitim birkaç dakika sürebilir.
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => setStep(1)}>
              ← Geri
            </Button>
            <Button size="sm" loading={startTraining.isPending} onClick={() => startTraining.mutate()}>
              Eğitimi Başlat
            </Button>
          </div>
        </div>
      )}

      {/* Adım 3: İlerleme */}
      {step === 3 && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            {trainingStatus?.status === 'READY' ? (
              <CheckCircle className="h-5 w-5 text-green-500" />
            ) : trainingStatus?.status === 'ERROR' ? (
              <AlertCircle className="h-5 w-5 text-red-500" />
            ) : (
              <Spinner size="sm" />
            )}
            <span className="text-sm font-medium text-slate-700">
              {trainingStatus
                ? statusLabels[trainingStatus.status]
                : 'Başlatılıyor...'}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-brand-600 transition-all duration-500"
              style={{ width: `${trainingStatus?.progress ?? 0}%` }}
            />
          </div>
          {trainingStatus?.message && (
            <p className="text-xs text-slate-500">{trainingStatus.message}</p>
          )}
        </div>
      )}
    </div>
  );
}

// ─── ChatGPT tarzı kalıcı sohbet paneli ───
interface ChatSession {
  id: string;
  title: string | null;
  updatedAt: string;
  _count?: { messages: number };
}
interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  contextUsed?: number | null;
  createdAt: string;
}

function ChatPanel({ agentId }: { agentId: string }) {
  const qc = useQueryClient();
  const [activeSession, setActiveSession] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  // Oturum listesi
  const { data: sessions } = useQuery({
    queryKey: ['chat-sessions', agentId],
    queryFn: () =>
      api.get<ChatSession[]>(`/ai-agent/${agentId}/chat/sessions`).then((r) => r.data),
  });

  // Aktif oturum mesajları
  const { data: messages } = useQuery({
    queryKey: ['chat-messages', activeSession],
    queryFn: () =>
      api
        .get<ChatMessage[]>(`/ai-agent/chat/sessions/${activeSession}/messages`)
        .then((r) => r.data),
    enabled: !!activeSession,
  });

  // Yeni oturum
  const newSession = useMutation({
    mutationFn: () =>
      api.post<ChatSession>(`/ai-agent/${agentId}/chat/sessions`).then((r) => r.data),
    onSuccess: (s) => {
      qc.invalidateQueries({ queryKey: ['chat-sessions', agentId] });
      setActiveSession(s.id);
    },
  });

  // Oturum sil
  const delSession = useMutation({
    mutationFn: (id: string) => api.delete(`/ai-agent/chat/sessions/${id}`),
    onSuccess: (_d, id) => {
      qc.invalidateQueries({ queryKey: ['chat-sessions', agentId] });
      if (activeSession === id) setActiveSession(null);
    },
  });

  // Mesaj gönder (gerekirse oturum açar)
  const send = useMutation({
    mutationFn: async (text: string) => {
      let sid = activeSession;
      if (!sid) {
        const s = await api
          .post<ChatSession>(`/ai-agent/${agentId}/chat/sessions`)
          .then((r) => r.data);
        sid = s.id;
        setActiveSession(sid);
      }
      return api.post(`/ai-agent/chat/sessions/${sid}/messages`, { message: text });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['chat-messages', activeSession] });
      qc.invalidateQueries({ queryKey: ['chat-sessions', agentId] });
    },
  });

  function handleSend() {
    const text = message.trim();
    if (!text || send.isPending) return;
    setMessage('');
    send.mutate(text);
  }

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, send.isPending]);

  return (
    <div className="flex gap-3" style={{ height: 460 }}>
      {/* Sol: oturum listesi */}
      <div className="flex w-44 flex-shrink-0 flex-col gap-2">
        <Button size="sm" onClick={() => newSession.mutate()} loading={newSession.isPending}>
          <Plus className="h-4 w-4" /> Yeni sohbet
        </Button>
        <div className="flex-1 space-y-1 overflow-y-auto">
          {(sessions ?? []).map((s) => (
            <div
              key={s.id}
              className={`group flex items-center gap-1 rounded-lg px-2 py-1.5 text-left text-xs transition-colors ${
                activeSession === s.id
                  ? 'bg-brand-50 text-brand-700'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <button
                onClick={() => setActiveSession(s.id)}
                className="flex-1 truncate text-left"
                title={s.title ?? 'Yeni sohbet'}
              >
                {s.title ?? 'Yeni sohbet'}
              </button>
              <button
                onClick={() => delSession.mutate(s.id)}
                className="opacity-0 transition-opacity hover:text-red-500 group-hover:opacity-100"
                title="Sil"
              >
                ×
              </button>
            </div>
          ))}
          {!sessions?.length && (
            <p className="px-2 py-4 text-center text-xs text-slate-400">Henüz sohbet yok</p>
          )}
        </div>
      </div>

      {/* Sağ: mesaj akışı */}
      <div className="flex flex-1 flex-col gap-3">
        <div className="flex-1 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50 p-4">
          {!messages?.length && !send.isPending && (
            <p className="mt-12 text-center text-sm text-slate-400">
              AI ajanına bir mesaj yaz — geçmiş kaydedilir, sohbet hatırlanır.
            </p>
          )}
          {(messages ?? []).map((m) => (
            <div
              key={m.id}
              className={`mb-3 flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[80%] whitespace-pre-wrap rounded-xl px-3 py-2 text-sm ${
                  m.role === 'user'
                    ? 'bg-brand-600 text-white'
                    : 'bg-white text-slate-800 shadow-sm'
                }`}
              >
                {m.content}
                {m.role === 'assistant' && m.contextUsed ? (
                  <span className="mt-1 block text-[10px] text-slate-400">
                    📚 {m.contextUsed} bilgi parçası kullanıldı
                  </span>
                ) : null}
              </div>
            </div>
          ))}
          {send.isPending && (
            <div className="mb-3 flex justify-start">
              <div className="rounded-xl bg-white px-3 py-2 shadow-sm">
                <Spinner size="sm" />
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
        <div className="flex gap-2">
          <input
            className="flex-1 rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
            placeholder="Mesaj gönder..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          />
          <Button size="sm" onClick={handleSend} disabled={!message.trim() || send.isPending}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

function AgentCard({
  agent,
  onSelect,
}: {
  agent: AiAgent;
  onSelect: (id: string) => void;
}) {
  return (
    <Card
      className="cursor-pointer hover:shadow-md transition-shadow"
      onClick={() => onSelect(agent.id)}
    >
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-100">
            <Bot className="h-5 w-5 text-purple-600" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-900">{agent.name}</h3>
            <div className="mt-1 flex items-center gap-1.5">
              <StatusIcon status={agent.status} />
              <Badge variant={statusVariant[agent.status] ?? 'default'}>
                {statusLabels[agent.status] ?? agent.status}
              </Badge>
            </div>
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-1 text-xs text-slate-500">
        <BookOpen className="h-3.5 w-3.5" />
        {agent.documentsCount} belge
      </div>
    </Card>
  );
}

export default function AiAgentPage() {
  const { activeAccountId } = useAppStore();
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'training' | 'simulator'>('training');
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');

  const { data: agents, isLoading } = useQuery<AiAgent[]>({
    queryKey: ['ai-agents', activeAccountId],
    queryFn: () =>
      api.get('/ai-agent', { params: { accountId: activeAccountId } }).then((r) => {
        // Backend hesap başına TEK ajan döndürür (obje) ya da boş; listeye normalize et
        const d = r.data;
        if (!d) return [];
        if (Array.isArray(d)) return d;
        return d.id ? [d] : [];
      }),
    enabled: !!activeAccountId,
  });

  const create = useMutation({
    mutationFn: (name: string) =>
      api.post('/ai-agent', { accountId: activeAccountId, name }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['ai-agents', activeAccountId] });
      setSelectedId(res.data.id);
      setShowCreate(false);
      setNewName('');
    },
  });

  const selectedAgent = agents?.find((a) => a.id === selectedId);

  if (isLoading) return <PageLoader />;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">AI Agent</h1>
          <p className="mt-1 text-sm text-slate-500">
            Eğittiğin AI ajanı DM&apos;leri otomatik yanıtlar
          </p>
        </div>
        <Button size="sm" onClick={() => setShowCreate(true)} disabled={!activeAccountId}>
          <Plus className="h-4 w-4" />
          Ajan Oluştur
        </Button>
      </div>

      {/* Ajan listesi */}
      {!agents || agents.length === 0 ? (
        <EmptyState
          icon={Bot}
          title="Henüz AI ajanı yok"
          description="Bir AI ajanı oluştur, belgelerle eğit ve DM&apos;leri otomatik yanıtlasın."
          action={{ label: 'Ajan Oluştur', onClick: () => setShowCreate(true) }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {agents.map((a) => (
            <AgentCard key={a.id} agent={a} onSelect={setSelectedId} />
          ))}
        </div>
      )}

      {/* Seçili ajan detayı */}
      {selectedAgent && (
        <div className="mt-6">
          <Card>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-purple-600" />
                <span className="font-semibold text-slate-900">{selectedAgent.name}</span>
              </div>
              <button
                onClick={() => setSelectedId(null)}
                className="text-slate-400 hover:text-slate-600 text-sm"
              >
                Kapat
              </button>
            </div>

            {/* Sekmeler */}
            <div className="mb-4 flex gap-1 rounded-xl bg-slate-100 p-1">
              <button
                onClick={() => setActiveTab('training')}
                className={`flex-1 rounded-lg py-1.5 text-sm font-medium transition-colors ${
                  activeTab === 'training'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                Eğitim
              </button>
              <button
                onClick={() => setActiveTab('simulator')}
                className={`flex-1 rounded-lg py-1.5 text-sm font-medium transition-colors ${
                  activeTab === 'simulator'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                Sohbet
              </button>
            </div>

            {activeTab === 'training' ? (
              <TrainingPanel agentId={selectedAgent.id} />
            ) : (
              <ChatPanel agentId={selectedAgent.id} />
            )}
          </Card>
        </div>
      )}

      {/* Oluşturma modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="mb-4 text-lg font-semibold text-slate-900">Yeni AI Ajanı</h2>
            <Input
              label="Ajan Adı"
              placeholder="örn. Satış Asistanı"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setShowCreate(false)}>
                İptal
              </Button>
              <Button
                loading={create.isPending}
                onClick={() => newName.trim() && create.mutate(newName)}
              >
                Oluştur
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
