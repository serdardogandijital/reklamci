'use client';

import { Suspense, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { AuthShell, apiErrorMessage } from '@/components/auth/AuthShell';

function ResetForm() {
  const router = useRouter();
  const token = useSearchParams().get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (password.length < 8) return setError('Şifre en az 8 karakter olmalı.');
    if (password !== confirm) return setError('Şifreler eşleşmiyor.');
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, password });
      router.replace('/login?reset=ok');
    } catch (err) {
      setError(apiErrorMessage(err, 'Şifre güncellenemedi. Yeni bağlantı iste.'));
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
        Bağlantı eksik ya da hatalı.{' '}
        <Link href="/sifremi-unuttum" className="font-medium underline">
          Yeni bağlantı iste
        </Link>
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <Input
        label="Yeni şifre"
        type="password"
        placeholder="En az 8 karakter"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
        minLength={8}
        autoComplete="new-password"
      />
      <Input
        label="Yeni şifre (tekrar)"
        type="password"
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        required
        autoComplete="new-password"
      />
      {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</div>}
      <Button type="submit" size="lg" loading={loading} className="mt-2 w-full">
        Şifreyi Güncelle
      </Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell title="Yeni Şifre Belirle" subtitle="Hesabın için yeni bir şifre seç">
      <Suspense fallback={null}>
        <ResetForm />
      </Suspense>
      <p className="mt-6 text-center text-sm text-slate-500">
        <Link href="/login" className="font-medium text-brand-600 hover:underline">
          Girişe dön
        </Link>
      </p>
    </AuthShell>
  );
}
