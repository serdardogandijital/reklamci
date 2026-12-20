import { Module } from '@nestjs/common';
import { AdRadarController } from './ad-radar.controller';
import { AdRadarService } from './ad-radar.service';

/** Reklam Radarı: rakip markaların Meta reklamlarını çek, AI ile çöz (hook/teklif/açı), kazananları bul */
@Module({
  controllers: [AdRadarController],
  providers: [AdRadarService],
})
export class AdRadarModule {}
