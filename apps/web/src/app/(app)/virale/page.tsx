'use client';

import { useState, useRef, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
  ChevronLeft,
  ChevronRight,
  Download,
  Copy,
  Check,
  Film as FilmIcon,
  Trash2,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { api } from '@/lib/api';
import { useAppStore } from '@/store/app';
import { Spinner } from '@/components/ui/Spinner';

// ─── Carousel: gerçek Instagram slaytı tasarımı + PNG export ───
interface CarouselSlide {
  slideNumber?: number;
  type?: 'cover' | 'content' | 'cta';
  headline?: string;
  body?: string;
  cta?: string | null;
  // geriye dönük uyumluluk
  title?: string;
  content?: string;
}
interface CarouselData {
  topic?: string;
  theme?: { bg?: string; bg2?: string; text?: string; accent?: string };
  slides?: CarouselSlide[];
  caption?: string;
  hashtags?: string[];
}

function CarouselResult({ data }: { data: CarouselData }) {
  const slides = data.slides ?? [];
  const [idx, setIdx] = useState(0);
  const slideRef = useRef<HTMLDivElement>(null);
  if (!slides.length) return null;

  const theme = {
    bg: data.theme?.bg ?? '#4f46e5',
    bg2: data.theme?.bg2 ?? '#7c3aed',
    text: data.theme?.text ?? '#ffffff',
    accent: data.theme?.accent ?? '#fbbf24',
  };
  const s = slides[idx];
  const headline = s.headline ?? s.title ?? '';
  const body = s.body ?? s.content ?? '';
  const type = s.type ?? (idx === 0 ? 'cover' : idx === slides.length - 1 ? 'cta' : 'content');

  async function download(all = false) {
    const node = slideRef.current;
    if (!node) return;
    const targets = all ? slides.map((_, i) => i) : [idx];
    const cur = idx;
    for (const i of targets) {
      if (all) {
        setIdx(i);
        await new Promise((r) => setTimeout(r, 250));
      }
      const dataUrl = await toPng(node, { pixelRatio: 2, cacheBust: true });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${(data.topic ?? 'carousel').slice(0, 20)}-slayt-${i + 1}.png`;
      a.click();
      await new Promise((r) => setTimeout(r, 150));
    }
    if (all) setIdx(cur);
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Slayt (1:1 Instagram) */}
      <div className="flex justify-center">
        <div
          ref={slideRef}
          className="relative flex aspect-square w-[300px] flex-col justify-between overflow-hidden rounded-2xl p-6 shadow-xl"
          style={{
            background: `linear-gradient(135deg, ${theme.bg}, ${theme.bg2})`,
            color: theme.text,
          }}
        >
          <div className="flex items-center justify-between text-xs opacity-80">
            <span className="font-semibold">{data.topic ?? 'reklamcı.ai'}</span>
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-bold"
              style={{ background: theme.accent, color: '#1a1a1a' }}
            >
              {idx + 1}/{slides.length}
            </span>
          </div>

          <div className="flex flex-1 flex-col justify-center py-3">
            {type === 'cta' && (
              <div className="mb-2 h-1 w-10 rounded-full" style={{ background: theme.accent }} />
            )}
            <h3
              className={`font-black leading-tight ${type === 'cover' ? 'text-2xl' : 'text-xl'}`}
              style={type === 'cover' ? { color: theme.accent } : undefined}
            >
              {headline}
            </h3>
            {body && <p className="mt-2 text-sm leading-snug opacity-90">{body}</p>}
            {s.cta && (
              <div
                className="mt-4 inline-block self-start rounded-full px-4 py-2 text-sm font-bold"
                style={{ background: theme.accent, color: '#1a1a1a' }}
              >
                {s.cta} →
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-[10px] opacity-70">
            <span>@{data.topic ? 'reklamci.ai' : 'reklamci.ai'}</span>
            {type !== 'cta' && <span>kaydır →</span>}
          </div>
        </div>
      </div>

      {/* Gezinme */}
      <div className="flex items-center justify-center gap-3">
        <button
          onClick={() => setIdx((i) => Math.max(0, i - 1))}
          disabled={idx === 0}
          className="rounded-full bg-white/10 p-1.5 transition-colors hover:bg-white/20 disabled:opacity-30"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="flex gap-1.5">
          {slides.map((_, i) => (
            <button
              key={i}
              onClick={() => setIdx(i)}
              className={`h-1.5 rounded-full transition-all ${
                i === idx ? 'w-5 bg-white' : 'w-1.5 bg-white/30'
              }`}
            />
          ))}
        </div>
        <button
          onClick={() => setIdx((i) => Math.min(slides.length - 1, i + 1))}
          disabled={idx === slides.length - 1}
          className="rounded-full bg-white/10 p-1.5 transition-colors hover:bg-white/20 disabled:opacity-30"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* İndir + caption */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          onClick={() => download(false)}
          className="flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium transition-colors hover:bg-white/20"
        >
          <Download className="h-3.5 w-3.5" /> Bu slaytı indir
        </button>
        <button
          onClick={() => download(true)}
          className="flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-medium transition-colors hover:bg-brand-700"
        >
          <Download className="h-3.5 w-3.5" /> Tümünü indir (PNG)
        </button>
      </div>

      {data.caption && (
        <div className="rounded-lg bg-white/5 p-3 text-xs text-white/70">
          <span className="font-semibold text-white/85">Açıklama: </span>
          {data.caption}
          {data.hashtags?.length ? (
            <div className="mt-1 text-brand-300">{data.hashtags.join(' ')}</div>
          ) : null}
        </div>
      )}
    </div>
  );
}

// ─── Kopyala butonu ───
function CopyBtn({ text, label = 'Kopyala' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          /* yoksay */
        }
      }}
      className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-[11px] font-medium text-white/70 transition-colors hover:bg-white/20"
    >
      {done ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
      {done ? 'Kopyalandı' : label}
    </button>
  );
}

// ─── Reels fikirleri: açılır kartlar ───
interface ReelsIdea {
  title?: string;
  hook?: string;
  format?: string;
  script?: string;
  caption?: string;
  hashtags?: string[];
}
interface ReelsData {
  niche?: string;
  ideas?: Array<string | ReelsIdea>;
  viralTips?: string[];
}

function ReelsIdeasResult({ data }: { data: ReelsData }) {
  const ideas = data.ideas ?? [];
  const [open, setOpen] = useState<number | null>(0);
  if (!ideas.length) return null;
  return (
    <div className="flex flex-col gap-2">
      {ideas.map((raw, i) => {
        const idea: ReelsIdea = typeof raw === 'object' ? raw : { title: String(raw) };
        const isOpen = open === i;
        return (
          <div key={i} className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]">
            <button
              onClick={() => setOpen(isOpen ? null : i)}
              className="flex w-full items-center gap-3 p-3 text-left transition-colors hover:bg-white/[0.06]"
            >
              <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-pink-500/20 text-xs font-bold text-pink-300">
                {i + 1}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block truncate text-sm font-semibold text-white">{idea.title}</span>
                {idea.hook && (
                  <span className="block truncate text-xs text-white/55">🎬 {idea.hook}</span>
                )}
              </span>
              <ChevronDown
                className={`h-4 w-4 flex-shrink-0 text-white/40 transition-transform ${isOpen ? 'rotate-180' : ''}`}
              />
            </button>
            {isOpen && (
              <div className="space-y-3 border-t border-white/10 px-3 pb-3 pt-3 text-sm">
                {idea.format && (
                  <div className="flex items-center gap-2 text-xs">
                    <FilmIcon className="h-3.5 w-3.5 text-pink-300" />
                    <span className="rounded-md bg-white/10 px-2 py-0.5 text-white/70">{idea.format}</span>
                  </div>
                )}
                {idea.script && (
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-xs font-semibold text-white/60">Senaryo</span>
                      <CopyBtn text={idea.script} />
                    </div>
                    <pre className="whitespace-pre-wrap rounded-lg bg-black/30 p-3 text-xs leading-relaxed text-white/80">
                      {idea.script}
                    </pre>
                  </div>
                )}
                {idea.caption && (
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-xs font-semibold text-white/60">Açıklama</span>
                      <CopyBtn text={`${idea.caption}\n\n${(idea.hashtags ?? []).join(' ')}`} />
                    </div>
                    <p className="rounded-lg bg-white/5 p-3 text-xs leading-relaxed text-white/80">
                      {idea.caption}
                    </p>
                  </div>
                )}
                {idea.hashtags?.length ? (
                  <div className="flex flex-wrap gap-1">
                    {idea.hashtags.map((h, k) => (
                      <span key={k} className="rounded-md bg-brand-500/15 px-2 py-0.5 text-[11px] text-brand-300">
                        {h}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── İçerik analizi sonucu (gerçek backend şekli) ───
interface AnalyzeData {
  overallScore?: number;
  virality?: { score?: number; comment?: string };
  engagement?: { score?: number; comment?: string };
  readability?: { score?: number; comment?: string };
  recommendations?: string[];
  topHashtags?: string[];
  analyzedText?: string;
}

function ScoreBar({ label, value, color }: { label: string; value?: number; color: string }) {
  if (value == null) return null;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="text-white/60">{label}</span>
        <span className="font-bold text-white/80">{value}/100</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
      </div>
    </div>
  );
}

function AnalyzeResult({ data }: { data: AnalyzeData }) {
  const hasAny =
    data.overallScore != null ||
    data.virality ||
    data.recommendations?.length ||
    data.topHashtags?.length;
  if (!hasAny) return null;
  return (
    <div className="flex flex-col gap-4">
      {data.overallScore != null && (
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full bg-brand-500/15 text-xl font-extrabold text-brand-300">
            {data.overallScore}
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Genel Puan</p>
            <p className="text-xs text-white/50">100 üzerinden</p>
          </div>
        </div>
      )}
      <div className="flex flex-col gap-2.5">
        <ScoreBar label="Virallik" value={data.virality?.score} color="bg-pink-400" />
        <ScoreBar label="Etkileşim" value={data.engagement?.score} color="bg-emerald-400" />
        <ScoreBar label="Okunabilirlik" value={data.readability?.score} color="bg-sky-400" />
      </div>
      {(data.virality?.comment || data.engagement?.comment || data.readability?.comment) && (
        <ul className="flex flex-col gap-1 text-xs text-white/65">
          {data.virality?.comment && <li>🔥 {data.virality.comment}</li>}
          {data.engagement?.comment && <li>💬 {data.engagement.comment}</li>}
          {data.readability?.comment && <li>📖 {data.readability.comment}</li>}
        </ul>
      )}
      {data.recommendations?.length ? (
        <div>
          <p className="mb-1.5 text-xs font-bold text-amber-400">Öneriler</p>
          <ul className="space-y-1">
            {data.recommendations.map((s, i) => (
              <li key={i} className="text-sm text-white/80">→ {s}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {data.topHashtags?.length ? (
        <div className="flex flex-wrap gap-1">
          {data.topHashtags.map((h, i) => (
            <span key={i} className="rounded-md bg-brand-500/15 px-2 py-0.5 text-[11px] text-brand-300">
              {h}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

// ─── Profil optimizasyonu sonucu (gerçek backend şekli) ───
interface ProfileOptData {
  username?: string;
  currentScore?: number;
  improvements?: Array<{ field?: string; suggestion?: string; priority?: string }>;
  estimatedGrowth?: string;
  profile?: {
    username?: string;
    fullName?: string | null;
    followers?: number | null;
    following?: number | null;
    posts?: number | null;
    bio?: string | null;
    source?: string;
  };
}

function fmtNum(n?: number | null): string {
  if (n == null) return '—';
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(n % 1_000 === 0 ? 0 : 1) + 'K';
  return String(n);
}

function priorityColor(p?: string) {
  const v = (p ?? '').toLowerCase();
  if (v.startsWith('y')) return 'bg-red-500/15 text-red-300'; // yüksek
  if (v.startsWith('o')) return 'bg-amber-500/15 text-amber-300'; // orta
  return 'bg-white/10 text-white/60'; // düşük
}

function ProfileOptResult({ data }: { data: ProfileOptData }) {
  if (data.currentScore == null && !data.improvements?.length && !data.profile) return null;
  return (
    <div className="flex flex-col gap-4">
      {data.profile && (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
          <p className="text-sm font-semibold text-white">
            {data.profile.fullName || `@${data.profile.username}`}
            <span className="ml-1 text-xs font-normal text-white/40">@{data.profile.username}</span>
          </p>
          <div className="mt-2 flex gap-4 text-center text-xs">
            <div>
              <div className="text-base font-bold text-white">{fmtNum(data.profile.followers)}</div>
              <div className="text-white/40">Takipçi</div>
            </div>
            <div>
              <div className="text-base font-bold text-white">{fmtNum(data.profile.following)}</div>
              <div className="text-white/40">Takip</div>
            </div>
            <div>
              <div className="text-base font-bold text-white">{fmtNum(data.profile.posts)}</div>
              <div className="text-white/40">Gönderi</div>
            </div>
          </div>
          {data.profile.bio && <p className="mt-2 text-xs text-white/60">{data.profile.bio}</p>}
          <p className="mt-1 text-[10px] text-white/30">
            {data.profile.source === 'apify' ? 'Apify · tam veri' : 'Canlı scrape · gerçek metrikler'}
          </p>
        </div>
      )}
      {data.currentScore != null && (
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full bg-violet-500/15 text-xl font-extrabold text-violet-300">
            {data.currentScore}
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Mevcut Profil Puanı</p>
            {data.estimatedGrowth && <p className="text-xs text-emerald-300">{data.estimatedGrowth}</p>}
          </div>
        </div>
      )}
      {data.improvements?.length ? (
        <ul className="flex flex-col gap-2">
          {data.improvements.map((imp, i) => (
            <li key={i} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-white">{imp.field}</span>
                {imp.priority && (
                  <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${priorityColor(imp.priority)}`}>
                    {imp.priority}
                  </span>
                )}
              </div>
              <p className="text-sm text-white/75">{imp.suggestion}</p>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

// ─── Reels geri bildirimi sonucu (gerçek backend şekli) ───
interface ReelsFeedbackPart {
  score?: number;
  feedback?: string;
  suggestion?: string;
}
interface ReelsFeedbackData {
  hook?: ReelsFeedbackPart;
  structure?: ReelsFeedbackPart;
  cta?: ReelsFeedbackPart;
  overallScore?: number;
  summary?: string;
}

function FeedbackBlock({ title, part, accent }: { title: string; part?: ReelsFeedbackPart; accent: string }) {
  if (!part || (part.score == null && !part.feedback && !part.suggestion)) return null;
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
      <div className="mb-1.5 flex items-center justify-between">
        <span className={`text-sm font-bold ${accent}`}>{title}</span>
        {part.score != null && <span className="text-sm font-bold text-white/80">{part.score}/100</span>}
      </div>
      {part.feedback && <p className="text-sm text-white/75">{part.feedback}</p>}
      {part.suggestion && <p className="mt-1 text-xs text-emerald-300">💡 {part.suggestion}</p>}
    </div>
  );
}

