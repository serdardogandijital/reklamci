export interface PostRow {
  id: string;
  type: string;
  caption: string;
  permalink: string | null;
  thumbnail: string | null;
  timestamp: string;
  likes: number;
  comments: number;
  reach: number;
  views: number;
  saves: number;
  shares: number;
  interactions: number;
  engagementRate: number;
}

export interface IgReport {
  account: { id: string; username: string; name: string | null; picture: string | null; followers: number; mediaCount: number };
  period: { days: number; since: string; until: string };
  totals: Record<string, number>;
  previous: Record<string, number>;
  followers: Array<{ date: string; value: number }>;
  reach: Array<{ date: string; value: number }>;
  posts: PostRow[];
  byType: Array<{ type: string; count: number; avgReach: number; avgEngagementRate: number }>;
  postsPerWeek: number;
}

export interface IgAdvice {
  score: number;
  summary: string;
  strengths: string[];
  mistakes: Array<{ title: string; fix: string }>;
  ideas: Array<{ format: string; title: string; hook: string; why: string }>;
  weeklyPlan: string;
}

export const typeLabel: Record<string, string> = { REELS: 'Reels', CAROUSEL: 'Carousel', FEED: 'Gönderi', STORY: 'Hikâye' };
export const num = (n: number) => new Intl.NumberFormat('tr-TR').format(n);

export function pct(cur: number, prev: number | undefined): number | null {
  if (!prev) return null;
  return Math.round(((cur - prev) / prev) * 1000) / 10;
}

export function apiError(e: unknown): string {
  const x = e as { response?: { data?: { message?: string } }; message?: string };
  return x?.response?.data?.message ?? x?.message ?? 'Bilinmeyen hata';
}
