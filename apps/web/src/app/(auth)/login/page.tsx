'use client';

import { Suspense, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { postLoginPath, SESSION_EXPIRED_MESSAGE, SESSION_TOKEN_KEY } from '@/lib/session';
import type { AuthResponse } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

const DEMO_EMAIL = 'demo@reklamci.ai';
const DEMO_PASSWORD = 'demo1234';

function SessionNotice() {
  const searchParams = useSearchParams();
  if (searchParams.get('reset') === 'ok') {
    return (
      <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
        Şifren güncellendi. Yeni şifrenle giriş yapabilirsin.
      </p>
    );
  }
  if (searchParams.get('reason') !== 'session-expired') return null;

  return (
    <p role="status" className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
      {SESSION_EXPIRED_MESSAGE}
    </p>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  async function signIn(credentials: { email: string; password: string }) {
    const { data } = await api.post<AuthResponse>('/auth/login', credentials);
    localStorage.setItem(SESSION_TOKEN_KEY, data.accessToken);
    router.replace(postLoginPath(window.location));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await signIn({ email, password });
    } catch {
      setError('E-posta veya şifre hatalı. Lütfen tekrar deneyin.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin() {
    setError('');
    setDemoLoading(true);
    try {
      await signIn({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
    } catch {
      setError('Demo hesabına girilemedi. API çalışıyor mu kontrol et.');
    } finally {
      setDemoLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 to-brand-50/30 p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="mb-8 text-center">
          <Link href="/" className="text-3xl font-black tracking-tight">
            reklamci<span className="text-brand-600">.ai</span>
          </Link>
          <p className="mt-2 text-sm text-slate-500">Instagram, Meta reklam ve Trendyol tek panelde</p>
        </div>

        {/* Kart */}
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-lg">
          <h2 className="mb-1 text-xl font-semibold text-slate-900">Giriş Yap</h2>
          <p className="mb-6 text-sm text-slate-500">Hesabına hoş geldin</p>

          <Suspense fallback={null}>
            <SessionNotice />
          </Suspense>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Input
              label="E-posta"
              type="email"
              placeholder="ornek@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
            <Input
              label="Şifre"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
            <Link
              href="/sifremi-unuttum"
              className="-mt-2 self-end text-xs font-medium text-brand-600 hover:underline"
            >
              Şifremi unuttum
            </Link>

            {error && (
              <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</div>
            )}

            <Button type="submit" size="lg" loading={loading} className="mt-2 w-full">
              Giriş Yap
            </Button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs font-medium uppercase tracking-wide text-slate-400">veya</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <Button
            type="button"
            size="lg"
            variant="secondary"
            loading={demoLoading}
            onClick={handleDemoLogin}
            className="w-full"
          >
            Demo Hesabıyla Gir
          </Button>
          <p className="mt-2 text-center text-xs text-slate-400">Kayıt gerekmez, tek tıkla dene</p>

          <p className="mt-6 text-center text-sm text-slate-500">
            Hesabın yok mu?{' '}
            <Link href="/signup" className="font-medium text-brand-600 hover:underline">
              Ücretsiz başla
            </Link>
          </p>
        </div>
        <p className="mt-4 text-center text-xs text-slate-400">
          <a href="/privacy" className="hover:underline">Privacy</a> · <a href="/terms" className="hover:underline">Terms</a> ·{' '}
          <a href="/veri-silme" className="hover:underline">Veri silme</a>
        </p>
      </div>
    </div>
  );
}
