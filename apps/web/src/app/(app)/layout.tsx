'use client';

import { useEffect, type ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Sidebar } from '@/components/layout/Sidebar';
import { AppHeader } from '@/components/layout/AppHeader';
import { loginPath, SESSION_TOKEN_KEY } from '@/lib/session';

export default function AppLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!localStorage.getItem(SESSION_TOKEN_KEY)) {
      router.replace(loginPath(window.location));
    }
  }, [router]);

  // Virale tam tuval (kendi header + sol paneli var) → global header ve padding gizli
  const fullBleed = pathname?.startsWith('/virale') || pathname?.startsWith('/urun-kabini');

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        {!fullBleed && <AppHeader />}
        <main className={`flex-1 overflow-y-auto ${fullBleed ? '' : 'p-6'}`}>{children}</main>
      </div>
    </div>
  );
}
