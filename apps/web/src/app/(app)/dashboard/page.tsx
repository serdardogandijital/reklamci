'use client';

import { useQuery } from '@tanstack/react-query';
import { Users, Zap, MessageSquare, TrendingUp, ArrowUpRight, Bot, Send, Shirt } from 'lucide-react';
import { api } from '@/lib/api';
import type { AnalyticsData } from '@/lib/types';
import { useAppStore } from '@/store/app';
import { Card } from '@/components/ui/Card';
import { PageLoader } from '@/components/ui/Spinner';

interface StatCardProps {
  icon: React.ElementType;
  label: string;
  value: string | number;
  change?: string;
  color?: string;
}

function StatCard({ icon: Icon, label, value, change, color = 'brand' }: StatCardProps) {
  return (
    <Card>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
          {change && (
            <p className="mt-1 flex items-center gap-0.5 text-xs text-green-600">
              <ArrowUpRight className="h-3 w-3" />
              {change}
            </p>
          )}
        </div>
        <div
          className={`flex h-10 w-10 items-center justify-center rounded-xl ${
            color === 'brand'
              ? 'bg-brand-100 text-brand-600'
              : color === 'green'
                ? 'bg-green-100 text-green-600'
                : color === 'purple'
                  ? 'bg-purple-100 text-purple-600'
                  : 'bg-amber-100 text-amber-600'
          }`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </Card>
  );
}

export default function DashboardPage() {
  const { activeAccountId } = useAppStore();

  const { data, isLoading } = useQuery<AnalyticsData>({
    queryKey: ['analytics', 'day', activeAccountId],
    queryFn: () =>
      api
        .get('/analytics', { params: { accountId: activeAccountId, period: 'day' } })
        .then((r) => r.data),
    enabled: !!activeAccountId,
  });

  if (isLoading) return <PageLoader />;

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
        <p className="mt-1 text-sm text-slate-500">Genel bakış ve özet istatistikler</p>
      </div>

      {/* Stat kartları */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={Users}
          label="Toplam Kontak"
          value={data?.contacts ?? 0}
          change="Bu ay +12%"
          color="brand"
        />
        <StatCard
          icon={Zap}
          label="Dönüşümler"
          value={data?.conversions ?? 0}
          change="+8% dün"
          color="green"
        />
        <StatCard
          icon={TrendingUp}
          label="Dönüşüm Oranı"
          value={`${data?.totalConversion ?? 0}%`}
          color="purple"
        />
        <StatCard
          icon={MessageSquare}
          label="Aktif Konuşmalar"
          value={data?.series?.[data.series.length - 1]?.contacts ?? 0}
          color="amber"
        />
      </div>

      {/* Hızlı erişim */}
      <div className="mt-8">
        <h2 className="mb-4 text-base font-semibold text-slate-700">Hızlı Erişim</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              title: 'Ürün Kabini',
              desc: 'Ürün fotoğrafını AI ile manken çekimine dönüştür · Ekstra',
              href: '/urun-kabini',
              color: 'bg-indigo-50 hover:bg-indigo-100',
              icon: Shirt,
              textColor: 'text-indigo-700',
            },
            {
              title: 'İçerik Üret',
              desc: 'Virale araçlarıyla içerik oluştur',
              href: '/virale',
              color: 'bg-pink-50 hover:bg-pink-100',
              icon: TrendingUp,
              textColor: 'text-pink-700',
            },
            {
              title: 'AI Agent',
              desc: 'DM otomasyonu + ChatGPT tarzı sohbet',
              href: '/ai-agent',
              color: 'bg-violet-50 hover:bg-violet-100',
              icon: Bot,
              textColor: 'text-violet-700',
            },
            {
              title: 'Mesajlar',
              desc: 'Gelen kutusu ve konuşmalar',
              href: '/inbox',
              color: 'bg-sky-50 hover:bg-sky-100',
              icon: MessageSquare,
              textColor: 'text-sky-700',
            },
            {
              title: 'Otomasyonlar',
              desc: 'Keyword ve yorum-DM kuralları',
              href: '/automations',
              color: 'bg-amber-50 hover:bg-amber-100',
              icon: Zap,
              textColor: 'text-amber-700',
            },
            {
              title: 'Broadcast',
              desc: 'Toplu mesaj gönderimi',
              href: '/broadcasts',
              color: 'bg-emerald-50 hover:bg-emerald-100',
              icon: Send,
              textColor: 'text-emerald-700',
            },
          ].map((item) => (
            <a
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-xl p-4 transition-colors ${item.color}`}
            >
              <div className={`rounded-lg bg-white p-2 shadow-sm`}>
                <item.icon className={`h-5 w-5 ${item.textColor}`} />
              </div>
              <div>
                <p className={`font-medium ${item.textColor}`}>{item.title}</p>
                <p className="text-xs text-slate-500">{item.desc}</p>
              </div>
            </a>
          ))}
        </div>
      </div>

      {!activeAccountId && (
        <div className="mt-8 rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center">
          <p className="text-base font-medium text-slate-700">Instagram hesabı bağlı değil</p>
          <p className="mt-1 text-sm text-slate-500">
            Üstteki &quot;Hesap Bağla&quot; butonuna tıklayarak hesabını ekle.
          </p>
        </div>
      )}
    </div>
  );
}
