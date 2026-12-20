/**
 * Keşif (Prospect) controller — /api/prospect/*
 */

import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser, AuthUser } from '../auth/current-user.decorator';
import { ProspectService } from './prospect.service';
import { XLSX_MIME } from '../common/xlsx';

function ws(user: AuthUser): string {
  if (!user?.workspaceId) throw new BadRequestException('Workspace bulunamadı.');
  return user.workspaceId;
}

function strArray(v: unknown, field: string): string[] {
  if (v === undefined) return [];
  if (typeof v === 'string') return v.split(/[\s,\n]+/).filter(Boolean);
  if (Array.isArray(v) && v.every((x) => typeof x === 'string')) return v;
  throw new BadRequestException(`${field} metin listesi olmalı.`);
}

function optNumber(v: unknown): number | undefined {
  if (v === undefined || v === null || v === '') return undefined;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) throw new BadRequestException('Sayı alanı geçersiz.');
  return n;
}

function optString(v: unknown, max = 200): string | undefined {
  if (v === undefined || v === null) return undefined;
  if (typeof v !== 'string') throw new BadRequestException('Metin alanı geçersiz.');
  return v.slice(0, max);
}

@Controller('prospect')
@UseGuards(JwtAuthGuard)
export class ProspectController {
  constructor(private readonly svc: ProspectService) {}

  /** POST /api/prospect/lookup — kullanıcı adlarını analiz et (+listeye kaydet) */
  @Post('lookup')
  @HttpCode(HttpStatus.OK)
  lookup(@Body() b: Record<string, unknown>, @CurrentUser() user: AuthUser): Promise<unknown> {
    return this.svc.lookup(ws(user), {
      accountId: optString(b.accountId, 64),
      usernames: strArray(b.usernames, 'usernames'),
      listName: optString(b.listName, 80),
      source: optString(b.source, 20),
      sourceDetail: optString(b.sourceDetail, 120),
      save: b.save !== false,
    });
  }

  @Post('follower-contacts')
  @HttpCode(HttpStatus.OK)
  followerContacts(@Body() body: Record<string, unknown>, @CurrentUser() user: AuthUser) {
    return this.svc.followerContacts(ws(user), {
      accountId: optString(body.accountId, 64),
      usernames: strArray(body.usernames, 'usernames'),
    });
  }

  /** POST /api/prospect/discover — hashtag/tohum hesaptan aday işletme keşfi */
  @Post('discover')
  @HttpCode(HttpStatus.OK)
  discover(@Body() b: Record<string, unknown>, @CurrentUser() user: AuthUser): Promise<unknown> {
    return this.svc.discover(ws(user), {
      accountId: optString(b.accountId, 64),
      hashtags: strArray(b.hashtags, 'hashtags'),
      seeds: strArray(b.seeds, 'seeds'),
      minFollowers: optNumber(b.minFollowers),
      maxFollowers: optNumber(b.maxFollowers),
      bioKeyword: optString(b.bioKeyword, 60),
      limit: optNumber(b.limit),
      aiQuery: optString(b.aiQuery, 120),
    });
  }

  /** POST /api/prospect/competitor — rakip derin analizi + AI büyüme planı */
  @Post('competitor')
  @HttpCode(HttpStatus.OK)
  competitor(@Body() b: Record<string, unknown>, @CurrentUser() user: AuthUser): Promise<unknown> {
    const username = optString(b.username, 120);
    if (!username) throw new BadRequestException('username zorunlu.');
    return this.svc.competitor(ws(user), {
      accountId: optString(b.accountId, 64),
      username,
      withAi: b.withAi !== false,
      myContext: optString(b.myContext, 1000),
    });
  }

  /** GET /api/prospect/competitors — takip edilen rakipler */
  @Get('competitors')
  competitors(@CurrentUser() user: AuthUser): Promise<unknown> {
    return this.svc.trackedCompetitors(ws(user));
  }

  /** GET /api/prospect/competitor/:username/history — anlık görüntü geçmişi */
  @Get('competitor/:username/history')
  history(@Param('username') username: string, @CurrentUser() user: AuthUser): Promise<unknown> {
    return this.svc.history(ws(user), username);
  }

  /** POST /api/prospect/audience — Meta ilgi alanı önerileri */
  @Post('audience')
  @HttpCode(HttpStatus.OK)
  audience(@Body() b: Record<string, unknown>, @CurrentUser() user: AuthUser): Promise<unknown> {
    ws(user);
    return this.svc.audience(user, { terms: strArray(b.terms, 'terms'), translate: b.translate !== false });
  }

  /** GET /api/prospect — kayıtlı lead listesi */
  @Get()
  list(@Query() q: Record<string, string>, @CurrentUser() user: AuthUser): Promise<unknown> {
    return this.svc.list(ws(user), {
      listName: optString(q.listName, 80),
      status: optString(q.status, 20),
      search: optString(q.search, 80),
    });
  }

  /** GET /api/prospect/lists — liste adları + sayıları */
  @Get('lists')
  lists(@CurrentUser() user: AuthUser): Promise<unknown> {
    return this.svc.lists(ws(user));
  }

  /** GET /api/prospect/export.csv */
  @Get('export.csv')
  async exportCsv(@Query('listName') listName: string | undefined, @CurrentUser() user: AuthUser, @Res() res: Response) {
    const csv = await this.svc.csv(ws(user), optString(listName, 80));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="lead-listesi.csv"`);
    res.send(csv);
  }

  /** GET /api/prospect/export.xlsx — Excel */
  @Get('export.xlsx')
  async exportXlsx(@Query('listName') listName: string | undefined, @CurrentUser() user: AuthUser, @Res() res: Response) {
    const buf = await this.svc.xlsx(ws(user), optString(listName, 80));
    res.setHeader('Content-Type', XLSX_MIME);
    res.setHeader('Content-Disposition', `attachment; filename="lead-listesi.xlsx"`);
    res.send(buf);
  }

  /** PATCH /api/prospect/:id — durum / not / liste */
  @Patch(':id')
  update(@Param('id') id: string, @Body() b: Record<string, unknown>, @CurrentUser() user: AuthUser): Promise<unknown> {
    return this.svc.update(ws(user), id, {
      status: optString(b.status, 20),
      notes: optString(b.notes, 5000),
      listName: optString(b.listName, 80),
    });
  }

  /** DELETE /api/prospect/:id */
  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: AuthUser): Promise<unknown> {
    return this.svc.remove(ws(user), id);
  }
}
