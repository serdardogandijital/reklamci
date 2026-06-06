'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Users, TrendingUp, BarChart3 } from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { api } from '@/lib/api';
import type { AnalyticsData } from '@/lib/types';
import { useAppStore } from '@/store/app';
import { Card } from '@/components/ui/Card';
import { PageLoader } from '@/components/ui/Spinner';

type Period = 'day' | 'month' | 'year';

const periodLabel: Record<Period, string> = {
  day: 'Bugün',
  month: 'Bu Ay',
  year: 'Bu Yıl',
};

function StatCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  color: string;
}) {
  return (
    <Card>
      <div className="flex items-center gap-4">
        <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${color}`}>
          <Icon className="h-6 w-6" />
        </div>
        <div>
          <p className="text-sm text-slate-500">{label}</p>
          <p className="mt-0.5 text-2xl font-bold text-slate-900">{value}</p>
        </div>
      </div>
    </Card>
  );
}

export default function AnalyticsPage() {
  const { activeAccountId } = useAppStore();
  const [period, setPeriod] = useState<Period>('month');

  const { data, isLoading } = useQuery<AnalyticsData>({
    queryKey: ['analytics', period, activeAccountId],
    queryFn: () =>
      api
        .get('/analytics', { params: { accountId: activeAccountId, period } })
        .then((r) => r.data),
    enabled: !!activeAccountId,
  });

  if (isLoading) return <PageLoader />;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Analytics</h1>
          <p className="mt-1 text-sm text-slate-500">Platform istatistikleri</p>
        </div>

        {/* Periyot seçici */}
        <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
          {(Object.keys(periodLabel) as Period[]).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${
                period === p ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {periodLabel[p]}
            </button>
          ))}
        </div>
      </div>

      {/* Stat kartları */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          icon={Users}
          label="Contacts"
          value={data?.contacts ?? 0}
          color="bg-brand-100 text-brand-600"
        />
        <StatCard
          icon={TrendingUp}
          label="Conversions"
          value={data?.conversions ?? 0}
          color="bg-green-100 text-green-600"
        />
        <StatCard
          icon={BarChart3}
          label="Total Conversion"
          value={`${data?.totalConversion ?? 0}%`}
          color="bg-purple-100 text-purple-600"
        />
      </div>

      {/* Grafik */}
      <Card>
        <h2 className="mb-5 font-semibold text-slate-900">Zaman Serisi</h2>
        {!data?.series || data.series.length === 0 ? (
          <div className="flex h-64 items-center justify-center text-sm text-slate-400">
            Veri yok
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={data.series}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 12,
                  border: '1px solid #e2e8f0',
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line
                type="monotone"
                dataKey="contacts"
                name="Kontaklar"
                stroke="#4f46e5"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
              <Line
                type="monotone"
                dataKey="conversions"
                name="Dönüşümler"
                stroke="#10b981"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </Card>
    </div>
  );
}
