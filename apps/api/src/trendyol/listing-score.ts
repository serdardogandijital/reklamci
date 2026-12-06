/**
 * İlan kalite puanı (0-100) — saf fonksiyon, API çağrısı yok, ücretsiz.
 * Trendyol'da görünürlüğü ve dönüşümü etkileyen ölçülebilir eksikleri sayar.
 */
export interface ListingInput {
  title: string;
  description?: string | null;
  images: unknown[];
  attributes: Array<{ attributeValue?: string | null }>;
  quantity: number;
  onSale: boolean;
  brand?: string | null;
}

export interface ListingIssue {
  code: string;
  severity: 'high' | 'medium' | 'low';
  message: string;
}

export function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

export function scoreListing(p: ListingInput): { score: number; issues: ListingIssue[] } {
  const issues: ListingIssue[] = [];
  let score = 100;
  const hit = (points: number, issue: ListingIssue) => {
    score -= points;
    issues.push(issue);
  };

  const title = p.title.trim();
  const words = title.split(/\s+/).filter(Boolean);
  if (title.length < 40) hit(15, { code: 'title_short', severity: 'high', message: `Başlık kısa (${title.length} karakter). 60-100 karakter aramada daha çok kelimeyle eşleşir.` });
  else if (title.length > 100) hit(5, { code: 'title_long', severity: 'low', message: 'Başlık 100 karakteri aşıyor; listede kesilir.' });
  if (words.length < 5) hit(8, { code: 'title_few_words', severity: 'medium', message: 'Başlıkta az anahtar kelime var (ürün tipi, malzeme, renk, kullanım alanı ekleyin).' });
  if (title.length > 8 && title === title.toLocaleUpperCase('tr-TR')) hit(4, { code: 'title_caps', severity: 'low', message: 'Başlık tamamen büyük harf.' });

  const text = stripHtml(p.description ?? '');
  if (text.length < 150) hit(20, { code: 'desc_short', severity: 'high', message: `Açıklama çok kısa (${text.length} karakter). Ölçü, malzeme, kullanım ve paket içeriği yazılmalı.` });
  else if (text.length < 500) hit(10, { code: 'desc_thin', severity: 'medium', message: 'Açıklama yüzeysel; müşterinin sorduğu soruları (ölçü, adet, bakım) cevaplamıyor olabilir.' });

  const imgs = p.images.length;
  if (imgs === 0) hit(30, { code: 'no_image', severity: 'high', message: 'Görsel yok.' });
  else if (imgs < 3) hit(18, { code: 'few_images', severity: 'high', message: `Yalnız ${imgs} görsel var. En az 5 görsel (farklı açı, ölçü, kullanım) önerilir.` });
  else if (imgs < 5) hit(8, { code: 'some_images', severity: 'medium', message: `${imgs} görsel var; 5 ve üzeri dönüşümü artırır.` });

  const filled = p.attributes.filter((a) => a.attributeValue && String(a.attributeValue).trim()).length;
  if (filled < 3) hit(10, { code: 'few_attributes', severity: 'medium', message: 'Ürün özellikleri eksik; filtrelerde görünmez.' });

  if (!p.onSale) hit(10, { code: 'not_on_sale', severity: 'high', message: 'Ürün satışta değil.' });
  else if (p.quantity <= 0) hit(10, { code: 'no_stock', severity: 'high', message: 'Stok yok.' });

  return { score: Math.max(0, score), issues };
}
