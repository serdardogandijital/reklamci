/** Reklam Radarı — Rakip Takipçileri uçları: /api/ad-radar/followers/* */

import { BadRequestException, Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser, AuthUser } from '../auth/current-user.decorator';
import { XLSX_MIME } from '../common/xlsx';
import { AdRadarFollowersService } from './ad-radar-followers.service';
import type { Confidence, EmailType, LeadFilters } from './ad-radar-followers.model';

function ws(user: AuthUser): string {
  if (!user?.workspaceId) throw new BadRequestException('Workspace bulunamadı.');
  return user.workspaceId;
}

const UUID = /^[0-9a-f-]{36}$/i;
const CONFIDENCES: Confidence[] = ['verified', 'high', 'medium', 'low', 'none'];

function bool(v: unknown): boolean | undefined {
  if (v === undefined || v === '' || v === null) return undefined;
  return v === true || v === 'true' || v === '1' || v === 1;
}

function num(v: unknown): number | undefined {
  if (v === undefined || v === '' || v === null) return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

export function parseFilters(q: Record<string, unknown>): LeadFilters {
  const emailType = typeof q.emailType === 'string' ? (q.emailType as EmailType | 'all') : undefined;
  const minConfidence = typeof q.minConfidence === 'string' && CONFIDENCES.includes(q.minConfidence as Confidence) ? (q.minConfidence as Confidence) : undefined;
  return {
    q: typeof q.q === 'string' ? q.q.trim().slice(0, 80) : undefined,
    hasEmail: bool(q.hasEmail),
    hasPhone: bool(q.hasPhone),
    hasWebsite: bool(q.hasWebsite),
    emailType: emailType === 'b2b' || emailType === 'b2c' || emailType === 'all' ? emailType : undefined,
    minConfidence,
    usernameContains: typeof q.usernameContains === 'string' ? q.usernameContains.slice(0, 60) : undefined,
    bioContains: typeof q.bioContains === 'string' ? q.bioContains.slice(0, 60) : undefined,
    city: typeof q.city === 'string' ? q.city.slice(0, 60) : undefined,
    followersMin: num(q.followersMin),
    followersMax: num(q.followersMax),
    isBusiness: bool(q.isBusiness),
    isVerified: bool(q.isVerified),
    includeWithoutEmail: bool(q.includeWithoutEmail),
    sort: q.sort === 'followers' || q.sort === 'collectedAt' || q.sort === 'email' ? q.sort : 'confidence',
  };
}

@Controller('ad-radar/followers')
@UseGuards(JwtAuthGuard)
export class AdRadarFollowersController {
  constructor(private readonly svc: AdRadarFollowersService) {}

  /** POST /api/ad-radar/followers/scans { username, name?, limit?, deep? } — tarama başlat (5 kredi) */
  @Post('scans')
  @HttpCode(HttpStatus.ACCEPTED)
  start(@Body() b: Record<string, unknown>, @CurrentUser() user: AuthUser): Promise<unknown> {
    return this.svc.start(ws(user), {
      username: String(b.username ?? ''),
      name: typeof b.name === 'string' ? b.name : undefined,
      limit: num(b.limit),
      deep: bool(b.deep),
    });
  }

  @Get('scans')
  list(@CurrentUser() user: AuthUser) {
    return this.svc.list(ws(user));
  }

  @Get('scans/:id')
  get(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    if (!UUID.test(id)) throw new BadRequestException('Geçersiz tarama.');
    return this.svc.get(ws(user), id);
  }

  /** GET /api/ad-radar/followers/scans/:id/export.csv — filtreli CSV */
  @Get('scans/:id/export.csv')
  async exportCsv(@Param('id') id: string, @Query() q: Record<string, string>, @CurrentUser() user: AuthUser, @Res() res: Response) {
    if (!UUID.test(id)) throw new BadRequestException('Geçersiz tarama.');
    const file = await this.svc.exportFile(ws(user), id, parseFilters(q), 'csv', q.full === '1' || q.full === 'true');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
    res.setHeader('X-Row-Count', String(file.count));
    res.send(file.buffer);
  }

  /** GET /api/ad-radar/followers/scans/:id/export.xlsx — filtreli Excel */
  @Get('scans/:id/export.xlsx')
  async exportXlsx(@Param('id') id: string, @Query() q: Record<string, string>, @CurrentUser() user: AuthUser, @Res() res: Response) {
    if (!UUID.test(id)) throw new BadRequestException('Geçersiz tarama.');
    const file = await this.svc.exportFile(ws(user), id, parseFilters(q), 'xlsx', false);
    res.setHeader('Content-Type', XLSX_MIME);
    res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
    res.setHeader('X-Row-Count', String(file.count));
    res.send(file.buffer);
  }
}
