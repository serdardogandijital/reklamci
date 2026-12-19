import axios from 'axios';
import { buildAttributePayload, findMissingAttributes, resolveSuggestion } from './attributes';
import { sanitizeSuggestions, shortlist } from './attributes.ai';
import { computeAlerts, AlertProduct } from './alerts';
import { hasPlaceholder, sanitizeQna } from './qna.ai';
import { summarizeChange } from './trendyol.insights.service';
import {
  TyCategoryAttribute,
  answerQuestion,
  fetchAttributeValues,
  fetchCategoryAttributes,
  fetchQuestions,
  updateAttributes,
} from './trendyol.extra-client';

jest.mock('axios');
const request = axios.request as jest.Mock;
const creds = { sellerId: '12345', apiKey: 'key-12345678', apiSecret: 'sec-12345678' };
const GW = 'https://apigw.trendyol.com/integration';

const attr = (o: Partial<TyCategoryAttribute>): TyCategoryAttribute => ({
  attributeId: 1, name: 'Renk', required: false, allowCustom: false, varianter: false, slicer: false, multiple: false, ...o,
});

beforeEach(() => request.mockReset());

describe('trendyol ek istemci (axios mock)', () => {
  it('kategori özelliklerini v2 ucundan çeker ve eşler', async () => {
    request.mockResolvedValueOnce({
      data: { categoryAttributes: [{ attribute: { id: 47, name: 'Renk' }, required: true, allowCustom: false, varianter: true, slicer: false }, { attribute: {} }] },
    });
    const r = await fetchCategoryAttributes(creds, 411);
    expect(request.mock.calls[0][0]).toMatchObject({ method: 'GET', url: `${GW}/product/categories/411/attributes` });
    expect(request.mock.calls[0][0].headers.Authorization).toBe('Basic ' + Buffer.from('key-12345678:sec-12345678').toString('base64'));
    expect(r).toEqual([{ attributeId: 47, name: 'Renk', required: true, allowCustom: false, varianter: true, slicer: false, multiple: false }]);
  });

  it('özellik değerlerini sayfalayarak çeker', async () => {
    request
      .mockResolvedValueOnce({ data: { content: [{ attributeValueId: 1, attributeValue: 'Beyaz' }], totalPages: 2 } })
      .mockResolvedValueOnce({ data: { content: [{ attributeValueId: 2, attributeValue: 'Siyah' }], totalPages: 2 } });
    const r = await fetchAttributeValues(creds, 411, 47);
    expect(request.mock.calls.map((c) => c[0].url)).toEqual([
      `${GW}/product/categories/411/attributes/47/values?size=1000&page=0`,
      `${GW}/product/categories/411/attributes/47/values?size=1000&page=1`,
    ]);
    expect(r).toEqual([{ id: 1, name: 'Beyaz' }, { id: 2, name: 'Siyah' }]);
  });

  it('özellik güncelleme gövdesi content-bulk-update biçiminde', async () => {
    request.mockResolvedValueOnce({ data: { batchRequestId: 'b-1' } });
    const items = [{ contentId: 9, attributes: [{ attributeId: 1, attributeValueId: 5 }, { attributeId: 2, customAttributeValue: '15 cm' }] }];
    await expect(updateAttributes(creds, items)).resolves.toBe('b-1');
    expect(request.mock.calls[0][0]).toMatchObject({ method: 'POST', url: `${GW}/product/sellers/12345/products/content-bulk-update`, data: { items } });
  });

  it('soruları 2 haftalık pencerelerle çeker', async () => {
    request.mockResolvedValue({ data: { content: [{ id: 7, text: 'Kaç cm?', status: 'WAITING_FOR_ANSWER' }], totalPages: 1 } });
    const r = await fetchQuestions(creds, 'WAITING_FOR_ANSWER', 28);
    expect(request).toHaveBeenCalledTimes(2);
    const url = request.mock.calls[0][0].url as string;
    expect(url).toContain(`${GW}/qna/sellers/12345/questions/filter?status=WAITING_FOR_ANSWER`);
    expect(url).toContain('size=50');
    expect(r).toHaveLength(2);
  });

  it('cevap gövdesi {text} ve kısa cevap reddedilir', async () => {
    request.mockResolvedValueOnce({ data: { answerId: 99 } });
    await expect(answerQuestion(creds, '7', '  Merhaba, ürün 15 cm boyundadır.  ')).resolves.toBe('99');
    expect(request.mock.calls[0][0]).toMatchObject({ method: 'POST', url: `${GW}/qna/sellers/12345/questions/7/answers`, data: { text: 'Merhaba, ürün 15 cm boyundadır.' } });
    await expect(answerQuestion(creds, '7', 'kısa')).rejects.toThrow('10-2000');
    expect(request).toHaveBeenCalledTimes(1);
  });
});

