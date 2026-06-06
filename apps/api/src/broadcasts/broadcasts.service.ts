import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Queue } from 'bullmq';
import { InjectQueue } from './broadcasts-queue.provider';
import { PrismaService } from '../prisma/prisma.service';
import { BroadcastStatus, DeliveryStatus } from '@reklamci/db';
import { CreateBroadcastDto } from './dto/create-broadcast.dto';
import { UpdateBroadcastDto } from './dto/update-broadcast.dto';

@Injectable()
export class BroadcastsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
    @InjectQueue('broadcasts') private readonly broadcastQueue: Queue,
  ) {}

  private async validateAccount(accountId: string, workspaceId: string): Promise<any> {
    const account = await this.prisma.instagramAccount.findFirst({
      where: { id: accountId, workspaceId },
    });
    if (!account) {
      throw new ForbiddenException('Bu hesaba erişim yetkiniz yok.');
    }
    return account;
  }

  private async validateBroadcast(broadcastId: string, workspaceId: string): Promise<any> {
    const broadcast = await this.prisma.broadcast.findUnique({
      where: { id: broadcastId },
    });
    if (!broadcast) {
      throw new NotFoundException('Yayın bulunamadı.');
    }
    await this.validateAccount(broadcast.accountId, workspaceId);
    return broadcast;
  }

  // GET /api/broadcasts?accountId=
  async listBroadcasts(accountId: string, workspaceId: string): Promise<any[]> {
    await this.validateAccount(accountId, workspaceId);

    const broadcasts = await this.prisma.broadcast.findMany({
      where: { accountId },
      orderBy: { createdAt: 'desc' },
    });

    return broadcasts;
  }

  // POST /api/broadcasts
  async createBroadcast(dto: CreateBroadcastDto, workspaceId: string): Promise<any> {
    await this.validateAccount(dto.accountId, workspaceId);

    const broadcast = await this.prisma.broadcast.create({
      data: {
        accountId: dto.accountId,
        name: dto.name,
        message: dto.message,
        segment: dto.segment ?? {},
        scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : undefined,
        status: BroadcastStatus.DRAFT,
      },
    });

    return broadcast;
  }

  // PATCH /api/broadcasts/:id
  async updateBroadcast(
    broadcastId: string,
    dto: UpdateBroadcastDto,
    workspaceId: string,
  ): Promise<any> {
    const broadcast = await this.validateBroadcast(broadcastId, workspaceId);

    if (broadcast.status === BroadcastStatus.SENDING) {
      throw new BadRequestException('Gönderim devam eden yayın güncellenemez.');
    }

    const updated = await this.prisma.broadcast.update({
      where: { id: broadcastId },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.message !== undefined && { message: dto.message }),
        ...(dto.segment !== undefined && { segment: dto.segment }),
        ...(dto.scheduledAt !== undefined && {
          scheduledAt: new Date(dto.scheduledAt),
        }),
      },
    });

    return updated;
  }

  // GET /api/broadcasts/:id → istatistik dahil
  async getBroadcast(broadcastId: string, workspaceId: string): Promise<any> {
    const broadcast = await this.validateBroadcast(broadcastId, workspaceId);

    // Alıcı istatistikleri
    const [sent, delivered, read, failed] = await this.prisma.$transaction([
      this.prisma.broadcastRecipient.count({
        where: { broadcastId, status: DeliveryStatus.SENT },
      }),
      this.prisma.broadcastRecipient.count({
        where: { broadcastId, status: DeliveryStatus.DELIVERED },
      }),
      this.prisma.broadcastRecipient.count({
        where: { broadcastId, status: DeliveryStatus.READ },
      }),
      this.prisma.broadcastRecipient.count({
        where: { broadcastId, status: DeliveryStatus.FAILED },
      }),
    ]);

    return {
      ...broadcast,
      stats: { sent, delivered, read, failed },
    };
  }

  // POST /api/broadcasts/:id/send
  async sendBroadcast(broadcastId: string, workspaceId: string): Promise<any> {
    const broadcast = await this.validateBroadcast(broadcastId, workspaceId);

    if (broadcast.status === BroadcastStatus.SENDING) {
      throw new BadRequestException('Yayın zaten gönderiliyor.');
    }
    if (broadcast.status === BroadcastStatus.SENT) {
      throw new BadRequestException('Yayın zaten gönderildi.');
    }

    // Segmente uyan contact'ları bul
    const segment = (broadcast.segment as any) ?? {};
    const where: any = { accountId: broadcast.accountId };

    if (segment.tags && Array.isArray(segment.tags) && segment.tags.length > 0) {
      where.tags = { some: { tag: { in: segment.tags } } };
    }

    const contacts = await this.prisma.contact.findMany({
      where,
      select: { id: true, igScopedId: true },
    });

    if (contacts.length === 0) {
      throw new BadRequestException('Segmente uyan alıcı bulunamadı.');
    }

    // BroadcastRecipient kayıtlarını oluştur (mevcut olanları atla)
    await this.prisma.broadcastRecipient.createMany({
      data: contacts.map((c) => ({
        broadcastId,
        contactId: c.id,
        status: DeliveryStatus.PENDING,
      })),
      skipDuplicates: true,
    });

    // Broadcast durumunu SENDING yap
    await this.prisma.broadcast.update({
      where: { id: broadcastId },
      data: { status: BroadcastStatus.SENDING },
    });

    // BullMQ kuyruğuna gönderme işini ekle
    await this.broadcastQueue.add(
      'send-broadcast',
      {
        broadcastId,
        accountId: broadcast.accountId,
        message: broadcast.message,
        contacts: contacts.map((c) => ({
          contactId: c.id,
          igScopedId: c.igScopedId,
        })),
      },
      { removeOnComplete: true, removeOnFail: 100 },
    );

    return {
      message: 'Yayın kuyruğa alındı.',
      recipientCount: contacts.length,
    };
  }
}
