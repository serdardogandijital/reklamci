// automation-flow.executor.ts — Flow node'larını işler, delay için BullMQ Queue kullanır

import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Queue, Worker, Job } from 'bullmq';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { FlowNode, AutomationFlow } from './dto/automation.dto';

export interface ExecutionContext {
  automationId: string;
  accountId: string;
  recipientIgsid: string;
  conversationId?: string;
  contactIgId: string;
}

export interface ExecutionResult {
  messages: string[];   // anında gönderilecek metinler
  delayed: boolean;     // delay node varsa true
  stopped: boolean;     // akış erken durdu mu
}

interface ContinueFlowJobData {
  nodes: FlowNode[];
  ctx: ExecutionContext;
}

@Injectable()
export class AutomationFlowExecutor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AutomationFlowExecutor.name);
  private queue!: Queue;
  private worker!: Worker;

  constructor(private readonly eventEmitter: EventEmitter2) {}

  onModuleInit() {
    const connection = {
      host: process.env.REDIS_HOST ?? 'localhost',
      port: parseInt(process.env.REDIS_PORT ?? '6381', 10),
    };

    this.queue = new Queue<ContinueFlowJobData>('automation-flow', { connection });

    this.worker = new Worker<ContinueFlowJobData>(
      'automation-flow',
      async (job: Job<ContinueFlowJobData>) => {
        const { nodes, ctx } = job.data;
        this.logger.debug(
          `[${ctx.automationId}] BullMQ iş işleniyor, ${nodes.length} node kaldı`,
        );

        for (const node of nodes) {
          if (node.type === 'message' && node.text) {
            this.eventEmitter.emit('ai.reply.ready', {
              accountId: ctx.accountId,
              recipientIgsid: ctx.recipientIgsid,
              conversationId: ctx.conversationId,
              text: node.text,
              source: 'automation',
            });
          }
        }
      },
      { connection },
    );

    this.worker.on('failed', (job, err) => {
      this.logger.error(`Automation flow job başarısız [${job?.id}]: ${err}`);
    });
  }

  async onModuleDestroy() {
    try {
      await this.worker?.close();
      await this.queue?.close();
    } catch (err) {
      this.logger.warn(`BullMQ kapatma hatası: ${err}`);
    }
  }

  // Gerçek çalıştırma
  async execute(
    flow: AutomationFlow,
    ctx: ExecutionContext,
  ): Promise<ExecutionResult> {
    const result: ExecutionResult = { messages: [], delayed: false, stopped: false };

    try {
      await this.processNodes(flow.nodes ?? [], ctx, result);
    } catch (err) {
      this.logger.error(`Flow çalıştırma hatası [${ctx.automationId}]: ${err}`);
      result.stopped = true;
    }

    return result;
  }

  // Kuru çalıştırma — gönderim yapmaz
  async dryRun(
    flow: AutomationFlow,
    _sampleInput: Record<string, unknown>,
  ): Promise<string[]> {
    const messages: string[] = [];

    for (const node of flow.nodes ?? []) {
      if (node.type === 'message' && node.text) {
        messages.push(node.text);
      } else if (node.type === 'buttons' && node.text) {
        const labels = (node.buttons ?? []).map((b) => b.title).join(', ');
        messages.push(`${node.text} [${labels}]`);
      } else if (node.type === 'delay') {
        messages.push(`[${node.seconds ?? 0} saniye bekleme]`);
      } else if (node.type === 'condition') {
        messages.push('[Koşul: iskelet]');
      } else if (node.type === 'action') {
        messages.push('[Aksiyon: iskelet]');
      }
    }

    return messages;
  }

  private async processNodes(
    nodes: FlowNode[],
    ctx: ExecutionContext,
    result: ExecutionResult,
  ): Promise<void> {
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (result.stopped) break;

      switch (node.type) {
        case 'message': {
          if (node.text) {
            result.messages.push(node.text);
            this.logger.debug(
              `[${ctx.automationId}] message → "${node.text.substring(0, 50)}"`,
            );
          }
          break;
        }

        case 'buttons': {
          if (node.text) result.messages.push(node.text);
          break;
        }

        case 'delay': {
          const delayMs = (node.seconds ?? 0) * 1000;
          if (delayMs > 0) {
            const remainingNodes = nodes.slice(i + 1);
            await this.queue.add(
              'continue-flow',
              { nodes: remainingNodes, ctx },
              { delay: delayMs },
            );
            this.logger.debug(
              `[${ctx.automationId}] delay → ${node.seconds}s kuyruğa alındı`,
            );
            result.delayed = true;
            result.stopped = true; // kalan node'lar BullMQ'da devam eder
          }
          break;
        }

        case 'condition':
          this.logger.debug(`[${ctx.automationId}] condition node (iskelet)`);
          break;

        case 'action':
          this.logger.debug(`[${ctx.automationId}] action node (iskelet)`);
          break;

        default:
          this.logger.warn(`[${ctx.automationId}] Bilinmeyen node: ${(node as any).type}`);
      }
    }
  }
}
