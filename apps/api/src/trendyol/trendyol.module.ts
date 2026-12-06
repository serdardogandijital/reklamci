import { Module } from '@nestjs/common';
import { TrendyolController } from './trendyol.controller';
import { TrendyolService } from './trendyol.service';

/** Trendyol: mağaza bağlama, ilan kalite puanı, tek tıkla iyileştirme, etki raporu */
@Module({
  controllers: [TrendyolController],
  providers: [TrendyolService],
})
export class TrendyolModule {}
