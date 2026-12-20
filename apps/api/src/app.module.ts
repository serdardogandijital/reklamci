import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { WorkspaceModule } from './workspace/workspace.module';
import { InstagramModule } from './instagram/instagram.module';
import { AiAgentModule } from './ai-agent/ai-agent.module';
import { AutomationsModule } from './automations/automations.module';
import { BroadcastsModule } from './broadcasts/broadcasts.module';
import { ContactsModule } from './contacts/contacts.module';
import { InboxModule } from './inbox/inbox.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { GrowthModule } from './growth/growth.module';
import { ViraleModule } from './virale/virale.module';
import { ProspectModule } from './prospect/prospect.module';
import { CreditsModule } from './credits/credits.module';
import { PaymentsModule } from './payments/payments.module';
import { TrendyolModule } from './trendyol/trendyol.module';
import { AdsModule } from './ads/ads.module';
import { IgReportModule } from './ig-report/ig-report.module';
import { CommentsModule } from './comments/comments.module';
import { MetaModule } from './meta/meta.module';
import { MailModule } from './mail/mail.module';
import { AdRadarModule } from './ad-radar/ad-radar.module';
import { HealthController } from './health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    EventEmitterModule.forRoot(),
    PrismaModule,
    MailModule,
    AuthModule,
    WorkspaceModule,
    InstagramModule,
    AiAgentModule,
    AutomationsModule,
    BroadcastsModule,
    ContactsModule,
    InboxModule,
    AnalyticsModule,
    GrowthModule,
    ViraleModule,
    ProspectModule,
    MetaModule,
    CreditsModule,
    PaymentsModule,
    TrendyolModule,
    AdsModule,
    IgReportModule,
    CommentsModule,
    AdRadarModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
