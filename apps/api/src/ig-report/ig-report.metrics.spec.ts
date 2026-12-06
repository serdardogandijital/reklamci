import { byType, engagementRate, metric, postType, series, totals } from './ig-report.metrics';

describe('ig-report.metrics', () => {
  it('totals ve series', () => {
    expect(totals([{ name: 'reach', total_value: { value: 10 } }, { name: 'saves' }])).toEqual({ reach: 10, saves: 0 });
    expect(series([{ name: 'follower_count', values: [{ value: 3, end_time: '2026-12-01T08:00:00+0000' }] }], 'follower_count')).toEqual([
      { date: '2026-12-01', value: 3 },
    ]);
    expect(metric([{ name: 'reach', values: [{ value: 7 }] }], 'reach')).toBe(7);
    expect(metric(undefined, 'reach')).toBe(0);
  });

  it('etkileşim oranı, sıfır erişimde 0', () => {
    expect(engagementRate(25, 1000)).toBe(2.5);
    expect(engagementRate(5, 0)).toBe(0);
  });

  it('tip eşlemesi', () => {
    expect(postType('VIDEO', 'REELS')).toBe('REELS');
    expect(postType('CAROUSEL_ALBUM', 'FEED')).toBe('CAROUSEL');
    expect(postType('IMAGE', 'FEED')).toBe('FEED');
  });

  it('tip bazında ortalama', () => {
    const base = { caption: '', permalink: null, thumbnail: null, timestamp: '', likes: 0, comments: 0, views: 0, saves: 0, shares: 0, interactions: 0 };
    const r = byType([
      { ...base, id: '1', type: 'REELS', reach: 100, engagementRate: 2 },
      { ...base, id: '2', type: 'REELS', reach: 300, engagementRate: 4 },
      { ...base, id: '3', type: 'FEED', reach: 50, engagementRate: 1 },
    ]);
    expect(r).toEqual(expect.arrayContaining([{ type: 'REELS', count: 2, avgReach: 200, avgEngagementRate: 3 }]));
  });
});
