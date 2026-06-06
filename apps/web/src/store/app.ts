'use client';

import { create } from 'zustand';
import type { InstagramAccount } from '@/lib/types';

interface AppState {
  activeAccountId: string | null;
  accounts: InstagramAccount[];
  setActiveAccountId: (id: string | null) => void;
  setAccounts: (accounts: InstagramAccount[]) => void;
}

export const useAppStore = create<AppState>((set) => ({
  activeAccountId: null,
  accounts: [],
  setActiveAccountId: (id) => set({ activeAccountId: id }),
  setAccounts: (accounts) =>
    set((state) => ({
      accounts,
      activeAccountId:
        state.activeAccountId ?? (accounts.length > 0 ? accounts[0].id : null),
    })),
}));
