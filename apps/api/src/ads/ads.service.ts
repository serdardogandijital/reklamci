import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import axios from 'axios';
import { Prisma } from '@reklamci/db';
import { PrismaService } from '../prisma/prisma.service';
import { CreditsService } from '../credits/credits.service';
import { open, seal } from '../common/secret-box';
import { graphBase, graphGet, metaErrorMessage } from '../instagram/meta-graph';
import { isSystemAdmin } from '../instagram/serdarhub.controller';
import { askJson } from '../prospect/ai';
import { Metrics, RawInsight, lastDays, pctChange, toMetrics } from './ads.metrics';

const INSIGHT_FIELDS = 'spend,impressions,reach,clicks,ctr,cpc,cpm,frequency,actions,action_values';
const DAY = 86_400_000;

export interface Viewer {
  workspaceId: string;
  email?: string;
}

interface CampaignRow {
  id: string;
  name: string;
  status: string;
  effectiveStatus: string;
  objective: string;
  dailyBudget: number | null;
  metrics: Metrics;
}

export interface AdsAdvice {
  summary: string;
  findings: Array<{ severity: 'high' | 'medium' | 'low'; title: string; detail: string }>;
  actions: Array<{ title: string; why: string; campaign?: string; type: 'pause' | 'budget_up' | 'budget_down' | 'creative' | 'audience' | 'other' }>;
}

