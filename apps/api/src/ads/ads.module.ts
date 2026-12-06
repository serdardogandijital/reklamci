import { Global, Module } from '@nestjs/common';
import { AdsController } from './ads.controller';
import { AdsService } from './ads.service';

/** Meta Ads: hesap bağlama, raporlama, AI analiz, kampanya durum/bütçe düzenleme */
@Global()
@Module({
  controllers: [AdsController],
  providers: [AdsService],
  exports: [AdsService],
})
export class AdsModule {}
