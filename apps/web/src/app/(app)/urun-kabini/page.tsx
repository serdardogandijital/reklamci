'use client';

// Ürün Kabini — reklamci.ai ekstra hizmeti. Uygulama aynı alan adında /urun-kabini-app altında çalışır
// ve reklamci.ai oturumunu (localStorage) kullanarak otomatik giriş yapar.
export default function UrunKabiniPage() {
  return (
    <iframe
      src="/urun-kabini-app/"
      title="Ürün Kabini"
      className="block h-full w-full border-0 bg-slate-50"
      allow="clipboard-write"
    />
  );
}
