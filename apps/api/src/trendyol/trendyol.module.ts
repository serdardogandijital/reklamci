import { Module } from '@nestjs/common';
import { TrendyolController } from './trendyol.controller';
import { TrendyolExtraController } from './trendyol-extra.controller';
import { TrendyolService } from './trendyol.service';
import { TrendyolAttributesService } from './trendyol.attributes.service';
import { TrendyolInsightsService } from './trendyol.insights.service';
import { TrendyolQnaService } from './trendyol.qna.service';

/** Trendyol: mağaza bağlama, ilan kalite puanı, iyileştirme, eksik özellik, soru-cevap, uyarılar, etki raporu */
@Module({
  controllers: [TrendyolController, TrendyolExtraController],
  providers: [TrendyolService, TrendyolAttributesService, TrendyolInsightsService, TrendyolQnaService],
})
export class TrendyolModule {}
