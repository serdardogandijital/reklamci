/**
 * Rakip takipçi uç noktaları — /api/ad-radar/competitors/*
 *
 * Akış: competitorFollowers.ts (w4) ile rakip takipçileri toplanır, workspace başına kısa süreli
 * bellek içi önbellekte tutulur; liste ve CSV/XLSX indirme leadExport.ts yardımcılarıyla üretilir.
 * Rotalar (JWT korumalı, global /api önekiyle):
 *  - GET /api/ad-radar/competitors
 *  - GET /api/ad-radar/competitors/leads?competitor=<kullanıcı adı|URL>
 *  - GET /api/ad-radar/competitors/leads/export.csv?competitor=&contact=&q=...
 *  - GET /api/ad-radar/competitors/leads/export.xlsx?competitor=&contact=&q=...
 */
import {
  BadRequestException,
  Controller,
  Get,
  Query,
  Res,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { CurrentUser, AuthUser } from '../../auth/current-user.decorator';
import {
  filterLeads,
  parseLeadExportFilters,
  sendLeadExport,
  type CompetitorFollowerLead,
  type LeadExportFilters,
  type LeadExportFormat,
  type LeadExportScope,
} from './leadExport';

interface CollectedAccount {
  platform: string;
  username: string;
  profileUrl: string;
}

interface CollectorModule {
  parseCompetitorUrl(input: string): CollectedAccount;
  collectCompetitorFollowers(
    input: string | CollectedAccount,
    options?: { limit?: number },
  ): Promise<{ competitor: CollectedAccount; collectedAt: string; followers: CompetitorFollowerLead[] }>;
  CompetitorUrlError: new (...args: never[]) => Error;
  FollowerProviderNotConfiguredError: new (...args: never[]) => Error;
}

interface CachedCompetitor {
  platform: string;
  username: string;
  profileUrl: string;
  collectedAt: string;
  fetchedAt: number;
  followers: CompetitorFollowerLead[];
}

const MAX_FOLLOWERS = 5000;
const CACHE_TTL_MS = 10 * 60_000;
const MAX_CACHE_ENTRIES = 60;

const cache = new Map<string, CachedCompetitor>();

function ws(user: AuthUser): string {
  if (!user?.workspaceId) throw new BadRequestException('Workspace bulunamadı.');
  return user.workspaceId;
}

function collector(suppressNotFound = false): CollectorModule | null {
  try {
    // competitorFollowers.ts ile aynı klasörde; derleme sırasında dosya henüz yoksa da modül derlenebilsin diye require.
    return require('./competitorFollowers') as CollectorModule;
  } catch (err) {
    if (!suppressNotFound) {
      const code = (err as { code?: string })?.code;
      if (code === 'MODULE_NOT_FOUND') return null;
      throw err;
    }
    return null;
  }
}

function trimCache(): void {
  while (cache.size > MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
}

function listFilters(query: Record<string, unknown>): LeadExportFilters {
  const filters = parseLeadExportFilters(query);
  return { ...filters, contact: filters.contact ?? 'any' };
}

@Controller('ad-radar/competitors')
@UseGuards(JwtAuthGuard)
export class CompetitorLeadsController {
  private async load(workspaceId: string, competitor: string | undefined): Promise<CachedCompetitor> {
    const raw = String(competitor ?? '').trim();
    if (!raw) throw new BadRequestException('Rakip kullanıcı adı gerekli.');

    const mod = collector();
    if (!mod) throw new ServiceUnavailableException('Rakip takipçi toplayıcı servisi yüklü değil.');

    let account: CollectedAccount;
    try {
      account = mod.parseCompetitorUrl(raw);
    } catch (err) {
      if (err instanceof mod.CompetitorUrlError) throw new BadRequestException(err.message);
      throw err;
    }

    const key = `${workspaceId}:${account.platform}:${account.username.toLowerCase()}`;
    const hit = cache.get(key);
    if (hit && Date.now() - hit.fetchedAt < CACHE_TTL_MS) return hit;

    try {
      const result = await mod.collectCompetitorFollowers(account, { limit: MAX_FOLLOWERS });
      const entry: CachedCompetitor = {
        platform: account.platform,
        username: account.username,
        profileUrl: account.profileUrl,
        collectedAt: result.collectedAt,
        fetchedAt: Date.now(),
        followers: result.followers,
      };
      cache.delete(key);
      cache.set(key, entry);
      trimCache();
      return entry;
    } catch (err) {
      if (err instanceof mod.CompetitorUrlError) throw new BadRequestException(err.message);
      if (err instanceof mod.FollowerProviderNotConfiguredError) throw new ServiceUnavailableException(err.message);
      throw new ServiceUnavailableException(err instanceof Error ? err.message : 'Rakip takipçileri alınamadı.');
    }
  }

  /** GET /api/ad-radar/competitors — bu workspace'te toplanmış rakipler */
  @Get()
  async listCompetitors(@CurrentUser() user: AuthUser) {
    const w = ws(user);
    const items = [...cache.entries()]
      .filter(([key]) => key.startsWith(`${w}:`))
      .map(([, entry]) => ({
        username: entry.username,
        platform: entry.platform,
        followers: entry.followers.length,
        withEmail: entry.followers.filter((f) => !!f.email).length,
        withPhone: entry.followers.filter((f) => !!f.phone).length,
        lastCollectedAt: entry.collectedAt,
      }));
    return { items };
  }

  /** GET /api/ad-radar/competitors/leads?competitor=&contact=&q=... — takipçi listesi */
  @Get('leads')
  async listLeads(
    @Query('competitor') competitor: string | undefined,
    @Query() query: Record<string, unknown>,
    @CurrentUser() user: AuthUser,
  ) {
    const entry = await this.load(ws(user), competitor);
    const filters = listFilters(query);
    const items = filterLeads(entry.followers, filters);
    return {
      competitor: { username: entry.username, platform: entry.platform, profileUrl: entry.profileUrl },
      collectedAt: entry.collectedAt,
      total: entry.followers.length,
      items,
    };
  }

  /** GET /api/ad-radar/competitors/leads/export.csv — filtrelenmiş takipçi listesi (CSV) */
  @Get('leads/export.csv')
  async exportCsv(
    @Query('competitor') competitor: string | undefined,
    @Query() query: Record<string, unknown>,
    @CurrentUser() user: AuthUser,
    @Res() res: Response,
  ) {
    await this.export(ws(user), competitor, query, 'csv', res);
  }

  /** GET /api/ad-radar/competitors/leads/export.xlsx — filtrelenmiş takipçi listesi (XLSX) */
  @Get('leads/export.xlsx')
  async exportXlsx(
    @Query('competitor') competitor: string | undefined,
    @Query() query: Record<string, unknown>,
    @CurrentUser() user: AuthUser,
    @Res() res: Response,
  ) {
    await this.export(ws(user), competitor, query, 'xlsx', res);
  }

  private async export(
    workspaceId: string,
    competitor: string | undefined,
    query: Record<string, unknown>,
    format: LeadExportFormat,
    res: Response,
  ): Promise<void> {
    const entry = await this.load(workspaceId, competitor);
    const filters = parseLeadExportFilters(query);
    const scope: LeadExportScope = query.scope === 'full' ? 'full' : 'core';
    sendLeadExport(res, entry.followers, format, filters, { scope, competitorSlug: entry.username });
  }
}
