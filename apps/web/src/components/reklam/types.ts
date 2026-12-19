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

export interface Campaign {
  id: string;
  name: string;
  status: string;
  effectiveStatus: string;
  objective: string;
  dailyBudget: number | null;
  metrics: Metrics;
}

export interface AdsReport {
  account: { id: string; actId: string; name: string; currency: string; connectedAt: string };
  period: { days: number; since: string; until: string };
  total: Metrics;
  previous: Metrics;
  change: { spend: number | null; results: number | null; costPerResult: number | null; roas: number | null };
  daily: Array<{ date: string; spend: number; results: number; revenue: number }>;
  campaigns: Campaign[];
  baseline: Metrics | null;
}

export interface AdsAdvice {
  summary: string;
  findings: Array<{ severity: 'high' | 'medium' | 'low'; title: string; detail: string }>;
  actions: Array<{ title: string; why: string; campaign?: string; type: string }>;
}

export interface AdAccount {
  id: string;
  actId: string;
  name: string;
  currency: string;
  weeklyReport?: boolean;
  weeklyReportSentAt?: string | null;
}

export interface AvailableAccount {
  actId: string;
  name: string;
  currency: string;
  active: boolean;
  business: string | null;
  connected: boolean;
}

export const resultLabel: Record<Metrics['resultType'], string> = {
  purchase: 'satın alma',
  lead: 'form',
  message: 'mesaj',
  click: 'tıklama',
};

export function money(n: number, currency = 'TRY') {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency, maximumFractionDigits: n >= 100 ? 0 : 2 }).format(n);
}
export const num = (n: number) => new Intl.NumberFormat('tr-TR').format(n);

export function apiError(e: unknown): string {
  const x = e as { response?: { data?: { message?: string } }; message?: string };
  return x?.response?.data?.message ?? x?.message ?? 'Bilinmeyen hata';
}