@Injectable()
export class AdsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AdsService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly prisma: PrismaService,
    private readonly credits: CreditsService,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => void this.health(), 12 * 60 * 60 * 1000);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  // ─── token ──────────────────────────────────────────────────────────────

  /** OAuth callback'i çağırır: kullanıcının uzun ömürlü token'ını şifreli saklar. */
  async saveConnection(workspaceId: string, token: string, expiresAt: Date | null, fbUserId?: string) {
    const data = { tokenEnc: seal(token), expiresAt, fbUserId: fbUserId ?? null, status: 'CONNECTED' };
    await this.prisma.metaConnection.upsert({ where: { workspaceId }, create: { workspaceId, ...data }, update: data });
  }

  /** Çalışma alanının Meta token'ı; yoksa operatör için sistem token'ı. */
  private async token(v: Viewer): Promise<string> {
    const conn = await this.prisma.metaConnection.findUnique({ where: { workspaceId: v.workspaceId } });
    if (conn && conn.status === 'CONNECTED') return open(conn.tokenEnc);
    if (process.env.META_SYSTEM_TOKEN && isSystemAdmin(v.email)) return process.env.META_SYSTEM_TOKEN;
    throw new BadRequestException('Meta hesabı bağlı değil. Ayarlar → Hesaplar üzerinden Facebook ile bağlanın.');
  }

  async get<T>(v: Viewer, path: string, params: Record<string, string | number> = {}): Promise<T> {
    try {
      return await graphGet<T>(path, await this.token(v), params);
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      throw new BadRequestException((err as Error).message);
    }
  }

  async post(v: Viewer, path: string, body: Record<string, string | number>): Promise<{ id?: string }> {
    try {
      const res = await axios.post(`${graphBase()}/${path}`, null, {
        params: { ...body, access_token: await this.token(v) },
        timeout: 30000,
      });
      return res.data;
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      throw new BadRequestException(metaErrorMessage(err));
    }
  }

  async account(v: Viewer, id: string) {
    const acc = await this.prisma.metaAdAccount.findFirst({ where: { id, workspaceId: v.workspaceId } });
    if (!acc) throw new NotFoundException('Reklam hesabı bulunamadı.');
    return acc;
  }

  // ─── hesaplar ───────────────────────────────────────────────────────────

  async status(v: Viewer) {
    const conn = await this.prisma.metaConnection.findUnique({ where: { workspaceId: v.workspaceId }, select: { status: true, expiresAt: true } });
    const operator = !!process.env.META_SYSTEM_TOKEN && isSystemAdmin(v.email);
    return { connected: conn?.status === 'CONNECTED' || operator, expiresAt: conn?.expiresAt ?? null, operator };
  }

  /** Token'ın erişebildiği reklam hesapları (bağlı olanlar işaretli). */
  async available(v: Viewer) {
    const out: Array<{ actId: string; name: string; currency: string; active: boolean; business: string | null; connected: boolean }> = [];
    const mine = new Set((await this.prisma.metaAdAccount.findMany({ where: { workspaceId: v.workspaceId }, select: { actId: true } })).map((a) => a.actId));
    let after: string | undefined;
    for (let page = 0; page < 10; page++) {
      const res = await this.get<{ data?: any[]; paging?: { cursors?: { after?: string }; next?: string } }>(v, 'me/adaccounts', {
        fields: 'id,name,currency,account_status,business_name',
        limit: 100,
        ...(after ? { after } : {}),
      });
      for (const a of res.data ?? []) {
        out.push({ actId: a.id, name: a.name ?? a.id, currency: a.currency ?? 'TRY', active: a.account_status === 1, business: a.business_name ?? null, connected: mine.has(a.id) });
      }
      after = res.paging?.next ? res.paging?.cursors?.after : undefined;
      if (!after) break;
    }
    return out.sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, 'tr'));
  }

  async connect(v: Viewer, actIds: string[]) {
    const ids = [...new Set(actIds)].filter((x) => /^act_\d+$/.test(x)).slice(0, 20);
    if (!ids.length) throw new BadRequestException('Reklam hesabı seçilmedi.');
    const available = await this.available(v);
    const added: string[] = [];
    for (const actId of ids) {
      const info = available.find((a) => a.actId === actId);
      if (!info) throw new ForbiddenException(`${actId} hesabına erişiminiz yok.`);
      const baseline = await this.summary(v, actId, 30);
      await this.prisma.metaAdAccount.upsert({
        where: { workspaceId_actId: { workspaceId: v.workspaceId, actId } },
        create: { workspaceId: v.workspaceId, actId, name: info.name, currency: info.currency, baseline: baseline as unknown as Prisma.InputJsonValue },
        update: { name: info.name, currency: info.currency },
      });
      added.push(info.name);
    }
    return { added };
  }

  list(v: Viewer) {
    return this.prisma.metaAdAccount.findMany({
      where: { workspaceId: v.workspaceId },
      select: { id: true, actId: true, name: true, currency: true, connectedAt: true, weeklyReport: true, weeklyReportSentAt: true },
      orderBy: { connectedAt: 'asc' },
    });
  }

  async disconnect(v: Viewer, id: string) {
    await this.account(v, id);
    await this.prisma.metaAdAccount.delete({ where: { id } });
    return { ok: true };
  }

  // ─── rapor ──────────────────────────────────────────────────────────────

  private range(since: string, until: string) {
    return JSON.stringify({ since, until });
  }

  async summary(v: Viewer, actId: string, days: number, endAt = new Date()): Promise<Metrics> {
    const { since, until } = lastDays(days, endAt);
    const res = await this.get<{ data?: RawInsight[] }>(v, `${actId}/insights`, { fields: INSIGHT_FIELDS, time_range: this.range(since, until) });
    return toMetrics(res.data?.[0]);
  }

  async report(v: Viewer, id: string, daysRaw: number) {
    const acc = await this.account(v, id);
    const days = [7, 14, 30, 90].includes(Number(daysRaw)) ? Number(daysRaw) : 30;
    const { since, until } = lastDays(days);
    const time_range = this.range(since, until);
    const prevEnd = new Date(Date.now() - days * DAY);

    const [total, previous, daily, byCampaign, campaigns] = await Promise.all([
      this.summary(v, acc.actId, days),
      this.summary(v, acc.actId, days, prevEnd),
      this.get<{ data?: RawInsight[] }>(v, `${acc.actId}/insights`, { fields: 'spend,actions,action_values,clicks', time_range, time_increment: 1, limit: 100 }),
      this.get<{ data?: RawInsight[] }>(v, `${acc.actId}/insights`, { fields: `campaign_id,campaign_name,${INSIGHT_FIELDS}`, time_range, level: 'campaign', limit: 200 }),
      this.get<{ data?: any[] }>(v, `${acc.actId}/campaigns`, { fields: 'id,name,status,effective_status,objective,daily_budget', limit: 200 }),
    ]);

    const insightById = new Map((byCampaign.data ?? []).map((r) => [r.campaign_id, r]));
    const rows: CampaignRow[] = (campaigns.data ?? [])
      .map((c) => ({
        id: c.id as string,
        name: c.name as string,
        status: c.status as string,
        effectiveStatus: c.effective_status as string,
        objective: (c.objective as string) ?? '',
        dailyBudget: c.daily_budget ? Number(c.daily_budget) / 100 : null,
        metrics: toMetrics(insightById.get(c.id)),
      }))
      .filter((c) => c.metrics.spend > 0 || c.effectiveStatus === 'ACTIVE')
      .sort((a, b) => b.metrics.spend - a.metrics.spend);

    return {
      account: { id: acc.id, actId: acc.actId, name: acc.name, currency: acc.currency, connectedAt: acc.connectedAt },
      period: { days, since, until },
      total,
      previous,
      change: {
        spend: pctChange(previous.spend, total.spend),
        results: pctChange(previous.results, total.results),
        costPerResult: pctChange(previous.costPerResult, total.costPerResult),
        roas: pctChange(previous.roas, total.roas),
      },
      daily: (daily.data ?? []).map((d) => {
        const m = toMetrics(d);
        return { date: d.date_start, spend: m.spend, results: m.results, revenue: m.revenue };
      }),
      campaigns: rows,
      baseline: acc.baseline,
    };
  }

  // ─── düzenleme ──────────────────────────────────────────────────────────

  /** Kampanya bu hesaba mı ait? Başka hesabın kampanyasına dokunmayı engeller. */
  private async ownCampaign(v: Viewer, actId: string, campaignId: string) {
    if (!/^\d+$/.test(campaignId)) throw new BadRequestException('Geçersiz kampanya.');
    const c = await this.get<{ account_id?: string }>(v, campaignId, { fields: 'account_id' });
    if (`act_${c.account_id}` !== actId) throw new ForbiddenException('Bu kampanya seçili reklam hesabına ait değil.');
  }

  async setStatus(v: Viewer, id: string, campaignId: string, active: boolean, validateOnly = false) {
    const acc = await this.account(v, id);
    await this.ownCampaign(v, acc.actId, campaignId);
    await this.post(v, campaignId, { status: active ? 'ACTIVE' : 'PAUSED', ...(validateOnly ? { execution_options: '["validate_only"]' } : {}) });
    return { campaignId, status: active ? 'ACTIVE' : 'PAUSED', validated: validateOnly };
  }

  async setBudget(v: Viewer, id: string, campaignId: string, dailyBudget: number, validateOnly = false) {
    const acc = await this.account(v, id);
    const amount = Math.round(Number(dailyBudget) * 100);
    if (!Number.isFinite(amount) || amount < 100 || amount > 100_000_000) throw new BadRequestException('Günlük bütçe geçersiz.');
    await this.ownCampaign(v, acc.actId, campaignId);
    await this.post(v, campaignId, { daily_budget: amount, ...(validateOnly ? { execution_options: '["validate_only"]' } : {}) });
    return { campaignId, dailyBudget: amount / 100, validated: validateOnly };
  }

  // ─── reklam setleri ─────────────────────────────────────────────────────

  async adSets(v: Viewer, id: string, campaignId: string) {
    const acc = await this.account(v, id);
    await this.ownCampaign(v, acc.actId, campaignId);
    const res = await this.get<{ data?: any[] }>(v, `${campaignId}/adsets`, {
      fields: 'id,name,status,effective_status,daily_budget,lifetime_budget',
      limit: 100,
    });
    return (res.data ?? []).map((s) => ({
      id: s.id as string,
      name: s.name as string,
      status: s.status as string,
      effectiveStatus: s.effective_status as string,
      dailyBudget: s.daily_budget ? Number(s.daily_budget) / 100 : null,
      lifetimeBudget: s.lifetime_budget && Number(s.lifetime_budget) > 0 ? Number(s.lifetime_budget) / 100 : null,
    }));
  }

  async setAdSetBudget(v: Viewer, id: string, adSetId: string, dailyBudget: number, validateOnly = false) {
    const acc = await this.account(v, id);
    const amount = Math.round(Number(dailyBudget) * 100);
    if (!Number.isFinite(amount) || amount < 100 || amount > 100_000_000) throw new BadRequestException('Günlük bütçe geçersiz.');
    if (!/^\d+$/.test(adSetId)) throw new BadRequestException('Geçersiz reklam seti.');
    const s = await this.get<{ account_id?: string }>(v, adSetId, { fields: 'account_id' });
    if (`act_${s.account_id}` !== acc.actId) throw new ForbiddenException('Bu reklam seti seçili reklam hesabına ait değil.');
    await this.post(v, adSetId, { daily_budget: amount, ...(validateOnly ? { execution_options: '["validate_only"]' } : {}) });
    return { adSetId, dailyBudget: amount / 100, validated: validateOnly };
  }

  // ─── AI analiz ──────────────────────────────────────────────────────────

  async analyze(v: Viewer, id: string, days: number): Promise<{ advice: AdsAdvice; balance: number }> {
    const report = await this.report(v, id, days);
    if (!report.total.spend) throw new BadRequestException('Bu dönemde harcama yok; analiz edilecek veri bulunamadı.');
    const advice = await this.credits.charge(v.workspaceId, 'ads.plan', 1, () =>
      askJson<AdsAdvice>(
        `Sen kıdemli bir Meta Ads performans uzmanısın. Türkçe, somut ve rakama dayalı yaz.
Kurallar: Yalnız verilen rakamları kullan, veri uydurma. Sonuç türü (satın alma/lead/mesaj/tıklama) hesabın hedefidir; ROAS yalnız satın alma varsa anlamlıdır.
Harcaması düşük kampanyadan (toplamın %5'inden az) kesin hüküm çıkarma. Frekans 3'ün üstüyse kreatif yorgunluğunu, CTR %1'in altıysa kreatif/hedefleme sorununu değerlendir.
Çıktı JSON: {"summary": string (3 cümle), "findings": [{"severity":"high|medium|low","title":string,"detail":string}] (en çok 5),
"actions": [{"title":string,"why":string,"campaign":string?,"type":"pause|budget_up|budget_down|creative|audience|other"}] (en çok 6, öncelik sırasıyla)}`,
        JSON.stringify({
          hesap: report.account.name,
          paraBirimi: report.account.currency,
          donemGun: report.period.days,
          toplam: report.total,
          oncekiDonem: report.previous,
          kampanyalar: report.campaigns.slice(0, 25).map((c) => ({ ad: c.name, durum: c.effectiveStatus, hedef: c.objective, gunlukButce: c.dailyBudget, ...c.metrics })),
        }),
        3000,
      ),
    );
    return { advice, balance: await this.credits.balance(v.workspaceId) };
  }

  // ─── sağlık: token yenileme + IG token kontrolü ─────────────────────────

  async health() {
    try {
      const soon = new Date(Date.now() + 15 * DAY);
      const conns = await this.prisma.metaConnection.findMany({ where: { status: 'CONNECTED', expiresAt: { lt: soon } } });
      for (const c of conns) {
        try {
          const res = await axios.get<{ access_token: string; expires_in?: number }>(`${graphBase()}/oauth/access_token`, {
            timeout: 15000,
            params: {
              grant_type: 'fb_exchange_token',
              client_id: process.env.META_APP_ID,
              client_secret: process.env.META_APP_SECRET,
              fb_exchange_token: open(c.tokenEnc),
            },
          });
          await this.prisma.metaConnection.update({
            where: { id: c.id },
            data: { tokenEnc: seal(res.data.access_token), expiresAt: new Date(Date.now() + (res.data.expires_in ?? 5183944) * 1000) },
          });
        } catch (err) {
          const code = (err as { response?: { data?: { error?: { code?: number } } } })?.response?.data?.error?.code;
          if (code === 190) await this.prisma.metaConnection.update({ where: { id: c.id }, data: { status: 'EXPIRED' } });
          this.logger.warn(`Meta bağlantısı ${c.workspaceId} yenilenemedi: ${metaErrorMessage(err)}`);
        }
      }

      const accounts = await this.prisma.instagramAccount.findMany({
        where: { status: 'CONNECTED', accessToken: { not: '' } },
        select: { id: true, igUserId: true, accessToken: true },
      });
      for (const a of accounts) {
        if (a.igUserId.startsWith('mock_')) continue;
        try {
          await axios.get(`${graphBase()}/${a.igUserId}`, { params: { fields: 'id', access_token: a.accessToken }, timeout: 15000 });
        } catch (err) {
          const code = (err as { response?: { data?: { error?: { code?: number } } } })?.response?.data?.error?.code;
          if (code === 190) {
            await this.prisma.instagramAccount.update({ where: { id: a.id }, data: { status: 'TOKEN_EXPIRED' } });
            this.logger.warn(`IG hesabı ${a.id} token'ı geçersiz → TOKEN_EXPIRED`);
          }
        }
      }
      return { connections: conns.length, accounts: accounts.length };
    } catch (err) {
      this.logger.error('Sağlık kontrolü hatası', err as Error);
      return { error: true };
    }
  }
}