describe('eksik özellik tespiti', () => {
  const category = [
    attr({ attributeId: 1, name: 'Renk', varianter: true, required: true }),
    attr({ attributeId: 2, name: 'Materyal', required: true }),
    attr({ attributeId: 3, name: 'Desen' }),
    attr({ attributeId: 4, name: 'Boy' }),
  ];
  it('dolu, varyant ve slicer özellikleri atlar; zorunluyu öne alır', () => {
    const missing = findMissingAttributes(category, [{ attributeId: 4, attributeValue: '15 cm' }, { attributeId: 3, attributeValue: ' ' }]);
    expect(missing.map((m) => m.attributeId)).toEqual([2, 3]);
  });

  it('AI önerisi yalnız izinli değerlerden kabul edilir', () => {
    const opts = [{ id: 10, name: 'Porselen' }, { id: 11, name: 'Cam' }];
    expect(resolveSuggestion(attr({}), opts, { valueId: 11 })).toEqual({ attributeValueId: 11, value: 'Cam' });
    expect(resolveSuggestion(attr({}), opts, { value: 'porselen' })).toEqual({ attributeValueId: 10, value: 'Porselen' });
    expect(resolveSuggestion(attr({}), opts, { valueId: 999, value: 'Seramik' })).toBeNull();
    expect(resolveSuggestion(attr({ allowCustom: true }), opts, { value: 'Seramik' })).toEqual({ attributeValueId: null, value: 'Seramik' });
    expect(resolveSuggestion(attr({ allowCustom: true }), [], { value: '' })).toBeNull();
  });

  it('sanitizeSuggestions bilinmeyen özellik, izinsiz değer ve tekrarı atar', () => {
    const missing = [
      { attr: attr({ attributeId: 2, name: 'Materyal' }), options: [{ id: 10, name: 'Porselen' }] },
      { attr: attr({ attributeId: 5, name: 'Ölçü', allowCustom: true }), options: [] },
    ];
    const r = sanitizeSuggestions(
      [
        { attributeId: 2, valueId: 10, reason: 'başlıkta porselen' },
        { attributeId: 2, valueId: 10 },
        { attributeId: 99, value: 'x' },
        { attributeId: 5, value: '15 cm' },
      ],
      missing,
    );
    expect(r.map((s) => [s.attributeId, s.attributeValueId, s.value])).toEqual([[2, 10, 'Porselen'], [5, null, '15 cm']]);
    expect(sanitizeSuggestions([{ attributeId: 2, valueId: 77 }], missing)).toEqual([]);
  });

  it('gönderim gövdesi mevcut tüm özellikleri korur, yeniyi ekler', () => {
    const payload = buildAttributePayload(
      [{ attributeId: 1, attributeValueId: 3, attributeValue: 'Beyaz' }, { attributeId: 4, attributeValue: '15 cm' }, { attributeId: 6, attributeValue: '' }],
      [{ attributeId: 2, attributeValueId: 10, value: 'Porselen' }, { attributeId: 5, attributeValueId: null, value: 'El yapımı' }],
    );
    expect(payload).toEqual([
      { attributeId: 1, attributeValueId: 3 },
      { attributeId: 4, customAttributeValue: '15 cm' },
      { attributeId: 2, attributeValueId: 10 },
      { attributeId: 5, customAttributeValue: 'El yapımı' },
    ]);
  });

  it('uzun değer listesinde metinde geçenleri öne alır', () => {
    const opts = Array.from({ length: 300 }, (_, i) => ({ id: i, name: `Renk${i}` }));
    const s = shortlist([...opts, { id: 999, name: 'Lacivert' }], 'Lacivert kupa', 10);
    expect(s).toHaveLength(10);
    expect(s[0].name).toBe('Lacivert');
  });
});

