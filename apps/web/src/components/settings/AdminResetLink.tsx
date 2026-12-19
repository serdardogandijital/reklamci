'use client';

import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { apiErrorMessage } from '@/components/auth/AuthShell';

interface ResetLinkResponse {
  email: string;
  link: string;
  expiresInMinutes: number;
}

/** Yönetici: e-posta gönderilemediğinde müşteriye WhatsApp'tan iletilecek sıfırlama bağlantısı. */
export function AdminResetLink() {
  const [email, setEmail] = useState('');
  const [copied, setCopied] = useState(false);

  const create = useMutation({
    mutationFn: () =>
      api.post<ResetLinkResponse>('/auth/admin/reset-link', { email: email.trim() }).then((r) => r.data),
    onMutate: () => setCopied(false),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate();
  };

  async function copy(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Card>
      <h2 className="mb-1 font-semibold text-slate-900">Şifre sıfırlama bağlantısı oluştur (yönetici)</h2>
      <p className="mb-4 text-sm text-slate-500">
        Bağlantı 1 saat geçerli ve tek kullanımlık. Müşteriye WhatsApp&apos;tan ilet.
      </p>
      <form onSubmit={submit} className="flex max-w-xl flex-wrap items-end gap-3">
        <div className="min-w-[240px] flex-1">
          <Input
            label="Kullanıcı e-postası"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <Button type="submit" loading={create.isPending} disabled={!email.trim()}>
          Oluştur
        </Button>
      </form>
      {create.isError && (
        <p className="mt-3 text-sm text-red-600">{apiErrorMessage(create.error, 'Bağlantı oluşturulamadı.')}</p>
      )}
      {create.data && (
        <div className="mt-4 flex max-w-xl flex-col gap-2">
          <p className="text-xs text-slate-500">{create.data.email} için bağlantı:</p>
          <div className="flex items-center gap-2">
            <input
              readOnly
              value={create.data.link}
              onFocus={(e) => e.target.select()}
              className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700"
            />
            <Button type="button" variant="secondary" size="sm" onClick={() => copy(create.data.link)}>
              {copied ? 'Kopyalandı' : 'Kopyala'}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
