# reklamci.ai — ürün yol haritası

Hedef: e-ticaret girişimcisinin dijital ihtiyaçlarını tek portalda karşılamak
(Instagram yönetimi, içerik, Meta reklam, Trendyol, görsel üretimi). Müşteri kendi
hesaplarını bağlar, kredi ile kullanır, platformun etkisini rakamla görür.

## Ortak temel
- [x] Kredi defteri (`credits/`): bakiye, harcama, hata olursa iade, yönetici yüklemesi, hoş geldin kredisi
- [x] Müşteri anahtarları şifreli saklama (`common/secret-box.ts`, AES-256-GCM)
- [x] Meta uyum: veri silme / yetki kaldırma, webhook imzası, gönderim güvenlik kapısı
- [x] Ayarlar › Krediler: bakiye, hareketler, yöneticiye elle kredi yükleme (`ADMIN_EMAILS`)
- [x] Ödeme: Shopier (ajanszero) kredi paketleri 500 TL→500 · 1.000 TL→1.100 · 2.000 TL→2.200 kredi; Shopier OSB → `POST /api/payments/shopier/osb` e-posta (ya da sipariş notundaki e-posta) ile yükler, eşleşmeyen sipariş Ayarlar › Krediler'de yöneticiye düşer. Env: `SHOPIER_OSB_USER`, `SHOPIER_OSB_KEY`, `SHOPIER_PAKETLER=urunId:kredi:fiyat,...`
- Görsel üretimi fiyatı: görsel başına 1 kredi
- [x] Meta token yenileme + IG token sağlık kontrolü (12 saatte bir), Redis ayrımı (6382), özel GitHub deposu
- [x] Açılış sayfası + fiyatlandırma + kayıt akışı (`/`; fiyatlar `components/landing/content.ts`, 19 Ara 2026)

## Trendyol (`trendyol/`)
- [x] Mağaza bağlama (satıcının kendi API anahtarı), ürün senkronu
- [x] İlan kalite puanı + eksik listesi (ücretsiz)
- [x] Başlangıç ölçümü (bağlanmadan önceki 30 gün) + günlük ölçüm
- [x] Etki raporu: önceki/sonraki 7-15-30 gün sipariş, adet, ciro
- [x] Tek tıkla başlık + açıklama taslağı → onay → Trendyol'a gönderim → durum takibi
- [ ] Görsel stüdyosu: arka plan değişimi, konsept/stilist çekim (düz ürün) — Ürün Kabini altyapısıyla
- [x] Eksik özellik (attribute) doldurma (AI izinli değerden seçer, onayla gönder), fiyat/stok uyarıları, soru-cevap analizi + tek tek onaylı cevap (19 Ara 2026; canlı mağazada yazma denenmedi)
- [x] Müşteri raporu `/trendyol/rapor` (yazdır → PDF)
- Sınır: görüntülenme, favori, mağaza ziyareti Trendyol satıcı API'sinde yok

## Instagram
- [x] Virale: profil optimizasyonu, içerik/reels fikirleri, rakip analizi, içerik analizi
- [x] Keşif: lead bulucu, rakip istihbaratı, hedef kitle
- [x] Otomasyon / AI Agent / Inbox / Broadcast (kod hazır, gerçek hesapla test bekliyor)
- [x] Reklam Radarı (Keşif › Reklam Radarı, 20 Ara 2026): rakip markaların Meta Reklam Kütüphanesi reklamları (ScrapeCreators) → AI ile hook/teklif/açı çözümleme, kazanan puanı (yayında kalma + kopya + gösterim sırası), kazanan haritası, içgörü + reklam fikirleri, Excel indirme · 5 kredi/tarama. **Sunucuya `SCRAPECREATORS_API_KEY` eklenmeli** (yoksa canlıda "henüz etkin değil" der)
- [x] Lead listesi Excel (.xlsx) indirme (bağımlılıksız `common/xlsx.ts`)
- [ ] Kreatif Turnuvası (yerel reklam-panel'de çalışıyor; App Review onayından sonra taşınacak)
- [x] Tek sayfalık "Profil Karnesi": puan + hatalar + içerik planı (`/karne`)
- [x] İstatistik paneli (erişim, etkileşim, en iyi gönderiler; `/karne`)

## Meta Ads
- [x] Reklam hesabı bağlama (OAuth `ads_management`, `ads_read`; kullanıcı token'ı şifreli) + başlangıç ölçümü
- [x] Raporlama paneli (harcama, sonuç, ROAS, günlük grafik, kampanya kırılımı, önceki dönem karşılaştırması)
- [x] AI analiz (3 kredi) + kampanya durdur/başlat + kampanya bütçesi (CBO) düzenleme
- [x] AI reklam planı → taslak → Meta'da DURAKLATILMIŞ kampanya/reklam seti (+link reklamı) oluşturma (19 Ara 2026; canlı hesapta denenmedi)
- [x] Reklam seti bütçesi düzenleme; haftalık e-posta raporu (pazartesi 09:00, hesap başına aç/kapa)
- [ ] Kreatif değişimi
- Not: başka kullanıcıların reklam hesabı için `ads_management` Advanced Access (App Review) gerekir


## Instagram Karnesi (6 Ara 2026)
- [x] `/karne`: hesap istatistikleri (erişim, profil ziyareti, etkileşim, kaydetme, paylaşım, bağlantı tıklaması; önceki döneme göre), günlük erişim + yeni takipçi grafiği, son 24 gönderinin erişim/izlenme/kaydetme/paylaşım tablosu, format ortalamaları
- [x] AI karne (3 kredi): 0-100 puan, iyi gidenler, hatalar + çözüm, 8 içerik fikri (Reels kancalı), haftalık plan

## Meta App Review (6 Ara 2026 başvuru taslağı)
- [x] 8 izin taslakta + İngilizce açıklamalar (docs/meta-app-review.md)
- [x] Her izin için ekran kaydı, veri işleme formu, inceleyici talimatları — **7 Ara 2026 gönderildi** (submission 1164850263132575), sonuç bekleniyor
- [ ] Onay gelince müşteri hesaplarıyla DM / yorum / reklam canlı testi
- [ ] Doğrudan DM gönderimi Meta #2534037 "iş parçacığı sahibi değil" — IG uygulaması › Ayarlar › Mesajlar › Bağlı araçlar › "Mesajlara erişime izin ver" açık olmalı (yorumdan özel yanıt çalışıyor)

## Hesap ve e-posta (19 Ara 2026)
- [x] Şifremi unuttum / şifre sıfırlama (1 saatlik tek kullanımlık bağlantı), yöneticinin Ayarlar › Krediler'den sıfırlama bağlantısı üretmesi
- [x] E-posta altyapısı (`mail/`, Resend): hoş geldin, kredi yüklendi, haftalık reklam raporu
- [ ] **RESEND_API_KEY + MAIL_FROM** sunucuya eklenmeli (reklamci.ai alan adı Resend'de doğrulanmalı); o zamana kadar e-postalar atlanır
- [ ] Görsel stüdyosu: geçerli OPENAI_API_KEY gerekli (bulunan tüm anahtarlar 401)
