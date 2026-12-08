# Meta App Review — reklamci.ai (SerdarHub, app 995096406774629)

Başvuru taslağı: submission_id 1164850263132575 (6 Ara 2026). Metinler İngilizce (inceleme ekibi İngilizce okur).

## Ortak giriş (her açıklamanın başına)

reklamci.ai (https://reklamci.ai) is a SaaS marketing workspace for small e-commerce businesses in Turkey. A business owner signs up, clicks "Connect with Facebook" in Settings, logs in with Facebook Login for Business and chooses which of their own Facebook Pages, Instagram professional accounts and ad accounts the app may access. Every feature below acts only on assets the logged-in user has explicitly connected; we never access accounts the user does not manage. Users can disconnect at any time in Settings, and data-deletion callbacks are handled at https://reklamci.ai/api/meta/data-deletion.

## pages_show_list

After the Facebook login dialog, reklamci.ai calls GET /me/accounts to list the Pages the user manages, together with the Instagram professional account linked to each Page. The user sees this list in Settings → Accounts and picks which Page / Instagram account to connect to their workspace. Without this permission we cannot find the user's Pages or their linked Instagram accounts, so none of the Instagram features (inbox, comment replies, insights) could be set up.

## pages_manage_metadata

When a user turns on "Live events" for a connected account in Settings, reklamci.ai subscribes that Page to our app's webhooks (POST /{page-id}/subscribed_apps). This is what delivers new Instagram Direct messages and comments to the app in real time, so the user's team sees them in the Inbox and their own auto-reply rules can answer within seconds. Turning "Live events" off removes the subscription (DELETE /{page-id}/subscribed_apps). We do not change any other Page setting.

## instagram_manage_messages

reklamci.ai has a shared Inbox for Instagram Direct messages. The user's team reads incoming DMs of their own connected Instagram professional account and replies from the Inbox. Users can also create rules such as "when someone comments 'price', send them a DM with the price list" — these messages are only sent in reply to a person who messaged or commented first, inside Meta's 24-hour window, and are rate-limited per conversation. This lets small shops answer customers quickly without keeping the Instagram app open all day.

## instagram_manage_comments

The Automations page lets the user reply to comments on their own Instagram posts and reels: they see new comments, reply publicly or with a private reply, and can set keyword rules (e.g. reply to every comment containing "price"). Each comment is answered at most once per reply type. This helps the business answer customer questions under posts quickly and consistently.

## instagram_manage_insights

The "Instagram Report Card" page shows the connected account's own performance: reach, profile views, follower growth and engagement for the last 7/30 days, and per-post reach, saves and shares for recent posts. Our AI then explains what works and suggests content ideas based on these numbers. Without insights the user cannot see why their content performs well or badly; this is the core of the profile analysis feature.

## ads_read

On the Ads page the user connects one or more of their own ad accounts (GET /me/adaccounts, the user picks which ones). reklamci.ai then reads Ads Insights for those accounts: spend, results (purchases, leads, messages), cost per result, ROAS, CTR, a daily spend chart and a per-campaign breakdown, compared with the previous period. An AI analysis summarises what works and what wastes money. When an account is connected we store a 30-day baseline so the user can see later how their results changed.

## ads_management

On the same Ads page the user can manage their own campaigns: pause or start a campaign (with a confirmation step) and change the daily budget of campaigns that use campaign budget. Every change is made only when the user clicks the button; nothing is changed automatically. Before changing a campaign we verify that it belongs to the ad account the user connected.

## Marketing API Access Tier

reklamci.ai serves many independent small businesses, each connecting their own ad accounts. With Standard access we would quickly hit the per-app ad account and rate limits as customers connect accounts and open their reports. Advanced access lets each customer load their Ads reports (insights for 7/14/30/90 days, campaign list) and make pause/budget changes reliably.

## Ekran kaydı senaryosu (tek ana kayıt, izin başına kesilecek)

Kayıt: Chrome eklentisinin GIF kaydı → ffmpeg ile MP4. Altyazı: `e2e/review-caption.js` (`window.__cap('...')`).
Ön koşul: reklamci.ai'de admin hesabıyla oturum açık; @serdardoganv2'den @serdardogandijital'e yeni DM + son gönderiye "fiyat" yorumu (24 saat penceresi).

1. Settings → "Hesap Bağla" → Facebook Login for Business → "Devam" (önceki seçimleri KORU; "Ayarları düzenle" ile sayfa çıkarma → diğer müşteri hesaplarının token'ı bozulur) → izinler → reklamci.ai'ye dönüş — *pages_show_list, tüm izinlerin OAuth kısmı*
2. Settings → hesap satırında "Canlı olaylar" aç — *pages_manage_metadata*
3. Inbox → "Instagram'dan çek" → @serdardoganv2 konuşması → yanıt yaz, gönder — *instagram_manage_messages*
4. Yorumlar → "fiyat" yorumu → Yanıtla (herkese açık) + Özel yanıt (DM) — *instagram_manage_comments (+ messages)*
5. Instagram Karnesi → 30 gün → "Karnemi çıkar" — *instagram_manage_insights*
6. Reklam → hesap seç (sdd) → rapor + AI analiz — *ads_read*
7. Reklam → ACTIVE bir kampanyada Durdur → Evet → sonra Başlat → Evet (birkaç saniye) — *ads_management*

## Reviewer instructions (forma yapıştırılacak metin)

reklamci.ai is a web SaaS (Turkish UI; English captions in the screencasts). To test:
1. Go to https://reklamci.ai/signup and create an account with any email and password (no verification needed).
2. Settings → "Hesaplar" (Accounts) → "Hesap Bağla" (Connect account) → complete Facebook Login for Business with a Facebook user that manages a Page linked to an Instagram professional account and an ad account.
3. Accounts list (pages_show_list); "Canlı olaylar" (Live events) checkbox subscribes the Page to webhooks (pages_manage_metadata).
4. "Inbox" → "Instagram'dan çek" (Sync from Instagram) loads Direct conversations; type a reply and press Send (instagram_manage_messages, 24-hour window applies).
5. "Yorumlar" (Comments) → "Yanıtla" (public reply) or "Özel yanıt" (private reply as DM) on a comment (instagram_manage_comments, instagram_manage_messages).
6. "Instagram Karnesi" (Instagram report card) → account insights and per-post insights; "Karnemi çıkar" creates an AI summary (instagram_manage_insights).
7. "Reklam" (Ads) → select an ad account → "hesabı bağla" → performance report (ads_read); edit a campaign's daily budget and click "Kaydet", or "Durdur"/"Başlat" to pause/start (ads_management).
Do not use the "Demo Hesabıyla Gir" button: the shared demo account cannot connect real accounts.