describe('fiyat/stok uyarıları', () => {
  const now = Date.UTC(2026, 11, 19);
  const base: AlertProduct = { id: 'a', contentId: '1', title: 'Vazo', quantity: 10, onSale: true, salePrice: 100, prevSalePrice: null, priceChangedAt: null };
  it('stoksuz, az stoklu ve fiyatı değişen ürünleri ayırır', () => {
    const r = computeAlerts(
      [
        base,
        { ...base, id: 'b', quantity: 0 },
        { ...base, id: 'c', quantity: 4 },
        { ...base, id: 'd', quantity: 5 },
        { ...base, id: 'e', quantity: 0, onSale: false },
        { ...base, id: 'f', salePrice: 120, prevSalePrice: 100, priceChangedAt: new Date(now - 86_400_000) },
        { ...base, id: 'g', salePrice: 80, prevSalePrice: 100, priceChangedAt: new Date(now - 10 * 86_400_000) },
      ],
      now,
    );
    expect(r.outOfStock.items.map((i) => i.id)).toEqual(['b']);
    expect(r.lowStock.items.map((i) => i.id)).toEqual(['c']);
    expect(r.priceChanged.items).toEqual([expect.objectContaining({ id: 'f', before: 100, after: 120, changePct: 20 })]);
  });
});

describe('soru-cevap doğrulama', () => {
  it('yalnız bekleyen sorulara geçerli cevapları tutar', () => {
    const r = sanitizeQna(
      {
        themes: [{ title: 'Beden tablosu soruluyor', count: 4, suggestion: 'Açıklamaya beden tablosu ekleyin', examples: ['S beden kaç cm?'] }, { title: '' }],
        answers: [
          { questionId: '[1]', text: 'Merhaba, ürünümüz 15 cm boyundadır.' },
          { questionId: '1', text: 'Merhaba, tekrar.' },
          { questionId: '2', text: 'Merhaba, cevaplanmış soru.' },
          { questionId: '3', text: 'kısa' },
          { questionId: '4', text: 'Merhaba, bize www.ornek.com üzerinden yazın.' },
        ],
      },
      new Set(['1', '3', '4']),
    );
    expect(r.themes).toHaveLength(1);
    expect(r.answers).toEqual([{ questionId: '1', text: 'Merhaba, ürünümüz 15 cm boyundadır.' }]);
  });
  it('yer tutucu tespiti', () => {
    expect(hasPlaceholder('Merhaba, ürün [ölçüyü yazın] cm.')).toBe(true);
    expect(hasPlaceholder('Merhaba, ürün 15 cm.')).toBe(false);
  });
});

describe('rapor özeti', () => {
  it('özellik ve içerik değişikliklerini özetler', () => {
    expect(summarizeChange({ type: 'ATTRIBUTES', before: {}, after: { items: [{ attributeName: 'Materyal', value: 'Porselen', attributeValueId: 10 }, { attributeName: 'Desen', value: '' }] } })).toBe(
      '1 eksik özellik dolduruldu: Materyal=Porselen',
    );
    expect(summarizeChange({ type: 'CONTENT', before: { title: 'Vazo' }, after: { title: 'Porselen Vazo 15 cm' } })).toContain('4 → 19');
  });
});
