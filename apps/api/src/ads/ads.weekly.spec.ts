import { toMetrics } from './ads.metrics';
import { istanbulDayStart, weeklyDue, weeklyEmail, weeklySummary } from './ads.weekly';

const m = (spend: number, purchases: number, revenue = 0) =>
  toMetrics({ spend: String(spend), actions: [{ action_type: 'purchase', value: String(purchases) }], action_values: [{ action_type: 'purchase', value: String(revenue) }] });

describe('ads.weekly', () => {
  it('weeklyDue: pazartesi 09:00 İstanbul (06:00 UTC) sonrası, günde bir kez', () => {
    expect(weeklyDue(new Date('2026-12-21T05:59:00Z'), null)).toBe(false); // Pzt 08:59
    expect(weeklyDue(new Date('2026-12-21T06:00:00Z'), null)).toBe(true); // Pzt 09:00
    expect(weeklyDue(new Date('2026-12-21T10:00:00Z'), new Date('2026-12-21T06:05:00Z'))).toBe(false);
    expect(weeklyDue(new Date('2026-12-21T10:00:00Z'), new Date('2026-12-14T06:05:00Z'))).toBe(true);
    expect(weeklyDue(new Date('2026-12-22T06:00:00Z'), null)).toBe(false); // Salı
    expect(weeklyDue(new Date('2026-12-20T22:30:00Z'), null)).toBe(false); // Pzt 01:30 İstanbul
  });

  it('istanbulDayStart', () => {
    expect(istanbulDayStart(new Date('2026-12-21T06:00:00Z')).toISOString()).toBe('2026-12-20T21:00:00.000Z');
  });

  it('özet: değişim, en iyi / en kötü kampanya', () => {
    const current = m(1000, 20, 5000);
    const previous = m(800, 10, 3000);
    const s = weeklySummary(current, previous, [
      { name: 'İyi', metrics: m(400, 16, 4000) }, // 25 TL/sonuç
      { name: 'Orta', metrics: m(300, 4, 1000) }, // 75 TL/sonuç
      { name: 'Kötü', metrics: m(280, 0) }, // sonuçsuz
      { name: 'Küçük', metrics: m(20, 0) }, // %5 altı, yok sayılır
    ]);
    expect(s.change).toEqual({ spend: 25, results: 100, costPerResult: -37.5, roas: 33.3 });
    expect(s.best?.name).toBe('İyi');
    expect(s.worst?.name).toBe('Kötü');
  });

  it('tek kampanyada en kötü yok; e-posta metni kaçışlı', () => {
    const s = weeklySummary(m(100, 2, 300), m(0, 0), [{ name: '<b>Tek</b>', metrics: m(100, 2, 300) }]);
    expect(s.worst).toBeNull();
    expect(s.change.spend).toBeNull();
    const e = weeklyEmail('Mağaza', 'TRY', s, 'https://reklamci.ai/');
    expect(e.subject).toContain('Mağaza');
    expect(e.html).toContain('&lt;b&gt;Tek&lt;/b&gt;');
    expect(e.html).toContain('ROAS: 3x');
    expect(e.html).toContain('https://reklamci.ai/reklam');
  });

  it('harcama yoksa kısa e-posta', () => {
    const z = toMetrics(undefined);
    expect(weeklyEmail('M', 'TRY', weeklySummary(z, z, []), 'https://x').html).toContain('harcama olmadı');
  });
});
