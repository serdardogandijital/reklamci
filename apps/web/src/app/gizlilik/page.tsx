export const metadata = { title: 'Gizlilik Politikası — reklamci.ai' };

export default function Page() {
  return (
    <main className="mx-auto max-w-3xl p-8 space-y-4">
      <h1 className="text-2xl font-semibold">Gizlilik Politikası</h1>
      <p>Veri sorumlusu: Serdar Doğan (Türkiye). İletişim: serdardoganmarka@gmail.com</p>
      <h2 className="text-lg font-medium">Topladığımız veriler</h2>
      <p>
        Instagram/Facebook ile bağladığınız işletme hesabının profil bilgileri, gönderileri, yorumları ve
        mesajları; erişim anahtarı (yalnızca sizin adınıza işlem yapmak için); oluşturduğunuz otomasyon ve kişi kayıtları.
      </p>
      <h2 className="text-lg font-medium">Kullanım amacı</h2>
      <p>Mesaj/yorum otomasyonu, AI yanıt önerileri, CRM ve analiz. Veriler satılmaz ve reklam profillemesi için kullanılmaz.</p>
      <h2 className="text-lg font-medium">Veri işleyenler</h2>
      <p>Anthropic PBC (ABD) — AI yanıt üretimi; barındırma sağlayıcımız (Türkiye/Almanya).</p>
      <h2 className="text-lg font-medium">Silme ve haklarınız</h2>
      <p>
        Uygulamayı Facebook'tan kaldırdığınızda veya talep ettiğinizde verileriniz silinir.{' '}
        <a className="underline" href="/veri-silme">Veri silme sayfası</a>.
      </p>
    </main>
  );
}
