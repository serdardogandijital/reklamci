import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { GrowthTool } from '@reklamci/db';
import { PrismaService } from '../prisma/prisma.service';
import { OlusturDto, GuncelleDto, ReferralOlusturDto, GrowthToolType } from './dto/growth.dto';

@Injectable()
export class GrowthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  // ─── Workspace doğrulaması ───────────────────────────────────
  private async dogrulaHesap(accountId: string, workspaceId: string): Promise<void> {
    const hesap = await this.prisma.instagramAccount.findUnique({
      where: { id: accountId },
      select: { workspaceId: true },
    });
    if (!hesap) throw new NotFoundException('Instagram hesabı bulunamadı');
    if (hesap.workspaceId !== workspaceId)
      throw new ForbiddenException('Bu hesaba erişim yetkiniz yok');
  }

  // ─── CRUD: Listele ───────────────────────────────────────────
  async listele(
    accountId: string,
    workspaceId: string,
    type?: GrowthToolType,
  ): Promise<GrowthTool[]> {
    await this.dogrulaHesap(accountId, workspaceId);

    return this.prisma.growthTool.findMany({
      where: {
        accountId,
        ...(type ? { type } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ─── CRUD: Oluştur ───────────────────────────────────────────
  async olustur(accountId: string, workspaceId: string, dto: OlusturDto): Promise<GrowthTool> {
    await this.dogrulaHesap(accountId, workspaceId);

    // Type geçerliliği kontrol et
    const gecerliTipler: GrowthToolType[] = [
      'GAMIFICATION',
      'AUTO_REPLY_COMMENT',
      'WELCOME_BUTTONS',
      'REFERRAL_LINK',
    ];
    if (!gecerliTipler.includes(dto.type)) {
      throw new BadRequestException(`Geçersiz tip: ${dto.type}`);
    }

    return this.prisma.growthTool.create({
      data: {
        accountId,
        name: dto.name,
        type: dto.type,
        enabled: dto.enabled ?? false,
        config: dto.config ?? {},
        stats: {},
      },
    });
  }

  // ─── CRUD: Güncelle ─────────────────────────────────────────
  async guncelle(
    id: string,
    accountId: string,
    workspaceId: string,
    dto: GuncelleDto,
  ): Promise<GrowthTool> {
    await this.dogrulaHesap(accountId, workspaceId);

    const arac = await this.prisma.growthTool.findFirst({
      where: { id, accountId },
    });
    if (!arac) throw new NotFoundException('Growth aracı bulunamadı');

    return this.prisma.growthTool.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.enabled !== undefined ? { enabled: dto.enabled } : {}),
        ...(dto.config !== undefined ? { config: dto.config } : {}),
        ...(dto.stats !== undefined ? { stats: dto.stats } : {}),
      },
    });
  }

  // ─── CRUD: Sil ───────────────────────────────────────────────
  async sil(id: string, accountId: string, workspaceId: string): Promise<{ basarili: boolean; mesaj: string }> {
    await this.dogrulaHesap(accountId, workspaceId);

    const arac = await this.prisma.growthTool.findFirst({
      where: { id, accountId },
    });
    if (!arac) throw new NotFoundException('Growth aracı bulunamadı');

    await this.prisma.growthTool.delete({ where: { id } });
    return { basarili: true, mesaj: 'Growth aracı silindi' };
  }

  // ─── REFERRAL: Benzersiz kod üret ───────────────────────────
  async referralOlustur(workspaceId: string, dto: ReferralOlusturDto): Promise<GrowthTool> {
    await this.dogrulaHesap(dto.accountId, workspaceId);

    const kod = this.benzersizKodUret();

    return this.prisma.growthTool.create({
      data: {
        accountId: dto.accountId,
        name: dto.name,
        type: 'REFERRAL_LINK',
        enabled: true,
        config: { code: kod },
        stats: { clicks: 0 },
      },
    });
  }

  // ─── REFERRAL: Tıklama takibi (public endpoint) ─────────────
  async referralTikla(kod: string): Promise<{ kod: string; clicks: number }> {
    // Kodu config içinde ara
    const araclar = await this.prisma.growthTool.findMany({
      where: { type: 'REFERRAL_LINK' },
    });

    const arac = araclar.find(
      (a) => (a.config as Record<string, unknown>)?.code === kod,
    );

    if (!arac) throw new NotFoundException('Referral kodu bulunamadı');

    const mevcutStats = (arac.stats as Record<string, unknown>) ?? {};
    const yeniTiklamalar = (typeof mevcutStats.clicks === 'number' ? mevcutStats.clicks : 0) + 1;

    await this.prisma.growthTool.update({
      where: { id: arac.id },
      data: { stats: { ...mevcutStats, clicks: yeniTiklamalar } },
    });

    return { kod, clicks: yeniTiklamalar };
  }

  // ─── AUTO_REPLY_COMMENT: Instagram yorumunu işle ─────────────
  async yorumuIsle(veri: {
    accountId: string;
    commentId: string;
    text: string;
  }): Promise<void> {
    try {
      // Hesap için etkin AUTO_REPLY_COMMENT aracı var mı?
      const arac = await this.prisma.growthTool.findFirst({
        where: {
          accountId: veri.accountId,
          type: 'AUTO_REPLY_COMMENT',
          enabled: true,
        },
      });

      if (!arac) return; // Araç yoksa işlem yapma

      const konfig = arac.config as Record<string, unknown>;

      // Keyword filtresi varsa kontrol et
      if (konfig.triggerKeywords && Array.isArray(konfig.triggerKeywords)) {
        const eslesme = (konfig.triggerKeywords as string[]).some((kw) =>
          veri.text.toLowerCase().includes(kw.toLowerCase()),
        );
        if (!eslesme) return;
      }

      // automation.comment.reply event'i yay
      this.eventEmitter.emit('automation.comment.reply', {
        accountId: veri.accountId,
        commentId: veri.commentId,
        privateText: konfig.privateText,
        publicText: konfig.publicText,
      });
    } catch (hata) {
      console.error('[GrowthService] yorumuIsle hatası:', hata);
    }
  }

  // ─── Benzersiz referral kodu üret ───────────────────────────
  private benzersizKodUret(): string {
    const karakterler = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let kod = '';
    for (let i = 0; i < 8; i++) {
      kod += karakterler.charAt(Math.floor(Math.random() * karakterler.length));
    }
    return kod;
  }
}
