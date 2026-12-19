'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { SESSION_TOKEN_KEY } from '@/lib/session';

const NAV = [
  { href: '#ozellikler', label: 'Özellikler' },
  { href: '#nasil', label: 'Nasıl çalışır' },
  { href: '#fiyat', label: 'Fiyatlar' },
  { href: '#sss', label: 'SSS' },
];

export function LandingHeader() {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    setSignedIn(Boolean(localStorage.getItem(SESSION_TOKEN_KEY)));
  }, []);

  return (
    <header className="sticky top-0 z-20 border-b border-slate-100 bg-white/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="text-xl font-black tracking-tight">
          reklamci<span className="text-brand-600">.ai</span>
        </Link>
        <nav aria-label="Sayfa bölümleri" className="hidden gap-6 text-sm text-slate-600 md:flex">
          {NAV.map((item) => (
            <a key={item.href} href={item.href} className="transition-colors hover:text-slate-900">
              {item.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {signedIn ? (
            <Link
              href="/dashboard"
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-700"
            >
              Panele git
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100"
              >
                Giriş yap
              </Link>
              <Link
                href="/signup"
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-700"
              >
                Ücretsiz başla
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
