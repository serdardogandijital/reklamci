export const metadata = { title: 'Gizlilik Politikası — reklamci.ai' };

export default function Page() {
  return (
    <main className="mx-auto max-w-3xl p-8 space-y-4">
      <h1 className="text-2xl font-semibold">Gizlilik Politikası</h1>
      <p className="text-sm text-slate-500"><a className="underline" href="/privacy">English</a></p>
      <p>Veri sorumlusu: Serdar Doğan (Türkiye). İletişim: serdardoganmarka@gmail.com</p>
      <h2 className="text-lg font-medium">Topladığımız veriler</h2>
      <p>
        Instagram/Facebook ile bağladığınız işletme hesabının profil bilgileri, gönderileri, yorumları, mesajları ve
        istatistikleri; seçtiğiniz reklam hesaplarının kampanya ve performans verileri; bağladığınız pazar yeri mağazasının
        (ör. Trendyol) ürün bilgileri ve toplam satış rakamları (müşterilerinizin kişisel verileri saklanmaz); erişim anahtarları
        (şifreli, yalnızca sizin adınıza işlem yapmak için); oluşturduğunuz otomasyon ve kişi kayıtları.
      </p>
      <h2 className="text-lg font-medium">Kullanım amacı</h2>
      <p>Mesaj/yorum otomasyonu, AI yanıt önerileri, CRM, Instagram karnesi, reklam raporu ve sizin onayınızla yapılan kampanya değişiklikleri, ürün içeriği iyileştirme. Veriler satılmaz ve reklam profillemesi için kullanılmaz.</p>
      <h2 className="text-lg font-medium">Veri işleyenler</h2>
      <p>Anthropic PBC (ABD) — AI yanıt üretimi; barındırma sağlayıcımız (Avrupa Birliği).</p>
      <h2 className="text-lg font-medium">Silme ve haklarınız</h2>
      <p>
        Uygulamayı Facebook'tan kaldırdığınızda veya talep ettiğinizde verileriniz silinir.{' '}
        <a className="underline" href="/veri-silme">Veri silme sayfası</a>.
      </p>
    </main>
  );
}
