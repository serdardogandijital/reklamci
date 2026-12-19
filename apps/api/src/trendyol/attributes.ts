/**
 * Eksik özellik tespiti ve gönderim gövdesi — saf fonksiyonlar (test edilebilir).
 */
import type { TyAttrPayload, TyAttrValue, TyCategoryAttribute } from './trendyol.extra-client';

export interface StoredAttr {
  attributeId: number;
  attributeName?: string;
  attributeValueId?: number | null;
  attributeValue?: string | null;
}

export interface AttrSuggestion {
  attributeId: number;
  attributeName: string;
  required: boolean;
  allowCustom: boolean;
  attributeValueId: number | null;
  value: string; // seçilen değerin adı ya da serbest metin
  reason?: string;
  options: TyAttrValue[]; // izinli değerler (düzenleme için)
}

/** Kategoride olup üründe boş olan, güncellenebilir (varyant/slicer olmayan) özellikler. */
export function findMissingAttributes(category: TyCategoryAttribute[], current: StoredAttr[]): TyCategoryAttribute[] {
  const filled = new Set(
    current.filter((a) => a.attributeValueId || (a.attributeValue && String(a.attributeValue).trim())).map((a) => a.attributeId),
  );
  return category
    .filter((a) => !a.varianter && !a.slicer && !filled.has(a.attributeId))
    .sort((a, b) => Number(b.required) - Number(a.required));
}

const norm = (s: string) => s.toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ').trim();

/**
 * AI önerisini izinli değerlere bağlar. Liste varsa yalnız listedeki değer kabul edilir
 * (id ya da ad eşleşmesi); liste yoksa ve allowCustom ise serbest metin. Aksi halde null.
 */
export function resolveSuggestion(
  attr: TyCategoryAttribute,
  options: TyAttrValue[],
  raw: { valueId?: unknown; value?: unknown },
): { attributeValueId: number | null; value: string } | null {
  const id = Number(raw.valueId);
  const text = typeof raw.value === 'string' ? raw.value.trim() : '';
  if (options.length) {
    const byId = Number.isFinite(id) ? options.find((o) => o.id === id) : undefined;
    const hit = byId ?? (text ? options.find((o) => norm(o.name) === norm(text)) : undefined);
    if (hit) return { attributeValueId: hit.id, value: hit.name };
    if (!attr.allowCustom) return null;
  }
  if (!attr.allowCustom || text.length < 1 || text.length > 200) return null;
  return { attributeValueId: null, value: text };
}

/** Mevcut özellikler + onaylanan öneriler → Trendyol'un istediği TAM özellik listesi. */
export function buildAttributePayload(current: StoredAttr[], accepted: Array<Pick<AttrSuggestion, 'attributeId' | 'attributeValueId' | 'value'>>): TyAttrPayload[] {
  const acceptedIds = new Set(accepted.map((a) => a.attributeId));
  const toPayload = (a: { attributeId: number; attributeValueId?: number | null; value?: string | null }): TyAttrPayload | null => {
    if (a.attributeValueId) return { attributeId: a.attributeId, attributeValueId: a.attributeValueId };
    const v = (a.value ?? '').trim();
    return v ? { attributeId: a.attributeId, customAttributeValue: v } : null;
  };
  const kept = current
    .filter((a) => !acceptedIds.has(a.attributeId))
    .map((a) => toPayload({ attributeId: a.attributeId, attributeValueId: a.attributeValueId, value: a.attributeValue }));
  const added = accepted.map((a) => toPayload(a));
  return [...kept, ...added].filter((x): x is TyAttrPayload => x !== null);
}
