import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../auth/current-user.decorator';
import { AdDraftsService } from './ads.drafts.service';
import { AdsWeeklyService } from './ads.weekly.service';

/** AI kampanya taslakları + haftalık rapor ayarı/önizleme */
@Controller('ads')
@UseGuards(JwtAuthGuard)
export class AdDraftsController {
  constructor(
    private readonly drafts: AdDraftsService,
    private readonly weekly: AdsWeeklyService,
  ) {}

  private v(user: AuthUser) {
    return { workspaceId: user.workspaceId as string, email: user.email };
  }

  @Post('accounts/:id/drafts')
  create(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: Record<string, unknown>): Promise<unknown> {
    return this.drafts.create(this.v(user), id, dto ?? {});
  }

  @Get('accounts/:id/drafts')
  list(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<unknown> {
    return this.drafts.list(this.v(user), id);
  }

  @Patch('drafts/:draftId')
  update(@CurrentUser() user: AuthUser, @Param('draftId') draftId: string, @Body() dto: { plan?: unknown }): Promise<unknown> {
    return this.drafts.update(this.v(user), draftId, dto ?? {});
  }

  @Post('drafts/:draftId/publish')
  publish(@CurrentUser() user: AuthUser, @Param('draftId') draftId: string): Promise<unknown> {
    return this.drafts.publish(this.v(user), draftId);
  }

  @Get('accounts/:id/weekly-report/preview')
  preview(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<unknown> {
    return this.weekly.preview(this.v(user), id);
  }

  @Patch('accounts/:id/weekly-report')
  setWeekly(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: { enabled?: boolean }): Promise<unknown> {
    return this.weekly.setEnabled(this.v(user), id, dto?.enabled === true);
  }
}
