'use client';

import { useState } from 'react';
import { Radar, Crosshair, Target, ListChecks, ScanSearch } from 'lucide-react';
import { useAppStore } from '@/store/app';
import { LeadFinder } from '@/components/kesif/LeadFinder';
import { CompetitorPanel } from '@/components/kesif/CompetitorPanel';
import { AudiencePanel } from '@/components/kesif/AudiencePanel';
import { ProspectList } from '@/components/kesif/ProspectList';
import { AdRadarPanel } from '@/components/kesif/AdRadarPanel';
import { CompetitorLeadsPanel } from '@/features/reklam-radari/CompetitorLeadsPanel';

type Tab = 'leads' | 'competitor' | 'radar' | 'audience' | 'list';

const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: 'leads', label: 'Lead Bulucu', icon: Radar },
  { id: 'competitor', label: 'Rakip Analizi', icon: Crosshair },
  { id: 'radar', label: 'Reklam Radarı', icon: ScanSearch },
  { id: 'audience', label: 'Hedef Kitle', icon: Target },
  { id: 'list', label: 'Listem', icon: ListChecks },
];

export default function KesifPage() {
  const [tab, setTab] = useState<Tab>('leads');
  const [presetTerms, setPresetTerms] = useState<string[]>([]);
  const [radarTab, setRadarTab] = useState<'ads' | 'followers'>('ads');
  const accounts = useAppStore((s) => s.accounts);

  return (
    <div className="mx-auto max-w-6xl p-6">
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-slate-900">Keşif</h1>
        <p className="text-sm text-slate-500">İşletme bul, rakibi ve rakibin reklamlarını çöz, kitlesine reklamla ulaş.</p>
      </div>

      {accounts.length === 0 && (
        <div className="mb-4 rounded-lg border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Önce Ayarlar → Hesaplar'dan bir Instagram işletme hesabı bağlayın; sorgular o hesap üzerinden yapılır.
        </div>
      )}

      <div className="mb-5 flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              tab === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      <div hidden={tab !== 'leads'}>
        <LeadFinder />
      </div>
      <div hidden={tab !== 'competitor'}>
        <CompetitorPanel
          onUseTerms={(t) => {
            setPresetTerms(t);
            setTab('audience');
          }}
        />
      </div>
      {tab === 'radar' && (
        <>
          <div className="mb-4 inline-flex gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                ['ads', 'Rakip Reklamları'],
                ['followers', 'Rakip Takipçileri'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setRadarTab(id)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  radarTab === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div hidden={radarTab !== 'ads'}>
            <AdRadarPanel />
          </div>
          {radarTab === 'followers' && <CompetitorLeadsPanel />}
        </>
      )}
      <div hidden={tab !== 'audience'}>
        <AudiencePanel presetTerms={presetTerms} />
      </div>
      {tab === 'list' && <ProspectList />}
    </div>
  );
}
