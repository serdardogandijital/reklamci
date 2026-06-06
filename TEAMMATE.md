# TEAMMATE.md — reklamci.ai paralel geliştirme kontratı

Bu dosya paralel çalışan agent'ların **tek doğru kaynağıdır**. Herkes buna uyar.

## Proje
Instagram odaklı otomasyon + AI agent + CRM platformu (ChatPlace benzeri, **sadece Instagram**).

## Stack
- **API**: NestJS 10, `apps/api`, port **4100**, global prefix `/api`
- **Web**: Next.js 14 App Router, `apps/web`, port **3100** (Tailwind, react-query, axios, zustand, lucide-react)
- **DB**: Prisma + PostgreSQL (pgvector), `packages/db`, port **5436**
- **Queue**: BullMQ + Redis port **6381**
- **AI**: Claude (`@anthropic-ai/sdk`), embedding (OpenAI `text-embedding-3-small`, 1536 dim)

## ⚠️ ÇAKIŞMA ÖNLEME KURALLARI (zorunlu)
1. **Sadece kendi klasörünü düzenle.** Başka agent'ın modül klasörüne dokunma.
2. **`packages/db/prisma/schema.prisma` DEĞİŞTİRME.** Şema komple hazır. Yeni alan gerekirse TEAMMATE.md sonuna "ŞEMA İSTEKLERİ" başlığı altına yaz, orchestrator halleder.
3. **`apps/api/src/app.module.ts` DEĞİŞTİRME.** Tüm modüller zaten import edilmiş.
4. **`apps/api/package.json` / `apps/web/package.json` DEĞİŞTİRME.** Gereken paketler zaten kurulu (axios, bullmq, @anthropic-ai/sdk, openai, bcryptjs / react-query, zustand, lucide-react, clsx). Başka paket lazımsa TEAMMATE.md'ye not düş.
5. Her endpoint **JWT korumalı** olmalı (auth hariç): `@UseGuards(JwtAuthGuard)` + `@CurrentUser()`.
6. Kod stili: immutable, küçük dosyalar (<400 satır), try/catch, Türkçe yorum/mesaj.
7. **İşin bitince** kendi modülünü `tsc`/build ile derlenir bırak. Çalışmayan kod bırakma.

## Ortak importlar (kullan)
```ts
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser, AuthUser } from '../auth/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service'; // @Global, direkt inject edilebilir
```
`AuthUser = { userId, email, workspaceId }`. Aktif Instagram hesabı `workspaceId` üzerinden bulunur.
Çoğu endpoint `accountId` (InstagramAccount.id) ile çalışır; query/param olarak alınır, workspace'e ait mi kontrol edilir.

## 🔑 DEV/MOCK MOD (kritik — test edilebilirlik için)
Gerçek Meta OAuth/credential olmadan tüm sistem test edilebilmeli.
`process.env.META_APP_ID` boşsa → **MOCK MOD** aktif:
- Instagram bağlama gerçek OAuth yerine sahte bir IG hesabı oluşturur (seed).
- `InstagramService.sendMessage()` gerçek API çağırmaz, mesajı DB'ye OUTBOUND yazar + log.
- Webhook simülasyonu için endpoint: `POST /api/instagram/dev/simulate-dm` ve `/dev/simulate-comment`.
- Embedding/Claude key yoksa deterministik mock döner (hash tabanlı vektör / şablon cevap).

