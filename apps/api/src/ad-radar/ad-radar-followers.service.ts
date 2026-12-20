/**
 * Reklam Radarı — Rakip Takipçileri servisi.
 * Takipçileri arka planda çeker (Apify), her herkese açık profilden e-posta/telefon çıkarır (ScrapeCreators),
 * tekilleştirip kaydeder; filtreli CSV/XLSX indirme sunar. Kredi başta düşer, başarısızlıkta iade edilir.
 */

import { BadRequestException, Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { Prisma } from '@reklamci/db';
import { PrismaService } from '../prisma/prisma.service';
import { CreditsService, CREDIT_COST } from '../credits/credits.service';
import { enrichFollower, fetchFollowers, followersConfigured, missingFollowerKeys, FollowerSourceError } from './ad-radar-followers.source';
import {
  EMPTY_PROFILE,
  filterLeads,
  followersCsv,
  followersXlsx,
  makeLead,
  type FollowerLead,
  type FollowerProfileData,
  type LeadFilters,
} from './ad-radar-followers.model';

const STALE_MS = 20 * 60_000;
const MAX_LIMIT = 500;
const ENRICH_CONCURRENCY = 5;
const USERNAME_RE = /^[a-z0-9._]{1,30}$/;

async function mapLimit<T, R>(items: T[], limit: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx]);
    }
  });
  await Promise.all(workers);
  return out;
}

export interface FollowerScanInput {
  username: string;
  name?: string;
  limit?: number;
  deep?: boolean;
}

@Injectable()
export class AdRadarFollowersService {
  private readonly log = new Logger(AdRadarFollowersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly credits: CreditsService,
  ) {}

  private ensureConfigured() {
    if (!followersConfigured()) {
      throw new ServiceUnavailableException(
        `Rakip Takipçileri henüz etkin değil (eksik anahtar: ${missingFollowerKeys().join(', ')}).`,
      );
    }
  }

  static normalizeUsername(raw: string): string {
    const u = raw.trim().replace(/^@/, '').toLowerCase();
    if (!USERNAME_RE.test(u)) throw new BadRequestException('Geçerli bir Instagram kullanıcı adı yazın (ör. mavi).');
    return u;
  }

  async start(workspaceId: string, input: FollowerScanInput) {
    this.ensureConfigured();
    const username = AdRadarFollowersService.normalizeUsername(input.username);
    const limit = Math.min(Math.max(Math.round(input.limit ?? 100), 10), MAX_LIMIT);
    const name = (input.name ?? '').trim().slice(0, 120) || `@${username}`;
    const deep = Boolean(input.deep);
    const running = await this.prisma.adRadarFollowerScan.count({
      where: { workspaceId, status: 'RUNNING', updatedAt: { gt: new Date(Date.now() - STALE_MS) } },
    });
    if (running) throw new BadRequestException('Devam eden bir takipçi taramanız var; bitmesini bekleyin.');

    const scan = await this.prisma.adRadarFollowerScan.create({
      data: { workspaceId, competitorName: name, igUsername: username, limit, deep, stage: 'Başlıyor' },
    });
    await this.credits.change(workspaceId, -CREDIT_COST['radar.followers'], 'radar.followers', scan.id).catch(async (err) => {
      await this.prisma.adRadarFollowerScan.delete({ where: { id: scan.id } });
      throw err;
    });
    void this.run(scan.id, workspaceId, username, name, limit, deep);
    return scan;
  }

  private stage(id: string, stage: string) {
    return this.prisma.adRadarFollowerScan.update({ where: { id }, data: { stage } }).catch(() => undefined);
  }

