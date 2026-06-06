import { Module } from '@nestjs/common';
import { AiAgentController } from './ai-agent.controller';
import { AiAgentService } from './ai-agent.service';

// PrismaModule @Global olduğu için import'a gerek yok.
// EventEmitterModule app.module'de forRoot ile kurulu.
@Module({
  controllers: [AiAgentController],
  providers: [AiAgentService],
  exports: [AiAgentService],
})
export class AiAgentModule {}
