/**
 * Planı Meta Graph API'de kampanya + reklam seti (+ mümkünse reklam) olarak oluşturur.
 * HER nesne `status: PAUSED` gönderilir. Bütçeler kuruş (TL × 100).
 * Graph çağrısı dışarıdan verilir (test edilebilirlik için).
 */
import { AdPlan, Goal, PlanAdSet, PlanInput } from './ads.plan';

export type GraphPost = (path: string, body: Record<string, string | number>) => Promise<{ id?: string }>;

export interface PublishContext {
  actId: string;
  input: PlanInput;
  pageId?: string;
  pixelId?: string;
  graphVersion: number;
}

export interface PublishResult {
  ok: boolean;
  campaignId?: string;
  adSetIds: string[];
  creativeIds: string[];
  adIds: string[];
  warnings: string[];
  error?: string;
  failedStep?: 'campaign' | 'adset' | 'creative' | 'ad';
}

export const toKurus = (tl: number) => Math.round(tl * 100);

/** Hedefe göre kampanya amacı + optimizasyon + varış noktası. */
export function delivery(goal: Goal, ctx: Pick<PublishContext, 'pageId' | 'pixelId'>) {
  if (goal === 'sales' && ctx.pixelId) {
    return {
      objective: 'OUTCOME_SALES',
      optimization_goal: 'OFFSITE_CONVERSIONS',
      destination_type: 'WEBSITE',
      promoted_object: { pixel_id: ctx.pixelId, custom_event_type: 'PURCHASE' } as Record<string, string>,
    };
  }
  if (goal === 'messages') {
    return {
      objective: 'OUTCOME_ENGAGEMENT',
      optimization_goal: 'CONVERSATIONS',
      destination_type: 'MESSENGER',
      promoted_object: ctx.pageId ? { page_id: ctx.pageId } : undefined,
    };
  }
  if (goal === 'followers') {
    return { objective: 'OUTCOME_TRAFFIC', optimization_goal: 'VISIT_INSTAGRAM_PROFILE', destination_type: 'INSTAGRAM_PROFILE', promoted_object: undefined };
  }
  // trafik ya da pikselsiz satış
  return { objective: 'OUTCOME_TRAFFIC', optimization_goal: 'LANDING_PAGE_VIEWS', destination_type: 'WEBSITE', promoted_object: undefined };
}

export function campaignBody(plan: AdPlan, objective: string, graphVersion: number): Record<string, string | number> {
  return {
    name: plan.campaignName,
    objective,
    status: 'PAUSED',
    special_ad_categories: '[]',
    buying_type: 'AUCTION',
    // Meta v24+ kampanya bütçesi yokken bu alanı zorunlu tutuyor
    ...(graphVersion >= 24 ? { is_adset_budget_sharing_enabled: 'false' } : {}),
  };
}

export function targeting(set: PlanAdSet) {
  return {
    geo_locations: { countries: ['TR'] },
    age_min: set.ageMin,
    age_max: set.ageMax,
    ...(set.genders === 'all' ? {} : { genders: [set.genders === 'male' ? 1 : 2] }),
    ...(set.interests.length ? { flexible_spec: [{ interests: set.interests.map((i) => ({ id: i.id, name: i.name })) }] } : {}),
    targeting_automation: { advantage_audience: 0 },
  };
}

export function adSetBody(set: PlanAdSet, campaignId: string, d: ReturnType<typeof delivery>): Record<string, string | number> {
  return {
    name: set.name,
    campaign_id: campaignId,
    status: 'PAUSED',
    daily_budget: toKurus(set.dailyBudget),
    billing_event: 'IMPRESSIONS',
    optimization_goal: d.optimization_goal,
    bid_strategy: 'LOWEST_COST_WITHOUT_CAP',
    destination_type: d.destination_type,
    targeting: JSON.stringify(targeting(set)),
    ...(d.promoted_object ? { promoted_object: JSON.stringify(d.promoted_object) } : {}),
  };
}

