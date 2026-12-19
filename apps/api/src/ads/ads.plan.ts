/**
 * AI reklam planı: giriş doğrulama, Claude istemi ve çıktı doğrulama — saf fonksiyonlar.
 * Geçersiz çıktıda hata fırlatılır (credits.charge içinde → kredi iade edilir).
 */

export const GOALS = ['sales', 'messages', 'traffic', 'followers'] as const;
export type Goal = (typeof GOALS)[number];

export const OBJECTIVES = ['OUTCOME_SALES', 'OUTCOME_TRAFFIC', 'OUTCOME_ENGAGEMENT', 'OUTCOME_LEADS', 'OUTCOME_AWARENESS'] as const;
export type Objective = (typeof OBJECTIVES)[number];

/** Hedef → Meta'nın güncel (ODAX) kampanya amacı. */
export const GOAL_OBJECTIVE: Record<Goal, Objective> = {
  sales: 'OUTCOME_SALES',
  messages: 'OUTCOME_ENGAGEMENT',
  traffic: 'OUTCOME_TRAFFIC',
  followers: 'OUTCOME_TRAFFIC',
};

export const CTAS = ['SHOP_NOW', 'LEARN_MORE', 'ORDER_NOW', 'CONTACT_US', 'SIGN_UP', 'GET_OFFER', 'BOOK_NOW'] as const;
export type Cta = (typeof CTAS)[number];

export const MIN_ADSET_BUDGET = 10; // TL
export const MIN_TOTAL_BUDGET = 20;
export const MAX_TOTAL_BUDGET = 100_000;

export interface PlanInput {
  goal: Goal;
  dailyBudget: number; // TL
  product: string;
  url?: string;
  igProfile?: string;
  audienceNote?: string;
}

export interface Interest {
  id: string;
  name: string;
}

export interface PlanAdSet {
  name: string;
  dailyBudget: number; // TL
  ageMin: number;
  ageMax: number;
  genders: 'all' | 'male' | 'female';
  interests: Interest[];
  note?: string;
}

export interface PlanAd {
  primaryText: string;
  headline: string;
  description?: string;
  cta: Cta;
}

export interface AdPlan {
  objective: Objective;
  campaignName: string;
  adSets: PlanAdSet[];
  ads: PlanAd[];
  rationale: string;
}

export class PlanError extends Error {}

const str = (v: unknown, field: string, min: number, max: number): string => {
  if (typeof v !== 'string') throw new PlanError(`${field} metin olmalı.`);
  const t = v.trim();
  if (t.length < min || t.length > max) throw new PlanError(`${field} ${min}-${max} karakter olmalı.`);
  return t;
};
const optStr = (v: unknown, field: string, max: number): string | undefined =>
  v === undefined || v === null || v === '' ? undefined : str(v, field, 1, max);
const int = (v: unknown, field: string, min: number, max: number): number => {
  const x = Number(v);
  if (!Number.isFinite(x) || x < min || x > max) throw new PlanError(`${field} ${min}-${max} arasında olmalı.`);
  return Math.round(x);
};
const oneOf = <T extends string>(v: unknown, list: readonly T[], field: string): T => {
  if (!list.includes(v as T)) throw new PlanError(`${field} geçersiz.`);
  return v as T;
};

export function validateInput(raw: Record<string, unknown>): PlanInput {
  const goal = oneOf(raw.goal, GOALS, 'Hedef');
  const url = optStr(raw.url, 'Hedef URL', 500);
  if (url && !/^https?:\/\/[^\s]+\.[^\s]+$/i.test(url)) throw new PlanError('Hedef URL http(s):// ile başlamalı.');
  const igRaw = optStr(raw.igProfile, 'Instagram profili', 60);
  const igProfile = igRaw?.replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/.*$/, '');
  if (igProfile !== undefined && !/^[A-Za-z0-9._]{1,30}$/.test(igProfile)) throw new PlanError('Instagram kullanıcı adı geçersiz.');
  if ((goal === 'sales' || goal === 'traffic') && !url) throw new PlanError('Satış ve trafik hedefi için hedef URL gerekli.');
  if (goal === 'followers' && !igProfile) throw new PlanError('Takipçi hedefi için Instagram profili gerekli.');
  return {
    goal,
    dailyBudget: int(raw.dailyBudget, 'Günlük bütçe', MIN_TOTAL_BUDGET, MAX_TOTAL_BUDGET),
    product: str(raw.product, 'Ürün/hizmet açıklaması', 10, 1500),
    url,
    igProfile,
    audienceNote: optStr(raw.audienceNote, 'Hedef kitle notu', 500),
  };
}

const GOAL_TEXT: Record<Goal, string> = {
  sales: 'web sitesinde satış',
  messages: 'Messenger/Instagram/WhatsApp üzerinden mesaj',
  traffic: 'web sitesine trafik',
  followers: 'Instagram profil ziyareti ve takipçi',
};

export function planPrompt(input: PlanInput): { system: string; user: string } {
  const system = `Sen kıdemli bir Meta Ads stratejistisin. Türkiye pazarı için Türkçe reklam planı hazırla.
Kurallar: Konum yalnız Türkiye. 1-3 reklam seti; reklam seti günlük bütçeleri (TL, tam sayı, her biri en az ${MIN_ADSET_BUDGET}) toplamı kullanıcının günlük bütçesine eşit olmalı.
Her reklam setinde farklı bir kitle varsayımı test et. İlgi alanlarını Meta ilgi alanı aramasında bulunacak kısa İngilizce terimler olarak yaz (set başına 2-5).
2-3 reklam metni varyantı yaz: primaryText en çok 400, headline en çok 40, description en çok 60 karakter; abartılı vaat ve yasaklı iddia (sağlık, kesin kazanç) kullanma.
cta şunlardan biri: ${CTAS.join(', ')}. objective: ${GOAL_OBJECTIVE[input.goal]}.
Çıktı JSON: {"objective":string,"campaignName":string,"adSets":[{"name":string,"dailyBudget":number,"ageMin":number(18-65),"ageMax":number(18-65),"genders":"all|male|female","interestQueries":string[],"note":string}],"ads":[{"primaryText":string,"headline":string,"description":string,"cta":string}],"rationale":string (en çok 5 cümle)}`;
  const user = JSON.stringify({
    hedef: GOAL_TEXT[input.goal],
    gunlukButceTL: input.dailyBudget,
    urunHizmet: input.product,
    hedefUrl: input.url ?? null,
    instagram: input.igProfile ? `@${input.igProfile}` : null,
    hedefKitleNotu: input.audienceNote ?? null,
  });
  return { system, user };
}

