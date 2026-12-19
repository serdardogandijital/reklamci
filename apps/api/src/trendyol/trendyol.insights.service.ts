import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TrendyolService } from './trendyol.service';
import { computeAlerts } from './alerts';
import type { AttrSuggestion } from './attributes';

type ChangeRow = { type: string; before: unknown; after: unknown };

/** Değişikliğin rapora yazılacak tek satırlık özeti. */
export function summarizeChange(c: ChangeRow): string {
  if (c.type === 'ATTRIBUTES') {
    const items = ((c.after as { items?: AttrSuggestion[] })?.items ?? []).filter((i) => i.attributeValueId || i.value?.trim());
    return `${items.length} eksik özellik dolduruldu: ${items.map((i) => `${i.attributeName}=${i.value}`).slice(0, 6).join(', ')}`;
  }
  const before = (c.before as { title?: string })?.title ?? '';
  const after = (c.after as { title?: string })?.title ?? '';
  return before === after ? 'Açıklama yenilendi' : `Başlık ve açıklama yenilendi (${before.length} → ${after.length} karakter başlık)`;
}

/** Ücretsiz uyarılar ve müşteri raporu (bağlandıktan sonra ne değişti). */
@Injectable()
export class TrendyolInsightsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ty: TrendyolService,
  ) {}

  async alerts(workspaceId: string, storeId: string) {
    await this.ty.store(workspaceId, storeId);
    const products = await this.prisma.trendyolProduct.findMany({
      where: { storeId },
      select: { id: true, contentId: true, title: true, quantity: true, onSale: true, salePrice: true, prevSalePrice: true, priceChangedAt: true },
    });
    return computeAlerts(products);
  }

  async report(workspaceId: string, storeId: string) {
    const store = await this.ty.store(workspaceId, storeId);
    const [impact, changes, snapshots, answersSent] = await Promise.all([
      this.ty.impact(workspaceId, storeId),
      this.prisma.trendyolChange.findMany({
        where: { storeId, status: { in: ['SENT', 'APPLIED'] } },
        orderBy: { appliedAt: 'desc' },
        take: 200,
        select: { id: true, type: true, status: true, before: true, after: true, appliedAt: true, product: { select: { title: true, contentId: true } } },
      }),
      this.prisma.trendyolSnapshot.findMany({ where: { storeId }, orderBy: { takenAt: 'asc' }, select: { takenAt: true, avgScore: true, kind: true } }),
      this.prisma.trendyolAnswerDraft.count({ where: { storeId, status: 'SENT' } }),
    ]);
    return {
      store: { id: store.id, name: store.name ?? `Trendyol ${store.sellerId}`, sellerId: store.sellerId, connectedAt: store.connectedAt },
      generatedAt: new Date(),
      impact,
      scoreTrend: snapshots.map((s) => ({ date: s.takenAt, avgScore: s.avgScore, kind: s.kind })),
      improvements: changes.map((c) => ({
        id: c.id,
        type: c.type,
        status: c.status,
        appliedAt: c.appliedAt,
        product: c.product.title,
        contentId: c.product.contentId,
        summary: summarizeChange(c),
      })),
      answersSent,
    };
  }
}
