'use client';

import { X } from 'lucide-react';
import { money } from './types';
import { AdPlan, CTA_LABEL, PlanAd, PlanAdSet } from './plan-types';

const box = 'rounded border border-slate-200 px-2 py-1 text-sm disabled:bg-slate-50';

function AdSetFields({ s, i, onChange, readOnly }: { s: PlanAdSet; i: number; onChange: (x: PlanAdSet) => void; readOnly: boolean }) {
  const set = <K extends keyof PlanAdSet>(k: K, val: PlanAdSet[K]) => onChange({ ...s, [k]: val });
  return (
    <div className="rounded-lg border border-slate-100 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <input aria-label={`${i + 1}. reklam seti adı`} value={s.name} disabled={readOnly} onChange={(e) => set('name', e.target.value)} className={`${box} min-w-[200px] flex-1 font-medium`} />
        <label className="flex items-center gap-1 text-xs text-slate-500">
          Günlük TL
          <input aria-label="Reklam seti günlük bütçe" inputMode="numeric" value={s.dailyBudget} disabled={readOnly} onChange={(e) => set('dailyBudget', Number(e.target.value) || 0)} className={`${box} w-20 text-right`} />
        </label>
        <label className="flex items-center gap-1 text-xs text-slate-500">
          Yaş
          <input aria-label="Yaş alt sınırı" inputMode="numeric" value={s.ageMin} disabled={readOnly} onChange={(e) => set('ageMin', Number(e.target.value) || 18)} className={`${box} w-14 text-right`} />
          –
          <input aria-label="Yaş üst sınırı" inputMode="numeric" value={s.ageMax} disabled={readOnly} onChange={(e) => set('ageMax', Number(e.target.value) || 65)} className={`${box} w-14 text-right`} />
        </label>
        <select aria-label="Cinsiyet" value={s.genders} disabled={readOnly} onChange={(e) => set('genders', e.target.value as PlanAdSet['genders'])} className={box}>
          <option value="all">Herkes</option>
          <option value="female">Kadın</option>
          <option value="male">Erkek</option>
        </select>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-slate-500">Türkiye ·</span>
        {s.interests.length === 0 && <span className="text-slate-400">geniş hedefleme (ilgi alanı yok)</span>}
        {s.interests.map((it) => (
          <span key={it.id} className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-indigo-700">
            {it.name}
            {!readOnly && (
              <button type="button" aria-label={`${it.name} ilgi alanını çıkar`} onClick={() => set('interests', s.interests.filter((x) => x.id !== it.id))}>
                <X className="h-3 w-3" />
              </button>
            )}
          </span>
        ))}
      </div>
      {s.note && <p className="mt-2 text-xs text-slate-500">{s.note}</p>}
    </div>
  );
}

function AdFields({ a, i, onChange, readOnly }: { a: PlanAd; i: number; onChange: (x: PlanAd) => void; readOnly: boolean }) {
  const set = <K extends keyof PlanAd>(k: K, val: PlanAd[K]) => onChange({ ...a, [k]: val });
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-slate-100 p-3">
      <p className="text-xs font-semibold text-slate-400">Varyant {i + 1}</p>
      <textarea aria-label="Reklam metni" rows={3} maxLength={600} value={a.primaryText} disabled={readOnly} onChange={(e) => set('primaryText', e.target.value)} className={box} />
      <div className="flex flex-wrap gap-2">
        <input aria-label="Başlık" maxLength={60} value={a.headline} disabled={readOnly} onChange={(e) => set('headline', e.target.value)} className={`${box} flex-1 font-medium`} />
        <input aria-label="Açıklama" maxLength={90} value={a.description ?? ''} disabled={readOnly} onChange={(e) => set('description', e.target.value)} placeholder="Açıklama" className={`${box} flex-1`} />
        <select aria-label="Düğme" value={a.cta} disabled={readOnly} onChange={(e) => set('cta', e.target.value)} className={box}>
          {Object.entries(CTA_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </div>
    </div>
  );
}

export function PlanFields({ plan, onChange, readOnly }: { plan: AdPlan; onChange: (p: AdPlan) => void; readOnly: boolean }) {
  const total = plan.adSets.reduce((a, s) => a + s.dailyBudget, 0);
  const at = <T,>(list: T[], i: number, x: T) => list.map((y, j) => (j === i ? x : y));
  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-slate-700">Kampanya adı <span className="text-xs font-normal text-slate-400">({plan.objective})</span></span>
        <input value={plan.campaignName} disabled={readOnly} onChange={(e) => onChange({ ...plan, campaignName: e.target.value })} className={box} />
      </label>
      <div>
        <p className="mb-2 text-xs font-semibold uppercase text-slate-400">Reklam setleri · toplam {money(total)} / gün</p>
        <div className="flex flex-col gap-2">
          {plan.adSets.map((s, i) => (
            <AdSetFields key={i} s={s} i={i} readOnly={readOnly} onChange={(x) => onChange({ ...plan, adSets: at(plan.adSets, i, x) })} />
          ))}
        </div>
      </div>
      <div>
        <p className="mb-2 text-xs font-semibold uppercase text-slate-400">Reklam metinleri</p>
        <div className="flex flex-col gap-2">
          {plan.ads.map((a, i) => (
            <AdFields key={i} a={a} i={i} readOnly={readOnly} onChange={(x) => onChange({ ...plan, ads: at(plan.ads, i, x) })} />
          ))}
        </div>
      </div>
      {plan.rationale && (
        <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
          <p className="mb-1 text-xs font-semibold uppercase text-slate-400">Gerekçe</p>
          {plan.rationale}
        </div>
      )}
    </div>
  );
}
