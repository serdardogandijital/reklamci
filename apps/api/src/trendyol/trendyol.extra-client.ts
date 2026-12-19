/**
 * Trendyol ek uçlar: kategori özellikleri, özellik güncelleme, müşteri soruları.
 * Taban URL ve kimlik doğrulama trendyol.client.ts `call()` ile aynı.
 */
import { TrendyolApiError, TyCreds, call } from './trendyol.client';

const DAY = 86_400_000;

export interface TyCategoryAttribute {
  attributeId: number;
  name: string;
  required: boolean;
  allowCustom: boolean;
  varianter: boolean;
  slicer: boolean;
  multiple: boolean;
}

export interface TyAttrValue {
  id: number;
  name: string;
}

interface RawCategoryAttrs {
  categoryAttributes?: Array<{
    allowCustom?: boolean;
    attribute?: { id?: number; name?: string };
    required?: boolean;
    varianter?: boolean;
    slicer?: boolean;
    allowMultipleAttributeValues?: boolean;
  }>;
}

/** GET /product/categories/{categoryId}/attributes (Product v2). */
export async function fetchCategoryAttributes(c: TyCreds, categoryId: number): Promise<TyCategoryAttribute[]> {
  const res = await call<RawCategoryAttrs>(c, 'GET', `/product/categories/${categoryId}/attributes`);
  return (res.categoryAttributes ?? [])
    .filter((a) => typeof a.attribute?.id === 'number')
    .map((a) => ({
      attributeId: a.attribute?.id as number,
      name: a.attribute?.name ?? String(a.attribute?.id),
      required: !!a.required,
      allowCustom: !!a.allowCustom,
      varianter: !!a.varianter,
      slicer: !!a.slicer,
      multiple: !!a.allowMultipleAttributeValues,
    }));
}

/** GET /product/categories/{categoryId}/attributes/{attributeId}/values — sayfalı (0 tabanlı). */
export async function fetchAttributeValues(c: TyCreds, categoryId: number, attributeId: number, max = 3000): Promise<TyAttrValue[]> {
  const out: TyAttrValue[] = [];
  for (let page = 0; page < 10 && out.length < max; page++) {
    const res = await call<{ content?: Array<{ attributeValueId?: number; attributeValue?: string }>; totalPages?: number }>(
      c,
      'GET',
      `/product/categories/${categoryId}/attributes/${attributeId}/values?size=1000&page=${page}`,
    );
    for (const v of res.content ?? []) {
      if (typeof v.attributeValueId === 'number' && v.attributeValue) out.push({ id: v.attributeValueId, name: v.attributeValue });
    }
    if (page + 1 >= (res.totalPages ?? 0)) break;
  }
  return out;
}

export type TyAttrPayload = { attributeId: number; attributeValueId: number } | { attributeId: number; customAttributeValue: string };

/**
 * Özellik güncellemesi: content-bulk-update. Trendyol kuralı: özellik güncellenirken
 * ürünün TÜM özellikleri gönderilmeli (kısmi güncelleme yok). batchRequestId döner.
 */
export async function updateAttributes(c: TyCreds, items: Array<{ contentId: number; attributes: TyAttrPayload[] }>): Promise<string> {
  const res = await call<{ batchRequestId?: string }>(c, 'POST', `/product/sellers/${c.sellerId}/products/content-bulk-update`, { items });
  if (!res.batchRequestId) throw new TrendyolApiError('Trendyol güncelleme isteğini kabul etmedi.');
  return res.batchRequestId;
}

export interface TyQuestion {
  id: number;
  text: string;
  status: string;
  creationDate?: number;
  productName?: string;
  productMainId?: string;
}

/** Müşteri soruları; en çok 2 haftalık pencere → parçalanır, sayfa boyu en çok 50. */
export async function fetchQuestions(c: TyCreds, status: string, days = 28, max = 300): Promise<TyQuestion[]> {
  const out: TyQuestion[] = [];
  const now = Date.now();
  for (let end = now; end > now - days * DAY && out.length < max; end -= 14 * DAY) {
    const start = Math.max(end - 14 * DAY, now - days * DAY);
    for (let page = 0; page < 20 && out.length < max; page++) {
      const res = await call<{ content?: TyQuestion[]; totalPages?: number }>(
        c,
        'GET',
        `/qna/sellers/${c.sellerId}/questions/filter?status=${status}&startDate=${start}&endDate=${end}&page=${page}&size=50&orderByField=CreatedDate&orderByDirection=DESC`,
      );
      out.push(...(res.content ?? []).filter((q) => q.id && q.text));
      if (page + 1 >= (res.totalPages ?? 0)) break;
    }
  }
  return out.slice(0, max);
}

/** Soruya cevap: POST /qna/sellers/{sellerId}/questions/{id}/answers — GERÇEK müşteriye gider. */
export async function answerQuestion(c: TyCreds, questionId: string, text: string): Promise<string> {
  const t = text.trim();
  if (t.length < 10 || t.length > 2000) throw new TrendyolApiError('Cevap 10-2000 karakter olmalı.');
  const res = await call<{ answerId?: number }>(c, 'POST', `/qna/sellers/${c.sellerId}/questions/${encodeURIComponent(questionId)}/answers`, { text: t });
  return String(res.answerId ?? '');
}
