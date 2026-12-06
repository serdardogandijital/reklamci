import { Module } from '@nestjs/common';
import { IgReportController } from './ig-report.controller';
import { IgReportService } from './ig-report.service';

/** Instagram Karnesi: hesabın kendi istatistikleri (instagram_manage_insights) + AI yorum */
@Module({
  controllers: [IgReportController],
  providers: [IgReportService],
})
export class IgReportModule {}
