'use client';

import { Card } from '@/components/ui/Card';
import { IgReport, num, pct } from './types';

const TILES: Array<{ key: string; label: string; hint: string }> = [
  { key: 'reach', label: 'Erişim', hint: 'İçeriklerini en az bir kez gören tekil hesap' },
  { key: 'profile_views', label: 'Profil ziyareti', hint: 'Profil sayfanın görüntülenme sayısı' },
  { key: 'accounts_engaged', label: 'Etkileşen hesap', hint: 'Beğeni, yorum, kaydetme, paylaşım yapan tekil hesap' },
  { key: 'total_interactions', label: 'Toplam etkileşim', hint: 'Beğeni + yorum + kaydetme + paylaşım' },
  { key: 'saves', label: 'Kaydetme', hint: 'İçeriğin değerli bulunduğunun en güçlü sinyali' },
  { key: 'shares', label: 'Paylaşım', hint: 'Yeni kitleye ulaşmanın ana yolu' },
  { key: 'comments', label: 'Yorum', hint: '' },
  { key: 'website_clicks', label: 'Bağlantı tıklaması', hint: 'Profildeki bağlantıya tıklama' },
];

function Delta({ v }: { v: number | null }) {
  if (v === null) return <span className="text-xs text-slate-400">önceki dönem yok</span>;
  return (
    <span className={`text-xs font-semibold ${v >= 0 ? 'text-green-700' : 'text-red-700'}`}>
      {v >= 0 ? '+' : ''}{v}% <span className="font-normal text-slate-400">önceki döneme göre</span>
    </span>
  );
}

/** Günlük seri için kütüphanesiz çubuk grafik. */
function Bars({ data, label }: { data: Array<{ date: string; value: number }>; label: string }) {
  if (!data.length) return <p className="text-sm text-slate-500">Veri yok.</p>;
  const max = Math.max(...data.map((d) => d.value), 1);
  const w = 100 / data.length;
  return (
    <div>
      <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="h-28 w-full" role="img" aria-label={label}>
        {data.map((d, i) => {
          const h = (d.value / max) * 28;
          return (
            <rect key={d.date} x={i * w + w * 0.15} y={29 - h} width={w * 0.7} height={Math.max(h, 0.3)} rx={0.4} className="fill-indigo-500">
              <title>{`${d.date}: ${num(d.value)}`}</title>
            </rect>
          );
        })}
      </svg>
      <div className="flex justify-between text-xs text-slate-400">
        <span>{data[0].date}</span>
        <span>en yüksek {num(max)}</span>
        <span>{data[data.length - 1].date}</span>
      </div>
    </div>
  );
}

export function StatsGrid({ report }: { report: IgReport }) {
  const newFollowers = report.followers.reduce((s, d) => s + d.value, 0);
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {TILES.map((t) => (
          <Card key={t.key} padding="sm">
            <p className="text-xs text-slate-500" title={t.hint}>{t.label}</p>
            <p className="text-xl font-semibold text-slate-900">{num(report.totals[t.key] ?? 0)}</p>
            <Delta v={pct(report.totals[t.key] ?? 0, report.previous[t.key])} />
          </Card>
        ))}
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <h3 className="mb-3 font-semibold text-slate-900">Günlük erişim</h3>
          <Bars data={report.reach} label="Günlük erişim grafiği" />
        </Card>
        <Card>
          <h3 className="mb-1 font-semibold text-slate-900">Günlük yeni takipçi</h3>
          <p className="mb-2 text-xs text-slate-500">Son 30 günde {num(newFollowers)} yeni takipçi · haftada ortalama {report.postsPerWeek} paylaşım</p>
          <Bars data={report.followers} label="Günlük yeni takipçi grafiği" />
        </Card>
      </div>
    </div>
  );
}
