import { lastDays, pctChange, toMetrics } from './ads.metrics';

describe('ads.metrics', () => {
  it('satın alma varsa sonuç = satın alma, ROAS hesaplanır, çift sayılmaz', () => {
    const m = toMetrics({
      spend: '1000',
      clicks: '200',
      actions: [
        { action_type: 'purchase', value: '10' },
        { action_type: 'omni_purchase', value: '10' },
        { action_type: 'lead', value: '3' },
      ],
      action_values: [{ action_type: 'omni_purchase', value: '4500' }],
    });
    expect(m).toMatchObject({ purchases: 10, revenue: 4500, roas: 4.5, results: 10, resultType: 'purchase', costPerResult: 100 });
  });

  it('satın alma yoksa lead, o da yoksa mesaj, o da yoksa tıklama', () => {
    expect(toMetrics({ spend: '50', actions: [{ action_type: 'lead', value: '5' }] })).toMatchObject({ resultType: 'lead', costPerResult: 10 });
    expect(
      toMetrics({ spend: '50', actions: [{ action_type: 'onsite_conversion.messaging_conversation_started_7d', value: '25' }] }),
    ).toMatchObject({ resultType: 'message', results: 25, costPerResult: 2 });
    expect(toMetrics({ spend: '50', clicks: '100' })).toMatchObject({ resultType: 'click', costPerResult: 0.5 });
  });

  it('boş satır sıfır döner, bölme hatası olmaz', () => {
    expect(toMetrics(undefined)).toMatchObject({ spend: 0, roas: 0, costPerResult: 0 });
  });

  it('lastDays bugünü hariç tutar', () => {
    expect(lastDays(7, new Date('2026-12-10T12:00:00Z'))).toEqual({ since: '2026-12-03', until: '2026-12-09' });
  });

  it('pctChange', () => {
    expect(pctChange(100, 150)).toBe(50);
    expect(pctChange(0, 5)).toBeNull();
    expect(pctChange(0, 0)).toBe(0);
  });
});
