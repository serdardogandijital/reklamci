import { Module } from '@nestjs/common';
import { AdRadarController } from './ad-radar.controller';
import { AdRadarFollowersController } from './ad-radar-followers.controller';
import { AdRadarService } from './ad-radar.service';
import { AdRadarFollowersService } from './ad-radar-followers.service';

/** Reklam Radarı: rakip markaların Meta reklamlarını çek, AI ile çöz (hook/teklif/açı), kazananları bul; rakip takipçilerini çıkar */
@Module({
  controllers: [AdRadarController, AdRadarFollowersController],
  providers: [AdRadarService, AdRadarFollowersService],
})
export class AdRadarModule {}
