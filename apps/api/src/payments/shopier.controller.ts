import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Header,
  HttpCode,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../auth/current-user.decorator';
import { isAdmin } from '../credits/admin';
import { ShopierService } from './shopier.service';

@Controller('payments/shopier')
export class ShopierController {
  constructor(private readonly shopier: ShopierService) {}

  /** Shopier Otomatik Sipariş Bildirimi (application/x-www-form-urlencoded: res, hash). */
  @Post('osb')
  @HttpCode(200)
  @Header('Content-Type', 'text/plain; charset=utf-8')
  async osb(@Body() body: { res?: string; hash?: string }): Promise<string> {
    if (!body?.res || !body?.hash) return 'missing parameter';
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