function ReelsFeedbackResult({ data }: { data: ReelsFeedbackData }) {
  if (data.overallScore == null && !data.hook && !data.structure && !data.cta && !data.summary) return null;
  return (
    <div className="flex flex-col gap-3">
      {data.overallScore != null && (
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-full bg-blue-500/15 text-xl font-extrabold text-blue-300">
            {data.overallScore}
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Reels Puanı</p>
            <p className="text-xs text-white/50">100 üzerinden</p>
          </div>
        </div>
      )}
      {data.summary && <p className="text-sm leading-relaxed text-white/85">{data.summary}</p>}
      <FeedbackBlock title="Hook" part={data.hook} accent="text-sky-300" />
      <FeedbackBlock title="Yapı" part={data.structure} accent="text-violet-300" />
      <FeedbackBlock title="CTA" part={data.cta} accent="text-blue-300" />
    </div>
  );
}

// ─── Video/içerik arama sonucu (gerçek Apify postları) ───
interface FoundPost {
  url: string;
  caption?: string | null;
  likes?: number | null;
  comments?: number | null;
  views?: number | null;
  author?: string | null;
  thumbnail?: string | null;
}
function SearchVideosResult({ data }: { data: { posts?: FoundPost[]; count?: number } }) {
  const posts = data.posts ?? [];
  if (!posts.length) return <p className="text-sm text-white/50">Sonuç bulunamadı.</p>;
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {posts.map((p, i) => (
        <a
          key={i}
          href={p.url}
          target="_blank"
          rel="noreferrer"
          className="overflow-hidden rounded-lg border border-white/10 bg-white/[0.03] transition-colors hover:bg-white/[0.06]"
        >
          {p.thumbnail && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.thumbnail} alt="" className="aspect-square w-full object-cover" />
          )}
          <div className="p-2">
            <p className="truncate text-[11px] font-medium text-white/80">@{p.author ?? '?'}</p>
            <p className="text-[10px] text-white/45">
              ❤ {fmtNum(p.likes)} · 💬 {fmtNum(p.comments)}
              {p.views != null ? ` · ▶ ${fmtNum(p.views)}` : ''}
            </p>
          </div>
        </a>
      ))}
    </div>
  );
}

