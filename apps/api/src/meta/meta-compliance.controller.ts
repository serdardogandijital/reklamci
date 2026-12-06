import { Body, Controller, Get, HttpCode, Param, Post, BadRequestException } from '@nestjs/common';
import { MetaComplianceService } from './meta-compliance.service';
import { parseSignedRequest } from './meta-signature';

/** Meta'nın çağırdığı herkese açık uçlar (JWT yok; imza ile korunur). */
@Controller('meta')
export class MetaComplianceController {
  constructor(private readonly service: MetaComplianceService) {}

  private userFrom(body: { signed_request?: string }): string {
    const data = parseSignedRequest(body?.signed_request);
    if (!data?.user_id) throw new BadRequestException('Geçersiz signed_request');
    return data.user_id;
  }

  // Meta "Data Deletion Request URL" → { url, confirmation_code } bekler
  @Post('data-deletion')
  @HttpCode(200)
  async dataDeletion(@Body() body: { signed_request?: string }) {
    const { code } = await this.service.handle(this.userFrom(body), 'DELETION');
    const web = process.env.WEB_URL ?? 'http://localhost:3100';
    return { url: `${web}/veri-silme?code=${code}`, confirmation_code: code };
  }

  // Meta "Deauthorize Callback URL"
  @Post('deauthorize')
  @HttpCode(200)
  async deauthorize(@Body() body: { signed_request?: string }) {
    await this.service.handle(this.userFrom(body), 'DEAUTHORIZE');
    return { ok: true };
  }

  @Get('deletion-status/:code')
  status(@Param('code') code: string) {
    return this.service.status(code);
  }
}