  private async run(id: string, workspaceId: string, username: string, name: string, limit: number, deep: boolean) {
    try {
      await this.stage(id, `Takipçiler çekiliyor: @${username}`);
      const raw = await fetchFollowers(username, limit);
      if (!raw.length) throw new FollowerSourceError(`@${username} için takipçi bulunamadı (hesap gizli ya da bulunamadı).`);

      const collectedAt = new Date().toISOString();
      let done = 0;
      const sourceUrl = `https://www.instagram.com/${username}/`;
      const leads = await mapLimit(raw, ENRICH_CONCURRENCY, async (r) => {
        let profile: FollowerProfileData = EMPTY_PROFILE;
        try {
          profile = await enrichFollower(r.username, deep, r.isVerified, r.pk);
        } catch (err) {
          this.log.warn(`takipçi zenginleştirme @${r.username}: ${err instanceof Error ? err.message : err}`);
        }
        done++;
        if (done % 25 === 0 || done === raw.length) await this.stage(id, `Profiller zenginleştiriliyor ${done}/${raw.length}`);
        return makeLead(
          { username: r.username, isVerified: r.isVerified },
          { ...profile, fullName: profile.fullName ?? r.fullName },
          { competitorName: name, competitorUsername: username, sourceUrl, scanId: id, collectedAt, enrichedAt: new Date().toISOString() },
        );
      });

      const unique = [...new Map(leads.map((l) => [l.username, l])).values()];
      await this.prisma.adRadarFollowerScan.update({
        where: { id },
        data: { status: 'DONE', stage: null, followerCount: unique.length, followers: unique as unknown as Prisma.InputJsonValue },
      });
    } catch (err) {
      const message = err instanceof FollowerSourceError ? err.message : 'Takipçi taraması tamamlanamadı, krediniz iade edildi.';
      this.log.error(`takipçi taraması ${id}: ${err instanceof Error ? err.message : err}`);
      await this.fail(id, workspaceId, message);
    }
  }

  private async fail(id: string, workspaceId: string, message: string) {
    const { count } = await this.prisma.adRadarFollowerScan.updateMany({
      where: { id, status: 'RUNNING' },
      data: { status: 'FAILED', stage: null, error: message },
    });
    if (count) await this.credits.change(workspaceId, CREDIT_COST['radar.followers'], 'refund', id, 'radar.followers başarısız');
  }

  async list(workspaceId: string) {
    return this.prisma.adRadarFollowerScan.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true, competitorName: true, igUsername: true, limit: true, deep: true, status: true, stage: true,
        followerCount: true, error: true, createdAt: true,
      },
    });
  }

  private async row(workspaceId: string, id: string) {
    let scan = await this.prisma.adRadarFollowerScan.findFirst({ where: { id, workspaceId } });
    if (!scan) throw new NotFoundException('Takipçi taraması bulunamadı.');
    if (scan.status === 'RUNNING' && Date.now() - scan.updatedAt.getTime() > STALE_MS) {
      await this.fail(id, workspaceId, 'Tarama yarıda kaldı, krediniz iade edildi.');
      scan = (await this.prisma.adRadarFollowerScan.findFirst({ where: { id, workspaceId } }))!;
    }
    return scan;
  }

  async get(workspaceId: string, id: string) {
    const scan = await this.row(workspaceId, id);
    const all = (scan.followers ?? []) as unknown as FollowerLead[];
    const summary = {
      total: all.length,
      email: all.filter((l) => l.email).length,
      phone: all.filter((l) => l.phone).length,
      website: all.filter((l) => l.website).length,
    };
    return { ...scan, followers: all, summary };
  }

  async exportFile(workspaceId: string, id: string, filters: LeadFilters, format: 'csv' | 'xlsx', full: boolean) {
    const scan = await this.row(workspaceId, id);
    const all = (scan.followers ?? []) as unknown as FollowerLead[];
    const filtered = filterLeads(all, filters, true);
    const date = new Date().toISOString().slice(0, 10);
    const slug = slugFor(scan.competitorName || scan.igUsername);
    const filename = `reklam-radari-takipci-${slug}-${date}.${format}`;
    if (format === 'xlsx') return { filename, buffer: followersXlsx(filtered), count: filtered.length };
    return { filename, buffer: Buffer.from(followersCsv(filtered, full), 'utf8'), count: filtered.length };
  }
}

function slugFor(input: string) {
  const map: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', İ: 'i', Ç: 'c', Ğ: 'g', Ö: 'o', Ş: 's', Ü: 'u' };
  return input.toLocaleLowerCase('tr').replace(/[çğıöşüİÇĞÖŞÜ]/g, (ch) => map[ch] ?? ch).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'rakip';
}
