/**
 * Virale servisi.
 * Gerçek Claude üretimi yapar — mock/fake veri YOK.
 * AI başarısız olursa retry, yine olmazsa gerçek hata fırlatır.
 * Meta izni gerektirmez — saf AI içerik üretimi.
 */

import {
  Injectable,
  Logger,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import Anthropic from '@anthropic-ai/sdk';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { uploadBuffer, deleteObjectByUrl } from '../common/storage.helper';
import {
  getImageProvider,
  type AspectRatio,
  type ImageQuality,
} from './image.helper';
import { fetchProfile, isProfileUrl } from './instagram-data.helper';
import { InstagramService } from '../instagram/instagram.service';

const AI_MODEL = process.env.AI_MODEL || 'claude-sonnet-4-6';

@Injectable()
export class ViraleService {
  private readonly logger = new Logger(ViraleService.name);
  private readonly client: Anthropic | null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly instagram: InstagramService,
  ) {
    const key = process.env.ANTHROPIC_API_KEY;
    this.client = key ? new Anthropic({ apiKey: key }) : null;
    if (!this.client) {
      this.logger.error(
        '[virale] ANTHROPIC_API_KEY tanımlı değil — Virale çalışmaz (mock yok).',
      );
    }
  }

  // ──────────────────────────────────────────────
  // Kalıcı içerik arşivi (DB)
  // ──────────────────────────────────────────────

  private async assertAccount(accountId: string, workspaceId: string) {
    const acc = await this.prisma.instagramAccount.findUnique({ where: { id: accountId } });
    if (!acc) throw new NotFoundException('Hesap bulunamadı');
    if (acc.workspaceId !== workspaceId) throw new ForbiddenException('Bu hesap size ait değil');
    return acc;
  }

  async saveContent(
    workspaceId: string,
    dto: { accountId: string; tool: string; title?: string; input?: string; data: unknown },
  ): Promise<any> {
    await this.assertAccount(dto.accountId, workspaceId);
    return this.prisma.viraleContent.create({
      data: {
        accountId: dto.accountId,
        tool: dto.tool,
        title: dto.title ?? null,
        input: dto.input ?? null,
        data: (dto.data ?? {}) as object,
      },
    });
  }

  async listContent(workspaceId: string, accountId: string, tool?: string): Promise<any> {
    await this.assertAccount(accountId, workspaceId);
    return this.prisma.viraleContent.findMany({
      where: { accountId, ...(tool ? { tool } : {}) },
      orderBy: { createdAt: 'desc' },
    });
  }

  async deleteContent(workspaceId: string, id: string) {
    const item = await this.prisma.viraleContent.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('İçerik bulunamadı');
    await this.assertAccount(item.accountId, workspaceId);
    await this.prisma.viraleContent.delete({ where: { id } });
    return { ok: true };
  }

  // ──────────────────────────────────────────────
  // AI görsel üretimi (gpt-image-1) — MinIO'ya yükle, DB'ye kaydet
  // ──────────────────────────────────────────────

  async generateImages(
    workspaceId: string,
    dto: {
      accountId: string;
      prompt: string;
      mode?: 'single' | 'storyline';
      count?: number;
      aspectRatio?: AspectRatio;
      quality?: ImageQuality;
    },
  ) {
    await this.assertAccount(dto.accountId, workspaceId);
    const mode = dto.mode ?? 'single';
    const count = Math.max(1, Math.min(dto.count ?? 1, 8));
    const aspectRatio = dto.aspectRatio ?? '1:1';
    const quality = dto.quality ?? 'medium';
    let provider;
    try {
      provider = getImageProvider(); // key yoksa hata fırlar
    } catch (err) {
      throw new ServiceUnavailableException(
        err instanceof Error ? err.message : 'Görsel sağlayıcı yapılandırılmamış.',
      );
    }

    // Storyline → tutarlı stil, kare kare; Single → tek istekte N adet
    const groupId = mode === 'storyline' ? randomUUID() : null;
    const buffers: Buffer[] = [];
    const seqs: number[] = [];

    const saved: any[] = [];
    try {
      if (mode === 'storyline') {
        for (let i = 0; i < count; i++) {
          const framePrompt = `${dto.prompt}\n\nBu, ${count} kareli tutarlı bir görsel serisinin ${i + 1}. karesi. Aynı sanat stili, renk paleti, karakter ve sahne tutarlılığını koru; sadece aksiyon/an ilerlesin.`;
          const out = await provider.generate({ prompt: framePrompt, count: 1, aspectRatio, quality });
          buffers.push(out[0]);
          seqs.push(i + 1);
        }
      } else {
        const out = await provider.generate({ prompt: dto.prompt, count, aspectRatio, quality });
        out.forEach((b, i) => {
          buffers.push(b);
          seqs.push(i + 1);
        });
      }

      // MinIO'ya yükle + DB'ye kaydet
      for (let i = 0; i < buffers.length; i++) {
        const key = `virale/${dto.accountId}/${randomUUID()}.png`;
        const url = await uploadBuffer(key, buffers[i], 'image/png');
        const row = await this.prisma.viraleImage.create({
          data: {
            accountId: dto.accountId,
            prompt: dto.prompt,
            mode,
            aspectRatio,
            quality,
            provider: provider.name,
            model: provider.model,
            url,
            groupId,
            seq: seqs[i],
          },
        });
        saved.push(row);
      }
    } catch (err) {
      this.logger.error('[virale] görsel üretimi başarısız:', err);
      throw new ServiceUnavailableException(
        err instanceof Error ? err.message : 'Görsel üretimi başarısız oldu.',
      );
    }
    return { mode, count: saved.length, groupId, images: saved };
  }

  async listImages(workspaceId: string, accountId: string) {
    await this.assertAccount(accountId, workspaceId);
    return this.prisma.viraleImage.findMany({
      where: { accountId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async deleteImage(workspaceId: string, id: string) {
    const item = await this.prisma.viraleImage.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('Görsel bulunamadı');
    await this.assertAccount(item.accountId, workspaceId);
    await deleteObjectByUrl(item.url);
    await this.prisma.viraleImage.delete({ where: { id } });
    return { ok: true };
  }

  // ──────────────────────────────────────────────
  // Yardımcı: Claude çağrısı + JSON parse
  // ──────────────────────────────────────────────

  private async askClaude(prompt: string, maxTokens = 4096): Promise<unknown> {
    if (!this.client) {
      throw new ServiceUnavailableException(
        'AI servisi yapılandırılmamış (ANTHROPIC_API_KEY eksik).',
      );
    }
    let lastErr: unknown = null;
    let tokens = maxTokens;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await this.client.messages.create({
          model: AI_MODEL,
          max_tokens: tokens,
          system:
            'Sen bir Türk sosyal medya içerik uzmanısın. Yanıtlarını HER ZAMAN geçerli ve TAM JSON formatında ver, markdown kullanma, sadece JSON obje döndür. Çıktıyı tamamlamadan kesme.',
          messages: [{ role: 'user', content: prompt }],
        });
        const text = res.content[0]?.type === 'text' ? res.content[0].text : '';
        if (res.stop_reason === 'max_tokens') {
          this.logger.warn(
            `[virale] çıktı max_tokens ile kesildi (deneme ${attempt}) — token artırılıp tekrar denenecek`,
          );
          tokens = Math.min(tokens * 2, 16000);
          lastErr = new Error('max_tokens');
          continue;
        }
        const parsed = this.parseJson(text);
        if (parsed == null) {
          this.logger.warn(`[virale] JSON parse edilemedi (deneme ${attempt})`);
          lastErr = new Error('json-parse');
          continue;
        }
        return parsed;
      } catch (err) {
        lastErr = err;
        this.logger.error(`[virale] Claude hatası (deneme ${attempt}):`, err);
        await new Promise((r) => setTimeout(r, 400 * attempt));
      }
    }
    this.logger.error('[virale] AI üretimi 3 denemede başarısız:', lastErr);
    throw new ServiceUnavailableException(
      'AI içerik üretimi şu an başarısız oldu, lütfen tekrar deneyin.',
    );
  }

  /** Claude metninden JSON objeyi güvenle ayıkla. Hata olursa null döner. */
  private parseJson(text: string): unknown {
    try {
      let cleaned = text.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      const first = cleaned.indexOf('{');
      const last = cleaned.lastIndexOf('}');
      if (first >= 0 && last > first) cleaned = cleaned.slice(first, last + 1);
      return JSON.parse(cleaned);
    } catch {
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
    return result;
  }

  // ──────────────────────────────────────────────
  // Reels fikirleri
  // ──────────────────────────────────────────────

  async generateReelsIdeas(niche: string) {
    const result = await this.askClaude(
      `"${niche}" nişi için 4 viral Reels fikri üret.
SADECE JSON döndür:
{
  "niche": string,
  "ideas": [{
    "title": string,       // kısa
    "hook": string,        // tek cümle
    "format": string,      // 2-3 kelime
    "script": string,      // EN FAZLA 3 kısa satır (saniye aralığı + ne söyleneceği)
    "caption": string,     // 1 cümlelik hazır açıklama
    "hashtags": string[]   // 5 hashtag
  }],
  "viralTips": string[]    // 3 kısa ipucu
}
Türkçe, yaratıcı ve kullanılabilir olsun. KISA tut — uzun yazma.`,
    );
    return result;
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
Türkçe yaz. Çeşitli içerik tipleri (Eğitici, Motivasyon, Reels, Carousel, Hikaye) karıştır. topic alanları kısa olsun.`,
      8000,
    );
    return result;
  }

  // ──────────────────────────────────────────────
  // İçerik analizi
  // ──────────────────────────────────────────────

  async analyzeContent(url?: string, text?: string) {
    let input = text || '';
    let meta = '';

    // URL verildiyse GERÇEK içeriği çek (mock yok)
    if (url && !text) {
      try {
        if (isProfileUrl(url)) {
          const username = url.replace(/https?:\/\/(www\.)?instagram\.com\//i, '').split(/[/?]/)[0];
          const p = await fetchProfile(username);
          input = `Profil: @${p.username} (${p.fullName ?? ''}). Takipçi: ${p.followers ?? '?'}, Takip: ${p.following ?? '?'}, Gönderi: ${p.posts ?? '?'}. Bio: ${p.bio ?? 'çekilemedi'}.`;
          meta = `@${p.username} profili`;
        } else {
          // Tek bir post/reel URL'sinin caption'ı Instagram tarafından auth'suz verilmiyor;
          // Graph API yalnızca bağlı hesabın kendi medyasını verir. Dürüst yönlendirme:
          throw new Error(
            'Tek gönderi/reel linkinin içeriği Instagram tarafından dışarıya kapalı. ' +
              'Profil linki yapıştır (örn. instagram.com/kullanici) ya da caption metnini elle yapıştır.',
          );
        }
      } catch (err) {
        throw new ServiceUnavailableException(
          err instanceof Error ? err.message : 'Link içeriği çekilemedi.',
        );
      }
    }

    if (!input.trim()) {
      throw new ServiceUnavailableException('Analiz için içerik bulunamadı.');
    }

    const result = await this.askClaude(
      `Şu Instagram içeriğini analiz et ve performans puanı ver${meta ? ` (${meta})` : ''}:
"${input.slice(0, 800)}"
JSON formatı (TÜM score alanları 0-100 ölçeğinde olmalı):
{
  "overallScore": number (0-100),
  "virality": { "score": number (0-100), "comment": string },
  "engagement": { "score": number (0-100), "comment": string },
  "readability": { "score": number (0-100), "comment": string },
  "recommendations": string[],
  "topHashtags": string[],
  "analyzedText": string
}
Türkçe, yapıcı ve somut öneriler ver.`,
    );
    return result;
  }

  // ──────────────────────────────────────────────
  // Profil optimizasyonu
  // ──────────────────────────────────────────────

  /**
   * Profil optimizasyonu — GERÇEK veri.
   * username verilirse o profili çeker (rakip analizi dahil),
   * yoksa bağlı hesabın kendi username'ini canlı çeker.
   */
  async optimizeProfile(accountId: string, workspaceId: string, username?: string) {
    const account = await this.assertAccountOwnership(accountId, workspaceId);
    const target = (username || account.username).replace(/^@/, '').trim();

    // Bağlı gerçek hesap varsa resmi Graph Business Discovery (zengin: bio + media),
    // yoksa ücretsiz public OG scrape (isim + sayılar). Mock/fake YOK.
    let profile: any;
    try {
      if (this.instagram.isConnected()) {
        const bd = await this.instagram.getBusinessDiscovery(accountId, target);
        profile = {
          username: bd.username,
          fullName: bd.fullName,
          followers: bd.followers,
          following: bd.following,
          posts: bd.posts,
          bio: bd.bio,
          source: 'graph',
        };
      } else {
        profile = await fetchProfile(target);
      }
    } catch {
      // Graph başarısızsa (ör. hedef işletme hesabı değil) ücretsiz scrape'e düş
      try {
        profile = await fetchProfile(target);
      } catch (e2) {
        throw new ServiceUnavailableException(
          e2 instanceof Error ? e2.message : 'Profil verisi çekilemedi.',
        );
      }
    }

    const isCompetitor = !!username && target !== account.username;
    const result = await this.askClaude(
      `Bir Instagram profilini denetle ve büyüme/dönüşüm için somut optimizasyon önerileri ver.${
        isCompetitor ? ' Bu bir RAKİP analizi — kullanıcının bu rakipten öğrenebileceği taktikleri de vurgula.' : ''
      }
GERÇEK profil verisi:
- Kullanıcı adı: @${profile.username}
- İsim: ${profile.fullName ?? 'bilinmiyor'}
- Takipçi: ${profile.followers ?? 'bilinmiyor'}
- Takip: ${profile.following ?? 'bilinmiyor'}
- Gönderi sayısı: ${profile.posts ?? 'bilinmiyor'}
- Bio: ${profile.bio ?? '(bio yalnızca bağlı Graph API ile gelir)'}
JSON formatı:
{
  "username": string,
  "currentScore": number (0-100),
  "improvements": [{ "field": string, "suggestion": string, "priority": "yüksek"|"orta"|"düşük" }],
  "estimatedGrowth": string
}
Türkçe, pratik ve uygulanabilir öneriler ver. Takipçi/takip oranı, gönderi sıklığı gibi gerçek metrikleri yorumla.`,
    );
    // Gerçek metrikleri de dön (frontend gösterebilsin)
    return { ...(result as object), profile };
  }

  // ──────────────────────────────────────────────
  // Video/içerik arama — niş bazlı (resmi Graph hashtag araması)
  // ──────────────────────────────────────────────

  async searchVideos(_query: string) {
    // Resmi Graph hashtag araması (ig_hashtag_search) bağlı hesap gerektirir.
    if (!this.instagram.isConnected()) {
      throw new ServiceUnavailableException(
        'Video/içerik arama bağlı bir Instagram işletme hesabı gerektirir. Önce hesabını bağla.',
      );
    }
    throw new ServiceUnavailableException(
      'Hashtag araması yakında — bağlı hesabınla resmi Graph hashtag erişimi eklenecek.',
    );
  }

  // ──────────────────────────────────────────────
  // İçerik analizi — hesabın en iyi/zayıf postları (resmi Graph)
  // ──────────────────────────────────────────────

  async analyzeAccountContent(accountId: string, workspaceId: string, username?: string) {
    const account = await this.assertAccountOwnership(accountId, workspaceId);
    const target = (username || account.username).replace(/^@/, '').trim();
    const isOwn = !username || target === account.username;

    if (!this.instagram.isConnected()) {
      throw new ServiceUnavailableException(
        'İçerik analizi gerçek gönderi metrikleri gerektirir. Önce Instagram hesabını bağla.',
      );
    }

    // Kendi hesap → fetchMedia (beğeni/yorum); başka hesap → Business Discovery media
    let posts: Array<{ likes?: number | null; comments?: number | null; caption?: string | null }>;
    try {
      if (isOwn) {
        const media = await this.instagram.fetchMedia(accountId);
        posts = media.map((m) => ({ likes: m.likeCount, comments: m.commentsCount, caption: m.caption }));
      } else {
        const bd = await this.instagram.getBusinessDiscovery(accountId, target);
        posts = bd.media.map((m) => ({ likes: m.likes, comments: m.comments, caption: m.caption }));
      }
    } catch (err) {
      throw new ServiceUnavailableException(
        err instanceof Error ? err.message : 'Hesap gönderileri çekilemedi.',
      );
    }
    if (!posts.length) {
      throw new ServiceUnavailableException('Analiz edilecek gönderi bulunamadı.');
    }

    const summary = posts
      .map(
        (p, i) =>
          `${i + 1}. beğeni:${p.likes ?? '?'} yorum:${p.comments ?? '?'} | ${(p.caption ?? '').slice(0, 80)}`,
      )
      .join('\n');

    const result = await this.askClaude(
      `Bir Instagram hesabının son ${posts.length} gönderisinin GERÇEK metriklerini analiz et. En iyi ve en zayıf içerikleri kıyasla, neden öyle olduğunu açıkla, somut öneriler ver.
GERÇEK veri:
${summary}
JSON formatı:
{
  "overallScore": number (0-100),
  "bestContent": { "summary": string, "why": string },
  "weakContent": { "summary": string, "why": string },
  "patterns": string[],
  "recommendations": string[]
}
Türkçe yaz.`,
      6000,
    );
    return { ...(result as object), analyzedCount: posts.length };
  }

  // ──────────────────────────────────────────────
  // Reels geri bildirimi
  // ──────────────────────────────────────────────

  async reelsFeedback(text: string) {
    const result = await this.askClaude(
      `Şu Reels senaryosu/metni için detaylı geri bildirim ver:
"${text.slice(0, 800)}"
JSON formatı (TÜM score alanları 0-100 ölçeğinde olmalı):
{
  "hook": { "score": number (0-100), "feedback": string, "suggestion": string },
  "structure": { "score": number (0-100), "feedback": string, "suggestion": string },
  "cta": { "score": number (0-100), "feedback": string, "suggestion": string },
  "overallScore": number (0-100),
  "summary": string
}
Türkçe, yapıcı ve uygulanabilir geri bildirim ver.`,
    );
    return result;
  }
}
