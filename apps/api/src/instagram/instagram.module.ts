import { Module } from '@nestjs/common';
import { InstagramService } from './instagram.service';
import { InstagramController } from './instagram.controller';
import { IntegrationBridge } from './integration.bridge';
import { SendGuard } from './send-guard.service';
import { SerdarHubController } from './serdarhub.controller';

/**
 * InstagramModule — Meta Graph API entegrasyonu.
 *
 * PrismaService @Global olduğu için ayrıca import gerekmez.
 * EventEmitter2 global olarak EventEmitterModule.forRoot() ile kayıtlı.
 *
 * InstagramService export edilir; AiAgent, Automations, Inbox gibi modüller
 * `imports: [InstagramModule]` ile bu servisi tüketebilir.
 */
@Module({
  controllers: [InstagramController, SerdarHubController],
  providers: [InstagramService, IntegrationBridge, SendGuard],
  exports: [InstagramService, SendGuard],
})
export class InstagramModule {}
