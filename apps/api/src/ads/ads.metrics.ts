/**
 * Meta Insights satırını sade metriklere çevirir — saf fonksiyonlar.
 */
export interface RawInsight {
  spend?: string;
  impressions?: string;
  reach?: string;
  clicks?: string;
  ctr?: string;
  cpc?: string;
  cpm?: string;
  frequency?: string;
  date_start?: string;
  campaign_id?: string;
  campaign_name?: string;
  actions?: Array<{ action_type: string; value: string }>;
  action_values?: Array<{ action_type: string; value: string }>;
}

export interface Metrics {
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  ctr: number;
  cpc: number;
  cpm: number;
  frequency: number;
  purchases: number;
  revenue: number;
  roas: number;
  leads: number;
  messages: number;
  results: number;
  costPerResult: number;
  resultType: 'purchase' | 'lead' | 'message' | 'click';
}

const n = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Aynı olayın birden çok adı var; ilk bulunanı al (çift saymamak için toplama YAPMA). */
function pick(list: RawInsight['actions'], types: string[]): number {
  for (const t of types) {
    const hit = list?.find((a) => a.action_type === t);
    if (hit) return n(hit.value);
  }
  return 0;
}

const PURCHASE = ['omni_purchase', 'purchase', 'offsite_conversion.fb_pixel_purchase'];
const LEAD = ['lead', 'onsite_conversion.lead_grouped', 'offsite_conversion.fb_pixel_lead'];
const MESSAGE = ['onsite_conversion.messaging_conversation_started_7d', 'onsite_conversion.total_messaging_connection'];

export function toMetrics(row: RawInsight | undefined): Metrics {
  const spend = n(row?.spend);
  const purchases = pick(row?.actions, PURCHASE);
  const revenue = pick(row?.action_values, PURCHASE);
  const leads = pick(row?.actions, LEAD);
  const messages = pick(row?.actions, MESSAGE);
  const clicks = n(row?.clicks);
  const [results, resultType]: [number, Metrics['resultType']] = purchases
    ? [purchases, 'purchase']
    : leads
      ? [leads, 'lead']
      : messages
        ? [messages, 'message']
        : [clicks, 'click'];
  return {
    spend: r2(spend),
    impressions: n(row?.impressions),
    reach: n(row?.reach),
    clicks,
    ctr: r2(n(row?.ctr)),
    cpc: r2(n(row?.cpc)),
    cpm: r2(n(row?.cpm)),
    frequency: r2(n(row?.frequency)),
    purchases,
    revenue: r2(revenue),
    roas: spend ? r2(revenue / spend) : 0,
    leads,
    messages,
    results,
    costPerResult: results ? r2(spend / results) : 0,
    resultType,
  };
}

/** YYYY-MM-DD (UTC değil, hesabın yerel günü için Meta tarih dizgisi yeterli). */
export function dayString(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Bugün hariç son `days` gün: [since, until]. */
export function lastDays(days: number, now = new Date()): { since: string; until: string } {
  const until = new Date(now.getTime() - 86_400_000);
  const since = new Date(until.getTime() - (days - 1) * 86_400_000);
  return { since: dayString(since), until: dayString(until) };
}

export function pctChange(before: number, after: number): number | null {
  if (!before) return after ? null : 0;
  return Math.round(((after - before) / before) * 1000) / 10;
}
