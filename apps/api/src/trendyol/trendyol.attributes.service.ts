import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@reklamci/db';
import { PrismaService } from '../prisma/prisma.service';
import { CreditsService } from '../credits/credits.service';
import { TrendyolService } from './trendyol.service';
import { AttrSuggestion, StoredAttr, buildAttributePayload, findMissingAttributes, resolveSuggestion } from './attributes';
import { suggestAttributes } from './attributes.ai';
import { TyAttrValue, TyCategoryAttribute, fetchAttributeValues, fetchCategoryAttributes, updateAttributes } from './trendyol.extra-client';
import { TyCreds } from './trendyol.client';

const MAX_ATTRS_PER_PRODUCT = 25;
const MAX_STORED_OPTIONS = 1000;

type Missing = Array<{ attr: TyCategoryAttribute; options: TyAttrValue[] }>;
type ProductRow = { id: string; title: string; description: string | null; brand: string | null; categoryId: number | null; categoryName: string | null; attributes: Prisma.JsonValue };

/** Eksik özellik doldurma: öneri → kullanıcı düzenler/onaylar → Trendyol'a gönderim. */
@Injectable()
export class TrendyolAttributesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly credits: CreditsService,
    private readonly ty: TrendyolService,
  ) {}

  private async missingFor(creds: TyCreds, p: ProductRow, cache: Map<string, Promise<unknown>>): Promise<Missing> {
    if (!p.categoryId) return [];
    const catId = p.categoryId;
    const memo = <T>(key: string, fn: () => Promise<T>) => {
      if (!cache.has(key)) cache.set(key, fn());
      return cache.get(key) as Promise<T>;
    };
    const category = await memo(`c${catId}`, () => fetchCategoryAttributes(creds, catId));
    const missing = findMissingAttributes(category, (p.attributes as unknown as StoredAttr[]) ?? []).slice(0, MAX_ATTRS_PER_PRODUCT);
    const out: Missing = [];
    for (const attr of missing) {
      const options = await memo(`v${catId}:${attr.attributeId}`, () => fetchAttributeValues(creds, catId, attr.attributeId));
      // Listesi olmayan ve serbest metne izin vermeyen özellik doldurulamaz
      if (options.length || attr.allowCustom) out.push({ attr, options });
    }
    return out;
  }

  private toItems(missing: Missing, suggestions: AttrSuggestion[]): AttrSuggestion[] {
    const byId = new Map(suggestions.map((s) => [s.attributeId, s]));
    return missing.map(({ attr, options }) => ({
      attributeId: attr.attributeId,
      attributeName: attr.name,
      required: attr.required,
      allowCustom: attr.allowCustom,
      attributeValueId: byId.get(attr.attributeId)?.attributeValueId ?? null,
      value: byId.get(attr.attributeId)?.value ?? '',
      reason: byId.get(attr.attributeId)?.reason,
      options: options.slice(0, MAX_STORED_OPTIONS),
    }));
  }

  private async draftOne(workspaceId: string, storeId: string, creds: TyCreds, p: ProductRow, cache: Map<string, Promise<unknown>>) {
    const missing = await this.missingFor(creds, p, cache);
    if (!missing.length) throw new BadRequestException('Bu üründe doldurulacak eksik özellik yok.');
    return this.credits.charge(workspaceId, 'trendyol.attributes', 1, async () => {
      const suggestions = await suggestAttributes(
        { ...p, attributes: (p.attributes as unknown as StoredAttr[]) ?? [] },
        missing,
      );
      await this.prisma.trendyolChange.deleteMany({ where: { productId: p.id, type: 'ATTRIBUTES', status: 'DRAFT' } });
      return this.prisma.trendyolChange.create({
        data: {
          storeId,
          productId: p.id,
          type: 'ATTRIBUTES',
          before: { attributes: p.attributes } as Prisma.InputJsonValue,
          after: { items: this.toItems(missing, suggestions) } as unknown as Prisma.InputJsonValue,
        },
      });
    }, p.id);
  }

  async suggest(workspaceId: string, storeId: string, productIds: string[]) {
    const store = await this.ty.store(workspaceId, storeId);
    const ids = [...new Set(productIds)].slice(0, 20);
    if (!ids.length) throw new BadRequestException('Ürün seçilmedi.');
    const products = await this.prisma.trendyolProduct.findMany({ where: { storeId, id: { in: ids } } });
    const creds = this.ty.creds(store);
    const cache = new Map<string, Promise<unknown>>();
    const results: Array<{ productId: string; ok: boolean; changeId?: string; error?: string }> = [];
    for (const p of products) {
      try {
        const change = await this.draftOne(workspaceId, storeId, creds, p, cache);
        results.push({ productId: p.id, ok: true, changeId: change.id });
      } catch (err) {
        results.push({ productId: p.id, ok: false, error: (err as Error).message });
      }
    }
    return { results, balance: await this.credits.balance(workspaceId) };
  }

  /** Kullanıcının düzenlemesi: her değer yine izinli listeye göre doğrulanır. */
  async edit(workspaceId: string, changeId: string, values: Array<{ attributeId?: unknown; valueId?: unknown; value?: unknown }>) {
    const change = await this.prisma.trendyolChange.findFirst({ where: { id: changeId, type: 'ATTRIBUTES', status: 'DRAFT', store: { workspaceId } } });
    if (!change) throw new NotFoundException('Taslak bulunamadı.');
    const items = ((change.after as { items?: AttrSuggestion[] }).items ?? []).map((item) => {
      const v = values.find((x) => Number(x.attributeId) === item.attributeId);
      if (!v) return item;
      if (v.valueId == null && (v.value === '' || v.value == null)) return { ...item, attributeValueId: null, value: '' };
      const attr: TyCategoryAttribute = { attributeId: item.attributeId, name: item.attributeName, required: item.required, allowCustom: item.allowCustom, varianter: false, slicer: false, multiple: false };
      const resolved = resolveSuggestion(attr, item.options, { valueId: v.valueId, value: v.value });
      if (!resolved) throw new BadRequestException(`"${item.attributeName}" için geçersiz değer.`);
      return { ...item, ...resolved };
    });
    return this.prisma.trendyolChange.update({ where: { id: changeId }, data: { after: { items } as unknown as Prisma.InputJsonValue } });
  }

  /** Onaylanan özellik taslaklarını Trendyol'a gönderir (tüm özellik listesiyle). */
  async apply(workspaceId: string, storeId: string, changeIds: string[]) {
    const store = await this.ty.store(workspaceId, storeId);
    const drafts = await this.prisma.trendyolChange.findMany({
      where: { storeId, id: { in: changeIds.slice(0, 50) }, type: 'ATTRIBUTES', status: 'DRAFT' },
      include: { product: { select: { contentId: true, attributes: true } } },
    });
    const items = drafts
      .map((d) => {
        const accepted = ((d.after as { items?: AttrSuggestion[] }).items ?? []).filter((i) => i.attributeValueId || i.value.trim());
        return { id: d.id, accepted, contentId: Number(d.product.contentId), current: (d.product.attributes as unknown as StoredAttr[]) ?? [] };
      })
      .filter((x) => x.accepted.length);
    if (!items.length) throw new BadRequestException('Gönderilecek dolu özellik yok.');
    let batchId: string;
    try {
      batchId = await updateAttributes(
        this.ty.creds(store),
        items.map((x) => ({ contentId: x.contentId, attributes: buildAttributePayload(x.current, x.accepted) })),
      );
    } catch (err) {
      this.ty.fail(err);
    }
    await this.prisma.trendyolChange.updateMany({
      where: { id: { in: items.map((x) => x.id) } },
      data: { status: 'SENT', batchId, appliedAt: new Date() },
    });
    return { sent: items.length, batchId };
  }
}
