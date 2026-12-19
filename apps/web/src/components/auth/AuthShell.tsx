import type { ReactNode } from 'react';
import Link from 'next/link';

/** Giriş/kayıt sayfalarıyla aynı görünüm: logo + beyaz kart. */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 to-brand-50/30 p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Link href="/" className="text-3xl font-black tracking-tight">
            reklamci<span className="text-brand-600">.ai</span>
          </Link>
          <p className="mt-2 text-sm text-slate-500">Instagram, Meta reklam ve Trendyol tek panelde</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-lg">
          <h2 className="mb-1 text-xl font-semibold text-slate-900">{title}</h2>
          <p className="mb-6 text-sm text-slate-500">{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  );
}

export function apiErrorMessage(err: unknown, fallback: string): string {
  const msg = (err as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(', ');
  return typeof msg === 'string' ? msg : fallback;
}
