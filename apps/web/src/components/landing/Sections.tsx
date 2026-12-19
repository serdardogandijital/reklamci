import Link from 'next/link';
import { BarChart3, Check, Instagram, ShoppingBag } from 'lucide-react';
import { MODULES, STEPS, WELCOME_CREDITS } from './content';

const MODULE_ICONS = { instagram: Instagram, reklam: BarChart3, trendyol: ShoppingBag } as const;

export function Hero() {
  return (
    <section className="bg-gradient-to-b from-brand-50/60 to-white">
      <div className="mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6 sm:pt-24">
        <p className="mb-4 inline-flex rounded-full bg-white px-3 py-1 text-xs font-medium text-brand-700 ring-1 ring-brand-100">
          E-ticaret girişimcileri için tek panel
        </p>
        <h1 className="max-w-3xl text-4xl font-black leading-tight tracking-tight text-slate-900 sm:text-5xl">
          Instagram, Meta reklamları ve Trendyol mağazan tek yerde.
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-600">
          Hesaplarını bağla; reklamci.ai profilini puanlasın, reklamındaki kaçağı bulsun, ilanlarını
          düzeltsin. Bağlandığın günden sonra neyin değiştiğini sipariş ve ciroyla görürsün.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            href="/signup"
            className="rounded-lg bg-brand-600 px-6 py-3 font-medium text-white shadow-sm transition-colors hover:bg-brand-700"
          >
            Ücretsiz başla
          </Link>
          <a
            href="#fiyat"
            className="rounded-lg px-6 py-3 font-medium text-slate-700 ring-1 ring-slate-200 transition-colors hover:bg-slate-50"
          >
            Fiyatları gör
          </a>
        </div>
        <p className="mt-4 text-sm text-slate-500">
          Kart gerekmez · {WELCOME_CREDITS} hoş geldin kredisi · Abonelik yok
        </p>
      </div>
    </section>
  );
}

export function Modules() {
  return (
    <section id="ozellikler" className="scroll-mt-20 py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight text-slate-900">Üç kanal, tek panel</h2>
        <p className="mt-3 max-w-2xl text-slate-600">
          Ayrı ayrı araçlara, ajans raporlarına ve tablolara gerek kalmadan.
        </p>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {MODULES.map((m) => {
            const Icon = MODULE_ICONS[m.key];
            return (
              <article key={m.key} className="rounded-2xl border border-slate-200 bg-white p-6">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <h3 className="mt-4 text-lg font-semibold text-slate-900">{m.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{m.lead}</p>
                <ul className="mt-4 space-y-2">
                  {m.points.map((p) => (
                    <li key={p} className="flex gap-2 text-sm text-slate-700">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />
                      {p}
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function Steps() {
  return (
    <section id="nasil" className="scroll-mt-20 bg-slate-50 py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight text-slate-900">Nasıl çalışır?</h2>
        <ol className="mt-10 grid gap-6 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-2xl bg-white p-6 ring-1 ring-slate-200">
              <span className="text-sm font-semibold tabular-nums text-brand-600">{i + 1}</span>
              <h3 className="mt-2 font-semibold text-slate-900">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
