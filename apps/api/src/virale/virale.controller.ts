/**
 * Virale controller.
 * AI içerik üretimi — Meta izni gerekmez.
 */

import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Query,
  Param,
  UseGuards,
  BadRequestException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser, AuthUser } from '../auth/current-user.decorator';
import { ViraleService } from './virale.service';
import {
  CarouselDto,
  ReelsIdeasDto,
  ContentPlanDto,
  AnalyzeDto,
  ProfileOptDto,
  ReelsFeedbackDto,
} from './virale.dto';

@Controller('virale')
@UseGuards(JwtAuthGuard)
export class ViraleController {
  constructor(private readonly viraleSvc: ViraleService) {}

  /** POST /api/virale/carousel — Carousel slaytları üret */
  @Post('carousel')
  @HttpCode(HttpStatus.OK)
  async carousel(
    @Body() dto: CarouselDto,
    @CurrentUser() _user: AuthUser,
  ) {
    if (!dto.topic) throw new BadRequestException('topic zorunlu.');
    return this.viraleSvc.generateCarousel(dto.topic, dto.slides ?? 5);
  }

  /** POST /api/virale/reels-ideas — Reels fikirleri */
  @Post('reels-ideas')
  @HttpCode(HttpStatus.OK)
  async reelsIdeas(
    @Body() dto: ReelsIdeasDto,
    @CurrentUser() _user: AuthUser,
  ) {
    if (!dto.niche) throw new BadRequestException('niche zorunlu.');
    return this.viraleSvc.generateReelsIdeas(dto.niche);
  }

  /** POST /api/virale/content-plan — Aylık içerik planı */
  @Post('content-plan')
  @HttpCode(HttpStatus.OK)
  async contentPlan(
    @Body() dto: ContentPlanDto,
    @CurrentUser() _user: AuthUser,
  ) {
    if (!dto.niche) throw new BadRequestException('niche zorunlu.');
    return this.viraleSvc.generateContentPlan(dto.niche, dto.days ?? 30);
  }

  /** POST /api/virale/analyze — İçerik analizi */
  @Post('analyze')
  @HttpCode(HttpStatus.OK)
  async analyze(
    @Body() dto: AnalyzeDto,
    @CurrentUser() _user: AuthUser,
  ) {
    if (!dto.url && !dto.text) {
      throw new BadRequestException('url veya text zorunlu.');
    }
    return this.viraleSvc.analyzeContent(dto.url, dto.text);
  }

  /** POST /api/virale/profile-optimization — Profil önerileri */
  @Post('profile-optimization')
  @HttpCode(HttpStatus.OK)
  async profileOpt(
    @Body() dto: ProfileOptDto,
    @CurrentUser() user: AuthUser,
  ) {
    if (!dto.accountId) throw new BadRequestException('accountId zorunlu.');
    if (!user.workspaceId) throw new BadRequestException('workspaceId yok.');
    return this.viraleSvc.optimizeProfile(dto.accountId, user.workspaceId);
  }

  /** POST /api/virale/reels-feedback — Reels geri bildirimi */
  @Post('reels-feedback')
  @HttpCode(HttpStatus.OK)
  async reelsFeedback(
    @Body() dto: ReelsFeedbackDto,
    @CurrentUser() _user: AuthUser,
  ) {
    if (!dto.text) throw new BadRequestException('text zorunlu.');
    return this.viraleSvc.reelsFeedback(dto.text);
  }

  // ─── Kalıcı içerik arşivi (Galeri) ───

  /** POST /api/virale/content — üretilen içeriği kaydet */
  @Post('content')
  @HttpCode(HttpStatus.CREATED)
  async saveContent(
    @Body() dto: { accountId: string; tool: string; title?: string; input?: string; data: unknown },
    @CurrentUser() user: AuthUser,
  ) {
    if (!dto?.accountId || !dto?.tool) throw new BadRequestException('accountId ve tool zorunlu.');
    if (!user.workspaceId) throw new BadRequestException('workspaceId yok.');
    return this.viraleSvc.saveContent(user.workspaceId, dto);
  }

  /** GET /api/virale/content?accountId=&tool= — kayıtlı içerikler */
  @Get('content')
  async listContent(
    @Query('accountId') accountId: string,
    @Query('tool') tool: string | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    if (!accountId) throw new BadRequestException('accountId zorunlu.');
    if (!user.workspaceId) throw new BadRequestException('workspaceId yok.');
    return this.viraleSvc.listContent(user.workspaceId, accountId, tool);
  }

  /** DELETE /api/virale/content/:id — içeriği sil */
  @Delete('content/:id')
  async deleteContent(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    if (!user.workspaceId) throw new BadRequestException('workspaceId yok.');
    return this.viraleSvc.deleteContent(user.workspaceId, id);
  }

  // ─── AI görsel üretimi ───

  /** POST /api/virale/image — gerçek AI görsel üret (gpt-image-1) */
  @Post('image')
  @HttpCode(HttpStatus.OK)
  async generateImage(
    @Body()
    dto: {
      accountId: string;
      prompt: string;
      mode?: 'single' | 'storyline';
      count?: number;
      aspectRatio?: '1:1' | '4:5' | '9:16' | '16:9';
      quality?: 'low' | 'medium' | 'high';
    },
    @CurrentUser() user: AuthUser,
  ) {
    if (!dto?.accountId) throw new BadRequestException('accountId zorunlu.');
    if (!dto?.prompt) throw new BadRequestException('prompt zorunlu.');
    if (!user.workspaceId) throw new BadRequestException('workspaceId yok.');
    return this.viraleSvc.generateImages(user.workspaceId, dto);
  }

  /** GET /api/virale/images?accountId= — üretilen görseller */
  @Get('images')
  async listImages(
    @Query('accountId') accountId: string,
    @CurrentUser() user: AuthUser,
  ) {
    if (!accountId) throw new BadRequestException('accountId zorunlu.');
    if (!user.workspaceId) throw new BadRequestException('workspaceId yok.');
    return this.viraleSvc.listImages(user.workspaceId, accountId);
  }

  /** DELETE /api/virale/images/:id — görseli sil */
  @Delete('images/:id')
  async deleteImage(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    if (!user.workspaceId) throw new BadRequestException('workspaceId yok.');
    return this.viraleSvc.deleteImage(user.workspaceId, id);
  }
}
