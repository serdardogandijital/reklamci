import { Module } from '@nestjs/common';
import { ProspectController } from './prospect.controller';
import { ProspectService } from './prospect.service';

/** Keşif: işletme/lead bulucu + rakip istihbaratı + hedef kitle önerisi */
@Module({
  controllers: [ProspectController],
  providers: [ProspectService],
})
export class ProspectModule {}
