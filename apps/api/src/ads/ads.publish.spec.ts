import { validateInput, validatePlan } from './ads.plan';
import { GraphPost, PublishContext, publishPlan } from './ads.publish';

const input = validateInput({ goal: 'sales', dailyBudget: 250, product: 'El yapımı deri cüzdan', url: 'https://ornek.com/cuzdan' });
const plan = validatePlan(
  {
    campaignName: 'Cüzdan',
    adSets: [
      { name: 'Set A', dailyBudget: 150, ageMin: 25, ageMax: 45, genders: 'female', interests: [{ id: '6003', name: 'Leather' }] },
      { name: 'Set B', dailyBudget: 100, ageMin: 18, ageMax: 65, genders: 'all' },
    ],
    ads: [{ primaryText: 'Ömürlük deri cüzdan, ücretsiz kargo.', headline: 'Deri cüzdan', cta: 'SHOP_NOW' }],
  },
  input,
);

function mockPost(failAt?: string) {
  const calls: Array<{ path: string; body: Record<string, string | number> }> = [];
  let n = 0;
  const post: GraphPost = async (path, body) => {
    calls.push({ path, body });
    if (failAt && path.endsWith(failAt)) throw new Error('Meta #100: Invalid parameter');
    return { id: String(++n) };
  };
  return { post, calls };
}

const ctx: PublishContext = { actId: 'act_42', input, pageId: '777', pixelId: '888', graphVersion: 21 };

describe('ads.publish', () => {
  it('her nesne PAUSED, bütçe kuruş, hedefleme TR, piksel ile satış', async () => {
    const { post, calls } = mockPost();
    const r = await publishPlan(post, plan, ctx);
    expect(r).toMatchObject({ ok: true, campaignId: '1', adSetIds: ['2', '3'], creativeIds: ['4'], adIds: ['5', '6'] });
    expect(calls.map((c) => c.path)).toEqual(['act_42/campaigns', 'act_42/adsets', 'act_42/adsets', 'act_42/adcreatives', 'act_42/ads', 'act_42/ads']);
    for (const c of calls.filter((x) => !x.path.endsWith('adcreatives'))) expect(c.body.status).toBe('PAUSED');
    expect(calls[0].body).toMatchObject({ objective: 'OUTCOME_SALES', special_ad_categories: '[]' });
    expect(calls[0].body.is_adset_budget_sharing_enabled).toBeUndefined();
    expect(calls[1].body).toMatchObject({ daily_budget: 15000, campaign_id: '1', optimization_goal: 'OFFSITE_CONVERSIONS' });
    expect(calls[2].body.daily_budget).toBe(10000);
    const t = JSON.parse(String(calls[1].body.targeting));
    expect(t).toMatchObject({ geo_locations: { countries: ['TR'] }, age_min: 25, age_max: 45, genders: [2] });
    expect(t.flexible_spec[0].interests[0].id).toBe('6003');
    expect(JSON.parse(String(calls[1].body.promoted_object))).toEqual({ pixel_id: '888', custom_event_type: 'PURCHASE' });
    expect(JSON.parse(String(calls[2].body.targeting)).genders).toBeUndefined();
    const story = JSON.parse(String(calls[3].body.object_story_spec));
    expect(story).toMatchObject({ page_id: '777', link_data: { link: 'https://ornek.com/cuzdan', call_to_action: { type: 'SHOP_NOW' } } });
    expect(JSON.parse(String(calls[4].body.creative))).toEqual({ creative_id: '4' });
  });

  it('piksel yoksa trafik amacına düşer ve uyarır; v24+ bütçe paylaşımı alanı gönderilir', async () => {
    const { post, calls } = mockPost();
    const r = await publishPlan(post, plan, { ...ctx, pixelId: undefined, graphVersion: 24 });
    expect(calls[0].body).toMatchObject({ objective: 'OUTCOME_TRAFFIC', is_adset_budget_sharing_enabled: 'false' });
    expect(calls[1].body.optimization_goal).toBe('LANDING_PAGE_VIEWS');
    expect(r.warnings[0]).toMatch(/piksel/i);
  });

  it('sayfa yoksa kampanya + reklam seti oluşur, reklam için uyarı döner', async () => {
    const { post, calls } = mockPost();
    const r = await publishPlan(post, plan, { ...ctx, pageId: undefined });
    expect(r.ok).toBe(true);
    expect(calls.map((c) => c.path)).toEqual(['act_42/campaigns', 'act_42/adsets', 'act_42/adsets']);
    expect(r.warnings.join(' ')).toMatch(/Reklam Yöneticisi/);
  });

  it('reklam seti hatası: oluşan kampanya raporlanır, ok=false', async () => {
    const { post } = mockPost('adsets');
    const r = await publishPlan(post, plan, ctx);
    expect(r).toMatchObject({ ok: false, campaignId: '1', adSetIds: [], failedStep: 'adset' });
    expect(r.error).toMatch(/Invalid parameter/);
  });

  it('kreatif hatası: kampanya + setler hazır, uyarıyla ok=true', async () => {
    const { post } = mockPost('adcreatives');
    const r = await publishPlan(post, plan, ctx);
    expect(r).toMatchObject({ ok: true, campaignId: '1', adSetIds: ['2', '3'], adIds: [] });
    expect(r.warnings.join(' ')).toMatch(/Reklam oluşturulamadı/);
  });

  it('mesaj hedefi sayfa olmadan hiç istek atmaz', async () => {
    const msgInput = validateInput({ goal: 'messages', dailyBudget: 100, product: 'Kuaför randevu' });
    const { post, calls } = mockPost();
    const r = await publishPlan(post, plan, { ...ctx, input: msgInput, pageId: undefined });
    expect(r.ok).toBe(false);
    expect(calls).toHaveLength(0);
  });
});
