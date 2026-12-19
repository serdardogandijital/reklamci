/**
 * Haftalık reklam raporu: zamanlama kontrolü, özet hesabı, e-posta HTML'i — saf fonksiyonlar.
 */
import { mailLayout } from '../mail/mail.service';
import { Metrics, pctChange } from './ads.metrics';

const TZ = 'Europe/Istanbul';

function istanbulParts(d: Date): { date: string; weekday: string; hour: number } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, weekday: get('weekday'), hour: Number(get('hour')) };
}

/** Pazartesi 09:00'dan sonra (İstanbul) ve bugün henüz gönderilmediyse true. */
export function weeklyDue(now: Date, sentAt: Date | null): boolean {
  const p = istanbulParts(now);
  if (p.weekday !== 'Mon' || p.hour < 9) return false;
  return !sentAt || istanbulParts(sentAt).date !== p.date;
}

/** Bugünün İstanbul gece yarısı (UTC). Türkiye 2016'dan beri sabit UTC+3. */
export function istanbulDayStart(now: Date): Date {
  return new Date(`${istanbulParts(now).date}T00:00:00+03:00`);
}

export interface CampaignPerf {
  name: string;
  metrics: Metrics;
}

export interface WeeklySummary {
  current: Metrics;
  previous: Metrics;
  change: { spend: number | null; results: number | null; costPerResult: number | null; roas: number | null };
  best: CampaignPerf | null;
  worst: CampaignPerf | null;
}

/**
 * En iyi: sonucu olan kampanyalardan sonuç başı maliyeti en düşük.
 * En kötü: toplam harcamanın en az %5'ini almış kampanyalardan sonuçsuz olan ya da sonuç başı maliyeti en yüksek.
 */
export function weeklySummary(current: Metrics, previous: Metrics, campaigns: CampaignPerf[]): WeeklySummary {
  const spent = campaigns.filter((c) => c.metrics.spend > 0);
  const withResults = spent.filter((c) => c.metrics.results > 0).sort((a, b) => a.metrics.costPerResult - b.metrics.costPerResult);
  const best = withResults[0] ?? null;
  const significant = spent.filter((c) => c !== best && c.metrics.spend >= current.spend * 0.05);
  const cost = (c: CampaignPerf) => (c.metrics.results ? c.metrics.costPerResult : Number.POSITIVE_INFINITY);
  const worst = [...significant].sort((a, b) => cost(b) - cost(a) || b.metrics.spend - a.metrics.spend)[0] ?? null;
  return {
    current,
    previous,
    change: {
      spend: pctChange(previous.spend, current.spend),
      results: pctChange(previous.results, current.results),
      costPerResult: pctChange(previous.costPerResult, current.costPerResult),
      roas: pctChange(previous.roas, current.roas),
    },
    best,
    worst,
  };
}

const RESULT_LABEL: Record<Metrics['resultType'], string> = { purchase: 'satın alma', lead: 'form', message: 'mesaj', click: 'tıklama' };

function money(n: number, currency: string): string {
  try {
    return new Intl.NumberFormat('tr-TR', { style: 'currency', currency, maximumFractionDigits: 2 }).format(n);
  } catch {
    return `${n} ${currency}`;
  }
}

const delta = (v: number | null) => (v === null ? '' : ` (${v > 0 ? '+' : ''}${v}%)`);

export function weeklyLines(s: WeeklySummary, currency: string): string[] {
  const c = s.current;
  const label = RESULT_LABEL[c.resultType];
  const lines = [
    `Harcama: ${money(c.spend, currency)}${delta(s.change.spend)}`,
    `Sonuç: ${c.results} ${label}${delta(s.change.results)}`,
    `Sonuç başı maliyet: ${c.results ? money(c.costPerResult, currency) : '—'}${c.results ? delta(s.change.costPerResult) : ''}`,
  ];
  if (c.purchases) lines.push(`ROAS: ${c.roas}x${delta(s.change.roas)}`);
  if (s.best) lines.push(`En iyi kampanya: ${s.best.name} — sonuç başı ${money(s.best.metrics.costPerResult, currency)}`);
  if (s.worst) {
    const w = s.worst.metrics;
    lines.push(`Dikkat isteyen kampanya: ${s.worst.name} — ${w.results ? `sonuç başı ${money(w.costPerResult, currency)}` : `${money(w.spend, currency)} harcama, sonuç yok`}`);
  }
  return lines;
}

export function weeklyEmail(accountName: string, currency: string, s: WeeklySummary, appUrl: string): { subject: string; html: string } {
  const title = `${accountName}: haftalık reklam özeti`;
  const intro = s.current.spend
    ? 'Son 7 günün rakamları, önceki 7 güne göre değişimle birlikte:'
    : 'Son 7 günde bu reklam hesabında harcama olmadı.';
  const paragraphs = s.current.spend ? [intro, ...weeklyLines(s, currency)] : [intro];
  return {
    subject: `Haftalık reklam raporu — ${accountName}`,
    html: mailLayout(title, paragraphs, { label: 'Raporu aç', url: `${appUrl.replace(/\/$/, '')}/reklam` }),
  };
}
