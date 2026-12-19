import { Body, Controller, ForbiddenException, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { PasswordResetService } from './password-reset.service';
import { AdminResetLinkDto, ForgotPasswordDto, ResetPasswordDto } from './dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { AuthUser, CurrentUser } from './current-user.decorator';
import { isAdmin } from '../credits/admin';

@Controller('auth')
export class PasswordResetController {
  constructor(private readonly resets: PasswordResetService) {}

  @Post('forgot-password')
  @HttpCode(200)
  forgot(@Body() dto: ForgotPasswordDto, @Req() req: Request) {
    return this.resets.forgot(dto.email, req.ip ?? 'unknown');
  }

  @Post('reset-password')
  @HttpCode(200)
  reset(@Body() dto: ResetPasswordDto) {
    return this.resets.reset(dto.token, dto.password);
  }

  @Post('admin/reset-link')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  adminLink(@CurrentUser() user: AuthUser, @Body() dto: AdminResetLinkDto) {
    if (!isAdmin(user.email)) throw new ForbiddenException('Yalnız yönetici.');
    return this.resets.adminLink(dto.email);
  }
}
