import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { GrowthTool } from '@reklamci/db';
import { GrowthService } from './growth.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser, AuthUser } from '../auth/current-user.decorator';
import {
  OlusturDto,
  GuncelleDto,
  ReferralOlusturDto,
  GrowthToolType,
} from './dto/growth.dto';

@UseGuards(JwtAuthGuard)
@Controller('growth')
export class GrowthController {
  constructor(private readonly growthService: GrowthService) {}

  /**
   * GET /api/growth?accountId=&type=
   * Growth araçlarını listeler. type parametresi opsiyonel.
   */
  @Get()
  async listele(
    @Query('accountId') accountId: string,
    @Query('type') type: string,
    @CurrentUser() kullanici: AuthUser,
  ): Promise<GrowthTool[]> {
    if (!accountId) throw new BadRequestException('accountId zorunlu');

    const gecerliTipler = [
      'GAMIFICATION',
      'AUTO_REPLY_COMMENT',
      'WELCOME_BUTTONS',
      'REFERRAL_LINK',
    ];
    if (type && !gecerliTipler.includes(type)) {
      throw new BadRequestException(`Geçersiz tip: ${type}`);
    }

    return this.growthService.listele(
      accountId,
      kullanici.workspaceId!,
      type as GrowthToolType | undefined,
    );
  }

  /**
   * POST /api/growth
   * Yeni growth aracı oluştur.
   * accountId: query veya body'den kabul edilir.
   */
  @Post()
  async olustur(
    @Query('accountId') qAccountId: string,
    @Body() dto: OlusturDto & { accountId?: string; isActive?: boolean },
    @CurrentUser() kullanici: AuthUser,
  ): Promise<GrowthTool> {
    const accountId = qAccountId ?? dto.accountId;
    if (!accountId) throw new BadRequestException('accountId zorunlu');
    if (!dto.name) throw new BadRequestException('name zorunlu');
    if (!dto.type) throw new BadRequestException('type zorunlu');

    // isActive → enabled normalizasyonu
    const normalizedDto: OlusturDto = {
      name: dto.name,
      type: dto.type,
      config: dto.config ?? {},
      enabled: dto.enabled ?? (dto.isActive as boolean | undefined),
    };

    return this.growthService.olustur(accountId, kullanici.workspaceId!, normalizedDto);
  }

  /**
   * PATCH /api/growth/:id
   * Growth aracını güncelle. accountId: query veya body'den kabul edilir.
   */
  @Patch(':id')
  async guncelle(
    @Param('id') id: string,
    @Query('accountId') qAccountId: string,
    @Body() dto: GuncelleDto & { accountId?: string; isActive?: boolean },
    @CurrentUser() kullanici: AuthUser,
  ): Promise<GrowthTool> {
    const accountId = qAccountId ?? dto.accountId;
    if (!accountId) throw new BadRequestException('accountId zorunlu');

    // isActive → enabled normalizasyonu (toggle frontend'den isActive gönderebilir)
    const normalizedDto: GuncelleDto = {
      name: dto.name,
      config: dto.config,
      stats: dto.stats,
      enabled: dto.enabled ?? (dto.isActive as boolean | undefined),
    };

    return this.growthService.guncelle(
      id,
      accountId,
      kullanici.workspaceId!,
      normalizedDto,
    );
  }

  /**
   * DELETE /api/growth/:id
   * Growth aracını sil. accountId: query veya body'den kabul edilir.
   */
  @Delete(':id')
  async sil(
    @Param('id') id: string,
    @Query('accountId') qAccountId: string,
    @Body() body: { accountId?: string } | undefined,
    @CurrentUser() kullanici: AuthUser,
  ): Promise<{ basarili: boolean; mesaj: string }> {
    const accountId = qAccountId ?? body?.accountId;
    if (!accountId) throw new BadRequestException('accountId zorunlu');

    return this.growthService.sil(id, accountId, kullanici.workspaceId!);
  }

  /**
   * POST /api/growth/referral
   * Benzersiz referral linki oluştur.
   */
  @Post('referral')
  async referralOlustur(
    @Body() dto: ReferralOlusturDto,
    @CurrentUser() kullanici: AuthUser,
  ): Promise<GrowthTool> {
    if (!dto.accountId) throw new BadRequestException('accountId zorunlu');
    if (!dto.name) throw new BadRequestException('name zorunlu');

    return this.growthService.referralOlustur(kullanici.workspaceId!, dto);
  }
}

/**
 * Public controller — JWT gerektirmeyen referral takip endpoint'i
 */
@Controller('growth')
export class GrowthPublicController {
  constructor(private readonly growthService: GrowthService) {}

  /**
   * GET /api/growth/referral/:code/track
   * Referral link tıklamasını kaydet (public, JWT yok).
   */
  @Get('referral/:code/track')
  async referralTikla(@Param('code') code: string): Promise<{ kod: string; clicks: number }> {
    if (!code) throw new BadRequestException('code zorunlu');

    return this.growthService.referralTikla(code);
  }
}
