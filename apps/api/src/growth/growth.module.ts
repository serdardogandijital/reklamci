import { Module } from '@nestjs/common';
import { GrowthController, GrowthPublicController } from './growth.controller';
import { GrowthService } from './growth.service';
import { GrowthListener } from './growth.listener';

@Module({
  controllers: [GrowthController, GrowthPublicController],
  providers: [GrowthService, GrowthListener],
  exports: [GrowthService],
})
export class GrowthModule {}
