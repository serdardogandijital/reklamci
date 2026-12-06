import { syncInbox } from './inbox-sync';
import { metaErrorMessage } from '../instagram/meta-graph';
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { ConversationStatus, MessageDirection, MessageSender } from '@reklamci/db';

@Injectable()
export class InboxService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  // Workspace'e ait InstagramAccount kontrolü
  private async validateAccount(accountId: string, workspaceId: string): Promise<any> {
    const account = await this.prisma.instagramAccount.findFirst({
      where: { id: accountId, workspaceId },
    });
    if (!account) {
      throw new ForbiddenException('Bu hesaba erişim yetkiniz yok.');
    }
    return account;
  }

  // Konuşmanın accountId'sine ait olup olmadığını doğrula
  private async validateConversation(conversationId: string, accountId: string): Promise<any> {
    const conv = await this.prisma.conversation.findFirst({
      where: { id: conversationId, accountId },
    });
    if (!conv) {
      throw new NotFoundException('Konuşma bulunamadı.');
    }
    return conv;
  }

  // GET /api/inbox/conversations?accountId=&status=
  async listConversations(
    accountId: string,
    workspaceId: string,
    status?: string,
  ): Promise<any[]> {
    await this.validateAccount(accountId, workspaceId);

    const where: any = { accountId };
    if (status && Object.values(ConversationStatus).includes(status as ConversationStatus)) {
      where.status = status as ConversationStatus;
    }

    const conversations = await this.prisma.conversation.findMany({
      where,
      orderBy: { lastMessageAt: 'desc' },
      include: {
        contact: {
          include: { tags: true },
        },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    return conversations.map((c) => ({
      id: c.id,
      status: c.status,
      aiEnabled: c.aiEnabled,
      lastMessageAt: c.lastMessageAt,
      createdAt: c.createdAt,
      contact: {
        id: c.contact.id,
        igScopedId: c.contact.igScopedId,
        username: c.contact.username,
        name: c.contact.name,
        profilePicUrl: c.contact.profilePicUrl,
        tags: c.contact.tags.map((t) => t.tag),
      },
      lastMessage: c.messages[0] ?? null,
    }));
  }

  // POST /api/inbox/sync — Instagram Direct geçmişini içe aktar
  async sync(accountId: string, workspaceId: string): Promise<{ conversations: number; messages: number }> {
    await this.validateAccount(accountId, workspaceId);
    const account = await this.prisma.instagramAccount.findUnique({
      where: { id: accountId },
      select: { id: true, igUserId: true, accessToken: true, facebookPageId: true },
    });
    if (!account || account.igUserId.startsWith('mock_')) throw new BadRequestException('Gerçek bir Instagram hesabı seçin.');
    try {
      return await syncInbox(this.prisma, account);
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }
  }

  // GET /api/inbox/conversations/:id/messages
  async getMessages(
    conversationId: string,
    accountId: string,
    workspaceId: string,
  ): Promise<any[]> {
    await this.validateAccount(accountId, workspaceId);
    const conv = await this.validateConversation(conversationId, accountId);

    const messages = await this.prisma.message.findMany({
      where: { conversationId: conv.id },
      orderBy: { createdAt: 'asc' },
    });

    return messages;
  }

  // POST /api/inbox/conversations/:id/reply
  async replyToConversation(
    conversationId: string,
    text: string,
    accountId: string,
    workspaceId: string,
  ): Promise<any> {
    await this.validateAccount(accountId, workspaceId);
    const conv = await this.validateConversation(conversationId, accountId);

    // Contact'ın IGSID'sini bul
    const contact = await this.prisma.contact.findUnique({
      where: { id: conv.contactId },
    });
    if (!contact) {
      throw new NotFoundException('Konuşmaya ait contact bulunamadı.');
    }

    // Mesaj yazımı + gönderimi IntegrationBridge'de tek elden yapılır (çift kayıt önleme).
    // İnsan yanıtı: gönderimin sonucunu bekle, Meta reddederse kullanıcıya göster
    try {
      await this.eventEmitter.emitAsync('ai.reply.ready', {
        accountId,
        recipientIgsid: contact.igScopedId,
        conversationId: conv.id,
        text,
        source: 'human',
      });
    } catch (err) {
      throw new BadRequestException(metaErrorMessage(err));
    }

    return { ok: true, conversationId: conv.id, text };
  }

  // PATCH /api/inbox/conversations/:id
  async updateConversation(
    conversationId: string,
    dto: { status?: ConversationStatus; aiEnabled?: boolean },
    accountId: string,
    workspaceId: string,
  ): Promise<any> {
    await this.validateAccount(accountId, workspaceId);
    await this.validateConversation(conversationId, accountId);

    const updated = await this.prisma.conversation.update({
      where: { id: conversationId },
      data: {
        ...(dto.status !== undefined && { status: dto.status }),
        ...(dto.aiEnabled !== undefined && { aiEnabled: dto.aiEnabled }),
      },
    });

    return updated;
  }
}
