'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { AuthShell } from '@/components/auth/AuthShell';

const GENERIC_MESSAGE =
  'Bu e-postayla bir hesap varsa şifre sıfırlama bağlantısını gönderdik. Gelen kutunu (ve gereksiz klasörünü) kontrol et.';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email: email.trim() });
    } catch {
      // Hesabın varlığını sızdırmamak için hata durumunda da aynı genel mesaj gösterilir.
    } finally {
      setLoading(false);
      setDone(true);
    }
  }

  return (
    <AuthShell title="Şifremi Unuttum" subtitle="E-postanı yaz, sana sıfırlama bağlantısı gönderelim">
      {done ? (
        <div className="flex flex-col gap-3">
          <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
            {GENERIC_MESSAGE}
          </p>
          <p className="text-xs text-slate-500">
            E-posta gelmezse destek ile iletişime geç; bağlantıyı sana elden iletebiliriz.
          </p>
        </div>
      ) : (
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
          <Button type="submit" size="lg" loading={loading} className="mt-2 w-full">
            Sıfırlama Bağlantısı Gönder
          </Button>
          <p className="text-xs text-slate-500">E-posta gelmezse destek ile iletişime geç.</p>
        </form>
      )}
      <p className="mt-6 text-center text-sm text-slate-500">
        <Link href="/login" className="font-medium text-brand-600 hover:underline">
          Girişe dön
        </Link>
      </p>
    </AuthShell>
  );
}
