import { Module } from '@nestjs/common';
import { ViraleController } from './virale.controller';
import { ViraleService } from './virale.service';

// PrismaModule @Global olduğu için import'a gerek yok.
@Module({
  controllers: [ViraleController],
  providers: [ViraleService],
})
export class ViraleModule {}
