import { BadRequestException, Body, Controller, ForbiddenException, Get, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../auth/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { CREDIT_COST, CreditsService } from './credits.service';

function isAdmin(email: string | undefined): boolean {
  const list = (process.env.ADMIN_EMAILS ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  return !!email && list.includes(email.toLowerCase());
}

@Controller('credits')
@UseGuards(JwtAuthGuard)
export class CreditsController {
  constructor(
    private readonly credits: CreditsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  async get(@CurrentUser() user: AuthUser) {
    const ws = user.workspaceId as string;
    return {
      balance: await this.credits.balance(ws),
      costs: CREDIT_COST,
      history: await this.credits.history(ws),
      isAdmin: isAdmin(user.email),
    };
  }

  /** Yönetici: e-postayla bulunan kullanıcının çalışma alanına elle kredi yükler. */
  @Post('grant')
  async grant(@CurrentUser() user: AuthUser, @Body() dto: { email?: string; amount?: number; note?: string }) {
    if (!isAdmin(user.email)) throw new ForbiddenException('Yalnız yönetici.');
    const amount = Math.trunc(Number(dto?.amount));
    if (!dto?.email || !Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 100000) {
      throw new BadRequestException('email ve geçerli amount gerekli.');
    }
    const member = await this.prisma.workspaceMember.findFirst({
      where: { user: { email: dto.email.toLowerCase() } },
      select: { workspaceId: true },
    });
    if (!member) throw new BadRequestException('Kullanıcı bulunamadı.');
    const balance = await this.credits.change(member.workspaceId, amount, 'grant', undefined, dto.note);
    return { workspaceId: member.workspaceId, balance };
  }
}
