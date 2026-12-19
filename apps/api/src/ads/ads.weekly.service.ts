import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { AdsService, Viewer } from './ads.service';
import { RawInsight, lastDays, toMetrics } from './ads.metrics';
import { istanbulDayStart, weeklyDue, weeklyEmail, weeklySummary } from './ads.weekly';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const FIELDS = 'spend,impressions,reach,clicks,ctr,cpc,cpm,frequency,actions,action_values';

/** Her pazartesi 09:00 (İstanbul) bağlı reklam hesapları için haftalık özet e-postası. */
@Injectable()
export class AdsWeeklyService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AdsWeeklyService.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly ads: AdsService,
    private readonly mail: MailService,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => void this.tick(), HOUR);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  /** Hesabın son 7 gün vs önceki 7 gün özeti + e-posta içeriği. */
  async build(v: Viewer, accountId: string, now = new Date()) {
    const acc = await this.ads.account(v, accountId);
    const { since, until } = lastDays(7, now);
    const [current, previous, byCampaign] = await Promise.all([
      this.ads.summary(v, acc.actId, 7, now),
      this.ads.summary(v, acc.actId, 7, new Date(now.getTime() - 7 * DAY)),
      this.ads.get<{ data?: RawInsight[] }>(v, `${acc.actId}/insights`, {
        fields: `campaign_id,campaign_name,${FIELDS}`,
        time_range: JSON.stringify({ since, until }),
        level: 'campaign',
        limit: 200,
      }),
    ]);
    const campaigns = (byCampaign.data ?? []).map((r) => ({ name: r.campaign_name ?? r.campaign_id ?? '?', metrics: toMetrics(r) }));
    const summary = weeklySummary(current, previous, campaigns);
    const email = weeklyEmail(acc.name, acc.currency, summary, process.env.WEB_URL || 'https://reklamci.ai');
    return { period: { since, until }, summary, ...email };
  }

  async preview(v: Viewer, accountId: string) {
    const r = await this.build(v, accountId);
    const owner = await this.ownerEmail(v.workspaceId);
    return { ...r, to: owner, mailEnabled: this.mail.enabled };
  }

  async setEnabled(v: Viewer, accountId: string, enabled: boolean) {
    const acc = await this.ads.account(v, accountId);
    await this.prisma.metaAdAccount.update({ where: { id: acc.id }, data: { weeklyReport: enabled } });
    return { id: acc.id, weeklyReport: enabled };
  }

  private async ownerEmail(workspaceId: string): Promise<string | null> {
    const ws = await this.prisma.workspace.findUnique({ where: { id: workspaceId }, select: { owner: { select: { email: true } } } });
    return ws?.owner.email ?? null;
  }

  async tick(now = new Date()) {
    if (this.running || !weeklyDue(now, null)) return { skipped: true };
    this.running = true;
    let sent = 0;
    try {
      const accounts = await this.prisma.metaAdAccount.findMany({
        where: { weeklyReport: true, workspace: { metaConnection: { status: 'CONNECTED' } } },
        select: { id: true, workspaceId: true, weeklyReportSentAt: true },
      });
      for (const a of accounts) {
        if (!weeklyDue(now, a.weeklyReportSentAt)) continue;
        if (await this.sendOne(a, now)) sent++;
      }
      return { accounts: accounts.length, sent };
    } catch (err) {
      this.logger.error('Haftalık rapor turu hatası', err as Error);
      return { error: true };
    } finally {
      this.running = false;
    }
  }

  /** Önce DB'de "bugün gönderildi" diye işaretle (çift gönderim/yeniden başlatma), başarısızsa geri al. */
  private async sendOne(a: { id: string; workspaceId: string; weeklyReportSentAt: Date | null }, now: Date): Promise<boolean> {
    const claim = await this.prisma.metaAdAccount.updateMany({
      where: { id: a.id, OR: [{ weeklyReportSentAt: null }, { weeklyReportSentAt: { lt: istanbulDayStart(now) } }] },
      data: { weeklyReportSentAt: now },
    });
    if (!claim.count) return false;
    const revert = () => this.prisma.metaAdAccount.update({ where: { id: a.id }, data: { weeklyReportSentAt: a.weeklyReportSentAt } });
    try {
      const to = await this.ownerEmail(a.workspaceId);
      if (!to) return false;
      const r = await this.build({ workspaceId: a.workspaceId }, a.id, now);
      const res = await this.mail.send({ to, subject: r.subject, html: r.html });
      // Anahtar yoksa tekrar denemenin anlamı yok; gönderim hatasıysa sonraki saatte yeniden dene
      if (!res.sent && this.mail.enabled) await revert();
      return res.sent;
    } catch (err) {
      this.logger.warn(`Haftalık rapor ${a.id} hazırlanamadı: ${(err as Error).message}`);
      await revert();
      return false;
    }
  }
}
