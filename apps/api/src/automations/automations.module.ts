// automations.module.ts — Automation flow engine modülü

import { Module } from '@nestjs/common';
import { AutomationsController } from './automations.controller';
import { AutomationsService } from './automations.service';
import { AutomationFlowExecutor } from './automation-flow.executor';

@Module({
  controllers: [AutomationsController],
  providers: [AutomationsService, AutomationFlowExecutor],
  exports: [AutomationsService],
})
export class AutomationsModule {}
