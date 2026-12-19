import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../auth/current-user.decorator';
import { TrendyolService } from './trendyol.service';

@Controller('trendyol')
@UseGuards(JwtAuthGuard)
export class TrendyolController {
  constructor(private readonly service: TrendyolService) {}

  private ws(user: AuthUser): string {
    return user.workspaceId as string;
  }

  @Get('stores')
  list(@CurrentUser() user: AuthUser): Promise<unknown> {
    return this.service.list(this.ws(user));
  }

  @Post('stores')
  connect(@CurrentUser() user: AuthUser, @Body() dto: { sellerId?: string; apiKey?: string; apiSecret?: string; name?: string }): Promise<unknown> {
    return this.service.connect(this.ws(user), dto ?? {});
  }

  @Delete('stores/:id')
  disconnect(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<unknown> {
    return this.service.disconnect(this.ws(user), id);
  }

  @Get('stores/:id')
  overview(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<unknown> {
    return this.service.overview(this.ws(user), id);
  }

  @Post('stores/:id/sync')
  sync(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<unknown> {
    return this.service.sync(this.ws(user), id);
  }

  @Get('stores/:id/products')
  products(@CurrentUser() user: AuthUser, @Param('id') id: string, @Query() q: { page?: number; search?: string; sort?: string }): Promise<unknown> {
    return this.service.products(this.ws(user), id, q);
  }

  @Get('stores/:id/impact')
  impact(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<unknown> {
    return this.service.impact(this.ws(user), id);
  }

  @Post('stores/:id/optimize')
  optimize(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: { productIds?: string[] }): Promise<unknown> {
    return this.service.optimize(this.ws(user), id, Array.isArray(dto?.productIds) ? dto.productIds.map(String) : []);
  }

  @Get('stores/:id/changes')
  changes(@CurrentUser() user: AuthUser, @Param('id') id: string, @Query('status') status?: string, @Query('type') type?: string): Promise<unknown> {
    return this.service.changes(this.ws(user), id, status, type);
  }

  @Post('stores/:id/changes/refresh')
  refresh(@CurrentUser() user: AuthUser, @Param('id') id: string, @Query('type') type?: string): Promise<unknown> {
    return this.service.refreshChanges(this.ws(user), id, type);
  }

  @Post('stores/:id/apply')
  apply(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: { changeIds?: string[] }): Promise<unknown> {
    return this.service.apply(this.ws(user), id, Array.isArray(dto?.changeIds) ? dto.changeIds.map(String) : []);
  }

  @Patch('changes/:id')
  edit(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: { title?: string; description?: string }): Promise<unknown> {
    return this.service.editDraft(this.ws(user), id, dto ?? {});
  }
}
