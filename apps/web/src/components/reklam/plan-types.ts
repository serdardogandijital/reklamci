export type Goal = 'sales' | 'messages' | 'traffic' | 'followers';

export const GOAL_LABEL: Record<Goal, string> = {
  sales: 'Satış',
  messages: 'Mesaj',
  traffic: 'Web trafiği',
  followers: 'Takipçi / profil ziyareti',
};

export const CTA_LABEL: Record<string, string> = {
  SHOP_NOW: 'Hemen alışveriş yap',
  LEARN_MORE: 'Daha fazla bilgi al',
  ORDER_NOW: 'Sipariş ver',
  CONTACT_US: 'Bize ulaşın',
  SIGN_UP: 'Kaydol',
  GET_OFFER: 'Teklif al',
  BOOK_NOW: 'Rezervasyon yap',
};

export interface PlanInput {
  goal: Goal;
  dailyBudget: number;
  product: string;
  url?: string;
  igProfile?: string;
  audienceNote?: string;
}

export interface PlanAdSet {
  name: string;
  dailyBudget: number;
  ageMin: number;
  ageMax: number;
  genders: 'all' | 'male' | 'female';
  interests: Array<{ id: string; name: string }>;
  note?: string;
}

export interface PlanAd {
  primaryText: string;
  headline: string;
  description?: string;
  cta: string;
}

export interface AdPlan {
  objective: string;
  campaignName: string;
  adSets: PlanAdSet[];
  ads: PlanAd[];
  rationale: string;
}

export interface PublishResult {
  ok: boolean;
  campaignId?: string;
  adSetIds: string[];
  creativeIds: string[];
  adIds: string[];
  warnings: string[];
  error?: string;
  failedStep?: string;
}

export interface AdDraft {
  id: string;
  adAccountId: string;
  input: PlanInput;
  plan: AdPlan;
  status: 'DRAFT' | 'PUBLISHING' | 'PUBLISHED' | 'FAILED';
  metaCampaignId: string | null;
  result: PublishResult | null;
  error: string | null;
  createdAt: string;
}

export interface AdSetRow {
  id: string;
  name: string;
  status: string;
  effectiveStatus: string;
  dailyBudget: number | null;
  lifetimeBudget: number | null;
}

export const STATUS_LABEL: Record<AdDraft['status'], string> = {
  DRAFT: 'Taslak',
  PUBLISHING: 'Oluşturuluyor',
  PUBLISHED: "Meta'da (duraklatılmış)",
  FAILED: 'Hata',
};
