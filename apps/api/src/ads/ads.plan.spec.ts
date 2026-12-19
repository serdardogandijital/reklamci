import { PlanError, interestQueries, normalizeBudgets, validateInput, validatePlan } from './ads.plan';

const input = validateInput({ goal: 'sales', dailyBudget: 300, product: 'El yapımı deri cüzdan', url: 'https://ornek.com/cuzdan' });

const raw = {
  objective: 'OUTCOME_TRAFFIC', // hedefle uyuşmuyor → hedefin amacıyla değiştirilir
  campaignName: 'Deri cüzdan satış',
  adSets: [
    { name: 'Erkek 25-45 moda', dailyBudget: 200, ageMin: 25, ageMax: 45, genders: 'male', interestQueries: ['Leather', 'Wallets'] },
    { name: 'Hediye arayanlar', dailyBudget: 200, ageMin: 22, ageMax: 55, genders: 'all', interestQueries: ['Gifts'] },
  ],
  ads: [
    { primaryText: 'Ömürlük el yapımı deri cüzdan, ücretsiz kargo.', headline: 'El yapımı deri cüzdan', cta: 'SHOP_NOW' },
    { primaryText: 'Sevdiklerine kalıcı bir hediye: hakiki deri.', headline: 'Kalıcı hediye', description: 'İsim baskısı ücretsiz', cta: 'ORDER_NOW' },
  ],
  rationale: 'İki kitle test edilir.',
};

describe('ads.plan', () => {
  it('giriş doğrulama: satış için URL zorunlu, IG adı temizlenir', () => {
    expect(() => validateInput({ goal: 'sales', dailyBudget: 300, product: 'Deri cüzdan satıyoruz' })).toThrow(PlanError);
    expect(() => validateInput({ goal: 'x', dailyBudget: 300, product: 'Deri cüzdan satıyoruz' })).toThrow(PlanError);
    expect(() => validateInput({ goal: 'traffic', dailyBudget: 5, product: 'Deri cüzdan satıyoruz', url: 'https://a.com' })).toThrow('Günlük bütçe');
    const f = validateInput({ goal: 'followers', dailyBudget: 100, product: 'Kafe hesabımız', igProfile: 'https://instagram.com/kafe.ist/' });
    expect(f.igProfile).toBe('kafe.ist');
  });

  it('geçerli plan: amaç hedefe göre, bütçeler toplama eşit, ilgi alanları Meta sonucundan', () => {
    const resolved = [[{ id: '6003', name: 'Leather' }], []];
    const plan = validatePlan(raw, input, { resolved, total: input.dailyBudget });
    expect(plan.objective).toBe('OUTCOME_SALES');
    expect(plan.adSets.map((s) => s.dailyBudget)).toEqual([150, 150]);
    expect(plan.adSets[0].interests).toEqual([{ id: '6003', name: 'Leather' }]);
    expect(plan.ads).toHaveLength(2);
  });

  it('geçersiz AI çıktısı PlanError fırlatır (kredi iadesi için)', () => {
    expect(() => validatePlan({ ...raw, ads: [] }, input, { total: 300 })).toThrow(PlanError);
    expect(() => validatePlan({ ...raw, adSets: [] }, input, { total: 300 })).toThrow(PlanError);
    expect(() => validatePlan({ ...raw, ads: [{ ...raw.ads[0], cta: 'BUY_CRYPTO' }] }, input, { total: 300 })).toThrow(PlanError);
    expect(() => validatePlan({ ...raw, adSets: [{ ...raw.adSets[0], ageMin: 50, ageMax: 30 }] }, input, { total: 300 })).toThrow(PlanError);
    expect(() => validatePlan('metin', input)).toThrow(PlanError);
  });

  it('kullanıcı düzenlemesi: sayısal olmayan ilgi alanı id\'leri atılır, düşük bütçe reddedilir', () => {
    const edited = { ...raw, adSets: [{ ...raw.adSets[0], dailyBudget: 120, interests: [{ id: '6003', name: 'Leather' }, { id: 'uydurma', name: 'X' }] }] };
    expect(validatePlan(edited, input).adSets[0].interests).toEqual([{ id: '6003', name: 'Leather' }]);
    expect(() => validatePlan({ ...edited, adSets: [{ ...edited.adSets[0], dailyBudget: 5 }] }, input)).toThrow('bütçe');
  });

  it('bütçe az ise reklam seti sayısı kısılır', () => {
    const plan = validatePlan(raw, { ...input, dailyBudget: 15 }, { total: 15 });
    expect(plan.adSets).toHaveLength(1);
    expect(plan.adSets[0].dailyBudget).toBe(15);
  });

  it('normalizeBudgets ve interestQueries', () => {
    expect(normalizeBudgets([1, 1, 1], 100)).toEqual([33, 33, 34]);
    expect(normalizeBudgets([0, 0], 50)).toEqual([25, 25]);
    expect(interestQueries({ interestQueries: ['ok', 3, ' a ', 'Fashion'] })).toEqual(['ok', 'Fashion']);
    expect(interestQueries(null)).toEqual([]);
  });
});
