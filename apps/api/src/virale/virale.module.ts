import { Module } from '@nestjs/common';
import { ViraleController } from './virale.controller';
import { ViraleService } from './virale.service';
import { InstagramModule } from '../instagram/instagram.module';

// PrismaModule @Global olduğu için import'a gerek yok.
// InstagramModule → gerçek Graph API (Business Discovery, media) için.
@Module({
  imports: [InstagramModule],
  controllers: [ViraleController],
  providers: [ViraleService],
})
export class ViraleModule {}
