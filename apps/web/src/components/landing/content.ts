/** Açılış sayfası metinleri ve fiyatları — tek yerden yönetilir. */

export const WELCOME_CREDITS = 20;

export const MODULES = [
  {
    key: 'instagram',
    title: 'Instagram',
    lead: 'Profilini puanlar, ne paylaşacağını söyler, mesajlara 7/24 cevap verir.',
    points: [
      'Profil karnesi: 0-100 puan, hatalar ve çözümleri',
      'Erişim, etkileşim ve en iyi gönderiler tek ekranda',
      'Reels kancalı içerik fikirleri ve haftalık plan',
      'AI agent ile DM ve yorumlara otomatik yanıt',
    ],
  },
  {
    key: 'reklam',
    title: 'Meta Reklam',
    lead: 'Harcamayı, sonucu ve ROAS’ı görürsün; neyin çalışmadığını AI söyler.',
    points: [
      'Harcama, sonuç, ROAS ve günlük grafik',
      'Önceki döneme göre karşılaştırma',
      'AI analiz: hangi kampanya para yakıyor',
      'Kampanya durdur / başlat, bütçe düzenle',
    ],
  },
  {
    key: 'trendyol',
    title: 'Trendyol',
    lead: 'İlanlarını puanlar, tek tıkla düzeltir ve etkisini siparişle ölçer.',
    points: [
      'İlan kalite puanı ve eksik listesi (ücretsiz)',
      'Başlık + açıklama taslağı, onayla gönder',
      'Önceki / sonraki 7-15-30 gün sipariş ve ciro',
      'Mağazan kendi API anahtarınla bağlanır',
    ],
  },
] as const;

export const STEPS = [
  { title: 'Ücretsiz hesap aç', text: `Kart gerekmez, ${WELCOME_CREDITS} hoş geldin kredisi hesabına yüklenir.` },
  { title: 'Hesaplarını bağla', text: 'Instagram, reklam hesabı ve Trendyol mağazanı birkaç tıkla bağla.' },
  { title: 'Farkı rakamla gör', text: 'Bağlandığın günden önceki ve sonraki sonuçlar yan yana durur.' },
] as const;

export const PACKAGES = [
  { price: 500, credits: 500, bonus: 0, highlight: false },
  { price: 1000, credits: 1100, bonus: 100, highlight: true },
  { price: 2000, credits: 2200, bonus: 200, highlight: false },
] as const;

/** Kaynak: apps/api/src/credits/credits.service.ts → CREDIT_COST */
export const COSTS = [
  { label: 'Trendyol ilan kalite puanı', credits: 0 },
  { label: 'Trendyol başlık + açıklama önerisi (ürün başına)', credits: 1 },
  { label: 'Ürün görseli üretimi (görsel başına)', credits: 1 },
  { label: 'Instagram profil karnesi', credits: 3 },
  { label: 'Meta reklam AI analizi', credits: 3 },
] as const;

export const FAQ = [
  {
    q: 'Abonelik var mı?',
    a: 'Hayır. Kredi alırsın, kullandıkça düşer. Aylık zorunlu ödeme yok.',
  },
  {
    q: 'İşlem başarısız olursa kredim gider mi?',
    a: 'Gitmez. Bir AI işlemi hata verirse harcanan kredi otomatik iade edilir.',
  },
  {
    q: 'Hesaplarım güvende mi?',
    a: 'Bağlantılar resmi Meta ve Trendyol API’leriyle yapılır. Anahtarların şifreli saklanır; bağlantıyı istediğin an kaldırabilirsin.',
  },
  {
    q: 'Kredi nasıl yüklenir?',
    a: 'Ayarlar › Krediler’den paketi seçip Shopier ile ödersin. Ödeme onaylanınca kredi kendiliğinden yüklenir.',
  },
] as const;

export function formatTL(value: number) {
  return `${value.toLocaleString('tr-TR')} TL`;
}