/** Reklam seti bütçelerini toplam bütçeye eşitler (tam TL, kalan son sete). */
export function normalizeBudgets(budgets: number[], total: number): number[] {
  const sum = budgets.reduce((a, b) => a + Math.max(0, b), 0);
  const shares = budgets.map((b) => (sum > 0 ? Math.max(0, b) / sum : 1 / budgets.length));
  const rounded = shares.map((s) => Math.max(MIN_ADSET_BUDGET, Math.floor(s * total)));
  const rest = total - rounded.slice(0, -1).reduce((a, b) => a + b, 0);
  return [...rounded.slice(0, -1), Math.max(MIN_ADSET_BUDGET, rest)];
}

/** Claude'dan gelen ilgi alanı arama terimleri (en çok 5). */
export function interestQueries(raw: unknown): string[] {
  const v = raw && typeof raw === 'object' ? (raw as { interestQueries?: unknown }).interestQueries : undefined;
  const q = Array.isArray(v) ? v : [];
  return q.filter((x): x is string => typeof x === 'string' && x.trim().length > 1).map((x) => x.trim().slice(0, 60)).slice(0, 5);
}

function validateAdSet(a: unknown, i: number, interests: Interest[]): PlanAdSet {
  if (!a || typeof a !== 'object') throw new PlanError(`${i + 1}. reklam seti eksik.`);
  const x = a as Record<string, unknown>;
  const ageMin = int(x.ageMin ?? 18, 'Yaş alt sınırı', 18, 65);
  const ageMax = int(x.ageMax ?? 65, 'Yaş üst sınırı', 18, 65);
  if (ageMin > ageMax) throw new PlanError('Yaş aralığı geçersiz.');
  return {
    name: str(x.name, 'Reklam seti adı', 2, 120),
    dailyBudget: int(x.dailyBudget, 'Reklam seti bütçesi', MIN_ADSET_BUDGET, MAX_TOTAL_BUDGET),
    ageMin,
    ageMax,
    genders: oneOf(x.genders ?? 'all', ['all', 'male', 'female'] as const, 'Cinsiyet'),
    interests,
    note: optStr(x.note, 'Not', 300),
  };
}

function validateAd(a: unknown): PlanAd {
  if (!a || typeof a !== 'object') throw new PlanError('Reklam metni eksik.');
  const x = a as Record<string, unknown>;
  return {
    primaryText: str(x.primaryText, 'Reklam metni', 10, 600),
    headline: str(x.headline, 'Başlık', 2, 60),
    description: optStr(x.description, 'Açıklama', 90),
    cta: oneOf(x.cta, CTAS, 'Harekete geçirici düğme'),
  };
}

/**
 * Plan doğrulaması. `resolved[i]`: i. reklam setinin Meta'da doğrulanmış ilgi alanları
 * (verilmezse plandaki `interests` alanı kullanılır — kullanıcı düzenlemesi).
 * `total` verilirse (AI çıktısı) reklam seti bütçeleri bu toplama eşitlenir.
 */
export function validatePlan(raw: unknown, input: PlanInput, opts: { resolved?: Interest[][]; total?: number } = {}): AdPlan {
  if (!raw || typeof raw !== 'object') throw new PlanError('Plan boş.');
  const p = raw as Record<string, unknown>;
  const maxSets = opts.total ? Math.max(1, Math.min(3, Math.floor(opts.total / MIN_ADSET_BUDGET))) : 3;
  const sets = (Array.isArray(p.adSets) ? p.adSets.slice(0, maxSets) : []).map((s) => (s && typeof s === 'object' ? (s as Record<string, unknown>) : {}));
  const ads = Array.isArray(p.ads) ? p.ads.slice(0, 3) : [];
  if (!sets.length) throw new PlanError('Planda reklam seti yok.');
  if (!ads.length) throw new PlanError('Planda reklam metni yok.');
  const budgets = opts.total ? normalizeBudgets(sets.map((s) => Number(s.dailyBudget) || 0), opts.total) : null;
  const adSets = sets.map((s, i) =>
    validateAdSet(budgets ? { ...s, dailyBudget: budgets[i] } : s, i, opts.resolved?.[i] ?? validInterests(s.interests)),
  );
  return {
    objective: GOAL_OBJECTIVE[input.goal],
    campaignName: str(p.campaignName, 'Kampanya adı', 2, 150),
    adSets,
    ads: ads.map(validateAd),
    rationale: optStr(p.rationale, 'Gerekçe', 2000) ?? '',
  };
}

/** Kaydedilmiş/düzenlenmiş plandaki ilgi alanları: yalnız sayısal id'liler kalır. */
export function validInterests(v: unknown): Interest[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((i): i is Interest => !!i && typeof i.id === 'string' && /^\d+$/.test(i.id) && typeof i.name === 'string')
    .map((i) => ({ id: i.id, name: i.name.slice(0, 120) }))
    .slice(0, 10);
}
