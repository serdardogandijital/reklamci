import { Provider, Inject } from '@nestjs/common';
import { Queue } from 'bullmq';

// BullMQ Queue'yu NestJS DI'a entegre etmek için token bazlı provider
export const BROADCASTS_QUEUE = 'BROADCASTS_QUEUE';

export const InjectQueue = (name: string) => Inject(`${name}_QUEUE`);

export function createQueueProvider(name: string): Provider {
  return {
    provide: `${name}_QUEUE`,
    useFactory: () => {
      const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6381';
      // URL'den host/port ayrıştır
      let host = 'localhost';
      let port = 6381;

      try {
        const url = new URL(redisUrl);
        host = url.hostname;
        port = parseInt(url.port, 10) || 6379;
      } catch {
        // varsayılan değerleri kullan
      }

      return new Queue(name, {
        connection: { host, port },
      });
    },
  };
}
