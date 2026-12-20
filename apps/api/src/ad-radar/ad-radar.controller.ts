/** Reklam Radarı — /api/ad-radar/* */

import { BadRequestException, Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser, AuthUser } from '../auth/current-user.decorator';
import { XLSX_MIME } from '../common/xlsx';
import { AdRadarService, type BrandInput } from './ad-radar.service';

function ws(user: AuthUser): string {
  if (!user?.workspaceId) throw new BadRequestException('Workspace bulunamadı.');
  return user.workspaceId;
}

const UUID = /^[0-9a-f-]{36}$/i;

function brands(v: unknown): BrandInput[] {
  if (!Array.isArray(v)) throw new BadRequestException('brands dizi olmalı.');
  return v.slice(0, 5).map((b) => {
    const pageId = String((b as BrandInput)?.pageId ?? '').trim();
    const name = String((b as BrandInput)?.name ?? '').trim().slice(0, 120);
    if (!/^[\w-]{1,40}$/.test(pageId) || !name) throw new BadRequestException('Marka bilgisi geçersiz.');
    const image = typeof (b as BrandInput).image === 'string' ? String((b as BrandInput).image).slice(0, 1000) : null;
    return { pageId, name, image };
  });
}

@Controller('ad-radar')
@UseGuards(JwtAuthGuard)
export class AdRadarController {
  constructor(private readonly svc: AdRadarService) {}

  /** GET /api/ad-radar/search?q= — Reklam Kütüphanesi'nde marka ara (ücretsiz) */
  @Get('search')
  search(@Query('q') q: string | undefined) {
    return this.svc.search(String(q ?? '').slice(0, 80));
  }

  /** POST /api/ad-radar/scans { brands, country, myContext } — tarama başlat (5 kredi) */
  @Post('scans')
  @HttpCode(HttpStatus.ACCEPTED)
  start(@Body() b: Record<string, unknown>, @CurrentUser() user: AuthUser): Promise<unknown> {
    return this.svc.start(ws(user), {
      brands: brands(b.brands),
      country: String(b.country ?? 'TR').toUpperCase().slice(0, 3),
      myContext: typeof b.myContext === 'string' ? b.myContext : undefined,
    });
  }

  @Get('scans')
  list(@CurrentUser() user: AuthUser): Promise<unknown> {
    return this.svc.list(ws(user));
  }

  @Get('scans/:id')
  get(@Param('id') id: string, @CurrentUser() user: AuthUser): Promise<unknown> {
    if (!UUID.test(id)) throw new BadRequestException('Geçersiz tarama.');
    return this.svc.get(ws(user), id);
  }

  /** GET /api/ad-radar/scans/:id/export.xlsx — Excel */
  @Get('scans/:id/export.xlsx')
  async exportXlsx(@Param('id') id: string, @CurrentUser() user: AuthUser, @Res() res: Response) {
    if (!UUID.test(id)) throw new BadRequestException('Geçersiz tarama.');
    const buf = await this.svc.xlsx(ws(user), id);
    res.setHeader('Content-Type', XLSX_MIME);
    res.setHeader('Content-Disposition', 'attachment; filename="rakip-reklamlari.xlsx"');
    res.send(buf);
  }
}
