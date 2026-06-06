'use client';

import { useRouter } from 'next/navigation';
import { LogOut, Bell } from 'lucide-react';
import { AccountSelector } from './AccountSelector';

export function AppHeader() {
  const router = useRouter();

  function handleLogout() {
    localStorage.removeItem('reklamci_token');
    router.push('/login');
  }

  return (
    <header className="flex h-14 items-center justify-between border-b border-slate-100 bg-white px-6">
      <AccountSelector />

      <div className="flex items-center gap-2">
        <button
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
          title="Bildirimler"
        >
          <Bell className="h-4 w-4" />
        </button>
        <button
          onClick={handleLogout}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
          title="Çıkış Yap"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
