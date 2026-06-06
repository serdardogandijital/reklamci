'use client';

import { useState, useRef, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  Layers,
  Film,
  Calendar,
  Search,
  User,
  ThumbsUp,
  Send,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAppStore } from '@/store/app';
import { Spinner } from '@/components/ui/Spinner';

interface ViraleCard {
  id: string;
  title: string;
  description: string;
  icon: React.ElementType;
  color: string;
  endpoint: string;
  buildPayload: (input: string, accountId: string | null) => object;
  renderResult: (data: unknown) => JSX.Element | null;
}

const cards: ViraleCard[] = [
  {
    id: 'carousel',
    title: 'Carousel Oluştur',
    description: 'Konuya göre profesyonel carousel slaytları',
    icon: Layers,
    color: 'from-brand-500 to-purple-600',
    endpoint: '/virale/carousel',
    buildPayload: (input) => ({ topic: input, slides: 6 }),
    renderResult: (data) => {
      const d = data as { slides?: Array<{ title: string; content: string }> };
      return (
        <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
          {d.slides?.map((s, i) => (
            <div
              key={i}
              className="min-w-[160px] rounded-xl bg-gradient-to-br from-brand-500 to-purple-600 p-4 text-white shadow-md"
            >
              <div className="mb-1 text-xs font-semibold opacity-70">Slayt {i + 1}</div>
              <div className="font-semibold text-sm">{s.title}</div>
              <div className="mt-1 text-xs opacity-80">{s.content}</div>
            </div>
          ))}
        </div>
      );
    },
  },
  {
    id: 'reels-ideas',
    title: 'Reels Fikirleri',
    description: 'Nişine özel viral reels içerik fikirleri',
    icon: Film,
    color: 'from-pink-500 to-rose-600',
    endpoint: '/virale/reels-ideas',
    buildPayload: (input) => ({ niche: input }),
    renderResult: (data) => {
      const d = data as { ideas?: string[] };
      return (
        <ul className="mt-4 flex flex-col gap-2">
          {d.ideas?.map((idea, i) => (
            <li key={i} className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-sm">
              <span className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-pink-100 text-xs font-bold text-pink-600">
                {i + 1}
              </span>
              {idea}
            </li>
          ))}
        </ul>
      );
    },
  },
  {
    id: 'content-plan',
    title: 'Aylık İçerik Planı',
    description: '30 günlük içerik takvimi oluştur',
    icon: Calendar,
    color: 'from-green-500 to-teal-600',
    endpoint: '/virale/content-plan',
    buildPayload: (input) => ({ niche: input, days: 30 }),
    renderResult: (data) => {
      const d = data as { plan?: Array<{ day: number; type: string; topic: string }> };
      return (
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {d.plan?.slice(0, 10).map((item) => (
            <div key={item.day} className="rounded-lg bg-slate-50 p-3 text-sm">
              <span className="text-xs font-bold text-green-600">Gün {item.day}</span>
              <div className="font-medium text-slate-800">{item.topic}</div>
              <div className="text-xs text-slate-500">{item.type}</div>
            </div>
          ))}
        </div>
      );
    },
  },
  {
    id: 'analyze',
    title: 'İçerik Analizi',
    description: 'İçeriğini analiz et ve öneriler al',
    icon: Search,
    color: 'from-amber-500 to-orange-600',
    endpoint: '/virale/analyze',
    buildPayload: (input) => ({ text: input }),
    renderResult: (data) => {
      const d = data as {
        score?: number;
        strengths?: string[];
        improvements?: string[];
      };
      return (
        <div className="mt-4 flex flex-col gap-3">
          {d.score != null && (
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-slate-700">Puan:</span>
              <span className="text-xl font-bold text-brand-600">{d.score}/10</span>
            </div>
          )}
          {d.strengths && (
            <div>
              <p className="text-xs font-bold text-green-600 mb-1">Güçlü Yönler</p>
              <ul className="space-y-1">
                {d.strengths.map((s, i) => (
                  <li key={i} className="text-sm text-slate-700">✓ {s}</li>
                ))}
              </ul>
            </div>
          )}
          {d.improvements && (
            <div>
              <p className="text-xs font-bold text-amber-600 mb-1">İyileştirme Önerileri</p>
              <ul className="space-y-1">
                {d.improvements.map((s, i) => (
                  <li key={i} className="text-sm text-slate-700">→ {s}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      );
    },
  },
  {
    id: 'profile-optimization',
    title: 'Profil Optimizasyonu',
    description: 'Instagram profilini optimize et',
    icon: User,
    color: 'from-violet-500 to-indigo-600',
    endpoint: '/virale/profile-optimization',
    buildPayload: (_, accountId) => ({ accountId }),
    renderResult: (data) => {
      const d = data as { suggestions?: string[]; bio?: string };
      return (
        <div className="mt-4 flex flex-col gap-3">
          {d.bio && (
            <div className="rounded-xl bg-violet-50 p-3">
              <p className="text-xs font-bold text-violet-600 mb-1">Önerilen Bio</p>
              <p className="text-sm text-slate-800">{d.bio}</p>
            </div>
          )}
          {d.suggestions && (
            <ul className="flex flex-col gap-1.5">
              {d.suggestions.map((s, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                  <ArrowRight className="h-4 w-4 text-violet-500 flex-shrink-0 mt-0.5" />
                  {s}
                </li>
              ))}
            </ul>
          )}
        </div>
      );
    },
  },
  {
    id: 'reels-feedback',
    title: 'Reels Geri Bildirimi',
    description: 'Reels senaryonu değerlendir',
    icon: ThumbsUp,
    color: 'from-sky-500 to-blue-600',
    endpoint: '/virale/reels-feedback',
    buildPayload: (input) => ({ text: input }),
    renderResult: (data) => {
      const d = data as {
        overall?: string;
        hookScore?: number;
        ctaScore?: number;
        suggestions?: string[];
      };
      return (
        <div className="mt-4 flex flex-col gap-3">
          {d.overall && (
            <p className="text-sm text-slate-800 leading-relaxed">{d.overall}</p>
          )}
          <div className="grid grid-cols-2 gap-2">
            {d.hookScore != null && (
              <div className="rounded-lg bg-sky-50 p-2 text-center">
                <p className="text-xs text-sky-600 font-medium">Hook Puanı</p>
                <p className="text-xl font-bold text-sky-700">{d.hookScore}/10</p>
              </div>
            )}
            {d.ctaScore != null && (
              <div className="rounded-lg bg-blue-50 p-2 text-center">
                <p className="text-xs text-blue-600 font-medium">CTA Puanı</p>
                <p className="text-xl font-bold text-blue-700">{d.ctaScore}/10</p>
              </div>
            )}
          </div>
          {d.suggestions && (
            <ul className="flex flex-col gap-1.5">
              {d.suggestions.map((s, i) => (
                <li key={i} className="text-sm text-slate-700">• {s}</li>
              ))}
            </ul>
          )}
        </div>
      );
    },
  },
];

function ViraleCardItem({
  card,
  accountId,
}: {
  card: ViraleCard;
  accountId: string | null;
}) {
  const [input, setInput] = useState('');
  const [result, setResult] = useState<unknown>(null);

  const run = useMutation({
    mutationFn: () => api.post(card.endpoint, card.buildPayload(input, accountId)),
    onSuccess: (res) => setResult(res.data),
  });

  const needsInput = card.id !== 'profile-optimization';

  return (
    <div className="rounded-2xl border border-white/10 bg-white/10 backdrop-blur-sm p-5 hover:bg-white/20 transition-all">
      <div className="flex items-start gap-3">
        <div
          className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${card.color} shadow-md`}
        >
          <card.icon className="h-5 w-5 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-white">{card.title}</h3>
          <p className="mt-0.5 text-xs text-white/60">{card.description}</p>
        </div>
      </div>

      {needsInput && (
        <input
          className="mt-3 w-full rounded-lg bg-white/10 border border-white/20 px-3 py-2 text-sm text-white placeholder:text-white/40 outline-none focus:border-white/40"
          placeholder={
            card.id === 'analyze' || card.id === 'reels-feedback'
              ? 'İçeriğini yapıştır...'
              : 'Konunu veya nişini yaz...'
          }
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
      )}

      <button
        onClick={() => run.mutate()}
        disabled={run.isPending || (needsInput && !input.trim())}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-white/20 px-4 py-2 text-sm font-medium text-white hover:bg-white/30 transition-colors disabled:opacity-50"
      >
        {run.isPending ? <Spinner size="sm" className="text-white" /> : <Sparkles className="h-4 w-4" />}
        Üret
      </button>

      {result != null && card.renderResult(result)}
    </div>
  );
}

export default function ViralePage() {
  const { activeAccountId } = useAppStore();
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<Array<{ role: 'user' | 'ai'; text: string }>>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  const chat = useMutation({
    mutationFn: (text: string) =>
      api.post<{ ideas?: string[]; content?: string }>('/virale/reels-ideas', { niche: text }),
    onSuccess: (res) => {
      const text =
        Array.isArray(res.data.ideas)
          ? res.data.ideas.join('\n')
          : (res.data.content ?? 'İşte fikirler!');
      setChatMessages((prev) => [...prev, { role: 'ai', text }]);
    },
  });

  function handleChatSend() {
    if (!chatInput.trim()) return;
    const text = chatInput.trim();
    setChatMessages((prev) => [...prev, { role: 'user', text }]);
    setChatInput('');
    chat.mutate(text);
  }

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  return (
    <div className="min-h-full rounded-2xl bg-gradient-to-br from-slate-900 via-purple-950 to-slate-900 p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Virale</h1>
        <p className="mt-1 text-sm text-white/60">AI ile viral içerik üret</p>
      </div>

      {/* Araç kartları */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <ViraleCardItem key={card.id} card={card} accountId={activeAccountId} />
        ))}
      </div>

      {/* Chat input */}
      <div className="mt-8">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <p className="mb-3 text-sm font-medium text-white/70">
            Ne bilmek istersin?
          </p>

          {chatMessages.length > 0 && (
            <div className="mb-3 max-h-[200px] overflow-y-auto">
              {chatMessages.map((m, i) => (
                <div
                  key={i}
                  className={`mb-2 flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[80%] rounded-xl px-3 py-2 text-sm ${
                      m.role === 'user'
                        ? 'bg-brand-600 text-white'
                        : 'bg-white/15 text-white/90'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
              {chat.isPending && (
                <div className="flex justify-start mb-2">
                  <div className="rounded-xl bg-white/15 px-3 py-2">
                    <Spinner size="sm" className="text-white" />
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          )}

          <div className="flex gap-2">
            <input
              className="flex-1 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm text-white placeholder:text-white/40 outline-none focus:border-white/40"
              placeholder="Viral içerik fikirleri için sor..."
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleChatSend()}
            />
            <button
              onClick={handleChatSend}
              disabled={!chatInput.trim() || chat.isPending}
              className="flex items-center justify-center rounded-xl bg-brand-600 p-2.5 text-white hover:bg-brand-700 transition-colors disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
