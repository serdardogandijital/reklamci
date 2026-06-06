import Link from 'next/link';

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="text-5xl font-black tracking-tight">
        reklamci<span className="text-brand-600">.ai</span>
      </h1>
      <p className="max-w-xl text-lg text-slate-600">
        Instagram için AI agent, otomasyon, CRM ve içerik üretimi. Tek platform.
      </p>
      <div className="flex gap-3">
        <Link
          href="/login"
          className="rounded-lg bg-brand-600 px-6 py-3 font-semibold text-white hover:bg-brand-700"
        >
          Giriş Yap
        </Link>
        <Link
          href="/signup"
          className="rounded-lg border border-slate-300 px-6 py-3 font-semibold hover:bg-slate-50"
        >
          Ücretsiz Başla
        </Link>
      </div>
    </main>
  );
}
