import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** İşlem başına kredi maliyeti — tek yerden yönetilir. */
export const CREDIT_COST = {
  'trendyol.optimize': 1, // bir ürünün başlık + açıklama önerisi
  'trendyol.audit': 0, // kalite puanı ücretsiz
  'trendyol.attributes': 1, // ürün başına eksik özellik önerisi
  'trendyol.qna': 1, // soru-cevap analizi (temalar + cevap taslakları)
  'image.generate': 1, // görsel başına (5 görselli ürün = 5 kredi)
  'instagram.audit': 3, // profil analizi
  'ads.plan': 3, // reklam planı
  'radar.scan': 5, // rakip reklam taraması (en çok 5 marka) + AI çözümleme
  'radar.followers': 5, // rakip takipçi listesi + e-posta/telefon zenginleştirme
} as const;
export type CreditReason = keyof typeof CREDIT_COST | 'grant' | 'purchase' | 'refund' | 'welcome';

const WELCOME_CREDITS = 20;

@Injectable()
export class CreditsService {
  constructor(private readonly prisma: PrismaService) {}

  private async ensure(workspaceId: string) {
    const existing = await this.prisma.subscription.findUnique({ where: { workspaceId } });
    if (existing) {
      // Kredi sistemi gelmeden önce açılmış çalışma alanları: hoş geldin kredisini bir kez ver
      const seen = await this.prisma.creditLedger.count({ where: { workspaceId } });
      if (seen) return existing;
      await this.prisma.creditLedger.create({
        data: { workspaceId, delta: WELCOME_CREDITS, balanceAfter: existing.aiCredits + WELCOME_CREDITS, reason: 'welcome' },
      });
      return this.prisma.subscription.update({ where: { workspaceId }, data: { aiCredits: { increment: WELCOME_CREDITS } } });
    }
    const created = await this.prisma.subscription.create({
      data: { workspaceId, aiCredits: WELCOME_CREDITS },
    });
    await this.prisma.creditLedger.create({
      data: { workspaceId, delta: WELCOME_CREDITS, balanceAfter: WELCOME_CREDITS, reason: 'welcome' },
    });
    return created;
  }

  async balance(workspaceId: string): Promise<number> {
    return (await this.ensure(workspaceId)).aiCredits;
  }

  /** Bakiyeyi atomik değiştirir; yetersizse 403. Yeni bakiyeyi döner. */
  async change(workspaceId: string, delta: number, reason: CreditReason, refId?: string, note?: string): Promise<number> {
    await this.ensure(workspaceId);
    return this.prisma.$transaction(async (tx) => {
      if (delta < 0) {
        const done = await tx.subscription.updateMany({
          where: { workspaceId, aiCredits: { gte: -delta } },
          data: { aiCredits: { increment: delta } },
        });
        if (!done.count) throw new ForbiddenException('Krediniz yetersiz. Devam etmek için kredi yükleyin.');
      } else {
        await tx.subscription.update({ where: { workspaceId }, data: { aiCredits: { increment: delta } } });
      }
      const sub = await tx.subscription.findUniqueOrThrow({ where: { workspaceId } });
      await tx.creditLedger.create({
        data: { workspaceId, delta, balanceAfter: sub.aiCredits, reason, refId, note },
      });
      return sub.aiCredits;
    });
  }

  /** Krediyi düşer, işi çalıştırır; iş hata verirse krediyi iade eder. */
  async charge<T>(workspaceId: string, reason: keyof typeof CREDIT_COST, units: number, job: () => Promise<T>, refId?: string): Promise<T> {
    const cost = CREDIT_COST[reason] * units;
    if (cost > 0) await this.change(workspaceId, -cost, reason, refId);
    try {
      return await job();
    } catch (err) {
      if (cost > 0) await this.change(workspaceId, cost, 'refund', refId, `${reason} başarısız`);
      throw err;
    }
  }

  history(workspaceId: string) {
    return this.prisma.creditLedger.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
}
