'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Download, ExternalLink, Lightbulb, Trophy } from 'lucide-react';
import { downloadFile } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorBox, Stat, fmtDate } from './shared';

export interface RadarAd {
  adArchiveId: string;
  pageId: string;
  pageName: string;
  isActive: boolean;
  startDate: string | null;
  activeDays: number;
  variants: number;
  format: string;
  body: string;
  title: string;
  cta: string;
  linkUrl: string | null;
  image: string | null;
  video: string | null;
  hook: string;
  offer: string;
  angle: string;
  score: number;
  winner: boolean;
}

export interface RadarScan {
  id: string;
  brands: { pageId: string; name: string; image?: string | null }[];
  country: string;
  status: 'RUNNING' | 'DONE' | 'FAILED';
  stage: string | null;
  adCount: number;
  error: string | null;
  createdAt: string;
  ads: RadarAd[] | null;
  analysis: {
    summary: string;
    offers: { offer: string; count: number; share: number; avgDays: number; winners: number }[];
    formats: { format: string; count: number; avgDays: number }[];
    brands: { pageId: string; name: string; ads: number; active: number; medianDays: number; topOffer: string | null }[];
    insights: string[];
    ideas: { hook: string; offer: string; format: string; why: string }[];
    medianDays: number;
  } | null;
}

// Teklif renkleri — 11 kategori, açık zeminde ayırt edilebilir
const PALETTE = ['#4f46e5', '#0891b2', '#16a34a', '#ca8a04', '#dc2626', '#9333ea', '#ea580c', '#0f766e', '#db2777', '#65a30d', '#64748b'];
const FORMAT_TR: Record<string, string> = { VIDEO: 'Video', IMAGE: 'Görsel', DCO: 'Dinamik', CAROUSEL: 'Carousel', DPA: 'Katalog' };

function Thumb({ ad, size = 'h-full w-full' }: { ad: RadarAd; size?: string }) {
  const [bad, setBad] = useState(false);
  if (ad.image && !bad) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={ad.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)} className={`${size} object-cover`} />;
  }
  return <div className={`${size} bg-slate-200`} />;
}

