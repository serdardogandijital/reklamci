import Link from 'next/link';
import { cn } from '@/lib/cn';
import { COSTS, FAQ, PACKAGES, WELCOME_CREDITS, formatTL } from './content';

export function Pricing() {
  return (
    <section id="fiyat" className="scroll-mt-20 py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight text-slate-900">Kullandığın kadar öde</h2>
        <p className="mt-3 max-w-2xl text-slate-600">
          Abonelik yok. Kredi alırsın, AI işlemlerinde düşer. Kayıtta {WELCOME_CREDITS} kredi hediye.
        </p>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {PACKAGES.map((p) => (
            <div
              key={p.price}
              className={cn(
                'relative rounded-2xl bg-white p-6 ring-1',
                p.highlight ? 'shadow-lg ring-2 ring-brand-600' : 'ring-slate-200',
              )}
            >
              {p.highlight && (
                <span className="absolute -top-3 left-6 rounded-full bg-brand-600 px-3 py-1 text-xs font-medium text-white">
                  En çok tercih edilen
                </span>
              )}
              <p className="text-sm text-slate-500">{formatTL(p.price)}</p>
              <p className="mt-2 text-3xl font-black tabular-nums text-slate-900">
                {p.credits.toLocaleString('tr-TR')}{' '}
                <span className="text-base font-medium text-slate-500">kredi</span>
              </p>
              <p className="mt-1 h-5 text-sm font-medium text-emerald-600">
                {p.bonus > 0 ? `+${p.bonus} kredi bonus` : ''}
              </p>
              <Link
                href="/signup"
                className={cn(
                  'mt-6 block rounded-lg px-4 py-2.5 text-center text-sm font-medium transition-colors',
                  p.highlight
                    ? 'bg-brand-600 text-white hover:bg-brand-700'
                    : 'bg-slate-100 text-slate-800 hover:bg-slate-200',
                )}
              >
                Hesap aç, sonra yükle
              </Link>
            </div>
          ))}
        </div>

        <div className="mt-12 rounded-2xl bg-slate-50 p-6 ring-1 ring-slate-200">
          <h3 className="font-semibold text-slate-900">Ne kaç kredi?</h3>
          <dl className="mt-4 divide-y divide-slate-200">
            {COSTS.map((c) => (
              <div key={c.label} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                <dt className="text-slate-700">{c.label}</dt>
                <dd className="shrink-0 font-medium tabular-nums text-slate-900">
                  {c.credits === 0 ? 'Ücretsiz' : `${c.credits} kredi`}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-xs text-slate-500">
            Panel, raporlar ve hesap bağlama ücretsizdir; kredi yalnızca AI işlemlerinde düşer.
          </p>
        </div>
      </div>
    </section>
  );
}

export function Faq() {
  return (
    <section id="sss" className="scroll-mt-20 bg-slate-50 py-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight text-slate-900">Sık sorulanlar</h2>
        <div className="mt-8 space-y-3">
          {FAQ.map((f) => (
            <details key={f.q} className="group rounded-xl bg-white p-5 ring-1 ring-slate-200">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-slate-900 [&::-webkit-details-marker]:hidden">
                {f.q}
                <span
                  aria-hidden
                  className="text-xl leading-none text-slate-400 transition-transform group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FinalCta() {
  return (
    <section className="py-20">
      <div className="mx-auto max-w-4xl px-4 text-center sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight text-slate-900">
          Önce bak, sonra karar ver.
        </h2>
        <p className="mt-3 text-slate-600">
          Hesabını aç, {WELCOME_CREDITS} krediyle profil karneni ve ilan puanlarını gör.
        </p>
        <Link
          href="/signup"
          className="mt-8 inline-block rounded-lg bg-brand-600 px-8 py-3 font-medium text-white shadow-sm transition-colors hover:bg-brand-700"
        >
          Ücretsiz başla
        </Link>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-slate-100 py-8">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-sm text-slate-500 sm:flex-row sm:px-6">
        <p>© {new Date().getFullYear()} reklamci.ai</p>
        <nav aria-label="Yasal" className="flex gap-5">
          <Link href="/gizlilik" className="hover:text-slate-800">Gizlilik</Link>
          <Link href="/sartlar" className="hover:text-slate-800">Kullanım şartları</Link>
          <Link href="/veri-silme" className="hover:text-slate-800">Veri silme</Link>
        </nav>
      </div>
    </footer>
  );
}
