# reklamci.ai

[Ürün planı](URUN-PLANI.md)

Instagram odaklı otomasyon + AI agent + CRM platformu (ChatPlace benzeri, **sadece Instagram**).

## Özellikler

| Modül | Açıklama | Meta izni? |
|-------|----------|-----------|
| **AI Agent** | DM/yorumlara 24/7 AI cevap, knowledge base, simulator | ✅ (mesaj/yorum izni) |
| **Virale** | AI içerik üretimi: carousel, reels fikri, içerik planı, profil analizi | ❌ (sadece LLM) |
| **Automations** | Keyword chatbot, comment-to-DM, story reply, flow builder | ✅ |
| **Broadcasts** | Toplu DM gönderimi | ✅ |
| **Inbox** | Birleşik DM gelen kutusu | ✅ |
| **Contacts (CRM)** | Kontak, segment, etiket | ❌ (veri içeride) |
| **Growth tools** | Gamification, welcome buttons, referral, auto-reply comments | ✅ teslimat |
| **Analytics** | Dönüşüm, kontak, otomasyon istatistikleri | ❌ |

## Stack

Turborepo · NestJS 10 · Next.js 14 · Prisma + PostgreSQL (pgvector) · Redis + BullMQ · Meta Graph API · Claude (AI) · MinIO (S3)

## Geliştirme

```bash
pnpm install
pnpm docker:up            # postgres(5436) + redis(6381) + minio(9100/9101)
cp .env.example .env      # değerleri doldur
pnpm db:push              # şemayı veritabanına uygula
pnpm dev                  # api(4100) + web(3100)
```

## Portlar

- API: `4100`
- Web: `3100`
- Postgres: `5436`
- Redis: `6381`
- MinIO: `9100` (API) / `9101` (console)

## Meta App Review notu

IG DM/yorum/içerik yayınlama izinleri (`instagram_manage_messages`, `instagram_manage_comments`,
`instagram_content_publish`) **App Review** gerektirir (2-6 hafta). Geliştirme sırasında **dev mode**
ile kendi test hesabınla çalışılır; onay sadece son kullanıcılara açmak için gerekir.
Virale (AI içerik) ve CRM bu izinlerden bağımsız çalışır → önce onlar canlıya alınabilir.
