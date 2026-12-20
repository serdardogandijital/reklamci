# Reklam Radarı — Rakip Takipçi Listesi: Mailerfind Referans Modeli

> Araştırma tarihi: 2026-12-20 · Kaynak: mailerfind.com, help.mailerfind.com (herkese açık sayfalar) + app.mailerfind.com'un herkese açık JS bundle'ı ve locale dosyaları
> Bu belge Reklam Radarı'na eklenecek "rakip takipçilerini çek → e-posta/telefon bul → filtrele → CSV/XLSX indir" özelliğinin hedef çıktısını tanımlar. Kod değildir; kabul kriterleri ve sözleşme niteliğindedir.
> **Canlı uygulama doğrulaması (2026-12-20):** app.mailerfind.com'un herkese açık bundle'ı (`/static/js/main.222732f0.js`) ve locale dosyaları (`/locales/en/DataTable.json`, `Component.ExportPopUp.json`, `Component.ExportPreview.json`, `Component.FilterPanel.json`, `Component.ColumnsPanel.json`, `Enrichment.json`, `Exports.index.json`, `ProspectDetail.json`) incelendi; Mailerfind'in dışa aktarılabilir sütun anahtarları, varsayılan sütunları, export akışı, filtre paneli ve zenginleştirme kaynak etiketleri buradan doğrulandı (bkz. §1.1). Buna karşın Mailerfind'in sunucu tarafında ürettiği **literal CSV başlık metni** (ör. `phone_number` mı `Phone` mı yazıldığı, BOM/ayraç) hesap açmadan hâlâ doğrulanamaz; §4'teki CSV başlıkları Reklam Radarı'nın kendi standardıdır.

## 1. Mailerfind ne sunuyor (kanıtlı özet)

