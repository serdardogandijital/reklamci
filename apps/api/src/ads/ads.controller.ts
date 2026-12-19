import { Body, Controller, Delete, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../auth/current-user.decorator';
import { AdsService } from './ads.service';

@Controller('ads')
@UseGuards(JwtAuthGuard)
export class AdsController {
  constructor(private readonly service: AdsService) {}

  private v(user: AuthUser) {
    return { workspaceId: user.workspaceId as string, email: user.email };
  }

  @Get('status')
  status(@CurrentUser() user: AuthUser): Promise<unknown> {
    return this.service.status(this.v(user));
  }

  @Get('available')
  available(@CurrentUser() user: AuthUser): Promise<unknown> {
    return this.service.available(this.v(user));
  }

  @Get('accounts')
  list(@CurrentUser() user: AuthUser): Promise<unknown> {
    return this.service.list(this.v(user));
  }

  @Post('accounts')
  connect(@CurrentUser() user: AuthUser, @Body() dto: { actIds?: string[] }): Promise<unknown> {
    return this.service.connect(this.v(user), Array.isArray(dto?.actIds) ? dto.actIds.map(String) : []);
  }

  @Delete('accounts/:id')
  disconnect(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<unknown> {
    return this.service.disconnect(this.v(user), id);
  }

  @Get('accounts/:id/report')
  report(@CurrentUser() user: AuthUser, @Param('id') id: string, @Query('days') days?: string): Promise<unknown> {
    return this.service.report(this.v(user), id, Number(days) || 30);
  }

  @Post('accounts/:id/analyze')
  analyze(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: { days?: number }): Promise<unknown> {
    return this.service.analyze(this.v(user), id, Number(dto?.days) || 30);
  }

  @Post('accounts/:id/campaigns/:campaignId/status')
  setStatus(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('campaignId') campaignId: string,
    @Body() dto: { active?: boolean; validateOnly?: boolean },
  ): Promise<unknown> {
    return this.service.setStatus(this.v(user), id, campaignId, dto?.active === true, dto?.validateOnly === true);
  }

  @Post('accounts/:id/campaigns/:campaignId/budget')
  setBudget(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('campaignId') campaignId: string,
    @Body() dto: { dailyBudget?: number; validateOnly?: boolean },
  ): Promise<unknown> {
    return this.service.setBudget(this.v(user), id, campaignId, Number(dto?.dailyBudget), dto?.validateOnly === true);
  }

  @Get('accounts/:id/campaigns/:campaignId/adsets')
  adSets(@CurrentUser() user: AuthUser, @Param('id') id: string, @Param('campaignId') campaignId: string): Promise<unknown> {
    return this.service.adSets(this.v(user), id, campaignId);
  }

  @Post('accounts/:id/adsets/:adSetId/budget')
  setAdSetBudget(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('adSetId') adSetId: string,
    @Body() dto: { dailyBudget?: number; validateOnly?: boolean },
  ): Promise<unknown> {
    return this.service.setAdSetBudget(this.v(user), id, adSetId, Number(dto?.dailyBudget), dto?.validateOnly === true);
  }
}
