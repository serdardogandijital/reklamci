import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@reklamci/db';
import { PrismaService } from '../prisma/prisma.service';
import { CreditsService } from '../credits/credits.service';
import { askJson } from '../prospect/ai';
import { AdsService, Viewer } from './ads.service';
import { AdPlan, Interest, PlanError, PlanInput, interestQueries, planPrompt, validateInput, validatePlan } from './ads.plan';
import { PublishResult, publishPlan } from './ads.publish';

const json = (v: unknown) => v as Prisma.InputJsonValue;

function badRequest<T>(fn: () => T): T {
  try {
    return fn();
  } catch (e) {
    if (e instanceof PlanError) throw new BadRequestException(e.message);
    throw e;
  }
}

export function graphVersionNumber(raw = process.env.META_GRAPH_VERSION ?? 'v21.0'): number {
  const n = Number(/v?(\d+)/.exec(raw)?.[1]);
  return Number.isFinite(n) ? n : 21;
}

@Injectable()
export class AdDraftsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly credits: CreditsService,
    private readonly ads: AdsService,
  ) {}

  /** Her terim için Meta ilgi alanı araması; ilk eşleşmenin id'si alınır (uydurma id olmaz). */
  private async resolveInterests(v: Viewer, queries: string[]): Promise<Interest[]> {
    const found = await Promise.all(
      queries.map((q) =>
        this.ads
          .get<{ data?: Array<{ id: string; name: string }> }>(v, 'search', { type: 'adinterest', q, limit: 3, locale: 'tr_TR' })
          .then((r) => r.data?.[0])
          .catch(() => undefined),
      ),
    );
    const unique = new Map<string, Interest>();
    for (const i of found) if (i?.id && /^\d+$/.test(String(i.id))) unique.set(String(i.id), { id: String(i.id), name: String(i.name) });
    return [...unique.values()];
  }

  private async generate(v: Viewer, input: PlanInput): Promise<AdPlan> {
    const { system, user } = planPrompt(input);
    const raw = await askJson<Record<string, unknown>>(system, user, 3000);
    const sets = Array.isArray(raw?.adSets) ? raw.adSets : [];
    const resolved = await Promise.all(sets.slice(0, 3).map((s) => this.resolveInterests(v, interestQueries(s))));
    // PlanError burada fırlarsa charge() krediyi iade eder
    return validatePlan(raw, input, { resolved, total: input.dailyBudget });
  }

  async create(v: Viewer, accountId: string, body: Record<string, unknown>) {
    const input = badRequest(() => validateInput(body ?? {}));
    const acc = await this.ads.account(v, accountId);
    const draft = await this.credits
      .charge(v.workspaceId, 'ads.plan', 1, async () => {
        const plan = await this.generate(v, input);
        return this.prisma.adDraft.create({ data: { workspaceId: v.workspaceId, adAccountId: acc.id, input: json(input), plan: json(plan) } });
      })
      .catch((e: unknown) => {
        if (e instanceof PlanError) throw new BadRequestException(`Yapay zekâ geçerli bir plan üretemedi (${e.message}). Kredi iade edildi, tekrar deneyin.`);
        throw e;
      });
    return { draft, balance: await this.credits.balance(v.workspaceId) };
  }

  async list(v: Viewer, accountId: string) {
    const acc = await this.ads.account(v, accountId);
    return this.prisma.adDraft.findMany({ where: { workspaceId: v.workspaceId, adAccountId: acc.id }, orderBy: { createdAt: 'desc' }, take: 30 });
  }

  private async own(v: Viewer, id: string) {
    const d = await this.prisma.adDraft.findFirst({ where: { id, workspaceId: v.workspaceId }, include: { adAccount: true } });
    if (!d) throw new NotFoundException('Taslak bulunamadı.');
    return d;
  }

  async update(v: Viewer, id: string, body: { plan?: unknown }) {
    const d = await this.own(v, id);
    if (d.status === 'PUBLISHED' || d.metaCampaignId) throw new BadRequestException('Meta\'da oluşturulmuş taslak düzenlenemez.');
    const input = d.input as unknown as PlanInput;
    const plan = badRequest(() => validatePlan(body?.plan, input));
    return this.prisma.adDraft.update({ where: { id }, data: { plan: json(plan), status: 'DRAFT', error: null } });
  }

  private async context(v: Viewer, actId: string, input: PlanInput) {
    const pages = await this.ads.get<{ data?: Array<{ id: string }> }>(v, `${actId}/promote_pages`, { fields: 'id,name', limit: 5 }).catch(() => ({ data: [] }));
    const pixels =
      input.goal === 'sales'
        ? await this.ads.get<{ data?: Array<{ id: string }> }>(v, `${actId}/adspixels`, { fields: 'id,name', limit: 5 }).catch(() => ({ data: [] }))
        : { data: [] };
    return { actId, input, pageId: pages.data?.[0]?.id, pixelId: pixels.data?.[0]?.id, graphVersion: graphVersionNumber() };
  }

  async publish(v: Viewer, id: string) {
    const d = await this.own(v, id);
    const input = d.input as unknown as PlanInput;
    const plan = badRequest(() => validatePlan(d.plan, input));
    // Çift tıklama / iki sekme: yalnız bir istek yayınlayabilir
    const claim = await this.prisma.adDraft.updateMany({
      where: { id, status: { in: ['DRAFT', 'FAILED'] }, metaCampaignId: null },
      data: { status: 'PUBLISHING' },
    });
    if (!claim.count) throw new BadRequestException('Bu taslak zaten Meta\'da oluşturuldu ya da işleniyor.');
    let result: PublishResult;
    try {
      const ctx = await this.context(v, d.adAccount.actId, input);
      result = await publishPlan((path, b) => this.ads.post(v, path, b), plan, ctx);
    } catch (e) {
      result = { ok: false, adSetIds: [], creativeIds: [], adIds: [], warnings: [], error: e instanceof Error ? e.message : String(e) };
    }
    return this.prisma.adDraft.update({
      where: { id },
      data: {
        status: result.ok ? 'PUBLISHED' : 'FAILED',
        metaCampaignId: result.campaignId ?? null,
        result: json(result),
        error: result.error ?? null,
      },
    });
  }
}
