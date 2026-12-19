import { BadRequestException } from '@nestjs/common';
import { AdDraftsService, graphVersionNumber } from './ads.drafts.service';
import { askJson } from '../prospect/ai';

jest.mock('../prospect/ai', () => ({ askJson: jest.fn() }));

const ask = askJson as jest.Mock;
const body = { goal: 'traffic', dailyBudget: 100, product: 'Online İngilizce kursu', url: 'https://kurs.com' };
const good = {
  campaignName: 'Kurs trafik',
  adSets: [{ name: 'Öğrenciler', dailyBudget: 100, ageMin: 18, ageMax: 30, genders: 'all', interestQueries: ['English language'] }],
  ads: [{ primaryText: 'İngilizceyi 3 ayda konuş, ilk ders ücretsiz.', headline: 'Ücretsiz ilk ders', cta: 'LEARN_MORE' }],
};

function setup() {
  const ledger: number[] = [];
  const credits = {
    charge: async (_w: string, _r: string, _u: number, job: () => Promise<unknown>) => {
      ledger.push(-3);
      try {
        return await job();
      } catch (e) {
        ledger.push(3);
        throw e;
      }
    },
    balance: async () => 17,
  };
  const posts: Array<{ path: string; body: Record<string, unknown> }> = [];
  const ads = {
    account: async () => ({ id: 'acc1', actId: 'act_9' }),
    get: jest.fn(async (_v: unknown, path: string) => {
      if (path === 'search') return { data: [{ id: '6003139266461', name: 'English language' }] };
      if (path.endsWith('promote_pages')) return { data: [{ id: '555' }] };
      return { data: [] };
    }),
    post: jest.fn(async (_v: unknown, path: string, b: Record<string, unknown>) => {
      posts.push({ path, body: b });
      return { id: String(posts.length) };
    }),
  };
  const rows = new Map<string, any>();
  const prisma = {
    adDraft: {
      create: async ({ data }: any) => {
        const row = { id: 'd1', status: 'DRAFT', metaCampaignId: null, ...data };
        rows.set(row.id, row);
        return row;
      },
      findFirst: async ({ where }: any) => {
        const r = rows.get(where.id);
        return r ? { ...r, adAccount: { actId: 'act_9' } } : null;
      },
      updateMany: async ({ where, data }: any) => {
        const r = rows.get(where.id);
        if (!r || !where.status.in.includes(r.status) || r.metaCampaignId) return { count: 0 };
        rows.set(r.id, { ...r, ...data });
        return { count: 1 };
      },
      update: async ({ where, data }: any) => {
        const r = { ...rows.get(where.id), ...data };
        rows.set(where.id, r);
        return r;
      },
    },
  };
  const svc = new AdDraftsService(prisma as any, credits as any, ads as any);
  return { svc, ledger, posts, rows };
}

const v = { workspaceId: 'w1' };

describe('AdDraftsService', () => {
  beforeEach(() => ask.mockReset());

  it('geçersiz AI çıktısında 400 ve kredi iade', async () => {
    const { svc, ledger } = setup();
    ask.mockResolvedValue({ campaignName: 'X kampanya', adSets: [], ads: [] });
    await expect(svc.create(v, 'acc1', body)).rejects.toBeInstanceOf(BadRequestException);
    expect(ledger).toEqual([-3, 3]);
  });

  it('geçersiz girişte Claude çağrılmaz, kredi düşmez', async () => {
    const { svc, ledger } = setup();
    await expect(svc.create(v, 'acc1', { ...body, url: undefined })).rejects.toBeInstanceOf(BadRequestException);
    expect(ask).not.toHaveBeenCalled();
    expect(ledger).toEqual([]);
  });

  it('plan → taslak → yayın: PAUSED gövdeler, ikinci yayın reddedilir', async () => {
    const { svc, ledger, posts, rows } = setup();
    ask.mockResolvedValue(good);
    const { draft } = await svc.create(v, 'acc1', body);
    expect(ledger).toEqual([-3]);
    expect((draft.plan as any).adSets[0].interests).toEqual([{ id: '6003139266461', name: 'English language' }]);
    const done = await svc.publish(v, 'd1');
    expect(done).toMatchObject({ status: 'PUBLISHED', metaCampaignId: '1' });
    expect(posts.map((p) => p.path)).toEqual(['act_9/campaigns', 'act_9/adsets', 'act_9/adcreatives', 'act_9/ads']);
    expect(posts[0].body).toMatchObject({ status: 'PAUSED', objective: 'OUTCOME_TRAFFIC' });
    expect(posts[1].body).toMatchObject({ status: 'PAUSED', daily_budget: 10000 });
    expect(rows.get('d1').result.adIds).toEqual(['4']);
    await expect(svc.publish(v, 'd1')).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.update(v, 'd1', { plan: good })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('graphVersionNumber', () => {
    expect(graphVersionNumber('v21.0')).toBe(21);
    expect(graphVersionNumber('v24.0')).toBe(24);
    expect(graphVersionNumber('bozuk')).toBe(21);
  });
});