// ─── İçerik analizi (hesabın en iyi/zayıf postları, gerçek) ───
interface AccountAnalysisData {
  overallScore?: number;
  bestContent?: { summary?: string; why?: string };
  weakContent?: { summary?: string; why?: string };
  patterns?: string[];
  recommendations?: string[];
  analyzedCount?: number;
}
function ContentAnalysisResult({ data }: { data: AccountAnalysisData }) {
  if (!data.bestContent && !data.recommendations?.length && data.overallScore == null) return null;
  return (
    <div className="flex flex-col gap-3">
      {data.overallScore != null && (
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-yellow-500/15 text-lg font-extrabold text-yellow-300">
            {data.overallScore}
          </div>
          <p className="text-sm text-white/70">
            {data.analyzedCount ? `${data.analyzedCount} gönderi analiz edildi` : 'İçerik puanı'}
          </p>
        </div>
      )}
      {data.bestContent && (
        <div className="rounded-xl bg-emerald-500/10 p-3">
          <p className="mb-1 text-xs font-bold text-emerald-300">✓ En iyi içerik</p>
          <p className="text-sm text-white/85">{data.bestContent.summary}</p>
          {data.bestContent.why && <p className="mt-1 text-xs text-white/55">{data.bestContent.why}</p>}
        </div>
      )}
      {data.weakContent && (
        <div className="rounded-xl bg-red-500/10 p-3">
          <p className="mb-1 text-xs font-bold text-red-300">✕ Zayıf içerik</p>
          <p className="text-sm text-white/85">{data.weakContent.summary}</p>
          {data.weakContent.why && <p className="mt-1 text-xs text-white/55">{data.weakContent.why}</p>}
        </div>
      )}
      {data.patterns?.length ? (
        <div>
          <p className="mb-1 text-xs font-bold text-sky-300">Örüntüler</p>
          <ul className="space-y-1">{data.patterns.map((p, i) => <li key={i} className="text-sm text-white/80">• {p}</li>)}</ul>
        </div>
      ) : null}
      {data.recommendations?.length ? (
        <div>
          <p className="mb-1 text-xs font-bold text-amber-400">Öneriler</p>
          <ul className="space-y-1">{data.recommendations.map((r, i) => <li key={i} className="text-sm text-white/80">→ {r}</li>)}</ul>
        </div>
      ) : null}
    </div>
  );
}

