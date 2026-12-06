/**
 * SerdarHub (operatör sistem token'ı) ile hesap içe aktarma.
 *
 * META_SYSTEM_TOKEN operatörün kendi Meta erişimidir; müşterilere açılmaz.
 * Yalnız META_SYSTEM_ADMIN_EMAILS listesindeki kullanıcılar kullanabilir
 * (liste boşsa: yalnız NODE_ENV=development'ta herkes — yerel kullanım).
 */

import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser, AuthUser } from '../auth/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { listIgAccounts, upsertIgAccounts } from './meta-graph';

interface ImportDto {
  igUserIds?: string[];
}

export function isSystemAdmin(email: string | undefined): boolean {
  const list = (process.env.META_SYSTEM_ADMIN_EMAILS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (!list.length) return process.env.NODE_ENV === 'development';
  return !!email && list.includes(email.toLowerCase());
}

@Controller('instagram/system')
@UseGuards(JwtAuthGuard)
export class SerdarHubController {
  constructor(private readonly prisma: PrismaService) {}

  private token(user: AuthUser): string {
    const token = process.env.META_SYSTEM_TOKEN;
    if (!token) throw new BadRequestException('META_SYSTEM_TOKEN tanımlı değil.');
    if (!isSystemAdmin(user.email)) throw new ForbiddenException('Bu işlem yalnız operatör içindir.');
    if (!user.workspaceId) throw new BadRequestException('Workspace bulunamadı.');
    return token;
  }

  /** GET /api/instagram/system/accounts — SerdarHub'ın gördüğü IG işletme hesapları */
  @Get('accounts')
  async list(@CurrentUser() user: AuthUser) {
    const token = this.token(user);
    const accounts = await listIgAccounts(token);
    const connected = await this.prisma.instagramAccount.findMany({
      where: { igUserId: { in: accounts.map((a) => a.igUserId) } },
      select: { igUserId: true, workspaceId: true },
    });
    const byId = new Map(connected.map((c) => [c.igUserId, c.workspaceId]));
    return accounts
      .map(({ pageToken: _t, ...a }) => ({
        ...a,
        connected: byId.get(a.igUserId) === user.workspaceId,
        otherWorkspace: byId.has(a.igUserId) && byId.get(a.igUserId) !== user.workspaceId,
      }))
      .sort((x, y) => x.username.localeCompare(y.username));
  }

  /** POST /api/instagram/system/import — seçilenleri (boşsa hepsini) bağla */
  @Post('import')
  @HttpCode(HttpStatus.OK)
  async import(@Body() dto: ImportDto, @CurrentUser() user: AuthUser) {
    const token = this.token(user);
    const ids = Array.isArray(dto?.igUserIds) ? dto.igUserIds.filter((x) => typeof x === 'string') : [];
    const all = await listIgAccounts(token);
    const chosen = ids.length ? all.filter((a) => ids.includes(a.igUserId)) : all;
    if (!chosen.length) throw new BadRequestException('Seçilen hesap bulunamadı.');
    // Sistem token'ından türeyen sayfa token'ları süresiz
    return upsertIgAccounts(this.prisma, user.workspaceId as string, chosen, null);
  }
}
