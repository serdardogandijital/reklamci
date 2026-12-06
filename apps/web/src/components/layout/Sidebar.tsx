'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Zap,
  Bot,
  Eye,
  TrendingUp,
  MessageSquare,
  Users,
  Send,
  BarChart2,
  Settings,
  Radar,
  Shirt,
  Store,
  Megaphone,
  GraduationCap,
  MessagesSquare,
} from 'lucide-react';
import { cn } from '@/lib/cn';

const navItems = [
  { href: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { href: '/virale', icon: Eye, label: 'Virale' },
  { href: '/kesif', icon: Radar, label: 'Keşif' },
  { href: '/karne', icon: GraduationCap, label: 'Instagram Karnesi' },
  { href: '/reklam', icon: Megaphone, label: 'Reklam' },
  { href: '/trendyol', icon: Store, label: 'Trendyol' },
  { href: '/urun-kabini', icon: Shirt, label: 'Ürün Kabini' },
  { href: '/ai-agent', icon: Bot, label: 'AI Agent' },
  { href: '/inbox', icon: MessageSquare, label: 'Inbox' },
  { href: '/yorumlar', icon: MessagesSquare, label: 'Yorumlar' },
  { href: '/automations', icon: Zap, label: 'Automations' },
  { href: '/broadcasts', icon: Send, label: 'Broadcasts' },
  { href: '/growth', icon: TrendingUp, label: 'Growth' },
  { href: '/contacts', icon: Users, label: 'Contacts' },
  { href: '/analytics', icon: BarChart2, label: 'Analytics' },
  { href: '/settings', icon: Settings, label: 'Settings' },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex h-screen w-16 flex-col items-center border-r border-slate-100 bg-white py-4">
      {/* Logo */}
      <Link
        href="/dashboard"
        className="mb-6 flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white"
      >
        <span className="text-sm font-black">r</span>
      </Link>

      {/* Nav items */}
      <nav className="flex flex-1 flex-col gap-1">
        {navItems.map(({ href, icon: Icon, label }) => {
          const isActive = pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              title={label}
              className={cn(
                'group relative flex h-10 w-10 items-center justify-center rounded-xl transition-all',
                isActive
                  ? 'bg-brand-600 text-white'
                  : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700',
              )}
            >
              <Icon className="h-5 w-5" />
              {/* Tooltip */}
              <span className="pointer-events-none absolute left-full ml-3 whitespace-nowrap rounded-lg bg-slate-800 px-2 py-1 text-xs font-medium text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
                {label}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Free plan badge */}
      <div className="mt-auto flex flex-col items-center gap-1">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50">
          <span className="text-xs font-bold text-amber-600">F</span>
        </div>
        <span className="text-[10px] font-medium text-slate-400">Free</span>
      </div>
    </aside>
  );
}
