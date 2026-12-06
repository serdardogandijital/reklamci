import { Injectable, Logger } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Meta Platform Şartları 3(d)(i): kullanıcı uygulamayı kaldırır / veri silme ister →
 * o kullanıcının bağladığı hesaplar ve türev verileri silinir.
 */
@Injectable()
export class MetaComplianceService {
  private readonly logger = new Logger(MetaComplianceService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** kind=DEAUTHORIZE: hesapları bağlantısız işaretler; DELETION: tüm veriyi siler. */
  async handle(fbUserId: string, kind: 'DELETION' | 'DEAUTHORIZE'): Promise<{ code: string }> {
    const code = randomBytes(12).toString('hex');
    const accounts = await this.prisma.instagramAccount.findMany({
      where: { fbUserId },
      select: { id: true },
    });
    const ids = accounts.map((a) => a.id);

    if (kind === 'DELETION' && ids.length) {
      // İlişkili tablolar şemada onDelete: Cascade — hesap silinince kişi/konuşma/mesaj/otomasyon gider
      await this.prisma.instagramAccount.deleteMany({ where: { id: { in: ids } } });
    } else if (ids.length) {
      await this.prisma.instagramAccount.updateMany({
        where: { id: { in: ids } },
        data: { status: 'DISCONNECTED', accessToken: '' },
      });
    }

    await this.prisma.dataDeletionRequest.create({
      data: {
        code,
        fbUserId,
        kind,
        status: 'COMPLETED',
        deleted: ids.length,
        completedAt: new Date(),
      },
    });
    this.logger.log(`Meta ${kind}: ${ids.length} hesap işlendi (kod ${code})`);
    return { code };
  }

  async status(code: string) {
    const r = await this.prisma.dataDeletionRequest.findUnique({
      where: { code },
      select: { status: true, kind: true, createdAt: true, completedAt: true },
    });
    return r ?? { status: 'NOT_FOUND' };
  }
}