export function AdRadarResult({ scan }: { scan: RadarScan }) {
  const [selected, setSelected] = useState<RadarAd | null>(null);
  const [offerFilter, setOfferFilter] = useState<string | null>(null);
  const [landed, setLanded] = useState(false);
  const xlsx = useMutation({ mutationFn: () => downloadFile(`/ad-radar/scans/${scan.id}/export.xlsx`, `rakip-reklamlari-${scan.createdAt.slice(0, 10)}.xlsx`) });

  const ads = useMemo(() => scan.ads ?? [], [scan.ads]);
  const color = useMemo(() => {
    const m = new Map<string, string>();
    (scan.analysis?.offers ?? []).forEach((o, i) => m.set(o.offer, PALETTE[i % PALETTE.length]));
    return m;
  }, [scan.analysis]);

  // "Süpürme": reklamlar soldan haritaya akarak yerleşir
  useEffect(() => {
    setLanded(false);
    setSelected(null);
    const t = setTimeout(() => setLanded(true), 60);
    return () => clearTimeout(t);
  }, [scan.id, scan.status]);

  if (scan.status === 'RUNNING') {
    return (
      <Card>
        <div className="flex items-center gap-3">
          <span className="relative flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-500 opacity-60" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-brand-600" />
          </span>
          <div>
            <div className="text-sm font-medium text-slate-900">{scan.stage ?? 'Tarama sürüyor'}</div>
            <div className="text-xs text-slate-500">{scan.brands.map((b) => b.name).join(', ')} · sayfayı kapatabilirsiniz, sonuç kaydedilir.</div>
          </div>
        </div>
      </Card>
    );
  }
  if (scan.status === 'FAILED') return <ErrorBox error={{ message: scan.error ?? 'Tarama başarısız.' }} />;

  const a = scan.analysis;
  const maxDays = Math.max(...ads.map((x) => x.activeDays), 2);
  const visible = offerFilter ? ads.filter((x) => x.offer === offerFilter) : ads;
  const winners = [...ads].sort((x, y) => y.score - x.score).slice(0, 12);
  const pos = (ad: RadarAd) => ({
    x: 4 + 92 * (Math.log1p(ad.activeDays) / Math.log1p(maxDays)),
    y: 94 - 88 * (ad.score / 100),
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <Stat label="Çözülen reklam" value={ads.length} />
        <Stat label="Marka" value={scan.brands.length} />
        <Stat label="Teklif türü" value={a?.offers.length ?? 0} />
        <Stat label="Medyan yayın" value={`${a?.medianDays ?? 0} gün`} />
        <Stat label="Kazanan" value={ads.filter((x) => x.winner).length} hint="21+ gün yayında, yüksek puan" />
      </div>

      <Card>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h3 className="font-semibold text-slate-900">Kazanan haritası</h3>
          <span className="text-xs text-slate-500">yatay: yayında kalma süresi · dikey: kazanan puanı · her kare bir reklam</span>
          <div className="flex-1" />
          <Button size="sm" variant="secondary" loading={xlsx.isPending} onClick={() => xlsx.mutate()}>
            <Download className="h-4 w-4" /> Excel indir
          </Button>
        </div>

        <div className="grid gap-4 lg:grid-cols-[110px_1fr_280px]">
          <div className="hidden flex-col gap-1.5 lg:flex">
            <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">En güçlü 12</div>
            <div className="grid grid-cols-2 gap-1.5">
              {winners.map((w) => (
                <button key={w.adArchiveId} onClick={() => setSelected(w)} className="aspect-square overflow-hidden rounded ring-brand-600 hover:ring-2" title={w.hook}>
                  <Thumb ad={w} />
                </button>
              ))}
            </div>
          </div>

          <div className="relative h-[420px] overflow-hidden rounded-lg border border-slate-100 bg-gradient-to-b from-slate-50 to-white">
            {[25, 50, 75].map((p) => (
              <div key={p} className="absolute left-0 right-0 border-t border-dashed border-slate-200" style={{ top: `${94 - 88 * (p / 100)}%` }}>
                <span className="absolute left-1 -top-4 text-[10px] text-slate-400">{p}</span>
              </div>
            ))}
            {visible.map((ad, i) => {
              const p = pos(ad);
              const on = selected?.adArchiveId === ad.adArchiveId;
              return (
                <button
                  key={ad.adArchiveId}
                  onClick={() => setSelected(ad)}
                  title={`${ad.pageName} · ${ad.activeDays} gün · ${ad.hook}`}
                  className={`absolute h-7 w-7 overflow-hidden rounded-[4px] border-2 bg-white shadow-sm transition-all duration-700 ease-out hover:z-20 hover:scale-150 ${on ? 'z-30 scale-150' : ''}`}
                  style={{
                    left: landed ? `${p.x}%` : '-6%',
                    top: landed ? `${p.y}%` : '50%',
                    opacity: landed ? 1 : 0,
                    transform: `translate(-50%, -50%) ${landed ? '' : 'scale(.3)'}`,
                    transitionDelay: `${Math.min(i * 6, 1400)}ms`,
                    borderColor: color.get(ad.offer) ?? '#94a3b8',
                  }}
                >
                  <Thumb ad={ad} />
                </button>
              );
            })}
            <div className="absolute bottom-1 right-2 text-[10px] text-slate-400">{maxDays} gün →</div>
          </div>

          <div className="min-h-[200px] rounded-lg bg-slate-50 p-3 text-sm">
            {selected ? (
              <div className="flex flex-col gap-2">
                <div className="aspect-square overflow-hidden rounded-md bg-slate-200">
                  {selected.video ? (
                    <video src={selected.video} poster={selected.image ?? undefined} controls muted playsInline className="h-full w-full object-cover" />
                  ) : (
                    <Thumb ad={selected} />
                  )}
                </div>
                <div className="font-medium text-slate-900">{selected.pageName}</div>
                <div className="flex flex-wrap gap-1 text-[11px]">
                  <span className="rounded-full px-2 py-0.5 text-white" style={{ background: color.get(selected.offer) ?? '#64748b' }}>{selected.offer}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-slate-600">{FORMAT_TR[selected.format] ?? selected.format}</span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-slate-600">{selected.activeDays} gün</span>
                  {selected.variants > 1 && <span className="rounded-full bg-white px-2 py-0.5 text-slate-600">{selected.variants} kopya</span>}
                  <span className="rounded-full bg-white px-2 py-0.5 font-medium text-slate-800">puan {selected.score}</span>
                </div>
                {selected.hook && <div className="font-semibold text-slate-900">“{selected.hook}”</div>}
                {selected.angle && <div className="text-xs text-slate-500">Açı: {selected.angle}</div>}
                <p className="max-h-32 overflow-y-auto whitespace-pre-line text-xs text-slate-600">{selected.body}</p>
                <a
                  href={`https://www.facebook.com/ads/library/?id=${selected.adArchiveId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand-700"
                >
                  Reklam kütüphanesinde aç <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            ) : (
              <div className="flex h-full items-center justify-center text-center text-xs text-slate-500">Haritadan bir reklama tıklayın; metni, teklifi ve neden öne çıktığı burada görünür.</div>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {(a?.offers ?? []).map((o) => (
            <button
              key={o.offer}
              onClick={() => setOfferFilter((f) => (f === o.offer ? null : o.offer))}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
                offerFilter && offerFilter !== o.offer ? 'border-slate-100 text-slate-400' : 'border-slate-200 text-slate-700'
              }`}
            >
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: color.get(o.offer) }} />
              {o.offer} <b className="tabular-nums">{o.count}</b>
              {o.winners > 0 && <span className="text-amber-600">· {o.winners} kazanan</span>}
            </button>
          ))}
        </div>
      </Card>

      {a && (a.summary || a.insights.length > 0) && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <div className="mb-2 flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-500" />
              <h3 className="font-semibold text-slate-900">Bu nişte ne kazanıyor?</h3>
            </div>
            {a.summary && <p className="mb-3 text-sm text-slate-700">{a.summary}</p>}
            <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm text-slate-700">
              {a.insights.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          </Card>
          <Card>
            <div className="mb-2 flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-brand-600" />
              <h3 className="font-semibold text-slate-900">Size özel reklam fikirleri</h3>
            </div>
            <div className="flex flex-col gap-2">
              {a.ideas.map((x, i) => (
                <div key={i} className="rounded-lg bg-slate-50 px-3 py-2">
                  <div className="text-sm font-semibold text-slate-900">“{x.hook}”</div>
                  <div className="text-xs text-slate-500">
                    {x.offer} · {FORMAT_TR[x.format] ?? x.format}
                  </div>
                  <div className="mt-1 text-xs text-slate-600">{x.why}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {a && (
        <Card padding="sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-slate-500">
                <th className="py-1.5 font-medium">Marka</th>
                <th className="font-medium">Reklam</th>
                <th className="font-medium">Yayında</th>
                <th className="font-medium">Medyan gün</th>
                <th className="font-medium">En çok kullandığı teklif</th>
              </tr>
            </thead>
            <tbody>
              {a.brands.map((b) => (
                <tr key={b.pageId} className="border-t border-slate-100">
                  <td className="py-1.5 font-medium text-slate-900">{b.name}</td>
                  <td className="tabular-nums">{b.ads}</td>
                  <td className="tabular-nums">{b.active}</td>
                  <td className="tabular-nums">{b.medianDays}</td>
                  <td>{b.topOffer ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-2 text-[11px] text-slate-400">
            {fmtDate(scan.createdAt)} · {scan.country === 'ALL' ? 'tüm ülkeler' : scan.country} · Reklam kütüphanesi harcama göstermez; kazanan puanı yayında kalma süresi, kopya sayısı ve gösterim sırasından hesaplanır.
          </div>
        </Card>
      )}
    </div>
  );
}
