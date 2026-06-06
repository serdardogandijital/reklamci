'use client';

import { useState, useRef, useEffect } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Layers,
  Film,
  Calendar,
  Search,
  User,
  ThumbsUp,
  Send,
  Sparkles,
  Plus,
  Image as ImageIcon,
  Link2,
  Mic,
  Images,
  Users,
  ChevronDown,
  Settings,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAppStore } from '@/store/app';
import { Spinner } from '@/components/ui/Spinner';

interface Tool {
  id: string;
  title: string;
  description: string;
  icon: React.ElementType;
  iconColor: string;
  top?: boolean;
  needsInput: boolean;
  placeholder: string;
  endpoint: string;
  buildPayload: (input: string, accountId: string | null) => object;
  render: (data: unknown) => React.ReactNode;
}

const TOOLS: Tool[] = [
  {
    id: 'carousel',
    title: 'Carousel Oluştur',
    description: '5–10 slaytlık hazır carousel: tarzına uygun metinler ve görsel kompozisyon',
    icon: Layers,
    iconColor: 'text-amber-400',
    top: true,
    needsInput: true,
    placeholder: 'Carousel konusu (örn: kahve demleme ipuçları)',
    endpoint: '/virale/carousel',
    buildPayload: (input) => ({ topic: input, slides: 6 }),
    render: (data) => {
      const d = data as { slides?: Array<{ title: string; content: string }> };
      if (!d.slides?.length) return null;
      return (
        <div className="flex gap-3 overflow-x-auto pb-1">
          {d.slides.map((s, i) => (
            <div
              key={i}
              className="min-w-[170px] rounded-xl bg-gradient-to-br from-brand-500 to-purple-600 p-4 text-white shadow-md"
            >
              <div className="mb-1 text-[11px] font-semibold opacity-70">Slayt {i + 1}</div>
              <div className="text-sm font-semibold">{s.title}</div>
              <div className="mt-1 text-xs opacity-80">{s.content}</div>
            </div>
          ))}
        </div>
      );
    },
  },
  {
    id: 'analyze',
    title: 'İçeriği Analiz Et',
    description: 'İçeriğini yapıştır, detaylı analiz ve öneriler al',
    icon: Link2,
    iconColor: 'text-sky-400',
    needsInput: true,
    placeholder: 'İçerik metnini veya bağlantısını yapıştır',
    endpoint: '/virale/analyze',
    buildPayload: (input) => ({ text: input }),
    render: (data) => {
      const d = data as { score?: number; strengths?: string[]; improvements?: string[] };
      return (
        <div className="flex flex-col gap-3">
          {d.score != null && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-white/70">Puan:</span>
              <span className="text-xl font-bold text-brand-300">{d.score}/10</span>
            </div>
          )}
          {d.strengths && (
            <div>
              <p className="mb-1 text-xs font-bold text-emerald-400">Güçlü Yönler</p>
              <ul className="space-y-1">
                {d.strengths.map((s, i) => (
                  <li key={i} className="text-sm text-white/80">✓ {s}</li>
                ))}
              </ul>
            </div>
          )}
          {d.improvements && (
            <div>
              <p className="mb-1 text-xs font-bold text-amber-400">İyileştirmeler</p>
              <ul className="space-y-1">
                {d.improvements.map((s, i) => (
                  <li key={i} className="text-sm text-white/80">→ {s}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      );
    },
  },
  {
    id: 'reels-ideas',
    title: 'Reels Fikirleri',
    description: 'Nişine özel 3–10 hazır fikir: hook, senaryo ve formatlar',
    icon: Film,
    iconColor: 'text-pink-400',
    needsInput: true,
    placeholder: 'Nişin (örn: butik kahve dükkanı)',
    endpoint: '/virale/reels-ideas',
    buildPayload: (input) => ({ niche: input }),
    render: (data) => {
      const d = data as {
        ideas?: Array<string | { title?: string; hook?: string; format?: string }>;
      };
      if (!d.ideas?.length) return null;
      return (
        <ul className="flex flex-col gap-2">
          {d.ideas.map((idea, i) => {
            const obj = typeof idea === 'object' ? idea : null;
            return (
              <li
                key={i}
                className="flex items-start gap-2 rounded-lg bg-white/5 p-3 text-sm text-white/85"
              >
                <span className="mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-pink-500/20 text-xs font-bold text-pink-300">
                  {i + 1}
                </span>
                <span>
                  {obj ? (
                    <>
                      <span className="font-semibold text-white">{obj.title}</span>
                      {obj.hook && (
                        <span className="block text-xs text-white/60">Hook: {obj.hook}</span>
                      )}
                      {obj.format && <span className="block text-xs text-white/50">{obj.format}</span>}
                    </>
                  ) : (
                    String(idea)
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      );
    },
  },
  {
    id: 'content-analysis',
    title: 'İçerik Analizi',
    description: 'Ne işe yarıyor, ne yaramıyor ve neden — en iyi ve zayıf içerik karşılaştırması',
    icon: Search,
    iconColor: 'text-yellow-400',
    needsInput: true,
    placeholder: 'Analiz edilecek içerik / tema',
    endpoint: '/virale/analyze',
    buildPayload: (input) => ({ text: input }),
    render: (data) => {
      const d = data as { score?: number; strengths?: string[]; improvements?: string[] };
      return (
        <div className="text-sm text-white/80">
          {d.score != null && (
            <p className="mb-2 font-semibold text-brand-300">Genel puan: {d.score}/10</p>
          )}
          {d.strengths?.map((s, i) => (
            <p key={`s${i}`}>✓ {s}</p>
          ))}
          {d.improvements?.map((s, i) => (
            <p key={`i${i}`} className="text-amber-300">→ {s}</p>
          ))}
        </div>
      );
    },
  },
  {
    id: 'content-plan',
    title: 'Aylık İçerik Planı',
    description: '30 günlük hazır plan: konular, formatlar, hook ve paylaşım zamanları',
    icon: Calendar,
    iconColor: 'text-emerald-400',
    needsInput: true,
    placeholder: 'Nişin (örn: fitness koçluğu)',
    endpoint: '/virale/content-plan',
    buildPayload: (input) => ({ niche: input, days: 30 }),
    render: (data) => {
      const d = data as { plan?: Array<{ day: number; type: string; topic: string }> };
      if (!d.plan?.length) return null;
      return (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {d.plan.slice(0, 12).map((item) => (
            <div key={item.day} className="rounded-lg bg-white/5 p-3 text-sm">
              <span className="text-xs font-bold text-emerald-400">Gün {item.day}</span>
              <div className="font-medium text-white">{item.topic}</div>
              <div className="text-xs text-white/50">{item.type}</div>
            </div>
          ))}
        </div>
      );
    },
  },
  {
    id: 'profile-optimization',
    title: 'Profil Optimizasyonu',
    description: 'Başlık, bio, öne çıkanlar ve görsellerin denetimi + dönüşüm önerileri',
    icon: User,
    iconColor: 'text-violet-400',
    needsInput: false,
    placeholder: '',
    endpoint: '/virale/profile-optimization',
    buildPayload: (_, accountId) => ({ accountId }),
    render: (data) => {
      const d = data as { suggestions?: string[]; bio?: string };
      return (
        <div className="flex flex-col gap-3">
          {d.bio && (
            <div className="rounded-xl bg-violet-500/10 p-3">
              <p className="mb-1 text-xs font-bold text-violet-300">Önerilen Bio</p>
              <p className="text-sm text-white/85">{d.bio}</p>
            </div>
          )}
          {d.suggestions && (
            <ul className="flex flex-col gap-1.5">
              {d.suggestions.map((s, i) => (
                <li key={i} className="text-sm text-white/80">→ {s}</li>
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
    description: 'Detaylı video dökümü: hook, yapı, görsel, duygu, CTA + geliştirilmiş senaryo',
    icon: ThumbsUp,
    iconColor: 'text-blue-400',
    needsInput: true,
    placeholder: 'Reels senaryonu / metnini yapıştır',
    endpoint: '/virale/reels-feedback',
    buildPayload: (input) => ({ text: input }),
    render: (data) => {
      const d = data as {
        overall?: string;
        hookScore?: number;
        ctaScore?: number;
        suggestions?: string[];
      };
      return (
        <div className="flex flex-col gap-3">
          {d.overall && <p className="text-sm leading-relaxed text-white/85">{d.overall}</p>}
          <div className="grid grid-cols-2 gap-2">
            {d.hookScore != null && (
              <div className="rounded-lg bg-sky-500/10 p-2 text-center">
                <p className="text-xs font-medium text-sky-300">Hook</p>
                <p className="text-lg font-bold text-sky-200">{d.hookScore}/10</p>
              </div>
            )}
            {d.ctaScore != null && (
              <div className="rounded-lg bg-blue-500/10 p-2 text-center">
                <p className="text-xs font-medium text-blue-300">CTA</p>
                <p className="text-lg font-bold text-blue-200">{d.ctaScore}/10</p>
              </div>
            )}
          </div>
          {d.suggestions && (
            <ul className="flex flex-col gap-1">
              {d.suggestions.map((s, i) => (
                <li key={i} className="text-sm text-white/80">• {s}</li>
              ))}
            </ul>
          )}
        </div>
      );
    },
  },
];

interface ThreadItem {
  role: 'user' | 'ai';
  text?: string;
  toolId?: string;
  data?: unknown;
}

export default function ViralePage() {
  const { activeAccountId, accounts, setAccounts, setActiveAccountId } = useAppStore();
  const account = (Array.isArray(accounts) ? accounts : []).find((a) => a.id === activeAccountId);

  // Global header bu rotada gizli; hesapları burada yükle (store'u doldur)
  const { data: accData } = useQuery({
    queryKey: ['instagram-accounts'],
    queryFn: () =>
      api.get('/instagram/accounts').then((r) => {
        const d = r.data;
        return Array.isArray(d) ? d : (d?.accounts ?? d?.data ?? []);
      }),
  });
  useEffect(() => {
    if (Array.isArray(accData)) {
      setAccounts(accData);
      if (accData.length > 0 && !activeAccountId) setActiveAccountId(accData[0].id);
    }
  }, [accData, activeAccountId, setAccounts, setActiveAccountId]);

  const [input, setInput] = useState('');
  const [activeTool, setActiveTool] = useState<Tool>(TOOLS[2]);
  const [thread, setThread] = useState<ThreadItem[]>([]);
  const [gallery, setGallery] = useState<ThreadItem[]>([]);
  const [tab, setTab] = useState<'agent' | 'gallery' | 'followed'>('agent');
  const [toolMenuOpen, setToolMenuOpen] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const run = useMutation({
    mutationFn: (vars: { tool: Tool; text: string }) =>
      api.post(vars.tool.endpoint, vars.tool.buildPayload(vars.text, activeAccountId)),
    onSuccess: (res, vars) => {
      const item: ThreadItem = { role: 'ai', toolId: vars.tool.id, data: res.data };
      setThread((p) => [...p, item]);
      setGallery((g) => [item, ...g]);
    },
    onError: (_e, vars) => {
      setThread((p) => [
        ...p,
        { role: 'ai', toolId: vars.tool.id, text: 'Üzgünüm, üretemedim. Tekrar dene.' },
      ]);
    },
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [thread, run.isPending]);

  function send(tool: Tool, text: string) {
    if (tool.needsInput && !text.trim()) {
      inputRef.current?.focus();
      return;
    }
    setThread((p) => [...p, { role: 'user', text: text.trim() || `${tool.title} çalıştırıldı` }]);
    setInput('');
    run.mutate({ tool, text: text.trim() });
  }

  function onCardClick(tool: Tool) {
    setActiveTool(tool);
    if (!tool.needsInput) send(tool, '');
    else if (input.trim()) send(tool, input);
    else inputRef.current?.focus();
  }

  function pickTool(tool: Tool) {
    setActiveTool(tool);
    setToolMenuOpen(false);
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  function newChat() {
    setThread([]);
    setInput('');
    setTab('agent');
  }

  function startDictation() {
    const w = window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      alert('Tarayıcın sesli girişi desteklemiyor.');
      return;
    }
    const rec = new SR();
    rec.lang = 'tr-TR';
    rec.interimResults = false;
    rec.onresult = (e: any) =>
      setInput((p) => `${p ? p + ' ' : ''}${e.results[0][0].transcript}`.trim());
    rec.start();
  }

  function onImageSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const analyze = TOOLS.find((t) => t.id === 'analyze') ?? activeTool;
    setActiveTool(analyze);
    setInput((prev) => `${prev ? prev + ' ' : ''}[görsel: ${file.name}]`.trim());
    e.target.value = '';
    inputRef.current?.focus();
  }

  const started = thread.length > 0;

  const navItems = [
    { id: 'agent' as const, label: 'AI Agent', icon: Sparkles },
    { id: 'gallery' as const, label: 'Galeri', icon: Images },
    { id: 'followed' as const, label: 'Takip Edilenler', icon: Users },
  ];

  // Tam tuval: layout bu rotada global header + padding'i gizler.
  // ikon rayı (global) + reklamcı paneli üstten başlar, header sadece içeriğin üstünde.
  return (
    <div className="flex h-full overflow-hidden bg-[#0e0e13] text-white">
      {/* ── Sol panel (reklamcı) ── */}
      <aside className="hidden w-60 flex-shrink-0 flex-col border-r border-white/10 bg-[#0b0b10] md:flex">
        <div className="px-5 pb-3 pt-5">
          <span className="text-2xl font-black italic tracking-tight">
            reklamcı<span className="text-brand-400">.ai</span>
          </span>
        </div>
        <div className="px-3">
          <button
            onClick={newChat}
            className="w-full rounded-lg border border-white/10 bg-white/5 py-2 text-sm text-white/70 transition-colors hover:bg-white/10"
          >
            Yeni sohbet
          </button>
        </div>
        <nav className="mt-3 flex flex-col gap-0.5 px-3">
          {navItems.map((it) => (
            <button
              key={it.id}
              onClick={() => setTab(it.id)}
              className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
                tab === it.id
                  ? 'bg-white/10 font-medium text-white'
                  : 'text-white/60 hover:bg-white/5'
              }`}
            >
              <it.icon className={`h-4 w-4 ${tab === it.id ? 'text-brand-300' : ''}`} />
              {it.label}
            </button>
          ))}
        </nav>
        <div className="mt-5 px-5 text-xs font-semibold uppercase tracking-wide text-white/35">
          Sohbetler
        </div>
        <div className="mt-2 px-3">
          <button
            onClick={() => setTab('agent')}
            className="flex w-full items-center gap-2 rounded-lg bg-white/5 px-3 py-2 text-sm text-white/80"
          >
            <Plus className="h-4 w-4 text-white/50" /> {started ? 'Geçerli sohbet' : 'Yeni Sohbet'}
          </button>
        </div>
      </aside>

      {/* ── İçerik sütunu ── */}
      <div className="flex flex-1 flex-col">
        {/* Header (yalnızca içeriğin üstünde) */}
        <header className="flex h-14 flex-shrink-0 items-center justify-between border-b border-white/10 px-6">
          <button className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-purple-600 text-[11px]">
              {account?.username?.[0]?.toUpperCase() ?? 'R'}
            </span>
            @{account?.username ?? 'hesap_yok'}
            <ChevronDown className="h-4 w-4 text-white/40" />
          </button>
          <button className="text-white/40 transition-colors hover:text-white/70">
            <Settings className="h-5 w-5" />
          </button>
        </header>

        {/* Kaydırılabilir içerik */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {tab === 'agent' &&
            (!started ? (
              <div className="mx-auto max-w-4xl">
                <span className="inline-block rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-bold tracking-wide text-white/60">
                  BETA
                </span>
                <h1 className="mt-3 text-3xl font-bold">Neler yapabilir?</h1>
                <p className="mt-2 max-w-2xl text-white/55">
                  Ajan Instagram hesabın hakkında her şeyi bilir: tüm içerik, istatistik, kitle ve
                  trendler. Tıpkı senin profiline özel bilgi tabanı olan bir ChatGPT gibi.
                </p>
                <div className="mt-6 grid grid-cols-1 gap-3 lg:grid-cols-2">
                  {TOOLS.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => onCardClick(t)}
                      className="group flex flex-col rounded-xl border border-white/10 bg-white/[0.03] p-4 text-left transition-all hover:border-white/20 hover:bg-white/[0.06]"
                    >
                      <div className="flex items-center gap-2">
                        <t.icon className={`h-5 w-5 ${t.iconColor}`} />
                        <span className="font-semibold">{t.title}</span>
                        {t.top && (
                          <span className="ml-auto rounded-md bg-fuchsia-500/80 px-1.5 py-0.5 text-[10px] font-bold">
                            TOP
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-sm text-white/50">{t.description}</p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mx-auto flex max-w-3xl flex-col gap-4">
                {thread.map((item, i) =>
                  item.role === 'user' ? (
                    <div key={i} className="flex justify-end">
                      <div className="max-w-[80%] rounded-2xl bg-brand-600 px-4 py-2.5 text-sm">
                        {item.text}
                      </div>
                    </div>
                  ) : (
                    <div key={i} className="flex justify-start">
                      <div className="max-w-[92%] rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                        {item.text ? (
                          <p className="text-sm text-white/85">{item.text}</p>
                        ) : (
                          TOOLS.find((t) => t.id === item.toolId)?.render(item.data)
                        )}
                      </div>
                    </div>
                  ),
                )}
                {run.isPending && (
                  <div className="flex justify-start">
                    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                      <Spinner size="sm" className="text-white" />
                    </div>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>
            ))}

          {tab === 'gallery' &&
            (gallery.length === 0 ? (
              <div className="mx-auto max-w-3xl py-20 text-center text-white/40">
                Henüz içerik üretilmedi. AI Agent sekmesinde bir araç çalıştır.
              </div>
            ) : (
              <div className="mx-auto grid max-w-4xl grid-cols-1 gap-3 md:grid-cols-2">
                {gallery.map((item, i) => {
                  const t = TOOLS.find((x) => x.id === item.toolId);
                  return (
                    <div key={i} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                      {t && (
                        <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-white/50">
                          <t.icon className={`h-4 w-4 ${t.iconColor}`} />
                          {t.title}
                        </div>
                      )}
                      {t?.render(item.data)}
                    </div>
                  );
                })}
              </div>
            ))}

          {tab === 'followed' && (
            <div className="mx-auto max-w-3xl py-20 text-center text-white/40">
              Takip edilen hesaplar burada görünecek.
            </div>
          )}
        </div>

        {/* Alt sohbet kutusu — sadece AI Agent sekmesinde */}
        {tab === 'agent' && (
          <div className="flex-shrink-0 border-t border-white/10 px-6 py-4">
            <div className="relative mx-auto max-w-3xl rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
              {toolMenuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setToolMenuOpen(false)} />
                  <div className="absolute bottom-[64px] left-3 z-20 w-72 overflow-hidden rounded-xl border border-white/10 bg-[#16161d] shadow-2xl">
                    <div className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-white/40">
                      Araç seç
                    </div>
                    {TOOLS.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => pickTool(t)}
                        className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors hover:bg-white/5 ${
                          t.id === activeTool.id ? 'bg-white/5 text-white' : 'text-white/70'
                        }`}
                      >
                        <t.icon className={`h-4 w-4 ${t.iconColor}`} />
                        {t.title}
                        {t.id === activeTool.id && (
                          <span className="ml-auto text-xs text-brand-300">●</span>
                        )}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={onImageSelected} />
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    send(activeTool, input);
                  }
                }}
                placeholder={activeTool.needsInput ? activeTool.placeholder : 'Ne bilmek istersin?'}
                className="max-h-32 w-full resize-none bg-transparent text-sm text-white placeholder:text-white/35 outline-none"
              />
              <div className="mt-2 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-white/40">
                  <button
                    title="Araç seç"
                    onClick={() => setToolMenuOpen((o) => !o)}
                    className={`rounded-lg p-1.5 transition-colors hover:bg-white/10 hover:text-white/70 ${
                      toolMenuOpen ? 'bg-white/10 text-brand-300' : ''
                    }`}
                  >
                    <Sparkles className="h-4 w-4" />
                  </button>
                  <button
                    title="Yeni sohbet"
                    onClick={newChat}
                    className="rounded-lg p-1.5 transition-colors hover:bg-white/10 hover:text-white/70"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                  <button
                    title="Görsel yükle"
                    onClick={() => fileRef.current?.click()}
                    className="rounded-lg p-1.5 transition-colors hover:bg-white/10 hover:text-white/70"
                  >
                    <ImageIcon className="h-4 w-4" />
                  </button>
                  <button
                    title="Bağlantı analizi"
                    onClick={() => {
                      const analyze = TOOLS.find((t) => t.id === 'analyze');
                      if (analyze) pickTool(analyze);
                    }}
                    className="rounded-lg p-1.5 transition-colors hover:bg-white/10 hover:text-white/70"
                  >
                    <Link2 className="h-4 w-4" />
                  </button>
                  <span className="ml-1 hidden text-xs text-white/40 sm:inline">
                    Araç: <span className="text-white/70">{activeTool.title}</span>
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    title="Sesli giriş"
                    onClick={startDictation}
                    className="rounded-lg p-1.5 text-white/40 transition-colors hover:bg-white/10 hover:text-white/70"
                  >
                    <Mic className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => send(activeTool, input)}
                    disabled={run.isPending || (activeTool.needsInput && !input.trim())}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-white transition-colors hover:bg-brand-700 disabled:opacity-40"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
