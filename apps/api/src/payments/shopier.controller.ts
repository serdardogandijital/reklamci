import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Header,
  HttpCode,
  Logger,
  Post,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { NoFilesInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../auth/current-user.decorator';
import { isAdmin } from '../credits/admin';
import { ShopierService } from './shopier.service';

@Controller('payments/shopier')
export class ShopierController {
  private readonly log = new Logger('ShopierOSB');

  constructor(private readonly shopier: ShopierService) {}

  /** Shopier Otomatik Sipariş Bildirimi (application/x-www-form-urlencoded: res, hash). */
  @Post('osb')
  @HttpCode(200)
  @Header('Content-Type', 'text/plain; charset=utf-8')
  @UseInterceptors(NoFilesInterceptor()) // Shopier multipart/form-data da gönderebilir
  async osb(@Body() body: { res?: string; hash?: string }, @Req() req: Request): Promise<string> {
    if (!body?.res || !body?.hash) {
      this.log.warn(`OSB eksik alan: content-type=${req.headers['content-type'] ?? '-'} alanlar=${Object.keys(body ?? {}).join(',')}`);
      return 'missing parameter';
    }
    const r = this.shopier.verify(String(body.res), String(body.hash));
    if (!r) return 'invalid';
    await this.shopier.handle(r);
    return 'success';
  }

  @Get('pending')
  @UseGuards(JwtAuthGuard)
  pending(@CurrentUser() user: AuthUser) {
    if (!isAdmin(user.email)) throw new ForbiddenException('Yalnız yönetici.');
    return this.shopier.pending();
  }

  @Post('assign')
  @UseGuards(JwtAuthGuard)
  async assign(@CurrentUser() user: AuthUser, @Body() dto: { orderId?: string; email?: string }) {
    if (!isAdmin(user.email)) throw new ForbiddenException('Yalnız yönetici.');
    if (!dto?.orderId || !dto?.email) throw new BadRequestException('orderId ve email gerekli.');
    try {
      return await this.shopier.assign(String(dto.orderId), String(dto.email));
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }
  }
}
