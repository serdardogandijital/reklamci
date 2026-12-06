import { Module } from '@nestjs/common';
import { MetaComplianceController } from './meta-compliance.controller';
import { MetaComplianceService } from './meta-compliance.service';

@Module({
  controllers: [MetaComplianceController],
  providers: [MetaComplianceService],
})
export class MetaModule {}
