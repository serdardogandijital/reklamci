import { Module } from '@nestjs/common';
import { ShopierController } from './shopier.controller';
import { ShopierService } from './shopier.service';

@Module({
  controllers: [ShopierController],
  providers: [ShopierService],
})
export class PaymentsModule {}
