import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../auth/current-user.decorator';
import { TrendyolAttributesService } from './trendyol.attributes.service';
import { TrendyolInsightsService } from './trendyol.insights.service';
import { TrendyolQnaService } from './trendyol.qna.service';

const ids = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : []);

/** Trendyol ek özellikler: uyarılar, rapor, eksik özellik, soru-cevap. */
@Controller('trendyol')
@UseGuards(JwtAuthGuard)
export class TrendyolExtraController {
  constructor(
    private readonly attrs: TrendyolAttributesService,
    private readonly insights: TrendyolInsightsService,
    private readonly qna: TrendyolQnaService,
  ) {}

  private ws(user: AuthUser): string {
    return user.workspaceId as string;
  }

  @Get('stores/:id/alerts')
  alerts(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<unknown> {
    return this.insights.alerts(this.ws(user), id);
  }

  @Get('stores/:id/report')
  report(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<unknown> {
    return this.insights.report(this.ws(user), id);
  }

  @Post('stores/:id/attributes/suggest')
  suggest(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: { productIds?: unknown }): Promise<unknown> {
    return this.attrs.suggest(this.ws(user), id, ids(dto?.productIds));
  }

  @Patch('changes/:id/attributes')
  editAttrs(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: { values?: unknown }): Promise<unknown> {
    const values = Array.isArray(dto?.values) ? (dto.values as Array<Record<string, unknown>>) : [];
    return this.attrs.edit(this.ws(user), id, values.slice(0, 50));
  }

  @Post('stores/:id/attributes/apply')
  applyAttrs(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: { changeIds?: unknown }): Promise<unknown> {
    return this.attrs.apply(this.ws(user), id, ids(dto?.changeIds));
  }

  @Get('stores/:id/qna')
  qnaState(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<unknown> {
    return this.qna.state(this.ws(user), id);
  }

  @Post('stores/:id/qna/analyze')
  analyze(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<unknown> {
    return this.qna.analyze(this.ws(user), id);
  }

  @Post('stores/:id/qna/answers/:draftId/send')
  send(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('draftId') draftId: string,
    @Body() dto: { text?: unknown; confirm?: unknown },
  ): Promise<unknown> {
    const text = typeof dto?.text === 'string' ? dto.text : undefined;
    return this.qna.send(this.ws(user), id, draftId, { text, confirm: dto?.confirm === true });
  }
}
