/**
 * IntegrationBridge — event ile gelen giden mesajları gerçek transport'a bağlar.
 *
 * Tüm modüller cevabı 'ai.reply.ready' event'i ile yayar; gönderim sorumluluğu
 * burada TEK ELDEN toplanır:
 *  - OUTBOUND Message kaydı (kaynağa göre doğru sender)
 *  - conversation.lastMessageAt güncelle
 *  - InstagramService.sendMessage ile gönder (mock'ta loglar)
 *
 * Ayrıca:
 *  - 'automation.handled' → o konuşma için AI cevabını bastırır (çift cevap önleme)
 *  - 'automation.comment.reply' → yorum yanıtı (public/private) gönderir
 */
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { MessageSender } from '@reklamci/db';
import { PrismaService } from '../prisma/prisma.service';
import { InstagramService } from './instagram.service';
import { SendGuard } from './send-guard.service';

interface ReplyReadyEvent {
  accountId: string;
  recipientIgsid: string;
  conversationId?: string;
  text: string;
  source?: 'ai' | 'automation' | 'human' | 'broadcast';
}

interface CommentReplyEvent {
  accountId: string;
  commentId: string;
  privateText?: string;
  publicText?: string;
}

const SENDER_MAP: Record<string, MessageSender> = {
  ai: MessageSender.AI_AGENT,
  automation: MessageSender.AUTOMATION,
  human: MessageSender.HUMAN_OPERATOR,
  broadcast: MessageSender.AUTOMATION,
};

@Injectable()
export class IntegrationBridge {
  private readonly logger = new Logger(IntegrationBridge.name);

  // conversationId -> bastırma bitiş zamanı (ms). automation.handled sonrası AI susar.
  private readonly suppressed = new Map<string, number>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly instagram: InstagramService,
    private readonly guard: SendGuard,
  ) {}

  @OnEvent('automation.handled')
  onAutomationHandled(payload: { conversationId?: string }) {
    if (payload?.conversationId) {
      this.suppressed.set(payload.conversationId, Date.now() + 5000);
    }
  }

  @OnEvent('ai.reply.ready', { suppressErrors: false })
  async onReplyReady(evt: ReplyReadyEvent) {
    try {
      // Çift cevap önleme: bir automation bu konuşmayı yönettiyse AI cevabını atla
      if (evt.source === 'ai' && evt.conversationId) {
        const until = this.suppressed.get(evt.conversationId);
        if (until && until > Date.now()) {
          this.logger.log(
            `[bridge] AI cevabı bastırıldı (automation yönetti) — conv=${evt.conversationId}`,
          );
          return;
        }
      }

      // Konuşmayı çöz: önce conversationId, yoksa accountId + recipientIgsid
      let conversationId = evt.conversationId;
      if (!conversationId) {
        const conv = await this.prisma.conversation.findFirst({
          where: { accountId: evt.accountId, contact: { igScopedId: evt.recipientIgsid } },
          select: { id: true },
        });
        conversationId = conv?.id;
      }

      const verdict = await this.guard.allowDm({
        accountId: evt.accountId,
        conversationId,
        text: evt.text,
        source: evt.source ?? 'ai',
      });
      if (!verdict.ok) {
        this.logger.warn(`[bridge] gönderim engellendi (${verdict.reason}) — conv=${conversationId}`);
        if (evt.source === 'human') throw new Error(`Gönderilmedi: ${verdict.reason}`);
        return;
      }

      // Önce gönder: Meta reddederse konuşmaya "gönderildi" gibi görünen mesaj yazılmaz
      const sent = await this.instagram.sendMessage(evt.accountId, evt.recipientIgsid, { text: evt.text });

      if (conversationId) {
        const sender = SENDER_MAP[evt.source ?? 'ai'] ?? MessageSender.AI_AGENT;
        await this.prisma.message.create({
          data: {
            conversationId,
            direction: 'OUTBOUND',
            sender,
            type: 'TEXT',
            text: evt.text,
            igMessageId: sent.igMessageId ?? null,
          },
        });
        await this.prisma.conversation.update({
          where: { id: conversationId },
          data: { lastMessageAt: new Date() },
        });
      }
    } catch (err) {
      this.guard.reportError(evt.accountId, err);
      this.logger.error('[bridge] ai.reply.ready işlenemedi (yeniden denenmeyecek)', err as Error);
      // İnsan operatör yanıtı: hata arayüze dönsün (inbox emitAsync ile bekler)
      if (evt.source === 'human') throw err;
    }
  }

  @OnEvent('automation.comment.reply')
  async onCommentReply(evt: CommentReplyEvent) {
    try {
      if (evt.publicText && this.guard.allowCommentReply(evt.accountId, evt.commentId, 'public').ok) {
        await this.instagram.replyToComment(evt.accountId, evt.commentId, evt.publicText);
      }
      if (evt.privateText && this.guard.allowCommentReply(evt.accountId, evt.commentId, 'private').ok) {
        await this.instagram.sendPrivateReplyToComment(evt.accountId, evt.commentId, {
          text: evt.privateText,
        });
      }
    } catch (err) {
      this.guard.reportError(evt.accountId, err);
      this.logger.error('[bridge] automation.comment.reply işlenemedi (yeniden denenmeyecek)', err as Error);
    }
  }
}
