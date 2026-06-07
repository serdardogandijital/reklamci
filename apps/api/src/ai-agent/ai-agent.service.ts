/**
 * AI Agent servisi.
 * - CRUD: agent config
 * - Knowledge base: doküman ekle, chunk+embed, pgvector raw SQL
 * - RAG arama: cosine similarity
 * - Training akışı simülasyonu
 * - Simulator: RAG + Claude
 * - Otomatik DM cevabı: ig.message.received event dinler
 */

import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { OnEvent, EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { generateEmbedding, chunkText, vectorToSql } from './embedding.helper';
import { generateReply } from './claude.helper';
import { CreateAiAgentDto, UpdateAiAgentDto, AddDocumentDto } from './dto';

// ig.message.received event payload tipi
export interface IgMessageEvent {
  accountId: string;
  contactIgsid: string;
  conversationId: string;
  text: string;
  igMessageId?: string;
}

@Injectable()
export class AiAgentService {
  private readonly logger = new Logger(AiAgentService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emitter: EventEmitter2,
  ) {}

  // ──────────────────────────────────────────────
  // Yardımcı: workspace'e ait hesap doğrulaması
  // ──────────────────────────────────────────────
  private async assertAccountOwnership(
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

  // ──────────────────────────────────────────────
  // CRUD
  // ──────────────────────────────────────────────

  async getAgent(accountId: string, workspaceId: string) {
    await this.assertAccountOwnership(accountId, workspaceId);
    const agent = await this.prisma.aiAgent.findUnique({
      where: { accountId },
      include: { documents: { select: { id: true, title: true, createdAt: true } } },
    });
    return agent;
  }

  async createAgent(dto: CreateAiAgentDto, workspaceId: string) {
    await this.assertAccountOwnership(dto.accountId, workspaceId);
    const existing = await this.prisma.aiAgent.findUnique({
      where: { accountId: dto.accountId },
    });
    if (existing) {
      throw new ForbiddenException('Bu hesap için zaten bir AI Agent mevcut.');
    }
    return this.prisma.aiAgent.create({
      data: {
        accountId: dto.accountId,
        name: dto.name ?? 'AI Agent',
        role: dto.role,
        tone: dto.tone,
        instructions: dto.instructions,
        language: dto.language ?? 'tr',
        handoffKeywords: dto.handoffKeywords ?? [],
        enabled: dto.enabled ?? false,
      },
    });
  }

  async updateAgent(agentId: string, dto: UpdateAiAgentDto, workspaceId: string) {
    const agent = await this.prisma.aiAgent.findUnique({ where: { id: agentId } });
    if (!agent) throw new NotFoundException('Agent bulunamadı.');
    await this.assertAccountOwnership(agent.accountId, workspaceId);

    return this.prisma.aiAgent.update({
      where: { id: agentId },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.role !== undefined && { role: dto.role }),
        ...(dto.tone !== undefined && { tone: dto.tone }),
        ...(dto.instructions !== undefined && { instructions: dto.instructions }),
        ...(dto.language !== undefined && { language: dto.language }),
        ...(dto.handoffKeywords !== undefined && { handoffKeywords: dto.handoffKeywords }),
        ...(dto.enabled !== undefined && { enabled: dto.enabled }),
      },
    });
  }

  // ──────────────────────────────────────────────
  // Knowledge base: doküman + chunk + embedding
  // ──────────────────────────────────────────────

  async addDocument(agentId: string, dto: AddDocumentDto, workspaceId: string) {
    const agent = await this.prisma.aiAgent.findUnique({ where: { id: agentId } });
    if (!agent) throw new NotFoundException('Agent bulunamadı.');
    await this.assertAccountOwnership(agent.accountId, workspaceId);

    // Dokümanı kaydet
    const doc = await this.prisma.knowledgeDocument.create({
      data: { agentId, title: dto.title, rawText: dto.rawText },
    });

    // Chunk + embedding
    const chunks = chunkText(dto.rawText, 500);
    this.logger.log(`[ai-agent] ${chunks.length} chunk işleniyor...`);

    for (const content of chunks) {
      const embedding = await generateEmbedding(content);
      const vecLiteral = vectorToSql(embedding);

      // Prisma Unsupported(vector) için raw SQL
      await this.prisma.$executeRaw`
        INSERT INTO "KnowledgeChunk" (id, "documentId", content, embedding, "createdAt")
        VALUES (
          gen_random_uuid(),
          ${doc.id}::uuid,
          ${content},
          ${vecLiteral}::vector,
          NOW()
        )
      `;
    }

    return { documentId: doc.id, chunkCount: chunks.length };
  }

  // ──────────────────────────────────────────────
  // RAG: cosine similarity arama (top-5)
  // ──────────────────────────────────────────────

  async searchKnowledge(agentId: string, query: string): Promise<string[]> {
    const queryEmbedding = await generateEmbedding(query);
    const vecLiteral = vectorToSql(queryEmbedding);

    // Agent'a ait chunk'lar arasında arama
    const rows = await this.prisma.$queryRaw<{ content: string }[]>`
      SELECT kc.content
      FROM "KnowledgeChunk" kc
      INNER JOIN "KnowledgeDocument" kd ON kd.id = kc."documentId"
      WHERE kd."agentId" = ${agentId}
        AND kc.embedding IS NOT NULL
      ORDER BY kc.embedding <=> ${vecLiteral}::vector
      LIMIT 5
    `;

    return rows.map(r => r.content);
  }

  // ──────────────────────────────────────────────
  // Training simülasyonu
  // ──────────────────────────────────────────────

  async startTraining(agentId: string, workspaceId: string) {
    const agent = await this.prisma.aiAgent.findUnique({ where: { id: agentId } });
    if (!agent) throw new NotFoundException('Agent bulunamadı.');
    await this.assertAccountOwnership(agent.accountId, workspaceId);

    // PENDING durumuna al
    await this.prisma.aiAgent.update({
      where: { id: agentId },
      data: { trainingStatus: 'PENDING', trainedAt: null },
    });

    // Asenkron simülasyon (production'da BullMQ job olur)
    this.simulateTrainingFlow(agentId).catch(err =>
      this.logger.error('[ai-agent] Training simülasyonu hatası:', err),
    );

    return { agentId, trainingStatus: 'PENDING', message: 'Eğitim başlatıldı.' };
  }

  private async simulateTrainingFlow(agentId: string) {
    const steps: Array<{ status: string; delay: number }> = [
      { status: 'ANALYZING', delay: 1500 },
      { status: 'BUILDING_KB', delay: 2000 },
      { status: 'TRAINING', delay: 2500 },
      { status: 'READY', delay: 1000 },
    ];

    for (const step of steps) {
      await new Promise(r => setTimeout(r, step.delay));
      await this.prisma.aiAgent.update({
        where: { id: agentId },
        data: {
          trainingStatus: step.status as any,
          ...(step.status === 'READY' && { trainedAt: new Date() }),
        },
      });
      this.logger.log(`[ai-agent] Training: ${step.status}`);
    }
  }

  async getTrainingStatus(agentId: string, workspaceId: string) {
    const agent = await this.prisma.aiAgent.findUnique({
      where: { id: agentId },
      select: { id: true, trainingStatus: true, trainedAt: true, accountId: true },
    });
    if (!agent) throw new NotFoundException('Agent bulunamadı.');
    await this.assertAccountOwnership(agent.accountId, workspaceId);
    return { agentId: agent.id, trainingStatus: agent.trainingStatus, trainedAt: agent.trainedAt };
  }

  // ──────────────────────────────────────────────
  // Simulator: RAG + Claude
  // ──────────────────────────────────────────────

  async simulate(agentId: string, message: string, workspaceId: string) {
    const agent = await this.prisma.aiAgent.findUnique({ where: { id: agentId } });
    if (!agent) throw new NotFoundException('Agent bulunamadı.');
    await this.assertAccountOwnership(agent.accountId, workspaceId);

    const contextChunks = await this.searchKnowledge(agentId, message);

    const reply = await generateReply({
      agentName: agent.name,
      role: agent.role ?? undefined,
      tone: agent.tone ?? undefined,
      instructions: agent.instructions ?? undefined,
      language: agent.language,
      contextChunks,
      userMessage: message,
    });

    return { reply, contextUsed: contextChunks.length };
  }

  // ──────────────────────────────────────────────
  // ChatGPT tarzı kalıcı sohbet (oturum + geçmiş)
  // ──────────────────────────────────────────────

  /** Oturumu yükle + workspace sahipliğini doğrula */
  private async assertSessionOwnership(sessionId: string, workspaceId: string) {
    const session = await this.prisma.agentChatSession.findUnique({
      where: { id: sessionId },
      include: { agent: true },
    });
    if (!session) throw new NotFoundException('Sohbet oturumu bulunamadı.');
    await this.assertAccountOwnership(session.agent.accountId, workspaceId);
    return session;
  }

  /** Yeni sohbet oturumu aç */
  async createChatSession(agentId: string, workspaceId: string) {
    const agent = await this.prisma.aiAgent.findUnique({ where: { id: agentId } });
    if (!agent) throw new NotFoundException('Agent bulunamadı.');
    await this.assertAccountOwnership(agent.accountId, workspaceId);
    return this.prisma.agentChatSession.create({
      data: { agentId },
    });
  }

  /** Agent'ın sohbet oturumlarını listele (son mesaj önizlemesiyle) */
  async listChatSessions(agentId: string, workspaceId: string) {
    const agent = await this.prisma.aiAgent.findUnique({ where: { id: agentId } });
    if (!agent) throw new NotFoundException('Agent bulunamadı.');
    await this.assertAccountOwnership(agent.accountId, workspaceId);
    return this.prisma.agentChatSession.findMany({
      where: { agentId },
      orderBy: { updatedAt: 'desc' },
      include: {
        _count: { select: { messages: true } },
      },
    });
  }

  /** Bir oturumun tüm mesajlarını getir */
  async getChatMessages(sessionId: string, workspaceId: string) {
    await this.assertSessionOwnership(sessionId, workspaceId);
    return this.prisma.agentChatMessage.findMany({
      where: { sessionId },
      orderBy: { createdAt: 'asc' },
    });
  }

  /** Oturumu sil */
  async deleteChatSession(sessionId: string, workspaceId: string) {
    await this.assertSessionOwnership(sessionId, workspaceId);
    await this.prisma.agentChatSession.delete({ where: { id: sessionId } });
    return { ok: true };
  }

  /** Sohbette mesaj gönder — geçmiş + RAG ile gerçek Claude cevabı, ikisini de kaydet */
  async sendChatMessage(sessionId: string, message: string, workspaceId: string) {
    const text = (message ?? '').trim();
    if (!text) throw new NotFoundException('Mesaj boş olamaz.');
    const session = await this.assertSessionOwnership(sessionId, workspaceId);
    const agent = session.agent;

    // Kullanıcı mesajını kaydet
    await this.prisma.agentChatMessage.create({
      data: { sessionId, role: 'user', content: text },
    });

    // Önceki geçmişi yükle (son 20 mesaj, kronolojik) — yeni kullanıcı mesajı dahil
    const recent = await this.prisma.agentChatMessage.findMany({
      where: { sessionId },
      orderBy: { createdAt: 'desc' },
      take: 21,
    });
    const ordered = recent.reverse();
    // Son mesaj (az önce eklenen kullanıcı mesajı) userMessage olarak gider; gerisi history
    const history = ordered.slice(0, -1).map((m) => ({
      role: m.role === 'assistant' ? ('assistant' as const) : ('user' as const),
      content: m.content,
    }));

    // RAG: bilgi tabanında ara
    const contextChunks = await this.searchKnowledge(agent.id, text);

    // Gerçek Claude cevabı (mock yok — hata olursa propagate)
    const reply = await generateReply({
      agentName: agent.name,
      role: agent.role ?? undefined,
      tone: agent.tone ?? undefined,
      instructions: agent.instructions ?? undefined,
      language: agent.language,
      contextChunks,
      history,
      userMessage: text,
      maxTokens: 1024,
    });

    // Asistan cevabını kaydet
    const assistantMsg = await this.prisma.agentChatMessage.create({
      data: { sessionId, role: 'assistant', content: reply, contextUsed: contextChunks.length },
    });

    // Oturumu güncelle: ilk mesajdan başlık türet + updatedAt
    await this.prisma.agentChatSession.update({
      where: { id: sessionId },
      data: {
        ...(session.title ? {} : { title: text.slice(0, 60) }),
        updatedAt: new Date(),
      },
    });

    return {
      reply,
      messageId: assistantMsg.id,
      contextUsed: contextChunks.length,
      sessionId,
    };
  }

  // ──────────────────────────────────────────────
  // Otomatik DM cevabı — ig.message.received dinler
  // ──────────────────────────────────────────────

  @OnEvent('ig.message.received')
  async handleIncomingMessage(payload: IgMessageEvent) {
    try {
      const { accountId, contactIgsid, conversationId, text } = payload;

      // Agent aktif mi?
      const agent = await this.prisma.aiAgent.findUnique({ where: { accountId } });
      if (!agent || !agent.enabled) return;

      // Conversation aiEnabled mi?
      const conversation = await this.prisma.conversation.findUnique({
        where: { id: conversationId },
        select: { aiEnabled: true, status: true },
      });
      if (!conversation?.aiEnabled) return;
      if (conversation.status === 'NEEDS_HUMAN') return;

      // Handoff keyword kontrolü
      const lower = text.toLowerCase();
      const hitHandoff = agent.handoffKeywords.some(kw =>
        lower.includes(kw.toLowerCase()),
      );
      if (hitHandoff) {
        await this.prisma.conversation.update({
          where: { id: conversationId },
          data: { status: 'NEEDS_HUMAN' },
        });
        this.logger.log(`[ai-agent] Handoff tetiklendi — conversationId: ${conversationId}`);
        return;
      }

      // RAG + Claude
      const contextChunks = await this.searchKnowledge(agent.id, text);
      const replyText = await generateReply({
        agentName: agent.name,
        role: agent.role ?? undefined,
        tone: agent.tone ?? undefined,
        instructions: agent.instructions ?? undefined,
        language: agent.language,
        contextChunks,
        userMessage: text,
      });

      // Cevabı event ile yayınla (instagram modülü dinler)
      this.emitter.emit('ai.reply.ready', {
        accountId,
        recipientIgsid: contactIgsid,
        conversationId,
        text: replyText,
        source: 'ai',
      });

      this.logger.log(`[ai-agent] DM cevabı hazır — conversationId: ${conversationId}`);
    } catch (err) {
      this.logger.error('[ai-agent] handleIncomingMessage hatası:', err);
    }
  }

  // ──────────────────────────────────────────────
  // Dokümanları listele
  // ──────────────────────────────────────────────

  async listDocuments(agentId: string, workspaceId: string) {
    const agent = await this.prisma.aiAgent.findUnique({ where: { id: agentId } });
    if (!agent) throw new NotFoundException('Agent bulunamadı.');
    await this.assertAccountOwnership(agent.accountId, workspaceId);

    return this.prisma.knowledgeDocument.findMany({
      where: { agentId },
      select: {
        id: true,
        title: true,
        source: true,
        createdAt: true,
        _count: { select: { chunks: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