| Konu | Mailerfind davranışı | Kaynak |
| --- | --- | --- |
| Analiz kaynağı | Instagram için Followers, Following, Comments, Hashtag, Location, Keyword; Twitter/X Followers–Following; Google Maps işletmeler | help: *How analyses work* |
| Takipçi çekme | Rakip/herhangi bir herkese açık IG hesabının takipçilerini analiz eder; hesabı bağlamak gerekmez | help: *Follower Analysis* |
| E-posta/telefon kaynağı | **İki kaynak:** (1) Herkese açık profilde yayınlanmışsa doğrudan profil verisi (bio / iletişim); (2) profil web sitesi içerip e-posta/telefon yoksa **Enrich AI** lead'in web sitesine girip e-posta ve telefonu bulur (AI kredisi harcar) | help: *Follower Analysis*, *Data enrichment with AI*, ana sayfa "Finds email and phone from their website" |
| Doğrulama | E-posta doğrulaması ayrı adım: kampanya Review ekranında MillionVerifier (valid / invalid / unknown), kullanıcının kendi MillionVerifier kredisiyle | help: *How to verify your campaign's emails* |
| Kredi | Profil başına e-posta kontrolü 1 kredi (bulunsa da bulunmasa da); e-posta bulma oranı ortalama %9–45 | mailerfind.com/pricing SSS |
| Alanlar (dokümante) | Ad soyad, kullanıcı adı, e-posta, telefon, web sitesi, sektör/niş, konum/şehir, ülke, dil, cinsiyet, kişi/şirket, B2B/B2C, takipçi sayısı, takip edilen sayısı, gönderi sayısı, işletme hesabı mı, doğrulanmış hesap mı, biyografi, etkileşim (ort. beğeni, ort. yorum, etkileşim oranı), e-posta tipi (B2B kurumsal alan adı / B2C ücretsiz e-posta) | ana sayfa, help: *Data enrichment with AI*, *Filtering leads*, *Account Finder*, *How to export your leads* |
| Filtreler | Kaynak analizler (birleştirme + kişi tekrarı yok); Bio içerir; Kullanıcı adı içerir; Şehir; Takipçi min–maks; Takip edilen; İşletme hesabı; E-posta tipi (B2B/B2C); Telefonu var / E-postası var / Web sitesi var; kampanya filtreleri | help: *How to filter your leads and create lists* |
| Gelişmiş dışa aktarma filtreleri | E-postası olan / Web sitesi olan / Telefonu olan (birden fazlası seçilirse **VE**); hiçbiri seçilmezse iletişim verisi olmayanlar dahil tüm hesaplar; e-posta alt filtresi: Tümü (önerilen) / Sadece B2B / Sadece B2C. Sadece indirilen dosyayı etkiler, listeyi değiştirmez | help: *How to export your leads* |
| Varsayılan dışa aktarma | Yalnızca e-postası olan lead'ler ("Users with email" filtresi açık) | help: *How to export your leads* |
| Biçimler | CSV veya Excel; dosya çok büyükse veya Excel seçilirse e-posta ile gönderilir; "View exports" ile aynı ayarlarla yeniden indirme; Smartlead / Instantly / lemlist / Meta Ads / HTTP otomasyonuna doğrudan gönderim | help: *How to export your leads*, integrations sayfası |
| Şablon değişkenleri (canlı) | `username`, `first_name`, `last_name`, `email`, `website`, `phone` + zenginleştirme değişkenleri + `unsubscribe_link`; boş alanlar boş bırakılır | help: *Variable fields*; canlı bundle + locale |
| Dışa aktarma sütunları (canlı) | Dosya sütunları tablodaki **görünür sütunlardır**: Export Preview "Your export always matches what you see there" der; istek `columns` alanında görünür sütunların exportKey/id listesini tablo sırasıyla taşır. Kullanıcı Columns panelinden sütun açıp kapatır; kilitli sütunlar hep görünür | canlı bundle `main.222732f0.js`, `Component.ExportPreview.json`, `Component.ColumnsPanel.json` |
| Varsayılan IG/X dışa aktarma sütunları (canlı) | Görünür: `username` (kilitli, "Name And Username"), `first_name`, `email`, `phone_number`, `followers`, `biography` (+ eşleşme modunda `matched_keywords`/`matched_hashtags`). Gizli: `full_name`, `website`, `following`, `gender`, `entity_type`, `b2b_b2c`, `country`, `language`, `niche`, `account_age`, `avg_likes`, `avg_comments`, `engagement_rate` | canlı bundle (§1.1) |
| Dışa aktarılmayan UI sütunları (canlı) | `email_provider`, `email_status`, `source_type` (Platform), `qualification`, `is_verified`, `added_by` — tabloda görünür ama `exportKey: null` olduğundan dosyaya girmez | canlı bundle |
| Güven düzeyi (canlı) | Mailerfind'de lead başına güven/confidence alanı **yoktur**; yerine e-posta doğrulama durumu (MillionVerifier: valid / invalid / catch-all / unknown), zenginleştirme kaynağı etiketi ("Enriched from Instagram", "Found on the prospect's website", "Extracted from the website by AI") ve platform-doğrulanmış hesap rozeti vardır | canlı bundle + `Enrichment.json` + help |
| Dışa aktarma akışı (canlı) | Export düğmesi → CSV veya Excel → Export Preview (prospect sayısı, sütunlar, ilk satırlar) → onay → indirme URL'si. 0 prospect'te Export pasif; Excel 100.000 prospect üzerinde pasif; işlem kuyruğa girip e-posta ile bildirilebilir; Exports History (ID, Status, Created at, Completed at, Total rows, Actions: Download / Copy URL; başarısızsa Retry) | canlı bundle + `Exports.index.json` + help: *How to export* |

**Kamuya açık olmayan / bizim tanımladığımız kısımlar (güncel durum):**
- Mailerfind'in dışa aktarma sütunları **sabit değildir**: dosya, kullanıcının tabloda görünür yaptığı sütunlardan oluşur. Canlı uygulama, dışa aktarma isteğinde `columns` alanında görünür sütunların `exportKey`/`id` listesini tablo sırasıyla gönderir. Bu yüzden tek bir "Mailerfind CSV başlığı" yoktur; başlık kümesi ve sırası kullanıcıya göre değişir.
- Sunucunun CSV başlık satırını hangi yazımla ürettiği (anahtar adı `phone_number` mi, görünen etiket "Phone" mu; BOM/ayraç/virgül kaçışı) hesap açmadan doğrulanamadı. Bu kısım açık uçtur; §4'teki 4.2/4.3 başlıkları **Reklam Radarı standardıdır**, Mailerfind'in birebir başlığı değildir.
- Mailerfind'de lead başına "güven düzeyi"/`confidence` alanı **yoktur** (canlı sütun konfigürasyonları, filtre paneli ve prospect detayında böyle bir alan yok). Yerine üç dolaylı sinyal vardır: (1) e-posta doğrulama durumu (MillionVerifier: valid / invalid / catch-all / unknown), (2) zenginleştirme kaynağı etiketi, (3) platform-doğrulanmış hesap rozeti (Verified — e-posta doğrulaması değil, hesap rozeti). `confidence` alanı ve §2.3 kuralları Reklam Radarı'na özgüdür.
- Mailerfind'in dışa aktarmadığı UI sütunları: `email_provider`, `email_status`, `source_type`, `qualification`, `is_verified`, `added_by`. Reklam Radarı'nın `email_status`, `email_source`, `phone_source`, `confidence` sütunlarını dosyaya koyması bilinçli bir ek şeffaflık tercihidir.

