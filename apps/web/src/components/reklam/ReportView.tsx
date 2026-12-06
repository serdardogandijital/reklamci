'use client';

import { Card } from '@/components/ui/Card';
import { AdsReport, money, num, resultLabel } from './types';

function Delta({ v, invert = false }: { v: number | null; invert?: boolean }) {
  if (v === null) return <span className="text-xs text-slate-400">önceki dönemde yok</span>;
  const good = invert ? v <= 0 : v >= 0;
  return (
    <span className={`text-xs font-semibold ${good ? 'text-green-700' : 'text-red-700'}`}>
      {v >= 0 ? '+' : ''}{v}% <span className="font-normal text-slate-400">önceki döneme göre</span>
    </span>
  );
}

function Tile({ label, value, children }: { label: string; value: string; children?: React.ReactNode }) {
  return (
    <Card padding="sm">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-xl font-semibold text-slate-900">{value}</p>
      {children}
    </Card>
  );
}

/** Günlük harcama çubukları — kütüphanesiz SVG. */
function DailyChart({ daily, currency }: { daily: AdsReport['daily']; currency: string }) {
  if (daily.length === 0) return <p className="text-sm text-slate-500">Bu dönemde günlük veri yok.</p>;
  const max = Math.max(...daily.map((d) => d.spend), 1);
  const w = 100 / daily.length;
  return (
    <div>
      <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="h-36 w-full" role="img" aria-label="Günlük harcama grafiği">
        {daily.map((d, i) => {
          const h = (d.spend / max) * 30;
          return (
            <rect key={d.date} x={i * w + w * 0.15} y={31 - h} width={w * 0.7} height={Math.max(h, 0.3)} rx={0.4} className="fill-indigo-500">
              <title>{`${d.date}: ${money(d.spend, currency)} · ${d.results} sonuç`}</title>
            </rect>
          );
        })}
      </svg>
      <div className="flex justify-between text-xs text-slate-400">
        <span>{daily[0].date}</span>
        <span>en yüksek gün {money(max, currency)}</span>
        <span>{daily[daily.length - 1].date}</span>
      </div>
    </div>
  );
}

export function ReportView({ report }: { report: AdsReport }) {
  const t = report.total;
  const cur = report.account.currency;
  // Tek hedefli hesapta hesap geneli sonuç başı maliyet anlamlı; karışıkta yanıltır
  const singleGoal = [t.purchases, t.leads, t.messages].filter((x) => x > 0).length <= 1;
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile label="Harcama" value={money(t.spend, cur)}><Delta v={report.change.spend} invert /></Tile>
        {t.purchases > 0 && <Tile label="Satın alma" value={num(t.purchases)}><span className="text-xs text-slate-500">Ciro {money(t.revenue, cur)} · ROAS {t.roas}x</span></Tile>}
        {t.leads > 0 && <Tile label="Form (lead)" value={num(t.leads)} />}
        {t.messages > 0 && <Tile label="Mesaj başlatma" value={num(t.messages)} />}
        <Tile label="Gösterim" value={num(t.impressions)}><span className="text-xs text-slate-500">Erişim {num(t.reach)} · Sıklık {t.frequency}</span></Tile>
        <Tile label="Tıklama" value={num(t.clicks)}><span className="text-xs text-slate-500">CTR %{t.ctr} · TBM {money(t.cpc, cur)}</span></Tile>
        <Tile label="1000 gösterim maliyeti" value={money(t.cpm, cur)} />
        {singleGoal && (
          <Tile label={`Sonuç başı maliyet (${resultLabel[t.resultType]})`} value={money(t.costPerResult, cur)}><Delta v={report.change.costPerResult} invert /></Tile>
        )}
      </div>
      {!singleGoal && <p className="-mt-3 text-xs text-slate-400">Hesapta birden çok hedef (satın alma, form, mesaj) var; sonuç başı maliyet kampanya tablosunda kampanya bazında gösterilir.</p>}

      <Card>
        <h3 className="mb-3 font-semibold text-slate-900">Günlük harcama · {report.period.since} – {report.period.until}</h3>
        <DailyChart daily={report.daily} currency={cur} />
      </Card>
    </div>
  );
}
