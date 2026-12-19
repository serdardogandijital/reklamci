import type { TyImpact } from './types';

export interface TyStockAlert {
  id: string;
  contentId: string;
  title: string;
  quantity: number;
}

export interface TyPriceAlert {
  id: string;
  contentId: string;
  title: string;
  before: number;
  after: number;
  changePct: number;
  changedAt: string;
}

export interface TyAlerts {
  outOfStock: { count: number; items: TyStockAlert[] };
  lowStock: { count: number; items: TyStockAlert[] };
  priceChanged: { count: number; items: TyPriceAlert[] };
}

export interface TyAttrItem {
  attributeId: number;
  attributeName: string;
  required: boolean;
  allowCustom: boolean;
  attributeValueId: number | null;
  value: string;
  reason?: string;
  options: Array<{ id: number; name: string }>;
}

export interface TyAttrChange {
  id: string;
  status: 'DRAFT' | 'SENT' | 'APPLIED' | 'FAILED';
  after: { items: TyAttrItem[] };
  error?: string | null;
  createdAt: string;
  product?: { title: string; contentId: string; images: string[] };
}

export interface TyQnaTheme {
  title: string;
  count: number;
  suggestion: string;
  examples: string[];
}

export interface TyAnswerDraft {
  id: string;
  questionId: string;
  questionText: string;
  productName: string | null;
  askedAt: string | null;
  draft: string;
  status: 'DRAFT' | 'SENT' | 'FAILED';
  error: string | null;
  sentAt: string | null;
  needsEdit: boolean;
}

export interface TyQnaState {
  analysis: { id: string; createdAt: string; questionCount: number; waitingCount: number; themes: TyQnaTheme[] } | null;
  drafts: TyAnswerDraft[];
}

export interface TyReport {
  store: { id: string; name: string; sellerId: string; connectedAt: string };
  generatedAt: string;
  impact: TyImpact;
  scoreTrend: Array<{ date: string; avgScore: number; kind: string }>;
  improvements: Array<{ id: string; type: string; status: string; appliedAt: string | null; product: string; contentId: string; summary: string }>;
  answersSent: number;
}