### 1.1 Canlı uygulamadan doğrulanan Mailerfind dışa aktarma sütunları (2026-12-20)

Kaynak: `app.mailerfind.com/static/js/main.222732f0.js` (yürürlükteki bundle) + `/locales/en/*.json`. Satır sırası = istemcinin `columns` listesine koyduğu tablo sırası.

| Mailerfind sütun id / exportKey | UI etiketi (EN) | IG/X analizinde varsayılan | Reklam Radarı karşılığı |
| --- | --- | --- | --- |
| `username` (kilitli) | Name And Username | görünür | `username` |
| `full_name` | Full name | gizli | `full_name` |
| `first_name` | First Name | görünür | `first_name` |
| `last_name` | Last Name | (listelerde) gizli | `last_name` |
| `email` | Email | görünür | `email` |
| `website` | Website | gizli | `website` |
| `phone_number` | Phone | görünür | `phone` |
| `following` | Following | gizli | `following` |
| `followers` | Followers | görünür | `followers` |
| `biography` | Biography | görünür | `bio` |
| `matched_keywords` / `matched_hashtags` | Keywords / Matched hashtags | eşleşme modunda görünür | — (opsiyonel) |
| `gender` | Gender | gizli | — (opsiyonel) |
| `entity_type` | Type | gizli | — |
| `b2b_b2c` | B2B/B2C | gizli | `email_type` (kısmi; AI sınıflandırması ≠ alan adı kuralı) |
| `country` | Country | gizli | `country` |
| `language` | Language | gizli | `language` |
| `niche` | Niche | gizli | `category` (kısmi) |
| `account_age` | Account Age | gizli | — (opsiyonel) |
| `avg_likes` | Avg Likes | gizli | — (opsiyonel) |
| `avg_comments` | Avg Comments | gizli | — (opsiyonel) |
| `engagement_rate` | ER % | gizli | `engagement_rate` (opsiyonel) |
| `is_business` / `accountType` | Business / Account Type | (listelerde) gizli | `is_business` (kısmi) |
| `emailProvider` | Email provider | gizli — **dışa aktarılmaz** (`exportKey: null`) | — |
| `email_status` | Email Status | gizli — **dışa aktarılmaz** | `email_status` (Reklam Radarı ekler) |
| Google Maps: `full_name` (business_name), `category`, `rating`, `full_address`, `reviews_count`, `photos_count`, `business_status`, `price_range`, `state`, `country`, `postal_code`, sosyal linkler (`facebook`, `instagram`, `twitter`, `linkedin`, `tiktok`, `youtube`, `pinterest`, `github`) | — | Maps analizlerinde | İlk sürüm Instagram takipçileri (`source_type=followers`); Maps ileride |

## 2. Takipçi kaydı (lead) hedef veri modeli

