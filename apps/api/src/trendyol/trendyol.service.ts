import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma } from '@reklamci/db';
import { PrismaService } from '../prisma/prisma.service';
import { CreditsService } from '../credits/credits.service';
import { open, seal } from '../common/secret-box';
import { scoreListing } from './listing-score';
import { draftListing } from './trendyol.ai';
import {
  TrendyolApiError,
  TyContent,
  TyCreds,
  batchStatus,
  fetchAllProducts,
  ping,
  salesSummary,
  updateContent,
} from './trendyol.client';

const DAY = 86_400_000;
const WINDOWS = [7, 15, 30];

function pct(before: number, after: number): number | null {
  if (!before) return after ? null : 0;
  return Math.round(((after - before) / before) * 1000) / 10;
}

@Injectable()
export class TrendyolService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TrendyolService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly credits: CreditsService,
  ) {}

  onModuleInit() {
    // Günlük ölçüm: 6 saatte bir bakar, son ölçümü 24 saati geçen mağazaları yeniler
    this.timer = setInterval(() => void this.periodicSnapshots(), 6 * 60 * 60 * 1000);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  // ─── yardımcılar ────────────────────────────────────────────────────────

  async store(workspaceId: string, storeId: string) {
    const store = await this.prisma.trendyolStore.findFirst({ where: { id: storeId, workspaceId } });
    if (!store) throw new NotFoundException('Mağaza bulunamadı.');
    return store;
  }

  creds(store: { sellerId: string; apiKeyEnc: string; apiSecretEnc: string }): TyCreds {
    return { sellerId: store.sellerId, apiKey: open(store.apiKeyEnc), apiSecret: open(store.apiSecretEnc) };
  }

  fail(err: unknown): never {
    if (err instanceof TrendyolApiError) throw new BadRequestException(err.message);
    throw err;
  }

  // ─── mağaza ─────────────────────────────────────────────────────────────

  async connect(workspaceId: string, dto: { sellerId?: string; apiKey?: string; apiSecret?: string; name?: string }) {
    const sellerId = String(dto.sellerId ?? '').trim();
    const apiKey = String(dto.apiKey ?? '').trim();
    const apiSecret = String(dto.apiSecret ?? '').trim();
    if (!/^\d{3,12}$/.test(sellerId) || apiKey.length < 8 || apiSecret.length < 8) {
      throw new BadRequestException('Satıcı no, API key ve API secret gerekli.');
    }
    const creds = { sellerId, apiKey, apiSecret };
    try {
      await ping(creds);
    } catch (err) {
      this.fail(err);
    }
    const data = {
      name: dto.name?.trim() || `Trendyol ${sellerId}`,
      apiKeyEnc: seal(apiKey),
      apiSecretEnc: seal(apiSecret),
      status: 'CONNECTED',
    };
    const store = await this.prisma.trendyolStore.upsert({
      where: { workspaceId_sellerId: { workspaceId, sellerId } },
      create: { workspaceId, sellerId, ...data },
      update: data,
    });
    await this.sync(workspaceId, store.id);
    const hasBaseline = await this.prisma.trendyolSnapshot.count({ where: { storeId: store.id, kind: 'BASELINE' } });
    if (!hasBaseline) await this.snapshot(store.id, 'BASELINE');
    return this.overview(workspaceId, store.id);
  }

  async list(workspaceId: string) {
    return this.prisma.trendyolStore.findMany({
      where: { workspaceId },
      select: { id: true, sellerId: true, name: true, status: true, lastSyncAt: true, connectedAt: true, _count: { select: { products: true } } },
      orderBy: { connectedAt: 'asc' },
    });
  }

  async disconnect(workspaceId: string, storeId: string) {
    await this.store(workspaceId, storeId);
    await this.prisma.trendyolStore.delete({ where: { id: storeId } });
    return { ok: true };
  }

  // ─── ürün senkronu ──────────────────────────────────────────────────────

  private toRow(storeId: string, c: TyContent) {
    const variants = (c.variants ?? []).filter((v) => !v.archived);
    const quantity = variants.reduce((n, v) => n + (v.stock?.quantity ?? 0), 0);
    const onSale = variants.some((v) => v.onSale && !v.locked && !v.blacklisted);
    const first = variants[0];
    const images = (c.images ?? []).map((i) => i.url);
    const attributes = (c.attributes ?? []).map((a) => ({
      attributeId: a.attributeId,
      attributeName: a.attributeName,
      attributeValueId: a.attributeValueId ?? null,
      attributeValue: a.attributeValue,
    }));
    const { score, issues } = scoreListing({ title: c.title, description: c.description, images, attributes, quantity, onSale });
    return {
      storeId,
      contentId: String(c.contentId),
      productMainId: c.productMainId ?? null,
      barcode: first?.barcode ?? null,
      title: c.title,
      description: c.description ?? null,
      brand: c.brand?.name ?? null,
      categoryId: c.category?.id ?? null,
      categoryName: c.category?.name ?? null,
      images: images as Prisma.InputJsonValue,
      attributes: attributes as Prisma.InputJsonValue,
      salePrice: first?.price?.salePrice ?? null,
      listPrice: first?.price?.listPrice ?? null,
      quantity,
      onSale,
      score,
      issues: issues as unknown as Prisma.InputJsonValue,
      syncedAt: new Date(),
    };
  }

  async sync(workspaceId: string, storeId: string) {
    const store = await this.store(workspaceId, storeId);
    let contents: TyContent[];
    try {
      contents = await fetchAllProducts(this.creds(store));
    } catch (err) {
      if (err instanceof TrendyolApiError && (err.status === 401 || err.status === 403)) {
        await this.prisma.trendyolStore.update({ where: { id: storeId }, data: { status: 'AUTH_FAILED' } });
      }
      this.fail(err);
    }
    const rows = contents.map((c) => this.toRow(storeId, c));
    const prev = await this.prisma.trendyolProduct.findMany({ where: { storeId }, select: { contentId: true, salePrice: true } });
    const prevPrice = new Map(prev.map((p) => [p.contentId, p.salePrice]));
    for (const row of rows) {
      const old = prevPrice.get(row.contentId);
      // Fiyat bir önceki senkrona göre değiştiyse eski fiyatı sakla (uyarı kartı için)
      const moved = old != null && row.salePrice != null && Math.abs(old - row.salePrice) >= 0.01;
      const update = moved ? { ...row, prevSalePrice: old, priceChangedAt: row.syncedAt } : row;
      await this.prisma.trendyolProduct.upsert({
        where: { storeId_contentId: { storeId, contentId: row.contentId } },
        create: row,
        update,
      });
    }
    // Trendyol'da artık olmayan ürünleri temizle
    await this.prisma.trendyolProduct.deleteMany({
      where: { storeId, contentId: { notIn: rows.map((r) => r.contentId) } },
    });
    await this.prisma.trendyolStore.update({ where: { id: storeId }, data: { lastSyncAt: new Date(), status: 'CONNECTED' } });
    return { products: rows.length };
  }

  async products(workspaceId: string, storeId: string, q: { page?: number; search?: string; sort?: string }) {
    await this.store(workspaceId, storeId);
    const take = 50;
    const page = Math.max(1, Number(q.page) || 1);
    const where: Prisma.TrendyolProductWhereInput = {
      storeId,
      ...(q.search ? { title: { contains: q.search, mode: 'insensitive' } } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.trendyolProduct.findMany({
        where,
        orderBy: q.sort === 'best' ? { score: 'desc' } : { score: 'asc' },
        skip: (page - 1) * take,
        take,
        select: {
          id: true, contentId: true, title: true, brand: true, categoryName: true, images: true,
          salePrice: true, quantity: true, onSale: true, score: true, issues: true,
          changes: { where: { type: 'CONTENT' }, orderBy: { createdAt: 'desc' }, take: 1, select: { id: true, status: true, after: true, createdAt: true, error: true } },
        },
      }),
      this.prisma.trendyolProduct.count({ where }),
    ]);
    return { items, total, page, pages: Math.ceil(total / take) };
  }

  // ─── ölçüm ──────────────────────────────────────────────────────────────

  private async catalogStats(storeId: string) {
    const products = await this.prisma.trendyolProduct.findMany({
      where: { storeId },
      select: { score: true, images: true, quantity: true, onSale: true },
    });
    const n = products.length || 1;
    return {
      productCount: products.length,
      activeCount: products.filter((p) => p.onSale && p.quantity > 0).length,
      zeroStock: products.filter((p) => p.quantity <= 0).length,
      avgScore: Math.round((products.reduce((s, p) => s + (p.score ?? 0), 0) / n) * 10) / 10,
      avgImages: Math.round((products.reduce((s, p) => s + (Array.isArray(p.images) ? p.images.length : 0), 0) / n) * 10) / 10,
    };
  }

  async snapshot(storeId: string, kind: 'BASELINE' | 'PERIODIC') {
    const store = await this.prisma.trendyolStore.findUniqueOrThrow({ where: { id: storeId } });
    const now = Date.now();
    const sales = await salesSummary(this.creds(store), now - 30 * DAY, now);
    const stats = await this.catalogStats(storeId);
    const top = Object.entries(sales.byContent)
      .sort((a, b) => b[1].revenue - a[1].revenue)
      .slice(0, 20)
      .map(([contentId, v]) => ({ contentId, ...v }));
    return this.prisma.trendyolSnapshot.create({
      data: {
        storeId,
        kind,
        periodDays: 30,
        orders: sales.orders,
        units: sales.units,
        revenue: sales.revenue,
        ...stats,
        metrics: { cancelled: sales.cancelled, top } as Prisma.InputJsonValue,
      },
    });
  }

  private async periodicSnapshots() {
    try {
      const stores = await this.prisma.trendyolStore.findMany({ where: { status: 'CONNECTED' }, select: { id: true, workspaceId: true } });
      for (const s of stores) {
        const last = await this.prisma.trendyolSnapshot.findFirst({ where: { storeId: s.id }, orderBy: { takenAt: 'desc' } });
        if (last && Date.now() - last.takenAt.getTime() < DAY) continue;
        try {
          await this.sync(s.workspaceId, s.id);
          await this.snapshot(s.id, 'PERIODIC');
        } catch (err) {
          this.logger.warn(`Mağaza ${s.id} ölçümü alınamadı: ${(err as Error).message}`);
        }
      }
    } catch (err) {
      this.logger.error('Dönemsel ölçüm hatası', err as Error);
    }
  }

  async overview(workspaceId: string, storeId: string) {
    const store = await this.store(workspaceId, storeId);
    const [stats, baseline, latest, applied, issueRows] = await Promise.all([
      this.catalogStats(storeId),
      this.prisma.trendyolSnapshot.findFirst({ where: { storeId, kind: 'BASELINE' }, orderBy: { takenAt: 'asc' } }),
      this.prisma.trendyolSnapshot.findFirst({ where: { storeId }, orderBy: { takenAt: 'desc' } }),
      this.prisma.trendyolChange.count({ where: { storeId, status: { in: ['SENT', 'APPLIED'] } } }),
      this.prisma.trendyolProduct.findMany({ where: { storeId }, select: { issues: true } }),
    ]);
    const issueCounts: Record<string, { count: number; message: string; severity: string }> = {};
    for (const row of issueRows) {
      for (const i of (row.issues as Array<{ code: string; message: string; severity: string }>) ?? []) {
        const cur = issueCounts[i.code];
        issueCounts[i.code] = { count: (cur?.count ?? 0) + 1, message: i.message.replace(/\(\d+ karakter\)\.?/, '').trim(), severity: i.severity };
      }
    }
    return {
      store: { id: store.id, sellerId: store.sellerId, name: store.name, status: store.status, connectedAt: store.connectedAt, lastSyncAt: store.lastSyncAt },
      stats,
      baseline,
      latest,
      appliedChanges: applied,
      topIssues: Object.entries(issueCounts)
        .map(([code, v]) => ({ code, ...v }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8),
    };
  }

  /**
   * Etki raporu: bağlandığı günden ÖNCEKİ N gün ile SONRAKİ N gün satışlarını
   * Trendyol sipariş verisinden canlı karşılaştırır (N = 7/15/30, süresi dolanlar).
   */
  async impact(workspaceId: string, storeId: string) {
    const store = await this.store(workspaceId, storeId);
    const creds = this.creds(store);
    const t0 = store.connectedAt.getTime();
    const now = Date.now();
    const windows: Array<Record<string, unknown>> = [];
    try {
      for (const days of WINDOWS) {
        if (t0 + days * DAY > now) {
          windows.push({ days, ready: false, readyAt: new Date(t0 + days * DAY) });
          continue;
        }
        const [before, after] = await Promise.all([
          salesSummary(creds, t0 - days * DAY, t0),
          salesSummary(creds, t0, t0 + days * DAY),
        ]);
        windows.push({
          days,
          ready: true,
          before: { orders: before.orders, units: before.units, revenue: before.revenue },
          after: { orders: after.orders, units: after.units, revenue: after.revenue },
          change: {
            orders: pct(before.orders, after.orders),
            units: pct(before.units, after.units),
            revenue: pct(before.revenue, after.revenue),
          },
        });
      }
    } catch (err) {
      this.fail(err);
    }
    const [baseline, stats, changes] = await Promise.all([
      this.prisma.trendyolSnapshot.findFirst({ where: { storeId, kind: 'BASELINE' }, orderBy: { takenAt: 'asc' } }),
      this.catalogStats(storeId),
      this.prisma.trendyolChange.groupBy({ by: ['status'], where: { storeId }, _count: true }),
    ]);
    return {
      connectedAt: store.connectedAt,
      windows,
      quality: baseline
        ? { scoreBefore: baseline.avgScore, scoreNow: stats.avgScore, imagesBefore: baseline.avgImages, imagesNow: stats.avgImages }
        : null,
      work: Object.fromEntries(changes.map((c) => [c.status, c._count])),
      // Trendyol satıcı API'si bu ölçümleri vermez; yalnız satıcı panelinde görünür
      unavailable: ['ürün görüntülenme', 'favori', 'mağaza ziyareti'],
    };
  }

  // ─── tek tıkla ilan iyileştirme ─────────────────────────────────────────

  async optimize(workspaceId: string, storeId: string, productIds: string[]) {
    await this.store(workspaceId, storeId);
    const ids = [...new Set(productIds)].slice(0, 25);
    if (!ids.length) throw new BadRequestException('Ürün seçilmedi.');
    const products = await this.prisma.trendyolProduct.findMany({ where: { storeId, id: { in: ids } } });
    const results: Array<{ productId: string; ok: boolean; changeId?: string; error?: string }> = [];
    const queue = [...products];
    const worker = async () => {
      for (let p = queue.shift(); p; p = queue.shift()) {
        const product = p;
        try {
          const change = await this.credits.charge(workspaceId, 'trendyol.optimize', 1, async () => {
            const draft = await draftListing({
              title: product.title,
              description: product.description,
              brand: product.brand,
              categoryName: product.categoryName,
              attributes: product.attributes as Array<{ attributeName?: string; attributeValue?: string }>,
              issues: product.issues as Array<{ message: string }>,
            });
            await this.prisma.trendyolChange.deleteMany({ where: { productId: product.id, status: 'DRAFT' } });
            return this.prisma.trendyolChange.create({
              data: {
                storeId,
                productId: product.id,
                type: 'CONTENT',
                before: { title: product.title, description: product.description } as Prisma.InputJsonValue,
                after: draft as unknown as Prisma.InputJsonValue,
              },
            });
          }, product.id);
          results.push({ productId: product.id, ok: true, changeId: change.id });
        } catch (err) {
          results.push({ productId: product.id, ok: false, error: (err as Error).message });
        }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    return { results, balance: await this.credits.balance(workspaceId) };
  }

  async changes(workspaceId: string, storeId: string, status?: string, type?: string) {
    await this.store(workspaceId, storeId);
    return this.prisma.trendyolChange.findMany({
      where: { storeId, ...(status ? { status } : {}), ...(type ? { type } : {}) },
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: { product: { select: { title: true, contentId: true, images: true } } },
    });
  }

  /** Taslağı elle düzeltme (yayınlamadan önce). */
  async editDraft(workspaceId: string, changeId: string, dto: { title?: string; description?: string }) {
    const change = await this.prisma.trendyolChange.findFirst({ where: { id: changeId, store: { workspaceId }, status: 'DRAFT', type: 'CONTENT' } });
    if (!change) throw new NotFoundException('Taslak bulunamadı.');
    const after = { ...(change.after as object), ...(dto.title ? { title: dto.title.trim().slice(0, 100) } : {}), ...(dto.description ? { description: dto.description } : {}) };
    return this.prisma.trendyolChange.update({ where: { id: changeId }, data: { after: after as Prisma.InputJsonValue } });
  }

  /** Onaylanan taslakları Trendyol'a gönderir. */
  async apply(workspaceId: string, storeId: string, changeIds: string[]) {
    const store = await this.store(workspaceId, storeId);
    const drafts = await this.prisma.trendyolChange.findMany({
      where: { storeId, id: { in: changeIds.slice(0, 50) }, status: 'DRAFT', type: 'CONTENT' },
      include: { product: { select: { contentId: true } } },
    });
    if (!drafts.length) throw new BadRequestException('Gönderilecek taslak yok.');
    const items = drafts.map((d) => {
      const a = d.after as { title: string; description: string };
      return { contentId: Number(d.product.contentId), title: a.title, description: a.description };
    });
    let batchId: string;
    try {
      batchId = await updateContent(this.creds(store), items);
    } catch (err) {
      this.fail(err);
    }
    await this.prisma.trendyolChange.updateMany({
      where: { id: { in: drafts.map((d) => d.id) } },
      data: { status: 'SENT', batchId, appliedAt: new Date() },
    });
    return { sent: drafts.length, batchId };
  }

  /** Gönderilmiş değişikliklerin Trendyol'daki sonucunu yoklar. */
  async refreshChanges(workspaceId: string, storeId: string, type?: string) {
    const store = await this.store(workspaceId, storeId);
    const sent = await this.prisma.trendyolChange.findMany({ where: { storeId, status: 'SENT', batchId: { not: null } }, select: { batchId: true } });
    const batches = [...new Set(sent.map((s) => s.batchId as string))];
    for (const batchId of batches) {
      try {
        const st = await batchStatus(this.creds(store), batchId);
        if (st.status !== 'COMPLETED' || (st.items?.length ?? 0) < (st.itemCount ?? 0)) continue;
        const failed = (st.items ?? []).filter((i) => i.status && i.status !== 'SUCCESS');
        await this.prisma.trendyolChange.updateMany({
          where: { storeId, batchId },
          data: failed.length === (st.items?.length ?? 0) && failed.length
            ? { status: 'FAILED', error: (failed[0].failureReasons ?? []).join('; ').slice(0, 500) || 'Trendyol reddetti' }
            : { status: 'APPLIED' },
        });
      } catch (err) {
        this.logger.warn(`Batch ${batchId} sorgulanamadı: ${(err as Error).message}`);
      }
    }
    return this.changes(workspaceId, storeId, undefined, type);
  }
}
