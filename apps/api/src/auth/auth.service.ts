import { Injectable, Logger, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { SignupDto, LoginDto } from './dto';
import { MailService, mailLayout } from '../mail/mail.service';

@Injectable()
export class AuthService {
  private readonly log = new Logger('Auth');

  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private mail: MailService,
  ) {}

  async signup(dto: SignupDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Bu e-posta zaten kayıtlı');

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: { email: dto.email, passwordHash, name: dto.name },
    });

    // her kullanıcıya varsayılan workspace
    const workspace = await this.prisma.workspace.create({
      data: {
        name: dto.name ? `${dto.name} workspace` : 'Workspace',
        ownerId: user.id,
        members: { create: { userId: user.id, role: 'OWNER' } },
        subscription: { create: { plan: 'FREE', status: 'ACTIVE' } },
      },
    });

    this.sendWelcome(user.email, dto.name);
    return this.issueToken(user.id, user.email, workspace.id);
  }

  /** Beklenmez, hata fırlatmaz; e-posta anahtarı yoksa sessizce atlanır. */
  private sendWelcome(email: string, name?: string) {
    if (!this.mail.enabled) return;
    const web = (process.env.WEB_URL ?? 'http://localhost:3100').replace(/\/+$/, '');
    const html = mailLayout(
      `Hoş geldin${name ? `, ${name}` : ''}!`,
      [
        'reklamci.ai hesabın hazır. Başlaman için hesabına 20 hoş geldin kredisi tanımlandı.',
        'Instagram profil karnesi, Meta reklam analizi ve Trendyol ilan optimizasyonunu panelden hemen deneyebilirsin.',
      ],
      { label: 'Panele git', url: `${web}/dashboard` },
    );
    this.mail
      .send({ to: email, subject: 'reklamci.ai’ye hoş geldin', html })
      .catch((e: Error) => this.log.warn(`Hoş geldin e-postası gönderilemedi: ${e.message}`));
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user || !user.passwordHash) throw new UnauthorizedException('Geçersiz bilgiler');

    const ok = await bcrypt.compare(dto.password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Geçersiz bilgiler');

    const membership = await this.prisma.workspaceMember.findFirst({
      where: { userId: user.id },
    });

    return this.issueToken(user.id, user.email, membership?.workspaceId);
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, name: true, avatarUrl: true },
    });
    const memberships = await this.prisma.workspaceMember.findMany({
      where: { userId },
      include: { workspace: true },
    });
    return { user, workspaces: memberships.map((m) => m.workspace) };
  }

  private issueToken(userId: string, email: string, workspaceId?: string) {
    const payload = { sub: userId, email, workspaceId };
    return {
      accessToken: this.jwt.sign(payload),
      user: { id: userId, email },
      workspaceId,
    };
  }
}