Kayıt anahtarı: `sourcePlatform + lower(username)` (aynı kişi birden çok rakipte takipçiyse tek satır; rakipler ve kaynak URL'ler birleştirilir).

### 2.1 Çekirdek alanlar (her kayıtta bulunur)

| CSV sütunu | TS alanı | Tip | Zorunlu | Kaynak / açıklama |
| --- | --- | --- | --- | --- |
| `competitor` | `competitorName` | string | evet | Rakibin görünen adı (ör. "Mavi") |
| `competitor_username` | `competitorUsername` | string | evet | Rakibin kullanıcı adı, @ olmadan |
| `full_name` | `fullName` | string | hayır | Profil adı; yoksa Enrich AI ad+soyad tamamlayabilir |
| `username` | `username` | string | evet | Takipçinin kullanıcı adı, @ olmadan; tekil anahtar |
| `email` | `email` | string | hayır | Geçerli e-posta (küçük harf, trim); yoksa boş |
| `phone` | `phone` | string | hayır | E.164 (`+905551112233`); yoksa boş |
| `website` | `website` | string | hayır | Profildeki veya zenginleştirmede bulunan site |
| `email_source` | `emailSource` | enum | evet | `profile` \| `website` \| `manual` \| `none` |
| `phone_source` | `phoneSource` | enum | evet | `profile` \| `website` \| `manual` \| `none` |
| `profile_url` | `profileUrl` | string | evet | `https://www.instagram.com/{username}/` |
| `source_url` | `sourceUrl` | string | evet | Rakibin takipçi listesi/kaynak sayfası ya da iletişim verisinin bulunduğu URL |
| `collected_at` | `collectedAt` | ISO-8601 UTC | evet | Toplanma zamanı (`2026-12-20T12:00:00.000Z`) |
| `confidence` | `confidence` | enum | evet | `verified` \| `high` \| `medium` \| `low` \| `none` (bkz. 2.3) |

### 2.2 Genişletilmiş alanlar (tam indirmede)

| CSV sütunu | TS alanı | Tip | Açıklama |
| --- | --- | --- | --- |
| `first_name` / `last_name` | `firstName` / `lastName` | string | Enrich AI veya ad ayrıştırma; şablonda `{{first_name}}` uyumu için |
| `email_type` | `emailType` | `b2b` \| `b2c` \| `unknown` | Kurumsal alan adı = b2b; gmail/hotmail/outlook/yahoo vb. = b2c |
| `email_status` | `emailStatus` | `unverified` \| `valid` \| `invalid` \| `catch-all` \| `unknown` | Varsayılan `unverified`; doğrulama servisi bağlanırsa güncellenir (Mailerfind/MillionVerifier canlı filtre panelinde Valid / Invalid / Catch-all / Unknown) |
| `confidence_score` | `confidenceScore` | 0–100 | `verified`=95–100, `high`=80, `medium`=60, `low`=30, `none`=0 |
| `source_type` | `sourceType` | `followers` \| `following` \| `commenters` | Analiz türü (Reklam Radarı ilk sürüm: `followers`) |
| `competitors` | `competitors` | string | Virgülle ayrılmış tüm rakip kullanıcı adları (tekilleştirme sonrası) |
| `bio` | `bio` | string | Profil biyografisi |
| `city` / `country` / `language` | `city` / `country` / `language` | string | Profilden veya Enrich AI'dan |
| `followers` / `following` / `posts` | `followers` / `following` / `posts` | number | Takipçi profili metrikleri |
| `is_business` | `isBusiness` | 0/1 | İşletme hesabı mı |
| `is_verified` | `isVerified` | 0/1 | Instagram doğrulanmış rozeti |
| `category` | `category` | string | Sektör/niş |
| `engagement_rate` | `engagementRate` | number | Enrich AI (opsiyonel) |
| `enriched_at` | `enrichedAt` | ISO-8601 UTC | Zenginleştirme zamanı; zenginleştirilmediyse boş |
| `scan_id` | `scanId` | string | Reklam Radarı tarama kimliği |

Tüm tarihler ISO-8601 UTC; boş değerler CSV'de boş string, XLSX'te boş hücredir ("null"/"undefined" yazılmaz).

### 2.3 Güven düzeyi kuralları

| Düzey | Puan | Kural |
| --- | --- | --- |
| `verified` | 95–100 | E-posta/telefon harici doğrulama servisinden `valid` döndü (MillionVerifier vb.) |
| `high` | 80 | Veri, hesap sahibinin herkese açık profilde kendisi yayınladığı bilgiden geldi (`*_source = profile`) |
| `medium` | 60 | Veri, lead'in kendi web sitesinden zenginleştirme ile bulundu (`*_source = website`) |
| `low` | 30 | Desen/tahmin veya üçüncü taraf kaynaktan doğrulanmamış veri |
| `none` | 0 | E-posta ve telefon ikisi de yok |

Kayıt düzeyindeki `confidence`, e-posta ve telefonun en yüksek güven düzeyidir (ikisi de yoksa `none`).

### 2.4 E-posta ve telefonun kaynağı (net cevap)

- **Profil kaynaklı (`profile`):** Mailerfind takipçinin herkese açık Instagram profilini tarar; işletme/creator hesaplarının biyografisinde veya iletişim bilgisinde yayınladığı e-posta, telefon ve web sitesini alır. Bunlar "kaynak sayfa" verisidir.
- **Zenginleştirme kaynaklı (`website`):** Profilde e-posta/telefon yok ama web sitesi varsa Enrich AI siteyi ziyaret ederek e-posta ve telefonu çıkarır. Mailerfind bunu ayrı bir adım ve ek kredi olarak yapar; her lead otomatik zenginleştirilmez.
- **Doğrulama (`verified`):** Mailerfind e-postayı kendi başına doğrulamaz; MillionVerifier entegrasyonuyla kampanya öncesi valid/invalid/catch-all/unknown sonucu alınır (canlı filtre panelindeki dört durum).
- **Google Maps analizleri (canlı not):** Mailerfind'in Enrichment ekranı, Google Maps işletmelerinin e-posta ve telefonunun çoğunlukla Outscraper'dan geldiğini, web sitesi kazımanın tamamlayıcı olduğunu belirtir. Reklam Radarı ilk sürümde Instagram takipçilerine odaklanır; Maps eklenirse kaynak etiketi ayrıca belirtilmelidir.
- **Canlı uygulamadaki kaynak etiketleri:** Enrichment locale'inde dört etiket vardır: "Enriched from Instagram", "Enriched from Twitter / X", "Found on the prospect's website" (`website_regex`), "Extracted from the website by AI" (`website_ai`). Reklam Radarı bunları sade enum'a indirger: `profile` (Instagram profilinden) ve `website` (site zenginleştirmesi). Mailerfind'in dışa aktarmasında kaynak sütunu yoktur; kaynak şeffaflığı Reklam Radarı'nın eklediği bir alandır.
- Reklam Radarı'nda **en az birincil kaynak** (public profil) kullanılmalı; zenginleştirme adımı opsiyonel ve kayıt bazında açıkça `email_source/phone_source = website` olarak işaretlenmelidir. Kaynak sayfada veri yoksa uydurma değer yazılmaz, kaynak `none` olur.

## 3. Filtreler

Sorgu parametreleri (hepsi opsiyonel; farklı kategoriler **VE**, aynı kategoride çoklu değer **VEYA** mantığıyla):

| Parametre | Değer | Davranış |
| --- | --- | --- |
| `hasEmail` | `true` \| `false` | Varsayılan indirme filtresi `true` (Mailerfind "Users with email" varsayılanı). Liste ekranında varsayılan tüm kayıtlar. |
| `hasPhone` | `true` \| `false` | Telefonu olanlar |
| `hasWebsite` | `true` \| `false` | Web sitesi olanlar |
| `emailType` | `all` \| `b2b` \| `b2c` | Varsayılan `all`; b2b = kurumsal alan adı, b2c = ücretsiz e-posta |
| `minConfidence` | `verified` \| `high` \| `medium` \| `low` | Eşik ve üzeri |
| `emailStatus` | `unverified` \| `valid` \| `invalid` \| `unknown` | Doğrulama durumu |
| `competitor` | kullanıcı adı (çoklu) | Rakip filtresi |
| `sourceType` | `followers` \| `following` \| `commenters` | Analiz türü |
| `usernameContains` | metin | Kullanıcı adında geçer |
| `bioContains` | metin | Biyografide geçer |
| `city` | metin | Şehir eşleşmesi |
| `followersMin` / `followersMax` | sayı | Takipçi aralığı |
| `followingMin` / `followingMax` | sayı | Takip edilen aralığı |
| `isBusiness` | `true` \| `false` | İşletme hesabı |
| `isVerified` | `true` \| `false` | Doğrulanmış hesap |
| `includeWithoutEmail` | `true` \| `false` | `true` ise `hasEmail` kısıtı kaldırılır (Mailerfind gelişmiş dışa aktarmada hiçbir kutu seçilmemesi durumu) |
| `sort` | `confidence` \| `followers` \| `collectedAt` \| `email` | Varsayılan `confidence` azalan |

> **Canlı Mailerfind filtre paneli (2026-12-20, bilgi):** Yukarıdaki sözleşme Reklam Radarı'nın zorunlu parametreleridir. Mailerfind'in canlı panelinde bunlara ek olarak şunlar da vardır (faz 2 adayı, bu sürüm için zorunlu değil): Qualification (Interested / Not interested / Wrong person / Do not contact / Out of office), Email status (Valid / Invalid / Catch-all / Unknown), Email provider, Account Type (Personal / Business / Creator), Entity Type (Person / Business), Gender, Niche, Country, Language, Name, Category, Business name, Do not contact, Average likes / comments, Engagement, Created (son N gün), Platform (kaynak türü), kampanya etkileşim filtreleri (sent / opened / clicked) ve Google Maps filtreleri (rating, reviews, photos, business status, price range, state, country, postal code, domain, has social links).

## 4. Dosya biçimleri ve örnek CSV başlıkları

### 4.1 Biçimler
- **CSV:** `text/csv; charset=utf-8`, UTF-8 BOM (`EF BB BF`), RFC 4180 (gerekirse çift tırnak + iç tırnak kaçışı), CRLF satır sonu, başlık satırı ilk satır. Virgül ayırıcı.
- **XLSX:** `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, tek sayfa adı `Takipçi Listesi`, başlıklar kalın + dondurulmuş (A2), otomatik filtre, sütun genişlikleri ayarlı; başlıklar Türkçe görünen adlarla (aşağıdaki eşleme).
- **Dosya adı:** `reklam-radari-takipci-{rakipSlug}-{YYYY-MM-DD}.csv` / `.xlsx`; `Content-Disposition: attachment`.
- **Boyut:** 25.000 satıra kadar senkron indirme; üzerinde (Mailerfind gibi) iş kuyruğuna alınıp bildirimle sunulabilir. Bu sürümde en az 10.000 satırlık senkron CSV/XLSX desteklenmeli.
- **Formül enjeksiyonu:** `=`, `+`, `-`, `@` ile başlayan metin alanlarının başına `'` eklenir; telefon alanı `+` ile başlıyorsa dokunulmaz.
- **Mailerfind canlı davranışı (2026-12-20, bilgi):** Export düğmesi 0 prospect'te pasiftir; Excel 100.000 prospect üzerinde pasiftir; CSV/Excel seçimi Export Preview (kaç prospect + ilk satırlar + sütunlar) ile onaylanır; işlem kuyruğa girebilir ve e-posta ile bildirilir; Exports History (ID, Status, Created at, Completed at, Total rows, Download / Copy URL / başarısızsa Retry) vardır. Reklam Radarı bu akıştan bağımsız olarak 0 sonuçta 200 + yalnızca başlık satırı döndürür (AC-9).

### 4.2 Örnek CSV başlığı — varsayılan indirme (13 çekirdek sütun)

```
competitor,competitor_username,full_name,username,email,phone,website,email_source,phone_source,profile_url,source_url,collected_at,confidence
```

Örnek satır:

```
Mavi,mavi,@laura.vidal,laura.vidal,laura@nutrilab.es,+34622413214,nutrilab.es,profile,profile,https://www.instagram.com/laura.vidal/,https://www.instagram.com/mavi/,2026-12-20T12:00:00.000Z,high
```

### 4.3 Örnek CSV başlığı — tam indirme (33 sütun)

```
competitor,competitor_username,competitors,full_name,first_name,last_name,username,email,email_type,email_status,email_source,phone,phone_source,website,email_source_url,profile_url,source_url,source_type,collected_at,enriched_at,confidence,confidence_score,city,country,language,followers,following,posts,is_business,is_verified,category,bio,scan_id
```

(Not: `email_source_url` = e-posta/telefonun bulunduğu somut sayfa; `source_url` = rakibin takipçi kaynağı. İstenirse çekirdek 12 sütun + genişletilmiş set olarak iki seçenek sunulur.)

### 4.4 XLSX başlık eşlemesi (görünen adlar)

| CSV | XLSX başlığı |
| --- | --- |
| competitor | Rakip |
| competitor_username | Rakip Kullanıcı Adı |
| full_name | Ad Soyad |
| username | Kullanıcı Adı |
| email | E-posta |
| phone | Telefon |
| website | Web Sitesi |
| email_source | E-posta Kaynağı |
| phone_source | Telefon Kaynağı |
| profile_url | Profil URL |
| source_url | Kaynak URL |
| collected_at | Toplanma Tarihi |
| confidence | Güven Düzeyi |

Diğer sütunlar için (4.3'teki 33 sütunun kalanı): `first_name`→Ad, `last_name`→Soyad, `email_type`→E-posta Tipi, `email_status`→E-posta Durumu, `confidence_score`→Güven Puanı, `source_type`→Kaynak Türü, `competitors`→Rakipler, `bio`→Biyografi, `city`→Şehir, `country`→Ülke, `language`→Dil, `followers`→Takipçi, `following`→Takip Edilen, `posts`→Gönderi, `is_business`→İşletme Hesabı, `is_verified`→Doğrulanmış Hesap, `category`→Kategori, `enriched_at`→Zenginleştirme Tarihi, `scan_id`→Tarama No, `email_source_url`→İletişim Kaynak URL.

4.3'te yer almayan opsiyonel alanlar (ör. `engagement_rate`→Etkileşim Oranı, `account_age`→Hesap Yaşı, `avg_likes`→Ort. Beğeni, `avg_comments`→Ort. Yorum) mevcut 33 sütunun sırasını değiştirmeden istenirse full başlığın sonuna eklenir; zorunlu sözleşme 4.3'teki 33 sütundur (koddaki `CORE_ORDER`/`FULL_ORDER` ile birebir).

## 5. Kabul kriterleri (test edilebilir)

- **AC-1 — Veri toplama:** Bir rakip için takipçi taraması çalıştırıldığında her takipçi için `username`, `profile_url`, `competitor`, `collected_at` zorunlu alanları dolu bir kayıt oluşur; en az bir takipçi bulunamazsa tarama anlamlı hata verir.
- **AC-2 — İletişim verisi:** E-posta/telefon yalnızca herkese açık profil bilgisinden veya (zenginleştirme açıksa) lead'in web sitesinden gelir; `email_source`/`phone_source` gerçek kaynağı yansıtır, veri yoksa `none` ve alan boştur. Uydurma/desen tahmini değer yazılmaz.
- **AC-3 — Güven düzeyi:** `confidence` tablosu 2.3'teki kurallarla hesaplanır; `verified > high > medium > low > none` sıralaması korunur; telefonsuz/e-postasız kayıt `none` olur.
- **AC-4 — Filtreler:** Listeleme ve indirme aynı filtre sözleşmesini kullanır; çoklu iletişim filtreleri AND, aynı kategorideki çoklu değerler OR çalışır; örnek: `hasEmail=true&hasPhone=true` yalnız iki alanı da dolu kayıtları döndürür; `emailType=b2b` gmail/hotmail/outlook dışlar.
- **AC-5 — Varsayılan dışa aktarma:** `includeWithoutEmail` verilmedikçe indirme yalnızca e-postası olan kayıtları içerir (Mailerfind varsayılanı); `includeWithoutEmail=true` tüm tarama kayıtlarını içerir.
- **AC-6 — CSV:** UTF-8 BOM, virgül ayırıcı, CRLF, RFC 4180 kaçışı, ilk satır başlık; Türkçe karakterler bozulmadan açılır; başlık satırı 4.2 (tam 13 sütun) / 4.3 (tam 33 sütun) listelerindeki sırayla birebir aynıdır.
- **AC-7 — XLSX:** Geçerli bir .xlsx açılır; tek sayfa "Takipçi Listesi", dondurulmuş kalın başlık, otomatik filtre, Türkçe başlıklar; sayısal ve tarih alanları doğru tipte.
- **AC-8 — Tekilleştirme:** Aynı takipçi birden fazla rakibin takipçisiyse tek satırda birleşir; `competitors` ve `source_url` değerleri noktalı virgülle birleştirilir; `source_url` tek ise sade URL kalır.
- **AC-9 — Boş sonuç:** Filtre sonucu 0 kayıt dönerse indirme 200 + yalnızca başlık satırı içeren dosya üretir ve arayüz "Filtreye uyan takipçi yok" mesajı gösterir; 500 atılmaz.
- **AC-10 — Dosya adı ve başlıklar:** `Content-Disposition: attachment; filename="reklam-radari-takipci-{rakipSlug}-{YYYY-MM-DD}.{csv|xlsx}"`; doğru `Content-Type`.
- **AC-11 — Yetkilendirme:** Export ve liste uç noktaları JWT korumalıdır; kullanıcı yalnızca kendi workspace'indeki taramanın takipçilerini listeleyip indirebilir; başka workspace tarama kimliği 404 döner.
- **AC-12 — Hata dayanıklılığı:** Tek bir profilin zenginleştirmesi hata verse bile diğer kayıtlar ve indirme çalışır; başarısız zenginleştirme kayıtta `none` kaynağıyla boş kalır.
- **AC-13 — Tutarlılık:** Tablo/liste ekranındaki satır sayısı, uygulanan filtrenin döndürdüğü indirilebilir satır sayısıyla aynıdır (arayüz özeti ve dosya aynı kaynaktan üretilir).
- **AC-14 — Performans:** 5.000 kayıtlık filtreli indirme 3 saniye altında yanıtlanır; 10.000 satırlık CSV/XLSX bellek taşması olmadan üretilir.
- **AC-15 — Arayüz:** Reklam Radarı sonuç ekranında "Takipçiler" bölümü; filtre çipleri (E-postası var / Telefonu var / E-posta tipi / Güven), CSV ve XLSX indirme düğmeleri ve yükleniyor/hata durumları bulunur.
- **AC-16 — Sütun sayımı ve kaynak ayrımı:** 4.2 başlığı tam 13, 4.3 başlığı tam 33 sütundur; XLSX başlıkları 4.4 eşlemesiyle birebir aynıdır. Dosyada Mailerfind'de dışa aktarılmayan bir alan adı (ör. `email_provider`) bulunmaz; `confidence` ve `confidence_score` yalnızca Reklam Radarı alanlarıdır ve arayüz/belgelerde Mailerfind alanı gibi etiketlenmez. `email_source`/`phone_source` yalnızca `profile | website | manual | none` değerlerini alabilir (`profile` = herkese açık profilden, `website` = lead'in sitesinden zenginleştirme).
- **AC-17 — Başlık satırı regresyonu:** 4.2 ve 4.3 örnek CSV başlık satırları golden test olarak birebir sabit metinle doğrulanır; boş sonuç (AC-9) ve dolu sonuç aynı başlık satırını üretir; tam indirme yalnızca çekirdek 13 + genişletilmiş 20 = 33 sütun içerir.

## 6. Kaynakça (erişim: 2026-12-20)

- https://mailerfind.com/ · https://mailerfind.com/es/ · https://mailerfind.com/tr/
- https://mailerfind.com/instagram-scraper/ · https://mailerfind.com/pricing/ · https://mailerfind.com/integrations/
- https://landing.mailerfind.com/
- https://help.mailerfind.com/en/article/follower-analysis-106et9q/
- https://help.mailerfind.com/en/article/how-analysis-work-4bfqma/
- https://help.mailerfind.com/en/article/filtering-leads-and-prospects-in-mailerfind-8qg608/
- https://help.mailerfind.com/en/article/how-to-export-leads-obtained-in-mailerfind-tpz8cc/
- https://help.mailerfind.com/en/article/data-enrichment-with-ai-nm7g57/
- https://help.mailerfind.com/en/article/email-verification-1yran6a/
- https://help.mailerfind.com/en/article/make-the-most-of-the-account-finder-feature-in-mailerfind-3tgptm/
- https://help.mailerfind.com/en/article/how-to-use-variable-fields-for-email-personalization-mxfwg7/
- https://help.mailerfind.com/en/article/comment-analysis-1pye5bg/
- https://help.mailerfind.com/en/article/manual-of-best-practices-for-data-protection-gdpr-1y14jvy/
- https://help.mailerfind.com/en/article/connect-mailerfind-to-claude-qjwj4g/
- Canlı uygulama (herkese açık statik dosyalar, 2026-12-20): https://app.mailerfind.com/asset-manifest.json · https://app.mailerfind.com/static/js/main.222732f0.js
- Canlı locale dosyaları: https://app.mailerfind.com/locales/en/DataTable.json · .../Component.ExportPopUp.json · .../Component.ExportPreview.json · .../Component.ColumnsPanel.json · .../Component.FilterPanel.json · .../Enrichment.json · .../Exports.index.json · .../ProspectDetail.json · .../Lists.new.json
- Resmi yardım makalelerindeki ekran görüntüleri (indirilip OCR ile okundu, 2026-12-20): dışa aktarma menüsü (CSV / Excel / Advanced export), Export Analysis modalı (Format, With Email / With Website / With Phone Number, email alt filtreleri), Exports History tablosu (ID, Status, Created at, Completed at, Total rows, Actions), Variables paneli (Username, First Name, Email, Website, Phone, Unsubscribe Link), MillionVerifier doğrulama ekranları (valid / invalid / unknown)
- https://mailerfind.com/integrations/ (MCP/Claude bağlayıcı, HTTP modülü değişken örneği: first_name, email, website, username)
