'use client';

import type { ReactNode } from 'react';

export interface ProfileMetrics {
  sampleSize: number;
  avgLikes: number;
  avgComments: number;
  engagementRate: number | null;
  postsPerWeek: number | null;
  lastPostAt: string | null;
  formatMix: Record<string, { count: number; avgEngagement: number }>;
  bestWeekdays: { day: string; avgEngagement: number }[];
  bestHours: { hour: number; avgEngagement: number }[];
  topHashtags: { tag: string; count: number }[];
  mentions: string[];
  topPosts: {
    permalink: string | null;
    caption: string;
    likes: number;
    comments: number;
    format: string;
    timestamp: string | null;
    thumbnail: string | null;
  }[];
}

export interface ProfileSummary {
  username: string;
  name: string | null;
  bio: string | null;
  website: string | null;
  profilePicUrl: string | null;
  followers: number | null;
  following: number | null;
  mediaCount: number | null;
  engagementRate: number | null;
  postsPerWeek: number | null;
  lastPostAt: string | null;
  publicEmail: string | null;
  publicPhone: string | null;
  metrics: ProfileMetrics;
}

export type ProspectStatus = 'NEW' | 'CONTACTED' | 'TALKING' | 'WON' | 'LOST';

export const STATUS_LABEL: Record<ProspectStatus, string> = {
  NEW: 'Yeni',
  CONTACTED: 'Ulaşıldı',
  TALKING: 'Görüşülüyor',
  WON: 'Kazanıldı',
  LOST: 'Kaybedildi',
};

export function fmtNum(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—';
  if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} Mn`;
  if (n >= 10_000) return `${(n / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} B`;
  return n.toLocaleString('tr-TR');
}

export function fmtPct(n: number | null | undefined): string {
  return n === null || n === undefined ? '—' : `%${n.toLocaleString('tr-TR', { maximumFractionDigits: 2 })}`;
}

export function fmtDate(s: string | null | undefined): string {
  if (!s) return '—';
  return new Date(s).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function errMsg(err: unknown): string {
  const e = err as { response?: { data?: { message?: string | string[] } }; message?: string };
  const m = e?.response?.data?.message ?? e?.message ?? 'Bilinmeyen hata';
  return Array.isArray(m) ? m.join(', ') : m;
}

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string }) {
  const { label, className, ...rest } = props;
  return (
    <label className="flex flex-col gap-1">
      {label && <span className="text-sm font-medium text-slate-700">{label}</span>}
      <textarea
        className={`rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 ${className ?? ''}`}
        {...rest}
      />
    </label>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2">
      <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className="text-base font-semibold tabular-nums text-slate-900">{value}</div>
      {hint && <div className="text-[11px] text-slate-500">{hint}</div>}
    </div>
  );
}

export function ErrorBox({ error }: { error: unknown }) {
  if (!error) return null;
  return <div className="rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700">{errMsg(error)}</div>;
}

export function Avatar({ src, name }: { src: string | null | undefined; name: string }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" referrerPolicy="no-referrer" />;
  }
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-pink-400 to-purple-500 text-sm font-bold text-white">
      {name.charAt(0).toUpperCase()}
    </div>
  );
}
