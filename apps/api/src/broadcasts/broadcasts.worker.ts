import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Worker, Job } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { BroadcastStatus, DeliveryStatus } from '@reklamci/db';

interface BroadcastJobData {
  broadcastId: string;
  accountId: string;
  message: { text?: string; attachments?: any[]; buttons?: any[] };
  contacts: Array<{ contactId: string; igScopedId: string }>;
}

@Injectable()
export class BroadcastsWorker implements OnModuleInit, OnModuleDestroy {
  private worker!: Worker;

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  onModuleInit() {
    const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6381';
    let host = 'localhost';
    let port = 6381;

    try {
      const url = new URL(redisUrl);
      host = url.hostname;
      port = parseInt(url.port, 10) || 6379;
    } catch {
      // varsayılan değerleri kullan
    }

    this.worker = new Worker<BroadcastJobData>(
      'broadcasts',
      async (job: Job<BroadcastJobData>) => this.process(job),
      { connection: { host, port }, concurrency: 5 },
    );

    this.worker.on('failed', (job, err) => {
      console.error(`[BroadcastsWorker] İş başarısız: ${job?.id}`, err.message);
    });
  }

  async onModuleDestroy() {
    await this.worker?.close();
  }

  private async process(job: Job<BroadcastJobData>) {
    const { broadcastId, accountId, message, contacts } = job.data;

    let sentCount = 0;
    let failedCount = 0;

    for (const { contactId, igScopedId } of contacts) {
      try {
        // Instagram gönderimi için event yay
        this.eventEmitter.emit('ai.reply.ready', {
          accountId,
          recipientIgsid: igScopedId,
          text: message.text ?? '',
          source: 'broadcast',
        });

        // Alıcı durumunu SENT güncelle
        await this.prisma.broadcastRecipient.updateMany({
          where: { broadcastId, contactId },
          data: {
            status: DeliveryStatus.SENT,
            sentAt: new Date(),
          },
        });

        sentCount++;
      } catch (err: any) {
        console.error(`[BroadcastsWorker] Alıcı ${igScopedId} gönderilemedi:`, err.message);

        await this.prisma.broadcastRecipient.updateMany({
          where: { broadcastId, contactId },
          data: {
            status: DeliveryStatus.FAILED,
            error: err.message ?? 'Bilinmeyen hata',
          },
        });

        failedCount++;
      }
    }

    // Yayın istatistiklerini ve durumunu güncelle
    await this.prisma.broadcast.update({
      where: { id: broadcastId },
      data: {
        status: failedCount === contacts.length
          ? BroadcastStatus.FAILED
          : BroadcastStatus.SENT,
        sentCount,
        failedCount,
        sentAt: new Date(),
      },
    });
  }
}