## ───────────────────────────────────────────────
## INSTAGRAM MODÜLÜ (sahibi: instagram-agent) — FOUNDATION
`apps/api/src/instagram/`
Export edilecek **InstagramService** (diğer modüller buna bağımlı):
```ts
sendMessage(accountId: string, recipientIgsid: string, msg: { text?: string; attachments?: any[]; buttons?: any[] }): Promise<{ igMessageId?: string }>
replyToComment(accountId: string, commentId: string, text: string): Promise<void>
sendPrivateReplyToComment(accountId: string, commentId: string, msg): Promise<void>
fetchProfile(accountId: string): Promise<{ username; name; bio; followersCount; profilePicUrl }>
fetchMedia(accountId: string): Promise<IgPost[]>  // DB'ye de yazar
```
`InstagramModule` bunu `exports`'a koyar. Tüketici modüller `imports: [InstagramModule]` yapar.
Endpoints:
- `GET /api/instagram/connect` → OAuth URL döner (mock'ta direkt bağlar)
- `GET /api/instagram/callback` → token alır, hesabı kaydeder
- `POST /api/instagram/dev/connect` → MOCK hesap oluşturur (test için)
- `GET /api/instagram/accounts` → workspace'in IG hesapları
- `GET /api/instagram/webhook` → Meta doğrulama (hub.challenge)
- `POST /api/instagram/webhook` → gelen event'leri parse edip ilgili servislere yönlendir (EventEmitter veya direkt çağrı). Mesaj→Inbox/AiAgent, yorum→Automations.
- `POST /api/instagram/dev/simulate-dm` `{ accountId, fromUsername, text }` → webhook event simüle eder
- `POST /api/instagram/dev/simulate-comment` `{ accountId, postId, fromUsername, text }`
Webhook'tan gelen mesajı işlerken: Contact upsert → Conversation upsert → Message (INBOUND) kaydet → eğer conversation.aiEnabled ise AiAgent'e ilet (forwardomak için basit bir in-process event/queue kullan; AiAgent yoksa sessiz geç).
Mesaj akışını gevşek bağla: `@nestjs/event-emitter` yerine basit bir `IncomingMessageBus` (Injectable, Subject) export et VEYA AiAgentService/AutomationService'i opsiyonel inject et (`@Optional()`). En temizi: InstagramService bir event yayar, AiAgent/Automations dinler.

## AI AGENT + VIRALE MODÜLLERİ (sahibi: ai-agent-agent)
`apps/api/src/ai-agent/` ve `apps/api/src/virale/`
**AI Agent** (DM auto-reply):
- AiAgent CRUD: `GET/POST/PATCH /api/ai-agent?accountId=` (create/update config)
- Knowledge base: `POST /api/ai-agent/:id/documents` (rawText), embedding üret + chunk'la + pgvector'e yaz (raw SQL: `embedding = $1::vector`)
- Training akışı: `POST /api/ai-agent/:id/train` → status PENDING→ANALYZING→BUILDING_KB→TRAINING→READY (queue veya setTimeout simülasyonu). `GET /api/ai-agent/:id/status`
- `POST /api/ai-agent/:id/simulate` `{ message }` → knowledge base'den RAG + Claude ile cevap üret (simulator). Mock modda şablon cevap.
- Gelen DM'i dinle (Instagram event bus): conversation.aiEnabled ise cevap üret, `InstagramService.sendMessage` ile gönder, Message(OUTBOUND, AI_AGENT) kaydet. handoffKeywords eşleşirse conversation.status=NEEDS_HUMAN yap, cevap verme.
- Embedding helper: OPENAI_API_KEY yoksa hash-tabanlı deterministik 1536-vektör.
- Claude helper: ANTHROPIC_API_KEY yoksa "mock cevap: <özet>" döndür.
**Virale** (AI içerik üretimi, Meta izni GEREKMEZ):
- `POST /api/virale/carousel` `{ topic, slides }` → carousel slaytları (Claude)
- `POST /api/virale/reels-ideas` `{ niche }` → reels fikirleri
- `POST /api/virale/content-plan` `{ niche, days }` → aylık içerik planı
- `POST /api/virale/analyze` `{ url | text }` → içerik analizi
- `POST /api/virale/profile-optimization` `{ accountId }` → profil önerileri
- `POST /api/virale/reels-feedback` `{ text }` → reels geri bildirimi
- Hepsi Claude'a iyi prompt'larla gider; mock modda şablon JSON döner. Türkçe çıktı.

## AUTOMATIONS MODÜLÜ (sahibi: automations-agent)
`apps/api/src/automations/`
- CRUD: `GET/POST/PATCH/DELETE /api/automations?accountId=`
- Tipler: KEYWORD (basit), FLOW (node tabanlı JSON). Tetikleyiciler: DM_KEYWORD, COMMENT_TO_DM, STORY_REPLY, WELCOME, DEFAULT_REPLY.
- Instagram event bus'ı dinle:
  - Gelen DM → eşleşen DM_KEYWORD/WELCOME/DEFAULT_REPLY automation'larını çalıştır (keyword matchMode: exact/contains). NOT: AiAgent ile çakışma — automation eşleşirse AiAgent'e bırakmadan cevapla; eşleşme yoksa AiAgent devralır. Basit kural: automation öncelikli.
  - Gelen yorum (COMMENT_TO_DM) → yorumu kontrol et, eşleşirse `sendPrivateReplyToComment` + opsiyonel public reply.
- Flow executor: flow JSON'ı (nodes: message, delay, condition, action) sırayla işle. BullMQ ile delay node'ları.
- İstatistik: usersCount, conversions güncelle. AutomationRun kaydet.
- `POST /api/automations/:id/test` `{ sampleInput }` → flow'u kuru çalıştır.

## INBOX + CONTACTS + BROADCASTS MODÜLLERİ (sahibi: inbox-crm-agent)
`apps/api/src/inbox/`, `apps/api/src/contacts/`, `apps/api/src/broadcasts/`
**Inbox**:
- `GET /api/inbox/conversations?accountId=&status=` → liste (son mesaj + contact ile)
- `GET /api/inbox/conversations/:id/messages`
- `POST /api/inbox/conversations/:id/reply` `{ text }` → HUMAN_OPERATOR mesajı, InstagramService.sendMessage
- `PATCH /api/inbox/conversations/:id` `{ status, aiEnabled }`
**Contacts (CRM)**:
- `GET /api/contacts?accountId=&search=&tag=` (filtre + sayfalama)
- `GET /api/contacts/:id`, `PATCH /api/contacts/:id` (fields, tags)
- `POST /api/contacts/:id/tags` / `DELETE`
- `GET /api/contacts/export` (CSV), `POST /api/contacts/import`
**Broadcasts**:
- CRUD: `GET/POST/PATCH /api/broadcasts?accountId=`
- `POST /api/broadcasts/:id/send` → segment'e göre alıcıları hesapla, BroadcastRecipient oluştur, BullMQ ile sırayla InstagramService.sendMessage, durum güncelle.
- `GET /api/broadcasts/:id` → istatistik (sent/delivered/read/failed)

## ANALYTICS + GROWTH MODÜLLERİ (sahibi: analytics-growth-agent)
`apps/api/src/analytics/`, `apps/api/src/growth/`
**Analytics**:
- `GET /api/analytics?accountId=&period=day|month|year` → contacts, conversions, totalConversion + zaman serisi (AnalyticsEvent'ten aggregate). Veri yoksa 0'larla boş seri döndür (UI grafik çizer).
- `GET /api/analytics/by-automation?accountId=` → automation bazlı.
- AnalyticsEvent yazan helper export et (`track(accountId, type, refId?, value?)`) — diğer modüller kullanabilir ama şimdilik kendi içinde tut.
**Growth tools**:
- GrowthTool CRUD: `GET/POST/PATCH /api/growth?accountId=&type=`
- Tipler: GAMIFICATION, AUTO_REPLY_COMMENT, WELCOME_BUTTONS, REFERRAL_LINK.
- AUTO_REPLY_COMMENT: gelen yorumlara otomatik public/private yanıt (config). REFERRAL_LINK: kod üret + tıklama say. WELCOME_BUTTONS: ilk mesajda buton seti. GAMIFICATION: puan/ödül config (mantık iskelet, UI ağırlıklı).

## WEB UI (sahibi: web-ui-agent)
`apps/web/src/` — Next.js App Router. Tüm sayfalar, ChatPlace ekran görüntülerine benzer.
Sol ikon sidebar (Home, Automations, AI Agent, Growth tools, Virale, Inbox, Contacts, Analytics, Broadcasts, Settings) + içerik.
Sayfalar:
- `/login`, `/signup` (auth, token'ı localStorage `reklamci_token`'a yaz)
- `/dashboard` (özet)
- `/automations` (liste + "New" + "Create with AI" + flow builder basit görsel editör)
- `/ai-agent` (tanıtım + Create + 3 adımlı training ekranı + simulator chat)
- `/virale` (AI içerik: carousel, reels ideas, content plan, analyze, profile opt, reels feedback — kart grid + chat input)
- `/inbox` (konuşma listesi + mesaj paneli)
- `/contacts` (tablo + filtre)
- `/broadcasts` (liste + oluştur)
- `/analytics` (kartlar + grafik)
- `/growth` (gamification/auto-reply/welcome/referral sekmeleri)
- `/settings` (workspace general, accounts, team, api keys, integrations)
- Instagram bağlama butonu → `/api/instagram/connect` (mock modda direkt bağlar, sonra accounts'a düşer)
API çağrıları `src/lib/api.ts` (axios, baseURL `/api`, token interceptor zaten var). Next rewrite `/api/*` → :4100 zaten ayarlı.
Layout: temiz, modern, ChatPlace mavi/mor tonu (`brand-600 = #4f46e5`). Boş durumlar için illüstrasyon yerine basit ikon+metin.
Auth guard: token yoksa `/login`'e yönlendiren bir client wrapper.

## Test (orchestrator yapacak)
Playwright ile: signup→login→dashboard→IG mock bağla→automation oluştur→AI agent train→virale içerik üret→broadcast→analytics. Her adımda screenshot.

## ŞEMA İSTEKLERİ (agent'lar buraya yazar, orchestrator uygular)
(boş)

## PAKET İSTEKLERİ (agent'lar buraya yazar)
- web: `recharts` (analytics grafik için) — orchestrator kurabilir
- web: `reactflow` (flow builder için, opsiyonel) — orchestrator kurabilir
- api: `@nestjs/bullmq` (automation flow delay queue için) — orchestrator kurabilir