/** Instagram URL mü? (analyze tool link/text ayrımı) */
function isIgUrl(s: string): boolean {
  return /instagram\.com/i.test(s.trim());
}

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
    render: (data) => <CarouselResult data={data as CarouselData} />,
  },
  {
    id: 'analyze',
    title: 'Link/İçerik Analizi',
    description: 'Instagram profil/gönderi linkini ya da metni yapıştır — gerçek veriyle analiz',
    icon: Link2,
    iconColor: 'text-sky-400',
    needsInput: true,
    placeholder: 'Instagram linki (profil/gönderi) veya içerik metni',
    endpoint: '/virale/analyze',
    buildPayload: (input) => (isIgUrl(input) ? { url: input } : { text: input }),
    render: (data) => <AnalyzeResult data={data as AnalyzeData} />,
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
    render: (data) => <ReelsIdeasResult data={data as ReelsData} />,
  },
  {
    id: 'content-analysis',
    title: 'İçerik Analizi',
    description: 'Hesabının en iyi/zayıf gönderilerini gerçek metriklerle kıyasla (Apify gerekir)',
    icon: Search,
    iconColor: 'text-yellow-400',
    needsInput: false,
    placeholder: 'Kendi hesabın için boş bırak / başka hesap için @kullanıcıadı',
    endpoint: '/virale/content-analysis',
    buildPayload: (input, accountId) => ({
      accountId,
      ...(input.trim() ? { username: input.replace(/^@/, '').trim() } : {}),
    }),
    render: (data) => <ContentAnalysisResult data={data as AccountAnalysisData} />,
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
      const d = data as {
        plan?: Array<{ day: number; contentType?: string; topic: string; platform?: string; bestTime?: string }>;
        summary?: { reels?: number; carousels?: number; stories?: number; posts?: number };
      };
      if (!d.plan?.length) return null;
      return (
        <div className="flex flex-col gap-3">
          {d.summary && (
            <div className="flex flex-wrap gap-2 text-xs">
              {d.summary.reels != null && (
                <span className="rounded-md bg-pink-500/15 px-2 py-1 text-pink-300">{d.summary.reels} Reels</span>
              )}
              {d.summary.carousels != null && (
                <span className="rounded-md bg-amber-500/15 px-2 py-1 text-amber-300">{d.summary.carousels} Carousel</span>
              )}
              {d.summary.stories != null && (
                <span className="rounded-md bg-violet-500/15 px-2 py-1 text-violet-300">{d.summary.stories} Hikaye</span>
              )}
              {d.summary.posts != null && (
                <span className="rounded-md bg-sky-500/15 px-2 py-1 text-sky-300">{d.summary.posts} Gönderi</span>
              )}
            </div>
          )}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {d.plan.slice(0, 12).map((item) => (
              <div key={item.day} className="rounded-lg bg-white/5 p-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-400">Gün {item.day}</span>
                  {item.bestTime && <span className="text-[10px] text-white/40">{item.bestTime}</span>}
                </div>
                <div className="font-medium text-white">{item.topic}</div>
                <div className="text-xs text-white/50">
                  {item.contentType}
                  {item.platform ? ` · ${item.platform}` : ''}
                </div>
              </div>
            ))}
          </div>
          {d.plan.length > 12 && (
            <p className="text-center text-xs text-white/40">+{d.plan.length - 12} gün daha</p>
          )}
        </div>
      );
    },
  },
  {
    id: 'profile-optimization',
    title: 'Profil Optimizasyonu',
    description: 'Kendi profilini gerçek metriklerle denetle + dönüşüm önerileri',
    icon: User,
    iconColor: 'text-violet-400',
    needsInput: false,
    placeholder: '',
    endpoint: '/virale/profile-optimization',
    buildPayload: (_, accountId) => ({ accountId }),
    render: (data) => <ProfileOptResult data={data as ProfileOptData} />,
  },
  {
    id: 'competitor',
    title: 'Rakip Analizi',
    description: 'Bir rakip profilini gerçek verisiyle analiz et — taktiklerini öğren',
    icon: Search,
    iconColor: 'text-rose-400',
    needsInput: true,
    placeholder: 'Rakip kullanıcı adı (örn: @natgeo)',
    endpoint: '/virale/profile-optimization',
    buildPayload: (input, accountId) => ({ accountId, username: input.replace(/^@/, '').trim() }),
    render: (data) => <ProfileOptResult data={data as ProfileOptData} />,
  },
  {
    id: 'search-videos',
    title: 'Video/İçerik Ara',
    description: 'Nişindeki gerçek viral gönderileri konuya/hashtag göre bul (Apify gerekir)',
    icon: Film,
    iconColor: 'text-cyan-400',
    needsInput: true,
    placeholder: 'Konu/hashtag (örn: kahve tarifi)',
    endpoint: '/virale/search-videos',
    buildPayload: (input) => ({ query: input }),
    render: (data) => <SearchVideosResult data={data as { posts?: FoundPost[]; count?: number }} />,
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
    render: (data) => <ReelsFeedbackResult data={data as ReelsFeedbackData} />,
  },
];

