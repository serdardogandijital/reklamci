import { askJson } from '../prospect/ai';
import { stripHtml } from './listing-score';
import { AttrSuggestion, resolveSuggestion } from './attributes';
import type { TyAttrValue, TyCategoryAttribute } from './trendyol.extra-client';

const MAX_OPTIONS_IN_PROMPT = 150;

const SYSTEM = `Sen Trendyol ürün özelliklerini dolduran bir katalog uzmanısın. Türkçe çalışırsın.
Kurallar:
- Her özellik için yalnız ürün bilgisinden (başlık, açıklama, mevcut özellikler, marka, kategori) ÇIKARILABİLEN değeri öner. Emin değilsen o özelliği ATLA; tahmin uydurma.
- Değer listesi verilen özelliklerde YALNIZ listedeki bir değeri seç ve valueId alanına onun id'sini yaz.
- "serbest metin" yazan özelliklerde value alanına kısa metin yaz (en çok 60 karakter).
Çıktı JSON: {"suggestions": [{"attributeId": number, "valueId": number | null, "value": string, "reason": string}]} — reason: bu değeri ürün bilgisinin neresinden çıkardığın (kısa).`;

/** Uzun listelerde ürün metninde geçen değerleri öne alır, gerisini kırpar. */
export function shortlist(options: TyAttrValue[], haystack: string, max = MAX_OPTIONS_IN_PROMPT): TyAttrValue[] {
  if (options.length <= max) return options;
  const h = haystack.toLocaleLowerCase('tr-TR');
  const hits = options.filter((o) => o.name.length > 1 && h.includes(o.name.toLocaleLowerCase('tr-TR')));
  const rest = options.filter((o) => !hits.includes(o));
  return [...hits, ...rest].slice(0, max);
}

export interface AttrProductInput {
  title: string;
  description?: string | null;
  brand?: string | null;
  categoryName?: string | null;
  attributes: Array<{ attributeName?: string; attributeValue?: string | null }>;
}

function describeAttr(a: TyCategoryAttribute, opts: TyAttrValue[]): string {
  const head = `- attributeId=${a.attributeId} "${a.name}"${a.required ? ' (zorunlu)' : ''}`;
  if (!opts.length) return `${head}: serbest metin`;
  const list = opts.map((o) => `${o.id}=${o.name}`).join(', ');
  return `${head}: değerler [${list}]${a.allowCustom ? ' (listede yoksa serbest metin de olur)' : ''}`;
}

export async function suggestAttributes(
  product: AttrProductInput,
  missing: Array<{ attr: TyCategoryAttribute; options: TyAttrValue[] }>,
): Promise<AttrSuggestion[]> {
  const text = `${product.title} ${stripHtml(product.description ?? '')}`;
  const current = product.attributes
    .filter((a) => a.attributeName && a.attributeValue)
    .map((a) => `${a.attributeName}: ${a.attributeValue}`)
    .join('; ');
  const user = [
    `Marka: ${product.brand ?? '-'}`,
    `Kategori: ${product.categoryName ?? '-'}`,
    `Başlık: ${product.title}`,
    `Açıklama: ${stripHtml(product.description ?? '').slice(0, 2500) || '-'}`,
    `Mevcut özellikler: ${current || '-'}`,
    'Doldurulacak özellikler:',
    ...missing.map((m) => describeAttr(m.attr, shortlist(m.options, text))),
  ].join('\n');
  const out = await askJson<{ suggestions?: Array<{ attributeId?: unknown; valueId?: unknown; value?: unknown; reason?: unknown }> }>(SYSTEM, user, 3000);
  return sanitizeSuggestions(out.suggestions ?? [], missing);
}

/** AI çıktısını doğrular: bilinmeyen özellik, izinsiz değer, tekrar → atılır. */
export function sanitizeSuggestions(
  raw: Array<{ attributeId?: unknown; valueId?: unknown; value?: unknown; reason?: unknown }>,
  missing: Array<{ attr: TyCategoryAttribute; options: TyAttrValue[] }>,
): AttrSuggestion[] {
  const byId = new Map(missing.map((m) => [m.attr.attributeId, m]));
  const seen = new Set<number>();
  const result: AttrSuggestion[] = [];
  for (const r of Array.isArray(raw) ? raw : []) {
    const m = byId.get(Number(r.attributeId));
    if (!m || seen.has(m.attr.attributeId)) continue;
    const resolved = resolveSuggestion(m.attr, m.options, { valueId: r.valueId, value: r.value });
    if (!resolved) continue;
    seen.add(m.attr.attributeId);
    result.push({
      attributeId: m.attr.attributeId,
      attributeName: m.attr.name,
      required: m.attr.required,
      allowCustom: m.attr.allowCustom,
      ...resolved,
      reason: typeof r.reason === 'string' ? r.reason.slice(0, 200) : undefined,
      options: m.options,
    });
  }
  return result;
}
