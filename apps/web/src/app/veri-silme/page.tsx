'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

type Status = { status: string; kind?: string; completedAt?: string };

function Inner() {
  const code = useSearchParams().get('code');
  const [data, setData] = useState<Status | null>(null);

  useEffect(() => {
    if (!code) return;
    fetch(`/api/meta/deletion-status/${encodeURIComponent(code)}`)
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData({ status: 'ERROR' }));
  }, [code]);

  return (
    <main className="mx-auto max-w-2xl p-8 space-y-4">
      <h1 className="text-2xl font-semibold">Veri Silme</h1>
      <p>
        reklamci.ai, Facebook/Instagram hesabınızla bağladığınız verileri (hesap bilgisi, erişim anahtarı,
        kişiler, konuşmalar, otomasyonlar) talebiniz üzerine kalıcı olarak siler.
      </p>
      {code && (
        <div className="rounded border p-4">
          <p className="text-sm text-gray-500">Onay kodu: {code}</p>
          <p className="font-medium">
            {!data && 'Sorgulanıyor…'}
            {data?.status === 'COMPLETED' && '✅ Verileriniz silindi.'}
            {data?.status === 'PENDING' && '⏳ Talebiniz işleniyor.'}
            {data?.status === 'NOT_FOUND' && 'Bu koda ait talep bulunamadı.'}
            {data?.status === 'ERROR' && 'Durum şu an alınamadı, lütfen tekrar deneyin.'}
          </p>
        </div>
      )}
      <h2 className="text-lg font-medium">Nasıl talep edilir?</h2>
      <ol className="list-decimal pl-6 space-y-1">
        <li>Facebook → Ayarlar → Uygulamalar ve Web Siteleri → SerdarHub → Kaldır, "verilerimi sil" seçeneğini işaretleyin; ya da</li>
        <li>serdardoganmarka@gmail.com adresine yazın, 30 gün içinde silinir.</li>
      </ol>
    </main>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Inner />
    </Suspense>
  );
}
