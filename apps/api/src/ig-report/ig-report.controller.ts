import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../auth/current-user.decorator';
import { IgReportService } from './ig-report.service';

@Controller('instagram-report')
@UseGuards(JwtAuthGuard)
export class IgReportController {
  constructor(private readonly service: IgReportService) {}

  @Get(':accountId')
  report(@CurrentUser() user: AuthUser, @Param('accountId') id: string, @Query('days') days?: string): Promise<unknown> {
    return this.service.report(user.workspaceId as string, id, Number(days) || 30);
  }

  @Post(':accountId/analyze')
  analyze(@CurrentUser() user: AuthUser, @Param('accountId') id: string, @Body() dto: { days?: number }): Promise<unknown> {
    return this.service.analyze(user.workspaceId as string, id, Number(dto?.days) || 30);
  }
}
