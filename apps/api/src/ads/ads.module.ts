import { Global, Module } from '@nestjs/common';
import { AdsController } from './ads.controller';
import { AdsService } from './ads.service';
import { AdDraftsController } from './ads.drafts.controller';
import { AdDraftsService } from './ads.drafts.service';
import { AdsWeeklyService } from './ads.weekly.service';

/** Meta Ads: hesap bağlama, raporlama, AI analiz, kampanya/reklam seti düzenleme, AI taslak → yayın, haftalık rapor */
@Global()
@Module({
  controllers: [AdsController, AdDraftsController],
  providers: [AdsService, AdDraftsService, AdsWeeklyService],
  exports: [AdsService],
})
export class AdsModule {}
