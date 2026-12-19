import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { MailService, mailLayout } from '../mail/mail.service';
import {
  RateLimiter,
  RESET_RATE_MAX,
  RESET_RATE_WINDOW_MS,
  createResetToken,
  hashResetToken,
  isResetTokenUsable,
  resetLink,
} from './password-reset';

export const FORGOT_RESPONSE = {
  ok: true,
  message: 'Bu e-postayla bir hesap varsa şifre sıfırlama bağlantısı gönderildi.',
};

@Injectable()
export class PasswordResetService {
  private readonly log = new Logger('PasswordReset');
  private readonly limiter = new RateLimiter(RESET_RATE_MAX, RESET_RATE_WINDOW_MS);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  private findUser(email: string) {
    return this.prisma.user.findFirst({
      where: { email: { equals: email.trim(), mode: 'insensitive' } },
      select: { id: true, email: true },
    });
  }

  private async issue(userId: string): Promise<string> {
    const { token, tokenHash, expiresAt } = createResetToken();
    await this.prisma.passwordResetToken.create({ data: { userId, tokenHash, expiresAt } });
    return resetLink(token);
  }

  /** Her durumda aynı yanıt döner; e-postanın kayıtlı olup olmadığı sızdırılmaz. */
  async forgot(email: string, ip: string) {
    if (!this.limiter.hit(`${email.trim().toLowerCase()}|${ip}`)) return FORGOT_RESPONSE;
    try {
      const user = await this.findUser(email);
      if (!user || !this.mail.enabled) return FORGOT_RESPONSE;
      const link = await this.issue(user.id);
      const html = mailLayout(
        'Şifreni sıfırla',
        [
          'reklamci.ai hesabın için şifre sıfırlama talebi aldık.',
          'Aşağıdaki bağlantı 1 saat geçerlidir. Bu talebi sen yapmadıysan bu e-postayı yok sayabilirsin.',
        ],
        { label: 'Yeni şifre belirle', url: link },
      );
      await this.mail.send({ to: user.email, subject: 'Şifre sıfırlama bağlantın', html });
    } catch (e) {
      this.log.warn(`Şifre sıfırlama e-postası hazırlanamadı: ${(e as Error).message}`);
    }
    return FORGOT_RESPONSE;
  }

  async reset(token: string, password: string) {
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashResetToken(token) },
    });
    if (!record || !isResetTokenUsable(record)) {
      throw new BadRequestException('Bağlantı geçersiz ya da süresi dolmuş. Yeni bağlantı iste.');
    }
    const now = new Date();
    const passwordHash = await bcrypt.hash(password, 10);
    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.passwordResetToken.updateMany({
        where: { id: record.id, usedAt: null },
        data: { usedAt: now },
      });
      if (!claimed.count) throw new BadRequestException('Bu bağlantı zaten kullanılmış.');
      await tx.user.update({ where: { id: record.userId }, data: { passwordHash } });
      await tx.passwordResetToken.updateMany({
        where: { userId: record.userId, usedAt: null },
        data: { usedAt: now },
      });
    });
    return { ok: true };
  }

  /** Yönetici: e-posta gönderilemiyorsa müşteriye elden iletilecek bağlantı. */
  async adminLink(email: string) {
    const user = await this.findUser(email);
    if (!user) throw new NotFoundException('Bu e-postayla kullanıcı yok.');
    const link = await this.issue(user.id);
    return { email: user.email, link, expiresInMinutes: 60 };
  }
}