interface ThreadItem {
  role: 'user' | 'ai';
  text?: string;
  toolId?: string;
  data?: unknown;
}

interface SavedContent {
  id: string;
  tool: string;
  title?: string | null;
  input?: string | null;
  data: unknown;
  createdAt: string;
}

// ─── Galeri öğesi: kayıtlı içerik, açılır + sil ───
function GalleryItem({ item, onDelete }: { item: SavedContent; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const t = TOOLS.find((x) => x.id === item.tool);
  let date = '';
  try {
    date = new Date(item.createdAt).toLocaleString('tr-TR', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  } catch {
    date = '';
  }
  return (
    <div className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]">
      <div className="flex items-center gap-2 p-3">
        <button
          onClick={() => setOpen(!open)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          {t && <t.icon className={`h-5 w-5 flex-shrink-0 ${t.iconColor}`} />}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-white">
              {item.title || t?.title || item.tool}
            </span>
            <span className="block text-xs text-white/40">
              {t?.title ?? item.tool}
              {date ? ` · ${date}` : ''}
            </span>
          </span>
          <ChevronDown
            className={`h-4 w-4 flex-shrink-0 text-white/40 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>
        <button
          onClick={onDelete}
          title="Sil"
          className="rounded-lg p-1.5 text-white/30 transition-colors hover:bg-white/10 hover:text-red-400"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
      {open && <div className="border-t border-white/10 p-3">{t?.render(item.data)}</div>}
    </div>
  );
}

// ─── AI Görsel Stüdyosu (gerçek gpt-image-1) ───
interface GenImage {
  id: string;
  url: string;
  prompt: string;
  mode: string;
  aspectRatio: string;
  groupId?: string | null;
  seq?: number | null;
  createdAt: string;
}

const ASPECTS: Array<{ v: '1:1' | '4:5' | '9:16' | '16:9'; label: string }> = [
  { v: '1:1', label: 'Kare 1:1' },
  { v: '4:5', label: 'Dikey 4:5' },
  { v: '9:16', label: 'Story 9:16' },
  { v: '16:9', label: 'Yatay 16:9' },
];
const QUALITIES: Array<{ v: 'low' | 'medium' | 'high'; label: string }> = [
  { v: 'low', label: 'Hızlı' },
  { v: 'medium', label: 'Orta' },
  { v: 'high', label: 'Yüksek' },
];

function ImageStudio({ accountId }: { accountId: string | null }) {
  const qc = useQueryClient();
  const [prompt, setPrompt] = useState('');
  const [mode, setMode] = useState<'single' | 'storyline'>('single');
  const [count, setCount] = useState(1);
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '4:5' | '9:16' | '16:9'>('4:5');
  const [quality, setQuality] = useState<'low' | 'medium' | 'high'>('medium');
  const [error, setError] = useState<string | null>(null);

  const { data: images = [] } = useQuery<GenImage[]>({
    queryKey: ['virale-images', accountId],
    queryFn: () =>
      api
        .get('/virale/images', { params: { accountId } })
        .then((r) => (Array.isArray(r.data) ? r.data : [])),
    enabled: !!accountId,
  });

  const gen = useMutation({
    mutationFn: () =>
      api.post('/virale/image', { accountId, prompt, mode, count, aspectRatio, quality }),
    onMutate: () => setError(null),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['virale-images', accountId] }),
    onError: (e: any) =>
      setError(
        e?.response?.data?.message ??
          'Görsel üretilemedi. OPENAI_API_KEY ayarlı mı kontrol et.',
      ),
  });

  const del = useMutation({
    mutationFn: (id: string) => api.delete(`/virale/images/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['virale-images', accountId] }),
  });

  const aspectClass: Record<string, string> = {
    '1:1': 'aspect-square',
    '4:5': 'aspect-[4/5]',
    '9:16': 'aspect-[9/16]',
    '16:9': 'aspect-video',
  };

  return (
    <div className="mx-auto max-w-4xl">
      {/* Üretim paneli */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={2}
          placeholder="Ne çizmek istersin? (örn: butik kahve dükkanı için sıcak, samimi kış menüsü görseli)"
          className="w-full resize-none rounded-xl bg-black/30 px-3 py-2.5 text-sm text-white placeholder:text-white/35 outline-none"
        />

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {/* Mod */}
          <div className="flex rounded-lg bg-white/5 p-0.5">
            {(['single', 'storyline'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  mode === m ? 'bg-white/15 text-white' : 'text-white/50'
                }`}
              >
                {m === 'single' ? 'Tek görsel' : 'Storyline'}
              </button>
            ))}
          </div>

          {/* Adet */}
          <select
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            className="rounded-lg bg-white/5 px-2 py-1.5 text-xs text-white outline-none"
            title="Adet"
          >
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <option key={n} value={n} className="bg-[#1a1a22]">
                {n} adet
              </option>
            ))}
          </select>

          {/* En/boy */}
          <select
            value={aspectRatio}
            onChange={(e) => setAspectRatio(e.target.value as typeof aspectRatio)}
            className="rounded-lg bg-white/5 px-2 py-1.5 text-xs text-white outline-none"
            title="En/boy oranı"
          >
            {ASPECTS.map((a) => (
              <option key={a.v} value={a.v} className="bg-[#1a1a22]">
                {a.label}
              </option>
            ))}
          </select>

          {/* Kalite */}
          <select
            value={quality}
            onChange={(e) => setQuality(e.target.value as typeof quality)}
            className="rounded-lg bg-white/5 px-2 py-1.5 text-xs text-white outline-none"
            title="Kalite"
          >
            {QUALITIES.map((q) => (
              <option key={q.v} value={q.v} className="bg-[#1a1a22]">
                {q.label}
              </option>
            ))}
          </select>

          <button
            onClick={() => prompt.trim() && accountId && gen.mutate()}
            disabled={!prompt.trim() || !accountId || gen.isPending}
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-brand-500 disabled:opacity-40"
          >
            {gen.isPending ? <Spinner size="sm" className="text-white" /> : <Sparkles className="h-4 w-4" />}
            Üret
          </button>
        </div>

        {error && (
          <p className="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>
        )}
        {mode === 'storyline' && (
          <p className="mt-2 text-[11px] text-white/40">
            Storyline: aynı stilde {count} kareli tutarlı seri üretir.
          </p>
        )}
      </div>

      {/* Üretilen görseller */}
      <div className="mt-5">
        {images.length === 0 ? (
          <div className="py-16 text-center text-white/40">
            Henüz görsel üretilmedi. Yukarıdan bir prompt yazıp “Üret”e bas.
          </div>
        ) : (
          <>
            <p className="mb-3 text-sm text-white/50">{images.length} görsel</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {images.map((img) => (
                <div key={img.id} className="group relative overflow-hidden rounded-xl border border-white/10 bg-black/30">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt={img.prompt}
                    className={`w-full object-cover ${aspectClass[img.aspectRatio] ?? 'aspect-square'}`}
                  />
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/80 to-transparent p-2 opacity-0 transition-opacity group-hover:opacity-100">
                    <a
                      href={img.url}
                      download
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-md bg-white/15 p-1.5 text-white hover:bg-white/25"
                      title="İndir"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                    <button
                      onClick={() => del.mutate(img.id)}
                      className="rounded-md bg-white/15 p-1.5 text-white hover:bg-red-500/60"
                      title="Sil"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {img.mode === 'storyline' && img.seq && (
                    <span className="absolute left-2 top-2 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] text-white">
                      {img.seq}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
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

  const qc = useQueryClient();
  const [input, setInput] = useState('');
  const [activeTool, setActiveTool] = useState<Tool>(TOOLS[2]);
  const [thread, setThread] = useState<ThreadItem[]>([]);
  const [tab, setTab] = useState<'agent' | 'image' | 'gallery' | 'followed'>('agent');
  const [toolMenuOpen, setToolMenuOpen] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Galeri: DB'den kalıcı içerikler
  const { data: gallery = [] } = useQuery<SavedContent[]>({
    queryKey: ['virale-content', activeAccountId],
    queryFn: () =>
      api
        .get('/virale/content', { params: { accountId: activeAccountId } })
        .then((r) => (Array.isArray(r.data) ? r.data : (r.data?.data ?? []))),
    enabled: !!activeAccountId,
  });

  const del = useMutation({
    mutationFn: (id: string) => api.delete(`/virale/content/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['virale-content', activeAccountId] }),
  });

  const run = useMutation({
    mutationFn: (vars: { tool: Tool; text: string }) =>
      api.post(vars.tool.endpoint, vars.tool.buildPayload(vars.text, activeAccountId)),
    onSuccess: (res, vars) => {
      setThread((p) => [...p, { role: 'ai', toolId: vars.tool.id, data: res.data }]);
      // DB'ye kalıcı kaydet (Galeri'de görünsün)
      if (activeAccountId) {
        api
          .post('/virale/content', {
            accountId: activeAccountId,
            tool: vars.tool.id,
            title: vars.text || vars.tool.title,
            input: vars.text,
            data: res.data,
          })
          .then(() => qc.invalidateQueries({ queryKey: ['virale-content', activeAccountId] }))
          .catch(() => {});
      }
    },
    onError: (e: any, vars) => {
      const msg =
        e?.response?.data?.message ?? 'Üzgünüm, üretemedim. Tekrar dene.';
      setThread((p) => [...p, { role: 'ai', toolId: vars.tool.id, text: msg }]);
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
    { id: 'image' as const, label: 'Görsel Üret', icon: ImageIcon },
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

          {tab === 'image' && <ImageStudio accountId={activeAccountId} />}

          {tab === 'gallery' &&
            (gallery.length === 0 ? (
              <div className="mx-auto max-w-3xl py-20 text-center text-white/40">
                Henüz kayıtlı içerik yok. AI Agent sekmesinde bir araç çalıştır — çıktılar
                otomatik buraya kaydedilir.
              </div>
            ) : (
              <div className="mx-auto max-w-3xl">
                <p className="mb-3 text-sm text-white/50">{gallery.length} kayıtlı içerik</p>
                <div className="flex flex-col gap-3">
                  {gallery.map((item) => (
                    <GalleryItem key={item.id} item={item} onDelete={() => del.mutate(item.id)} />
                  ))}
                </div>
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
