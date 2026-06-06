/**
 * Virale servisi.
 * Claude varsa gerçek JSON üretir, yoksa şablon mock döner.
 * Meta izni gerektirmez — saf AI içerik üretimi.
 */

import { Injectable, Logger, ForbiddenException, NotFoundException } from '@nestjs/common';
import Anthropic from '@anthropic-ai/sdk';
import { PrismaService } from '../prisma/prisma.service';
import {
  mockCarousel,
  mockReelsIdeas,
  mockContentPlan,
  mockAnalyze,
  mockProfileOpt,
  mockReelsFeedback,
} from './virale-mock';

const AI_MODEL = process.env.AI_MODEL || 'claude-sonnet-4-6';

@Injectable()
export class ViraleService {
  private readonly logger = new Logger(ViraleService.name);
  private readonly client: Anthropic | null;

  constructor(private readonly prisma: PrismaService) {
    const key = process.env.ANTHROPIC_API_KEY;
    this.client = key ? new Anthropic({ apiKey: key }) : null;
    if (!this.client) {
      this.logger.warn('[virale] ANTHROPIC_API_KEY yok, mock mod aktif.');
    }
  }

  // ──────────────────────────────────────────────
  // Yardımcı: Claude çağrısı + JSON parse
  // ──────────────────────────────────────────────

  private async askClaude(prompt: string): Promise<unknown> {
    if (!this.client) return null;
    try {
      const res = await this.client.messages.create({
        model: AI_MODEL,
        max_tokens: 2048,
        system: 'Sen bir Türk sosyal medya içerik uzmanısın. Yanıtlarını HER ZAMAN geçerli JSON formatında ver, markdown kullanma, sadece JSON obje döndür.',
        messages: [{ role: 'user', content: prompt }],
      });
      const text = res.content[0].type === 'text' ? res.content[0].text : '';
      // JSON parse — Claude bazen ```json ``` içinde döner
      const cleaned = text.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      return JSON.parse(cleaned);
    } catch (err) {
      this.logger.error('[virale] Claude hatası:', err);
      return null;
    }
  }

  // ──────────────────────────────────────────────
  // Workspace sahibi doğrulama
  // ──────────────────────────────────────────────

  private async assertAccountOwnership(accountId: string, workspaceId: string) {
    const account = await this.prisma.instagramAccount.findFirst({
      where: { id: accountId, workspaceId },
    });
    if (!account) throw new ForbiddenException('Bu hesaba erişim yetkiniz yok.');
    return account;
  }

  // ──────────────────────────────────────────────
  // Carousel slayt üretici
  // ──────────────────────────────────────────────

  async generateCarousel(topic: string, slides = 5) {
    const result = await this.askClaude(
      `Instagram carousel içeriği oluştur. Konu: "${topic}", slayt sayısı: ${slides}.
SADECE şu JSON'ı döndür (markdown yok, açıklama yok):
{
  "topic": string,
  "theme": { "bg": "#hex", "bg2": "#hex", "text": "#hex", "accent": "#hex" },
  "slides": [{
    "slideNumber": number,
    "type": "cover" | "content" | "cta",
    "headline": string,   // kısa, vurucu (max ~7 kelime)
    "body": string,       // 1-2 cümle, max ~140 karakter
    "cta": string | null  // sadece son slaytta dolu
  }],
  "caption": string,
  "hashtags": string[]
}
Kurallar: İlk slayt "cover" (merak uyandıran kapak), son slayt "cta", arası "content".
Tema renkleri konuya/sektöre uygun ve birbiriyle uyumlu olsun (bg→bg2 gradient, text okunaklı, accent canlı).
Türkçe yaz. headline ve body KISA olsun — slayta sığacak.`,
    );
    return result ?? mockCarousel(topic, slides);
  }

  // ──────────────────────────────────────────────
  // Reels fikirleri
  // ──────────────────────────────────────────────

  async generateReelsIdeas(niche: string) {
    const result = await this.askClaude(
      `"${niche}" nişi için 5 viral Reels fikri üret.
JSON formatı:
{
  "niche": string,
  "ideas": [{ "title": string, "hook": string, "format": string }],
  "viralTips": string[]
}
Türkçe, yaratıcı ve Türk Instagram kullanıcılarına hitap eden fikirler yaz.`,
    );
    return result ?? mockReelsIdeas(niche);
  }

  // ──────────────────────────────────────────────
  // İçerik planı
  // ──────────────────────────────────────────────

  async generateContentPlan(niche: string, days = 30) {
    const result = await this.askClaude(
      `"${niche}" nişi için ${days} günlük Instagram içerik planı oluştur.
JSON formatı:
{
  "niche": string,
  "days": number,
  "plan": [{ "day": number, "contentType": string, "topic": string, "platform": string, "bestTime": string }],
  "summary": { "reels": number, "carousels": number, "stories": number, "posts": number }
}
Türkçe yaz. Çeşitli içerik tipleri (Eğitici, Motivasyon, Reels, Carousel, Hikaye) karıştır.`,
    );
    return result ?? mockContentPlan(niche, days);
  }

  // ──────────────────────────────────────────────
  // İçerik analizi
  // ──────────────────────────────────────────────

  async analyzeContent(url?: string, text?: string) {
    const input = text || url || '';
    const result = await this.askClaude(
      `Şu Instagram içeriğini analiz et ve performans puanı ver:
"${input.slice(0, 500)}"
JSON formatı:
{
  "overallScore": number (0-100),
  "virality": { "score": number, "comment": string },
  "engagement": { "score": number, "comment": string },
  "readability": { "score": number, "comment": string },
  "recommendations": string[],
  "topHashtags": string[],
  "analyzedText": string
}
Türkçe, yapıcı ve somut öneriler ver.`,
    );
    return result ?? mockAnalyze(input);
  }

  // ──────────────────────────────────────────────
  // Profil optimizasyonu
  // ──────────────────────────────────────────────

  async optimizeProfile(accountId: string, workspaceId: string) {
    const account = await this.assertAccountOwnership(accountId, workspaceId);

    const result = await this.askClaude(
      `Instagram profili için optimizasyon önerileri ver.
Kullanıcı adı: ${account.username}, takipçi: ${account.followersCount ?? 'bilinmiyor'}, bio: "${account.bio ?? 'yok'}".
JSON formatı:
{
  "username": string,
  "currentScore": number (0-100),
  "improvements": [{ "field": string, "suggestion": string, "priority": "yüksek"|"orta"|"düşük" }],
  "estimatedGrowth": string
}
Türkçe, pratik ve uygulanabilir öneriler ver.`,
    );
    return result ?? mockProfileOpt(account.username);
  }

  // ──────────────────────────────────────────────
  // Reels geri bildirimi
  // ──────────────────────────────────────────────

  async reelsFeedback(text: string) {
    const result = await this.askClaude(
      `Şu Reels senaryosu/metni için detaylı geri bildirim ver:
"${text.slice(0, 800)}"
JSON formatı:
{
  "hook": { "score": number, "feedback": string, "suggestion": string },
  "structure": { "score": number, "feedback": string, "suggestion": string },
  "cta": { "score": number, "feedback": string, "suggestion": string },
  "overallScore": number (0-100),
  "summary": string
}
Türkçe, yapıcı ve uygulanabilir geri bildirim ver.`,
    );
    return result ?? mockReelsFeedback(text);
  }
}
