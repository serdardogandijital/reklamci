// automations.service.ts — CRUD, event dinleme, flow çalıştırma

import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { EventEmitter2 } from '@nestjs/event-emitter';
import Anthropic from '@anthropic-ai/sdk';

import { PrismaService } from '../prisma/prisma.service';
import {
  CreateAutomationDto,
  UpdateAutomationDto,
  TriggerConfig,
  AutomationFlow,
} from './dto/automation.dto';
import { AutomationFlowExecutor } from './automation-flow.executor';

// Instagram event tipleri
interface IgMessageReceivedEvent {
  accountId: string;
  contactIgsid: string;
  conversationId: string;
  text: string;
}

interface IgCommentReceivedEvent {
  accountId: string;
  postId: string;
  commentId: string;
  fromUsername: string;
  text: string;
}

@Injectable()
export class AutomationsService {
  private readonly logger = new Logger(AutomationsService.name);
  private readonly anthropic: Anthropic | null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
    private readonly flowExecutor: AutomationFlowExecutor,
  ) {
    // Claude bağlantısı — key yoksa mock mod
    this.anthropic = process.env.ANTHROPIC_API_KEY
      ? new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
      : null;
  }

  // ─── Workspace doğrulama ──────────────────────────────────────

  private async assertAccountBelongsToWorkspace(
    accountId: string,
    workspaceId: string,
  ): Promise<void> {
    const account = await this.prisma.instagramAccount.findFirst({
      where: { id: accountId, workspaceId },
    });
    if (!account) {
      throw new ForbiddenException('Bu hesaba erişim yetkiniz yok.');
    }
  }

  // ─── CRUD ──────────────────────────────────────────────────────

  async findAll(accountId: string, workspaceId: string): Promise<any[]> {
    await this.assertAccountBelongsToWorkspace(accountId, workspaceId);
    return this.prisma.automation.findMany({
      where: { accountId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, workspaceId: string): Promise<any> {
    const automation = await this.prisma.automation.findUnique({
      where: { id },
      include: { account: { select: { workspaceId: true } } },
    });
    if (!automation) throw new NotFoundException('Automation bulunamadı.');
    if (automation.account.workspaceId !== workspaceId) {
      throw new ForbiddenException('Bu automation\'a erişim yetkiniz yok.');
    }
    return automation;
  }

  async create(
    accountId: string,
    workspaceId: string,
    dto: CreateAutomationDto,
  ): Promise<any> {
    await this.assertAccountBelongsToWorkspace(accountId, workspaceId);
    return this.prisma.automation.create({
      data: {
        accountId,
        name: dto.name,
        type: dto.type ?? 'FLOW',
        enabled: dto.enabled ?? false,
        triggerType: dto.triggerType,
        triggerConfig: (dto.triggerConfig ?? {}) as any,
        flow: dto.flow ? (dto.flow as any) : undefined,
      },
    });
  }

  async update(
    id: string,
    workspaceId: string,
    dto: UpdateAutomationDto,
  ): Promise<any> {
    await this.findOne(id, workspaceId); // erişim kontrolü
    return this.prisma.automation.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.type !== undefined && { type: dto.type }),
        ...(dto.enabled !== undefined && { enabled: dto.enabled }),
        ...(dto.triggerType !== undefined && { triggerType: dto.triggerType }),
        ...(dto.triggerConfig !== undefined && { triggerConfig: dto.triggerConfig as any }),
        ...(dto.flow !== undefined && { flow: dto.flow as any }),
      },
    });
  }

  async remove(id: string, workspaceId: string) {
    await this.findOne(id, workspaceId); // erişim kontrolü
    await this.prisma.automation.delete({ where: { id } });
    return { message: 'Automation silindi.' };
  }

  // ─── Keyword eşleştirme ────────────────────────────────────────

  private matchesKeywords(
    text: string,
    config: TriggerConfig,
  ): boolean {
    const keywords = config.keywords ?? [];
    if (keywords.length === 0) return true; // keyword yoksa her zaman eşleşir

    const lowerText = text.toLowerCase();
    const mode = config.matchMode ?? 'contains';

    return keywords.some((kw) => {
      const lowerKw = kw.toLowerCase();
      return mode === 'exact'
        ? lowerText === lowerKw
        : lowerText.includes(lowerKw);
    });
  }

  // ─── Event dinleyiciler ────────────────────────────────────────

  @OnEvent('ig.message.received')
  async handleMessageReceived(event: IgMessageReceivedEvent): Promise<void> {
    const { accountId, contactIgsid, conversationId, text } = event;

    try {
      // Bu account için aktif DM_KEYWORD / WELCOME / DEFAULT_REPLY automation'ları
      const automations = await this.prisma.automation.findMany({
        where: {
          accountId,
          enabled: true,
          triggerType: { in: ['DM_KEYWORD', 'WELCOME', 'DEFAULT_REPLY'] },
        },
        orderBy: { createdAt: 'asc' },
      });

      // Öncelik sırası: DM_KEYWORD → WELCOME → DEFAULT_REPLY
      let matched = automations.find(
        (a) =>
          a.triggerType === 'DM_KEYWORD' &&
          this.matchesKeywords(text, a.triggerConfig as TriggerConfig),
      );

      if (!matched) {
        matched = automations.find((a) => a.triggerType === 'WELCOME');
      }

      if (!matched) {
        matched = automations.find((a) => a.triggerType === 'DEFAULT_REPLY');
      }

      if (!matched) {
        this.logger.debug(`[${accountId}] Eşleşen automation yok → AI devralabilir`);
        return;
      }

      this.logger.log(
        `[${accountId}] Automation eşleşti: "${matched.name}" (${matched.triggerType})`,
      );

      // Automation öncelikli — AI agent'ı engelle
      this.eventEmitter.emit('automation.handled', { conversationId });

      // Flow çalıştır
      const flow = (matched.flow ?? { nodes: [] }) as unknown as AutomationFlow;
      const execResult = await this.flowExecutor.execute(flow, {
        automationId: matched.id,
        accountId,
        recipientIgsid: contactIgsid,
        conversationId,
        contactIgId: contactIgsid,
      });

      // Her mesaj için event yay (instagram tarafı gönderir)
      for (const msgText of execResult.messages) {
        this.eventEmitter.emit('ai.reply.ready', {
          accountId,
          recipientIgsid: contactIgsid,
          conversationId,
          text: msgText,
          source: 'automation',
        });
      }

      // AutomationRun kaydet + usersCount artır
      await this.recordRun(matched.id, contactIgsid);
    } catch (err) {
      this.logger.error(`ig.message.received işleme hatası: ${err}`);
    }
  }

  @OnEvent('ig.comment.received')
  async handleCommentReceived(event: IgCommentReceivedEvent): Promise<void> {
    const { accountId, postId, commentId, text } = event;

    try {
      const automations = await this.prisma.automation.findMany({
        where: { accountId, enabled: true, triggerType: 'COMMENT_TO_DM' },
      });

      const matched = automations.find((a) => {
        const cfg = a.triggerConfig as TriggerConfig;
        const postMatch = !cfg.postId || cfg.postId === postId;
        const kwMatch = this.matchesKeywords(text, cfg);
        return postMatch && kwMatch;
      });

      if (!matched) return;

      this.logger.log(
        `[${accountId}] COMMENT_TO_DM eşleşti: "${matched.name}"`,
      );

      // Flow'dan ilk mesajı al
      const flow = (matched.flow ?? { nodes: [] }) as unknown as AutomationFlow;
      const firstMessage = (flow.nodes ?? []).find(
        (n) => n.type === 'message',
      );
      const privateText = firstMessage?.text ?? 'Merhaba!';

      this.eventEmitter.emit('automation.comment.reply', {
        accountId,
        commentId,
        privateText,
        publicText: undefined,
      });

      await this.recordRun(matched.id, commentId);
    } catch (err) {
      this.logger.error(`ig.comment.received işleme hatası: ${err}`);
    }
  }

  // ─── Yardımcılar ──────────────────────────────────────────────

  private async recordRun(automationId: string, contactIgId: string): Promise<void> {
    try {
      await this.prisma.$transaction([
        this.prisma.automationRun.create({
          data: {
            automationId,
            contactIgId,
            status: 'STARTED',
          },
        }),
        this.prisma.automation.update({
          where: { id: automationId },
          data: { usersCount: { increment: 1 } },
        }),
      ]);
    } catch (err) {
      this.logger.error(`AutomationRun kaydedilemedi: ${err}`);
    }
  }

  // ─── Test / kuru çalıştırma ────────────────────────────────────

  async testFlow(
    id: string,
    workspaceId: string,
    sampleInput: Record<string, unknown>,
  ): Promise<{ messages: string[] }> {
    const automation = await this.findOne(id, workspaceId);
    const flow = (automation.flow ?? { nodes: [] }) as unknown as AutomationFlow;
    const messages = await this.flowExecutor.dryRun(flow, sampleInput);
    return { messages };
  }

  // ─── AI ile flow üretme ────────────────────────────────────────

  async generateWithAI(
    prompt: string,
    workspaceId: string,
  ): Promise<AutomationFlow> {
    // Claude key yoksa şablon döndür
    if (!this.anthropic) {
      return this.generateTemplate(prompt);
    }

    try {
      const message = await this.anthropic.messages.create({
        model: process.env.AI_MODEL ?? 'claude-3-5-sonnet-20241022',
        max_tokens: 1024,
        messages: [
          {
            role: 'user',
            content: `
Bir Instagram DM otomasyon akışı oluştur.
Kullanıcı isteği: "${prompt}"

Sadece aşağıdaki JSON formatında yanıt ver, başka hiçbir şey yazma:
{
  "nodes": [
    { "id": "1", "type": "message", "text": "..." },
    { "id": "2", "type": "delay", "seconds": 2 },
    { "id": "3", "type": "message", "text": "..." }
  ]
}

Kurallar:
- type değerleri: message, delay, buttons, condition, action
- message node'da "text" zorunlu
- delay node'da "seconds" zorunlu (max 60)
- buttons node'da "text" ve "buttons: [{title, payload}]" gerekli
- Maksimum 6 node üret
- Türkçe mesajlar yaz
`.trim(),
          },
        ],
      });

      const raw = (message.content[0] as any).text as string;
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('Claude geçerli JSON döndürmedi');

      const parsed = JSON.parse(jsonMatch[0]) as AutomationFlow;
      return parsed;
    } catch (err) {
      this.logger.warn(`Claude flow üretimi başarısız, şablon kullanılıyor: ${err}`);
      return this.generateTemplate(prompt);
    }
  }

  private generateTemplate(prompt: string): AutomationFlow {
    return {
      nodes: [
        {
          id: '1',
          type: 'message',
          text: `Merhaba! "${prompt}" hakkında size yardımcı olmaktan mutluluk duyarım.`,
        },
        {
          id: '2',
          type: 'delay',
          seconds: 2,
        },
        {
          id: '3',
          type: 'message',
          text: 'Daha fazla bilgi almak ister misiniz?',
        },
        {
          id: '4',
          type: 'buttons',
          text: 'Seçeneğinizi belirtin:',
          buttons: [
            { title: 'Evet, bilgi istiyorum', payload: 'yes' },
            { title: 'Hayır, teşekkürler', payload: 'no' },
          ],
        },
      ],
    };
  }
}
