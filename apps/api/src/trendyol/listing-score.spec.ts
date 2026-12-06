import { scoreListing, stripHtml } from './listing-score';
import { clampTitle } from './trendyol.ai';

const good = {
  title: 'Porselen Kapaklı Dekoratif Vazo 15 cm Beyaz El Yapımı Hediyelik Salon Aksesuarı',
  description: '<p>' + 'Ölçü, malzeme ve kullanım bilgisi. '.repeat(20) + '</p>',
  images: [1, 2, 3, 4, 5],
  attributes: [{ attributeValue: 'Beyaz' }, { attributeValue: 'Porselen' }, { attributeValue: '15 cm' }],
  quantity: 10,
  onSale: true,
};

describe('scoreListing', () => {
  it('eksiksiz ilan 100 alır', () => {
    expect(scoreListing(good)).toEqual({ score: 100, issues: [] });
  });

  it('kısa başlık, kısa açıklama ve az görsel puan düşürür', () => {
    const r = scoreListing({ ...good, title: 'Vazo', description: 'kısa', images: [1] });
    expect(r.score).toBeLessThan(50);
    expect(r.issues.map((i) => i.code)).toEqual(
      expect.arrayContaining(['title_short', 'desc_short', 'few_images']),
    );
  });

  it('stoksuz ve görselsiz ürün işaretlenir, puan 0 altına inmez', () => {
    const r = scoreListing({ ...good, title: 'X', description: '', images: [], attributes: [], quantity: 0 });
    expect(r.score).toBeGreaterThanOrEqual(0);
    expect(r.issues.map((i) => i.code)).toEqual(expect.arrayContaining(['no_image', 'no_stock']));
  });

  it('stripHtml etiketleri temizler', () => {
    expect(stripHtml('<div><b>Merhaba</b>&nbsp;dünya</div>')).toBe('Merhaba dünya');
  });
});

describe('clampTitle', () => {
  it('uzun başlığı kelime sınırından keser', () => {
    const t = clampTitle('kelime '.repeat(30));
    expect(t.length).toBeLessThanOrEqual(100);
    expect(t.endsWith('kelime')).toBe(true);
  });
  it('sona eklenmiş karakter sayımını atar, gerçek ölçüyü korur', () => {
    const base = 'Payidar Model Ayarlanabilir Sır Yüzüğü Seramik Çömlek Hobisi için 0-250W';
    expect(clampTitle(`${base} 72`)).toBe(base);
    expect(clampTitle('Porselen Vazo 15')).toBe('Porselen Vazo 15');
  });
  it('kısa başlığa dokunmaz', () => {
    expect(clampTitle('  Kısa   başlık ')).toBe('Kısa başlık');
  });
});
