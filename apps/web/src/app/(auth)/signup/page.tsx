'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import type { AuthResponse } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Şifre en az 8 karakter olmalı.');
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post<AuthResponse>('/auth/signup', {
        name,
        email,
        password,
      });
      localStorage.setItem('reklamci_token', data.accessToken);
      router.push('/dashboard');
    } catch {
      setError('Kayıt oluşturulamadı. Bu e-posta zaten kullanımda olabilir.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 to-brand-50/30 p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-black tracking-tight">
            reklamci<span className="text-brand-600">.ai</span>
          </h1>
          <p className="mt-2 text-sm text-slate-500">Instagram AI Otomasyon Platformu</p>
        </div>

        {/* Kart */}
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-lg">
          <h2 className="mb-1 text-xl font-semibold text-slate-900">Ücretsiz Başla</h2>
          <p className="mb-6 text-sm text-slate-500">14 gün ücretsiz, kart gerekmez</p>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <Input
              label="İsim Soyisim"
              type="text"
              placeholder="Adın Soyadın"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoComplete="name"
            />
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
              placeholder="En az 8 karakter"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="new-password"
            />

            {error && (
              <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</div>
            )}

            <Button type="submit" size="lg" loading={loading} className="mt-2 w-full">
              Hesap Oluştur
            </Button>
          </form>

          <p className="mt-4 text-center text-xs text-slate-400">
            Devam ederek{' '}
            <span className="underline">Kullanım Şartlarını</span> ve{' '}
            <span className="underline">Gizlilik Politikasını</span> kabul etmiş olursunuz.
          </p>

          <p className="mt-4 text-center text-sm text-slate-500">
            Zaten hesabın var mı?{' '}
            <Link href="/login" className="font-medium text-brand-600 hover:underline">
              Giriş yap
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
