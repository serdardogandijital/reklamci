import { execFileSync } from 'child_process';
import { mkdtempSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { aggregate, labelAds, scoreAds, type AskJson, type DecodedAd } from './ad-radar.decode';
import { normalizeAd, type RawAd } from './scrapecreators';
import { buildXlsx } from '../common/xlsx';

const ad = (id: string, days: number, variants = 1, idx: number | null = 0, active = true): RawAd => ({
  adArchiveId: id, pageId: 'p1', pageName: 'Marka', isActive: active, startDate: null, endDate: null,
  activeDays: days, impressionIndex: idx, variants, platforms: [], format: 'VIDEO', body: 'Metin. İkinci', title: '', cta: '', linkUrl: null, image: null, video: null,
});

describe('ad-radar', () => {
  it('normalizeAd: ScrapeCreators alanlarını eşler, aktif reklamın günü bugüne kadar', () => {
    const now = Date.parse('2026-12-20T00:00:00Z');
    const a = normalizeAd(
      {
        ad_archive_id: 123, page_id: '9', page_name: 'X', is_active: true, start_date: now / 1000 - 30 * 86400, end_date: now / 1000,
        collation_count: 4, impressions_with_index: { impressions_index: 2 }, publisher_platform: ['instagram'],
        snapshot: { body: { text: 'Merhaba' }, title: 'T', cta_text: 'Satın al', display_format: 'IMAGE', images: [{ resized_image_url: 'https://i/1.jpg' }], videos: [] },
      },
      now,
    );
    expect(a).toMatchObject({ adArchiveId: '123', activeDays: 30, variants: 4, impressionIndex: 2, format: 'IMAGE', body: 'Merhaba', image: 'https://i/1.jpg', endDate: null });
  });

  it('scoreAds: uzun yaşayan + çok kopyalı reklam kazanan, yeni reklam değil', () => {
    const s = scoreAds([ad('a', 90, 6, 0), ad('b', 3, 1, 5), ad('c', 40, 2, 2, false)]);
    const by = Object.fromEntries(s.map((x) => [x.adArchiveId, x]));
    expect(by.a.score).toBeGreaterThan(by.c.score);
    expect(by.c.score).toBeGreaterThan(by.b.score);
    expect(by.a.winner).toBe(true);
    expect(by.b.winner).toBe(false);
    expect(by.c.winner).toBe(false); // bitmiş reklam kazanan sayılmaz
  });

  it('labelAds: geçersiz teklif "Diğer" olur, AI hatası taramayı düşürmez', async () => {
    const ok: AskJson = async <T,>() => ({ ads: [{ i: 0, hook: 'Kanca', offer: 'Uydurma', angle: 'merak' }] }) as T;
    const m = await labelAds([ad('a', 5)], ok);
    expect(m.get('a')).toEqual({ hook: 'Kanca', offer: 'Diğer', angle: 'merak' });
    const fail: AskJson = async () => { throw new Error('x'); };
    expect((await labelAds([ad('a', 5)], fail)).size).toBe(0);
  });

  it('aggregate: teklif payları ve marka özeti', () => {
    const d = scoreAds([ad('a', 60, 3), ad('b', 10)]).map((x, i) => ({ ...x, hook: '', angle: '', offer: i ? 'Diğer' : 'Paket / çoklu alım' })) as DecodedAd[];
    const g = aggregate(d, new Map([['p1', 'Marka']]));
    expect(g.offers.map((o) => [o.offer, o.share])).toEqual([['Paket / çoklu alım', 50], ['Diğer', 50]]);
    expect(g.brands[0]).toMatchObject({ ads: 2, active: 2, medianDays: 35 });
  });

  it('buildXlsx: geçerli zip, formül enjeksiyonu etkisiz', () => {
    const buf = buildXlsx('Test', ['A', 'B'], [['=cmd()', 5], ['Çağrı & <x>', null]]);
    const dir = mkdtempSync(join(tmpdir(), 'xlsx-'));
    const f = join(dir, 't.xlsx');
    writeFileSync(f, buf);
    const sheet = execFileSync('unzip', ['-p', f, 'xl/worksheets/sheet1.xml']).toString();
    expect(sheet).toContain("'=cmd()");
    expect(sheet).toContain('Çağrı &amp; &lt;x&gt;');
    expect(sheet).toContain('<v>5</v>');
    expect(execFileSync('unzip', ['-t', f]).toString()).toContain('No errors');
  });
});