export function creativeBody(plan: AdPlan, index: number, pageId: string, link: string): Record<string, string | number> {
  const ad = plan.ads[index];
  return {
    name: `${plan.campaignName} — metin ${index + 1}`,
    object_story_spec: JSON.stringify({
      page_id: pageId,
      link_data: {
        link,
        message: ad.primaryText,
        name: ad.headline,
        ...(ad.description ? { description: ad.description } : {}),
        call_to_action: { type: ad.cta, value: { link } },
      },
    }),
  };
}

const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Link reklamı oluşturulabilir mi? Değilse kullanıcıya gösterilecek neden. */
export function adBlocker(ctx: PublishContext): string | null {
  if (ctx.input.goal === 'messages' || ctx.input.goal === 'followers') return 'Bu hedefte reklam kreatifi otomatik oluşturulmuyor; reklamı Reklam Yöneticisi\'nde ekleyin.';
  if (!ctx.pageId) return 'Reklam hesabına bağlı Facebook sayfası bulunamadı; reklamı Reklam Yöneticisi\'nde ekleyin.';
  if (!ctx.input.url) return 'Hedef URL yok; reklamı Reklam Yöneticisi\'nde ekleyin.';
  return null;
}

async function createAds(post: GraphPost, plan: AdPlan, ctx: PublishContext, out: PublishResult): Promise<void> {
  const blocker = adBlocker(ctx);
  if (blocker) {
    out.warnings.push(blocker);
    return;
  }
  for (let i = 0; i < plan.ads.length; i++) {
    out.failedStep = 'creative';
    const creative = await post(`${ctx.actId}/adcreatives`, creativeBody(plan, i, ctx.pageId as string, ctx.input.url as string));
    if (!creative.id) throw new Error('Meta kreatif kimliği dönmedi.');
    out.creativeIds.push(creative.id);
    for (const adSetId of out.adSetIds) {
      out.failedStep = 'ad';
      const ad = await post(`${ctx.actId}/ads`, {
        name: `${plan.ads[i].headline} (${i + 1})`,
        adset_id: adSetId,
        creative: JSON.stringify({ creative_id: creative.id }),
        status: 'PAUSED',
      });
      if (ad.id) out.adIds.push(ad.id);
    }
  }
  out.failedStep = undefined;
}

export async function publishPlan(post: GraphPost, plan: AdPlan, ctx: PublishContext): Promise<PublishResult> {
  const out: PublishResult = { ok: false, adSetIds: [], creativeIds: [], adIds: [], warnings: [] };
  const d = delivery(ctx.input.goal, ctx);
  if (ctx.input.goal === 'sales' && !ctx.pixelId) out.warnings.push('Reklam hesabında Meta pikseli bulunamadı; kampanya trafik (açılış sayfası görüntüleme) hedefiyle oluşturuldu.');
  if (ctx.input.goal === 'messages' && !ctx.pageId) {
    return { ...out, failedStep: 'campaign', error: 'Mesaj hedefi için reklam hesabına bağlı bir Facebook sayfası gerekli.' };
  }
  try {
    out.failedStep = 'campaign';
    const c = await post(`${ctx.actId}/campaigns`, campaignBody(plan, d.objective, ctx.graphVersion));
    if (!c.id) throw new Error('Meta kampanya kimliği dönmedi.');
    out.campaignId = c.id;
    for (const set of plan.adSets) {
      out.failedStep = 'adset';
      const s = await post(`${ctx.actId}/adsets`, adSetBody(set, c.id, d));
      if (!s.id) throw new Error('Meta reklam seti kimliği dönmedi.');
      out.adSetIds.push(s.id);
    }
    out.failedStep = undefined;
  } catch (e) {
    return { ...out, error: errMsg(e) };
  }
  try {
    await createAds(post, plan, ctx, out);
  } catch (e) {
    // kampanya + reklam setleri hazır; reklam kısmı başarısızsa yine de yayınlandı say, uyar
    out.warnings.push(`Reklam oluşturulamadı (${errMsg(e)}); reklamı Reklam Yöneticisi'nde ekleyin.`);
    out.failedStep = undefined;
  }
  return { ...out, ok: true };
}
