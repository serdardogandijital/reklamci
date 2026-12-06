'use client';

import { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageSquare, Send, Bot, User, ToggleLeft, ToggleRight, Search, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api';
import type { Conversation, Message } from '@/lib/types';
import { useAppStore } from '@/store/app';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageLoader, Spinner } from '@/components/ui/Spinner';
import { cn } from '@/lib/cn';

const statusColor: Record<string, 'default' | 'success' | 'warning' | 'danger'> = {
  OPEN: 'success',
  PENDING: 'warning',
  RESOLVED: 'default',
  NEEDS_HUMAN: 'danger',
};

const statusLabel: Record<string, string> = {
  OPEN: 'Açık',
  PENDING: 'Bekliyor',
  RESOLVED: 'Çözüldü',
  NEEDS_HUMAN: 'İnsan Gerekli',
};

function ConversationItem({
  conv,
  isActive,
  onClick,
}: {
  conv: Conversation;
  isActive: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full flex items-start gap-3 px-3 py-3 text-left hover:bg-slate-50 transition-colors',
        isActive && 'bg-brand-50 border-r-2 border-brand-600',
      )}
    >
      {/* Avatar */}
      <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-purple-500 text-sm font-semibold text-white">
        {conv.contact.username.charAt(0).toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between">
          <span className="truncate text-sm font-medium text-slate-900">
            @{conv.contact.username}
          </span>
          <span className="text-xs text-slate-400">
            {new Date(conv.lastMessageAt ?? conv.updatedAt).toLocaleDateString('tr-TR')}
          </span>
        </div>
        {conv.lastMessage && (
          <p className="mt-0.5 truncate text-xs text-slate-500">
            {conv.lastMessage.text}
          </p>
        )}
        <div className="mt-1 flex items-center gap-1.5">
          <Badge variant={statusColor[conv.status] ?? 'default'}>
            {statusLabel[conv.status] ?? conv.status}
          </Badge>
          {conv.unreadCount > 0 && (
            <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
              {conv.unreadCount}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

function MessageBubble({ message }: { message: Message }) {
  const isOutbound = message.direction === 'OUTBOUND';
  return (
    <div className={cn('flex', isOutbound ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[70%] rounded-2xl px-4 py-2.5 text-sm shadow-sm',
          isOutbound ? 'bg-brand-600 text-white' : 'bg-white text-slate-800',
        )}
      >
        {!isOutbound && message.senderType === 'AI_AGENT' && (
          <div className="mb-1 flex items-center gap-1 text-xs font-medium text-brand-600">
            <Bot className="h-3 w-3" />
            AI Ajan
          </div>
        )}
        {isOutbound && message.senderType === 'HUMAN_OPERATOR' && (
          <div className="mb-1 flex items-center gap-1 text-xs font-medium text-white/70">
            <User className="h-3 w-3" />
            Sen
          </div>
        )}
        {message.text}
        <div
          className={cn(
            'mt-1 text-right text-[10px]',
            isOutbound ? 'text-white/60' : 'text-slate-400',
          )}
        >
          {new Date(message.createdAt).toLocaleTimeString('tr-TR', {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </div>
      </div>
    </div>
  );
}

export default function InboxPage() {
  const { activeAccountId } = useAppStore();
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [search, setSearch] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data: conversations, isLoading } = useQuery<Conversation[]>({
    queryKey: ['conversations', activeAccountId],
    queryFn: () =>
      api
        .get('/inbox/conversations', { params: { accountId: activeAccountId } })
        .then((r) => r.data),
    enabled: !!activeAccountId,
    refetchInterval: 5000,
  });

  const { data: messages } = useQuery<Message[]>({
    queryKey: ['messages', selectedId],
    queryFn: () =>
      api.get(`/inbox/conversations/${selectedId}/messages`, { params: { accountId: activeAccountId } }).then((r) => r.data),
    enabled: !!selectedId,
    refetchInterval: 3000,
  });

  const reply = useMutation({
    mutationFn: (text: string) =>
      api.post(`/inbox/conversations/${selectedId}/reply`, { text }, { params: { accountId: activeAccountId } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['messages', selectedId] });
      qc.invalidateQueries({ queryKey: ['conversations', activeAccountId] });
      setReplyText('');
    },
  });

  const toggleAI = useMutation({
    mutationFn: ({
      id,
      aiEnabled,
    }: {
      id: string;
      aiEnabled: boolean;
    }) => api.patch(`/inbox/conversations/${id}`, { aiEnabled }, { params: { accountId: activeAccountId } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['conversations', activeAccountId] }),
  });

  const sync = useMutation({
    mutationFn: () =>
      api.post('/inbox/sync', {}, { params: { accountId: activeAccountId }, timeout: 120_000 }).then((r) => r.data as { conversations: number; messages: number }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['conversations', activeAccountId] }),
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const filtered = conversations?.filter((c) =>
    (c.contact.username ?? '').toLowerCase().includes(search.toLowerCase()),
  );

  const selectedConv = conversations?.find((c) => c.id === selectedId);

  if (isLoading) return <PageLoader />;

  return (
    <div className="-m-6 flex h-[calc(100vh-3.5rem)] overflow-hidden">
      {/* Sol panel: Konuşma listesi */}
      <div className="flex w-80 flex-shrink-0 flex-col border-r border-slate-100 bg-white">
        {/* Başlık */}
        <div className="border-b border-slate-100 p-4">
          <div className="flex items-center gap-2">
            <h1 className="flex-1 font-semibold text-slate-900">Inbox</h1>
            <button
              type="button"
              onClick={() => sync.mutate()}
              disabled={sync.isPending || !activeAccountId}
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {sync.isPending ? <Spinner size="sm" /> : <RefreshCw className="h-3.5 w-3.5" />} Instagram'dan çek
            </button>
          </div>
          {sync.isSuccess && (
            <p className="mt-1 text-xs text-green-700">{sync.data.conversations} konuşma güncellendi, {sync.data.messages} yeni mesaj.</p>
          )}
          {sync.isError && <p role="alert" className="mt-1 text-xs text-red-700">{(sync.error as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Çekilemedi'}</p>}
          <div className="mt-2 flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              className="flex-1 text-sm outline-none placeholder:text-slate-400"
              placeholder="Ara..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Liste */}
        <div className="flex-1 overflow-y-auto">
          {!filtered || filtered.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title="Konuşma yok"
              description="Gelen mesajlar burada görünecek"
            />
          ) : (
            filtered.map((conv) => (
              <ConversationItem
                key={conv.id}
                conv={conv}
                isActive={conv.id === selectedId}
                onClick={() => setSelectedId(conv.id)}
              />
            ))
          )}
        </div>
      </div>

      {/* Sağ panel: Mesaj alanı */}
      <div className="flex flex-1 flex-col bg-slate-50">
        {!selectedId || !selectedConv ? (
          <div className="flex h-full items-center justify-center">
            <div className="text-center">
              <MessageSquare className="mx-auto h-10 w-10 text-slate-300" />
              <p className="mt-2 text-sm text-slate-400">Bir konuşma seç</p>
            </div>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 bg-white px-5 py-3.5">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-purple-500 text-sm font-semibold text-white">
                  {selectedConv.contact.username.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="font-medium text-slate-900">
                    @{selectedConv.contact.username}
                  </p>
                  <Badge variant={statusColor[selectedConv.status] ?? 'default'}>
                    {statusLabel[selectedConv.status] ?? selectedConv.status}
                  </Badge>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">AI Ajan</span>
                <button
                  onClick={() =>
                    toggleAI.mutate({
                      id: selectedConv.id,
                      aiEnabled: !selectedConv.aiEnabled,
                    })
                  }
                  className="text-slate-400 hover:text-brand-600 transition-colors"
                >
                  {selectedConv.aiEnabled ? (
                    <ToggleRight className="h-6 w-6 text-green-500" />
                  ) : (
                    <ToggleLeft className="h-6 w-6" />
                  )}
                </button>
              </div>
            </div>

            {/* Mesajlar */}
            <div className="flex-1 overflow-y-auto p-5">
              <div className="flex flex-col gap-3">
                {messages?.map((m) => <MessageBubble key={m.id} message={m} />)}
                <div ref={bottomRef} />
              </div>
            </div>

            {/* Yanıt kutusu */}
            <div className="border-t border-slate-100 bg-white p-3">
              <div className="flex items-center gap-2">
                <input
                  className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
                  placeholder="Mesaj yaz..."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={(e) =>
                    e.key === 'Enter' && !e.shiftKey && handleReply()
                  }
                />
                <button
                  onClick={handleReply}
                  disabled={!replyText.trim() || reply.isPending}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white hover:bg-brand-700 transition-colors disabled:opacity-50"
                >
                  {reply.isPending ? (
                    <Spinner size="sm" className="text-white" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );

  function handleReply() {
    if (!replyText.trim()) return;
    reply.mutate(replyText);
  }
}
