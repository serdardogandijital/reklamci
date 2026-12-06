export interface TyStore {
  id: string;
  sellerId: string;
  name: string | null;
  status: string;
  lastSyncAt: string | null;
  connectedAt: string;
}

export interface TyIssue {
  code: string;
  severity: 'high' | 'medium' | 'low';
  message: string;
  count?: number;
}

export interface TySnapshot {
  orders: number;
  units: number;
  revenue: number;
  avgScore: number;
  avgImages: number;
  takenAt: string;
}

export interface TyOverview {
  store: TyStore;
  stats: { productCount: number; activeCount: number; zeroStock: number; avgScore: number; avgImages: number };
  baseline: TySnapshot | null;
  latest: TySnapshot | null;
  appliedChanges: number;
  topIssues: TyIssue[];
}

export interface TyDraft {
  title: string;
  description: string;
  reasons?: string[];
}

export interface TyChange {
  id: string;
  status: 'DRAFT' | 'SENT' | 'APPLIED' | 'FAILED';
  before: { title: string; description: string | null };
  after: TyDraft;
  error?: string | null;
  createdAt: string;
  product?: { title: string; contentId: string; images: string[] };
}

export interface TyProduct {
  id: string;
  contentId: string;
  title: string;
  categoryName: string | null;
  images: string[];
  salePrice: number | null;
  quantity: number;
  onSale: boolean;
  score: number | null;
  issues: TyIssue[];
  changes: Array<Pick<TyChange, 'id' | 'status' | 'after' | 'error'>>;
}

export interface TyImpact {
  connectedAt: string;
  windows: Array<{
    days: number;
    ready: boolean;
    readyAt?: string;
    before?: { orders: number; units: number; revenue: number };
    after?: { orders: number; units: number; revenue: number };
    change?: { orders: number | null; units: number | null; revenue: number | null };
  }>;
  quality: { scoreBefore: number; scoreNow: number; imagesBefore: number; imagesNow: number } | null;
  work: Record<string, number>;
  unavailable: string[];
}

export const tl = (n: number) =>
  new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 }).format(n);

export function apiError(e: unknown): string {
  const x = e as { response?: { data?: { message?: string } }; message?: string };
  return x?.response?.data?.message ?? x?.message ?? 'Bilinmeyen hata';
}
