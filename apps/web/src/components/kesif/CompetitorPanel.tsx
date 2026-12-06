'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Crosshair, TrendingUp, TrendingDown, ExternalLink } from 'lucide-react';
import { api } from '@/lib/api';
import { useAppStore } from '@/store/app';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Avatar, ErrorBox, Stat, fmtNum, fmtPct, fmtDate, type ProfileSummary } from './shared';

interface Analysis {
  ozet: string;
  gucluYanlar: string[];
  zayifYanlar: string[];
  icerikBosluklari: string[];
  buyumePlani: string[];
  reklamKreatifFikirleri: { baslik: string; hook: string; format: string; neden: string }[];
  teklifFikirleri: string[];
  ilgiAlaniAramaTerimleri: string[];
}

interface CompetitorResult {
  profile: ProfileSummary;
  change: { since: string; followers: number; posts: number } | null;
  analysis: Analysis | null;
}

const FORMAT_LABEL: Record<string, string> = { REELS: 'Reels', VIDEO: 'Video', IMAGE: 'Görsel', CAROUSEL_ALBUM: 'Carousel' };

export function CompetitorPanel({ onUseTerms }: { onUseTerms: (terms: string[]) => void }) {
  const qc = useQueryClient();
  const accountId = useAppStore((s) => s.activeAccountId);
  const [username, setUsername] = useState('');
  const [myContext, setMyContext] = useState('');

  const tracked = useQuery({
    queryKey: ['competitors'],
    queryFn: () => api.get('/prospect/competitors').then((r) => r.data as { username: string; snapshots: number; lastAt: string }[]),
  });

  const run = useMutation({
    mutationFn: (u: string) =>
      api.post('/prospect/competitor', { accountId, username: u, myContext }).then((r) => r.data as CompetitorResult),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['competitors'] }),
  });

  const d = run.data;

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <div className="mb-1 flex items-center gap-2">
          <Crosshair className="h-4 w-4 text-brand-600" />
          <h2 className="font-semibold text-slate-900">Rakip istihbaratı</h2>
        </div>
        <p className="mb-4 text-sm text-slate-500">
          Son 50 gönderiden format, saat, hashtag ve en iyi içerikleri çıkarır; AI ile fırsatları ve büyüme planını yazar.
          Her analiz kaydedilir, tekrar çalıştırınca takipçi değişimi görünür.
        </p>
        <div className="grid gap-3 md:grid-cols-[1fr_2fr_auto] md:items-end">
          <Input label="Rakip hesap" placeholder="sankuafor" value={username} onChange={(e) => setUsername(e.target.value)} />
          <Input label="Bizim işletme (AI için bağlam, isteğe bağlı)" placeholder="Kütahya merkezde orta segment kadın kuaförü" value={myContext} onChange={(e) => setMyContext(e.target.value)} />
          <Button loading={run.isPending} disabled={!username.trim()} onClick={() => run.mutate(username)}>
            Analiz et
          </Button>
        </div>
        {run.isPending && <p className="mt-2 text-sm text-slate-500">Veri çekiliyor ve AI analizi yazılıyor (20-60 sn)…</p>}
        {tracked.data && tracked.data.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="text-xs text-slate-500">Takip edilenler:</span>
            {tracked.data.map((t) => (
              <button
                key={t.username}
                onClick={() => {
                  setUsername(t.username);
                  run.mutate(t.username);
                }}
                className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-700 hover:bg-slate-200"
                title={`${t.snapshots} analiz · son ${fmtDate(t.lastAt)}`}
              >
                @{t.username}
              </button>
            ))}
          </div>
        )}
        <div className="mt-3">
          <ErrorBox error={run.error} />
        </div>
      </Card>

      {d && (
        <>
          <Card>
            <div className="mb-4 flex items-start gap-3">
              <Avatar src={d.profile.profilePicUrl} name={d.profile.username} />
              <div className="min-w-0 flex-1">
                <a href={`https://instagram.com/${d.profile.username}`} target="_blank" rel="noreferrer" className="font-semibold text-slate-900 hover:underline">
                  @{d.profile.username}
                </a>
                <p className="whitespace-pre-line text-sm text-slate-500">{d.profile.bio}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-6">
              <Stat label="Takipçi" value={fmtNum(d.profile.followers)} hint={changeHint(d.change)} />
              <Stat label="Gönderi" value={fmtNum(d.profile.mediaCount)} />
              <Stat label="Etkileşim" value={fmtPct(d.profile.engagementRate)} hint={`${d.profile.metrics.sampleSize} gönderi`} />
              <Stat label="Haftalık paylaşım" value={d.profile.postsPerWeek ?? '—'} />
              <Stat label="Ort. beğeni" value={fmtNum(d.profile.metrics.avgLikes)} />
              <Stat label="Ort. yorum" value={fmtNum(d.profile.metrics.avgComments)} />
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              <MiniList
                title="Format dağılımı"
                items={Object.entries(d.profile.metrics.formatMix).map(([k, v]) => `${FORMAT_LABEL[k] ?? k}: ${v.count} gönderi · ort. ${fmtNum(v.avgEngagement)} etkileşim`)}
              />
              <MiniList
                title="En iyi gün / saat (TR)"
                items={[
                  ...d.profile.metrics.bestWeekdays.map((x) => `${x.day} · ort. ${fmtNum(x.avgEngagement)}`),
                  ...d.profile.metrics.bestHours.map((x) => `${String(x.hour).padStart(2, '0')}:00 · ort. ${fmtNum(x.avgEngagement)}`),
                ]}
              />
              <MiniList title="Sık hashtagler" items={d.profile.metrics.topHashtags.slice(0, 8).map((h) => `#${h.tag} (${h.count})`)} />
            </div>
          </Card>

          <Card>
            <h3 className="mb-3 font-semibold text-slate-900">En çok etkileşim alan gönderiler</h3>
            <div className="grid gap-3 md:grid-cols-3">
              {d.profile.metrics.topPosts.map((p, i) => (
                <a key={i} href={p.permalink ?? '#'} target="_blank" rel="noreferrer" className="rounded-lg border border-slate-100 p-3 hover:border-brand-200">
                  <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
                    <span>{FORMAT_LABEL[p.format] ?? p.format} · {fmtDate(p.timestamp)}</span>
                    <ExternalLink className="h-3 w-3" />
                  </div>
                  <div className="text-sm font-semibold tabular-nums">♥ {fmtNum(p.likes)} · 💬 {fmtNum(p.comments)}</div>
                  <p className="mt-1 line-clamp-3 text-xs text-slate-600">{p.caption || '(açıklama yok)'}</p>
                </a>
              ))}
            </div>
          </Card>

          {d.analysis ? (
            <Card>
              <h3 className="mb-2 font-semibold text-slate-900">AI büyüme planı</h3>
              <p className="mb-4 text-sm text-slate-700">{d.analysis.ozet}</p>
              <div className="grid gap-4 md:grid-cols-2">
                <MiniList title="Güçlü yanları" items={d.analysis.gucluYanlar} />
                <MiniList title="Zayıf yanları" items={d.analysis.zayifYanlar} />
                <MiniList title="İçerik boşlukları" items={d.analysis.icerikBosluklari} />
                <MiniList title="Büyüme planı" items={d.analysis.buyumePlani} ordered />
                <MiniList title="Teklif fikirleri" items={d.analysis.teklifFikirleri} />
              </div>
              <h4 className="mb-2 mt-5 text-sm font-semibold text-slate-900">Reklam kreatif fikirleri</h4>
              <div className="grid gap-3 md:grid-cols-2">
                {d.analysis.reklamKreatifFikirleri.map((k, i) => (
                  <div key={i} className="rounded-lg bg-slate-50 p-3 text-sm">
                    <div className="font-semibold text-slate-900">{k.baslik} <span className="text-xs font-normal text-slate-500">· {k.format}</span></div>
                    <div className="mt-1 text-slate-700">“{k.hook}”</div>
                    <div className="mt-1 text-xs text-slate-500">{k.neden}</div>
                  </div>
                ))}
              </div>
              {d.analysis.ilgiAlaniAramaTerimleri?.length > 0 && (
                <Button className="mt-5" variant="secondary" onClick={() => onUseTerms(d.analysis!.ilgiAlaniAramaTerimleri)}>
                  Bu rakibin kitlesine uygun ilgi alanlarını bul →
                </Button>
              )}
            </Card>
          ) : (
            <Card>
              <p className="text-sm text-slate-500">AI analizi bu sefer üretilemedi; metrikler yukarıda. Tekrar deneyebilirsin.</p>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function changeHint(c: CompetitorResult['change']): string | undefined {
  if (!c) return 'ilk analiz';
  const sign = c.followers > 0 ? '+' : '';
  return `${sign}${fmtNum(c.followers)} · ${fmtDate(c.since)}'den beri`;
}

function MiniList({ title, items, ordered }: { title: string; items: string[]; ordered?: boolean }) {
  const List = ordered ? 'ol' : 'ul';
  return (
    <div>
      <div className="mb-1 flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
        {title.startsWith('Güçlü') ? <TrendingUp className="h-3 w-3" /> : title.startsWith('Zayıf') ? <TrendingDown className="h-3 w-3" /> : null}
        {title}
      </div>
      {items?.length ? (
        <List className={`${ordered ? 'list-decimal' : 'list-disc'} space-y-1 pl-4 text-sm text-slate-700`}>
          {items.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </List>
      ) : (
        <p className="text-sm text-slate-400">—</p>
      )}
    </div>
  );
}
