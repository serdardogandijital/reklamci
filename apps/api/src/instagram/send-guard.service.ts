/**
 * SendGuard — otomatik gönderimin spam'e dönmesini engelleyen tek kapı.
 *
 * Eylül 2026 dersi: yoğun yorum cevabı + DM + başarısız DM'i tekrar tekrar deneme
 * Instagram'ın spam cezasını tetikledi. Kurallar:
 *  - Hesap başına saatlik DM ve yorum-yanıt tavanı
 *  - Kişi başına saatlik tavan + aynı metni kısa sürede tekrar göndermeme
 *  - DM yalnız 24 saatlik pencere içinde (son gelen mesajdan itibaren)
 *  - Bir yoruma en fazla bir özel + bir açık yanıt
 *  - Meta hata verirse TEKRAR DENEME YOK; politika/spam hatasında hesap bir süre susar
 */
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const HOUR = 60 * 60 * 1000;
const num = (key: string, fallback: number) => {
  const v = Number(process.env[key]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
};

// Meta'nın "yavaşla / politika" hata kodları → devre kesici
const COOL_DOWN_CODES = new Set([4, 17, 32, 368, 613, 80002, 80006]);

export type GuardSource = 'ai' | 'automation' | 'human' | 'broadcast';

@Injectable()
export class SendGuard {
  private readonly logger = new Logger(SendGuard.name);
  private readonly pausedUntil = new Map<string, number>();
  private readonly commentReplies = new Map<string, number[]>(); // accountId -> zaman damgaları
  private readonly repliedComments = new Map<string, number>(); // `${commentId}:${tür}` -> zaman

  constructor(private readonly prisma: PrismaService) {}

  isPaused(accountId: string): boolean {
    const until = this.pausedUntil.get(accountId);
    if (!until) return false;
    if (until < Date.now()) {
      this.pausedUntil.delete(accountId);
      return false;
    }
    return true;
  }

  /** Meta hatasını kaydeder; gerekirse hesabı soğumaya alır. Asla yeniden denemez. */
  reportError(accountId: string, err: unknown): void {
    const code = (err as { response?: { data?: { error?: { code?: number } } } })?.response?.data?.error?.code;
    if (typeof code === 'number' && COOL_DOWN_CODES.has(code)) {
      const hours = num('SEND_GUARD_COOLDOWN_HOURS', 6);
      this.pausedUntil.set(accountId, Date.now() + hours * HOUR);
      this.logger.warn(`Hesap ${accountId} Meta #${code} nedeniyle ${hours} saat susturuldu`);
    }
  }

  /** DM gönderilebilir mi? İnsan operatör tavanlara takılmaz ama pencereye uyar. */
  async allowDm(args: {
    accountId: string;
    conversationId?: string;
    text: string;
    source: GuardSource;
  }): Promise<{ ok: boolean; reason?: string }> {
    const { accountId, conversationId, text, source } = args;
    if (this.isPaused(accountId)) return { ok: false, reason: 'hesap soğumada' };
    if (!conversationId) return { ok: true };

    const since = new Date(Date.now() - HOUR);
    const lastInbound = await this.prisma.message.findFirst({
      where: { conversationId, direction: 'INBOUND' },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });
    if (!lastInbound || Date.now() - lastInbound.createdAt.getTime() > 24 * HOUR) {
      return { ok: false, reason: '24 saat penceresi dışında' };
    }
    if (source === 'human') return { ok: true };

    const [accountCount, contactRecent] = await Promise.all([
      this.prisma.message.count({
        where: { direction: 'OUTBOUND', createdAt: { gte: since }, conversation: { accountId } },
      }),
      this.prisma.message.findMany({
        where: { conversationId, direction: 'OUTBOUND', createdAt: { gte: since } },
        select: { text: true },
      }),
    ]);
    if (accountCount >= num('SEND_GUARD_DM_PER_HOUR', 120)) {
      return { ok: false, reason: 'hesap saatlik DM tavanı' };
    }
    if (contactRecent.length >= num('SEND_GUARD_DM_PER_CONTACT_HOUR', 12)) {
      return { ok: false, reason: 'kişi saatlik DM tavanı' };
    }
    if (contactRecent.some((m) => m.text === text)) {
      return { ok: false, reason: 'aynı metin az önce gönderildi' };
    }
    return { ok: true };
  }

  /** Yorum yanıtı (açık/özel) gönderilebilir mi? Her yoruma türü başına tek yanıt. */
  allowCommentReply(accountId: string, commentId: string, kind: 'public' | 'private'): { ok: boolean; reason?: string } {
    if (this.isPaused(accountId)) return { ok: false, reason: 'hesap soğumada' };
    const key = `${commentId}:${kind}`;
    if (this.repliedComments.has(key)) return { ok: false, reason: 'bu yoruma zaten yanıt verildi' };

    const now = Date.now();
    const recent = (this.commentReplies.get(accountId) ?? []).filter((t) => now - t < HOUR);
    if (recent.length >= num('SEND_GUARD_COMMENT_REPLIES_PER_HOUR', 60)) {
      this.commentReplies.set(accountId, recent);
      return { ok: false, reason: 'hesap saatlik yorum-yanıt tavanı' };
    }
    this.commentReplies.set(accountId, [...recent, now]);
    this.repliedComments.set(key, now);
    if (this.repliedComments.size > 20000) {
      for (const [k, t] of this.repliedComments) if (now - t > 7 * 24 * HOUR) this.repliedComments.delete(k);
    }
    return { ok: true };
  }
}
