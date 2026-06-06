import { Module } from '@nestjs/common';
import { BroadcastsController } from './broadcasts.controller';
import { BroadcastsService } from './broadcasts.service';
import { BroadcastsWorker } from './broadcasts.worker';
import { createQueueProvider } from './broadcasts-queue.provider';

@Module({
  controllers: [BroadcastsController],
  providers: [
    BroadcastsService,
    BroadcastsWorker,
    createQueueProvider('broadcasts'),
  ],
  exports: [BroadcastsService],
})
export class BroadcastsModule {}
