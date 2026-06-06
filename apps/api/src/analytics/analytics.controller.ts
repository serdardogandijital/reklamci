import {
  Controller,
  Get,
  Query,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { AnalyticsService, AnalyticsOverview, AutomationStat } from './analytics.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser, AuthUser } from '../auth/current-user.decorator';

@UseGuards(JwtAuthGuard)
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  /**
   * GET /api/analytics?accountId=&period=day|month|year
   * Genel analitik özeti + zaman serisi döner.
   */
  @Get()
  async getirGenel(
    @Query('accountId') accountId: string,
    @Query('period') period: string = 'month',
    @CurrentUser() kullanici: AuthUser,
  ): Promise<AnalyticsOverview> {
    if (!accountId) throw new BadRequestException('accountId zorunlu');
    if (!['day', 'month', 'year'].includes(period)) {
      throw new BadRequestException("period 'day', 'month' veya 'year' olmalı");
    }

    return this.analyticsService.getirGenel(
      accountId,
      kullanici.workspaceId!,
      period as 'day' | 'month' | 'year',
    );
  }

  /**
   * GET /api/analytics/by-automation?accountId=
   * Her automation için istatistik döner.
   */
  @Get('by-automation')
  async getirAutomasyonBazli(
    @Query('accountId') accountId: string,
    @CurrentUser() kullanici: AuthUser,
  ): Promise<AutomationStat[]> {
    if (!accountId) throw new BadRequestException('accountId zorunlu');

    return this.analyticsService.getirAutomasyonBazli(
      accountId,
      kullanici.workspaceId!,
    );
  }
}
