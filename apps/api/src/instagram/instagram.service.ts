/**
 * InstagramService — Meta Graph API entegrasyonu + DEV/MOCK mod.
 *
 * META_APP_ID env değişkeni boşsa MOCK mod devreye girer:
 *  - sendMessage: gerçek API çağrısı yapmaz, mesajı DB'ye OUTBOUND yazar.
 *  - fetchProfile / fetchMedia: sahte veri döner.
 */

import { Injectable, NotFoundException, ForbiddenException, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import axios from 'axios';
import { PrismaService } from '../prisma/prisma.service';
import {
  IgProfileResult,
  IgPostResult,
  SendMessagePayload,
  IgMessageReceivedEvent,
  IgCommentReceivedEvent,
  MetaProfileResponse,
  MetaMediaResponse,
  MetaSendMessageResponse,
} from './instagram.types';

@Injectable()
export class InstagramService {
  private readonly logger = new Logger(InstagramService.name);

  // Mock mod kontrolü — META_APP_ID yoksa mock aktif
  private get isMock(): boolean {
    return !process.env.META_APP_ID;
  }

  private get graphVersion(): string {
    return process.env.META_GRAPH_VERSION ?? 'v19.0';
  }

  private get graphBaseUrl(): string {
    return `https://graph.facebook.com/${this.graphVersion}`;
  }

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  // ─── Yardımcı: hesabı workspace'e göre doğrula ────────────────────────────

  async assertAccountOwnership(accountId: string, workspaceId: string) {
    const account = await this.prisma.instagramAccount.findUnique({
      where: { id: accountId },
    });
    if (!account) {
      throw new NotFoundException('Instagram hesabı bulunamadı');
    }
    if (account.workspaceId !== workspaceId) {
      throw new ForbiddenException('Bu hesap size ait değil');
    }
    return account;
  }

  // ─── Hesap access token'ını getir ─────────────────────────────────────────

  private async getAccessToken(accountId: string): Promise<string> {
    const account = await this.prisma.instagramAccount.findUnique({
      where: { id: accountId },
      select: { accessToken: true },
    });
    if (!account) throw new NotFoundException('Instagram hesabı bulunamadı');
    return account.accessToken;
  }

  // ─── sendMessage ──────────────────────────────────────────────────────────

  async sendMessage(
    accountId: string,
    recipientIgsid: string,
    msg: SendMessagePayload,
  ): Promise<{ igMessageId?: string }> {
    if (this.isMock) {
      // Mock mod: saf transport — sadece logla. Mesaj DB yazımı IntegrationBridge'de
      // tek elden yapılır (çift kayıt olmaması için).
      this.logger.log(
        `[MOCK] sendMessage → accountId=${accountId} recipientIgsid=${recipientIgsid} text="${msg.text}"`,
      );
      return { igMessageId: `mock_${Date.now()}` };
    }

    // Gerçek mod: Meta Graph API çağrısı
    try {
      const token = await this.getAccessToken(accountId);
      const account = await this.prisma.instagramAccount.findUnique({
        where: { id: accountId },
        select: { igUserId: true },
      });
      if (!account) throw new NotFoundException('Hesap bulunamadı');

      // Mesaj gövdesini Meta formatına çevir
      const body: Record<string, unknown> = {
        recipient: { id: recipientIgsid },
        message: {},
      };

      if (msg.text) {
        (body.message as Record<string, unknown>).text = msg.text;
      }
      if (msg.buttons && msg.buttons.length > 0) {
        (body.message as Record<string, unknown>).attachment = {
          type: 'template',
          payload: {
            template_type: 'button',
            text: msg.text ?? '',
            buttons: msg.buttons,
          },
        };
      }

      const res = await axios.post<MetaSendMessageResponse>(
        `${this.graphBaseUrl}/${account.igUserId}/messages`,
        body,
        { params: { access_token: token } },
      );

      return { igMessageId: res.data.message_id };
    } catch (err: unknown) {
      this.logger.error('Meta sendMessage hatası', err);
      throw err;
    }
  }

  // ─── replyToComment ───────────────────────────────────────────────────────

  async replyToComment(accountId: string, commentId: string, text: string): Promise<void> {
    if (this.isMock) {
      this.logger.log(`[MOCK] replyToComment commentId=${commentId} text="${text}"`);
      return;
    }

    try {
      const token = await this.getAccessToken(accountId);
      await axios.post(
        `${this.graphBaseUrl}/${commentId}/replies`,
        { message: text },
        { params: { access_token: token } },
      );
    } catch (err: unknown) {
      this.logger.error('Meta replyToComment hatası', err);
      throw err;
    }
  }

  // ─── sendPrivateReplyToComment ────────────────────────────────────────────

  async sendPrivateReplyToComment(
    accountId: string,
    commentId: string,
    msg: SendMessagePayload,
  ): Promise<void> {
    if (this.isMock) {
      this.logger.log(`[MOCK] sendPrivateReplyToComment commentId=${commentId}`);
      return;
    }

    try {
      const token = await this.getAccessToken(accountId);
      const account = await this.prisma.instagramAccount.findUnique({
        where: { id: accountId },
        select: { igUserId: true },
      });
      if (!account) throw new NotFoundException('Hesap bulunamadı');

      await axios.post(
        `${this.graphBaseUrl}/${account.igUserId}/messages`,
        {
          recipient: { comment_id: commentId },
          message: { text: msg.text ?? '' },
        },
        { params: { access_token: token } },
      );
    } catch (err: unknown) {
      this.logger.error('Meta sendPrivateReplyToComment hatası', err);
      throw err;
    }
  }

  // ─── fetchProfile ─────────────────────────────────────────────────────────

  async fetchProfile(accountId: string): Promise<IgProfileResult> {
    if (this.isMock) {
      this.logger.log(`[MOCK] fetchProfile accountId=${accountId}`);
      return {
        username: 'test_isletme',
        name: 'Test İşletme',
        bio: 'Bu bir mock profilidir.',
        followersCount: Math.floor(Math.random() * 10000),
        profilePicUrl: null,
      };
    }

    try {
      const token = await this.getAccessToken(accountId);
      const account = await this.prisma.instagramAccount.findUnique({
        where: { id: accountId },
        select: { igUserId: true },
      });
      if (!account) throw new NotFoundException('Hesap bulunamadı');

      const res = await axios.get<MetaProfileResponse>(
        `${this.graphBaseUrl}/${account.igUserId}`,
        {
          params: {
            fields: 'id,username,name,biography,followers_count,profile_picture_url',
            access_token: token,
          },
        },
      );

      return {
        username: res.data.username,
        name: res.data.name ?? null,
        bio: res.data.biography ?? null,
        followersCount: res.data.followers_count ?? null,
        profilePicUrl: res.data.profile_picture_url ?? null,
      };
    } catch (err: unknown) {
      this.logger.error('Meta fetchProfile hatası', err);
      throw err;
    }
  }

  // ─── fetchMedia ───────────────────────────────────────────────────────────

  async fetchMedia(accountId: string): Promise<IgPostResult[]> {
    if (this.isMock) {
      this.logger.log(`[MOCK] fetchMedia accountId=${accountId}`);
      // Sahte medya listesi döner, DB'ye kayıt yapmaz
      return [
        {
          id: `mock-post-${Date.now()}`,
          accountId,
          igMediaId: `mock_media_${Date.now()}`,
          mediaType: 'IMAGE',
          caption: 'Mock gönderi açıklaması',
          permalink: 'https://www.instagram.com/p/mock/',
          thumbnailUrl: null,
          likeCount: Math.floor(Math.random() * 500),
          commentsCount: Math.floor(Math.random() * 50),
          postedAt: new Date(),
          fetchedAt: new Date(),
        },
      ];
    }

    try {
      const token = await this.getAccessToken(accountId);
      const account = await this.prisma.instagramAccount.findUnique({
        where: { id: accountId },
        select: { igUserId: true },
      });
      if (!account) throw new NotFoundException('Hesap bulunamadı');

      const res = await axios.get<MetaMediaResponse>(
        `${this.graphBaseUrl}/${account.igUserId}/media`,
        {
          params: {
            fields: 'id,media_type,caption,permalink,thumbnail_url,like_count,comments_count,timestamp',
            access_token: token,
            limit: 50,
          },
        },
      );

      const items = res.data.data ?? [];

      // DB'ye upsert yap
      const upserted = await Promise.all(
        items.map((item) =>
          this.prisma.igPost.upsert({
            where: { igMediaId: item.id },
            update: {
              mediaType: item.media_type,
              caption: item.caption,
              permalink: item.permalink,
              thumbnailUrl: item.thumbnail_url,
              likeCount: item.like_count,
              commentsCount: item.comments_count,
              fetchedAt: new Date(),
            },
            create: {
              accountId,
              igMediaId: item.id,
              mediaType: item.media_type,
              caption: item.caption,
              permalink: item.permalink,
              thumbnailUrl: item.thumbnail_url,
              likeCount: item.like_count,
              commentsCount: item.comments_count,
              postedAt: item.timestamp ? new Date(item.timestamp) : null,
            },
          }),
        ),
      );

      return upserted;
    } catch (err: unknown) {
      this.logger.error('Meta fetchMedia hatası', err);
      throw err;
    }
  }

  // ─── Bağlı gerçek hesap var mı? ───────────────────────────────────────────
  /** Bu hesap gerçek Graph API'ye bağlı mı (mock değil)? */
  isConnected(): boolean {
    return !this.isMock;
  }

  // ─── Business Discovery: rakip/herhangi public işletme hesabı ──────────────
  /**
   * Bağlı hesabın token'ıyla başka bir public işletme/creator hesabını sorgular.
   * Resmi Graph API — scraping/Apify YOK. Mock modda hata fırlatır.
   */
  async getBusinessDiscovery(accountId: string, targetUsername: string) {
    if (this.isMock) {
      throw new Error('Business Discovery için gerçek bağlı Instagram hesabı gerekir.');
    }
    const token = await this.getAccessToken(accountId);
    const account = await this.prisma.instagramAccount.findUnique({
      where: { id: accountId },
      select: { igUserId: true },
    });
    if (!account) throw new NotFoundException('Hesap bulunamadı');

    const handle = targetUsername.replace(/^@/, '').trim();
    const fields = `business_discovery.username(${handle}){username,name,biography,website,followers_count,follows_count,media_count,media.limit(12){caption,like_count,comments_count,media_type,permalink,timestamp,thumbnail_url,media_url}}`;

    const res = await axios.get<any>(`${this.graphBaseUrl}/${account.igUserId}`, {
      params: { fields, access_token: token },
    });
    const bd = res.data?.business_discovery;
    if (!bd) throw new Error(`@${handle} için Business Discovery verisi alınamadı (işletme hesabı mı?).`);
    return {
      username: bd.username,
      fullName: bd.name ?? null,
      bio: bd.biography ?? null,
      website: bd.website ?? null,
      followers: bd.followers_count ?? null,
      following: bd.follows_count ?? null,
      posts: bd.media_count ?? null,
      media: (bd.media?.data ?? []).map((m: any) => ({
        url: m.permalink,
        caption: m.caption ?? null,
        likes: m.like_count ?? null,
        comments: m.comments_count ?? null,
        mediaType: m.media_type ?? null,
        thumbnail: m.thumbnail_url ?? m.media_url ?? null,
        timestamp: m.timestamp ?? null,
      })),
      source: 'graph' as const,
    };
  }

  // ─── Gelen DM işleme ──────────────────────────────────────────────────────
  // Contact upsert → Conversation upsert → Message INBOUND kaydet → event emit

  async handleIncomingDm(params: {
    accountId: string;
    senderIgsid: string;
    username?: string;
    name?: string;
    text: string;
    messageType?: string;
    igMessageId?: string;
  }): Promise<void> {
    const {
      accountId,
      senderIgsid,
      username = '',
      name = '',
      text,
      messageType = 'TEXT',
      igMessageId,
    } = params;

    try {
      // 1. Contact upsert (accountId + igScopedId unique)
      const contact = await this.prisma.contact.upsert({
        where: { accountId_igScopedId: { accountId, igScopedId: senderIgsid } },
        update: { lastSeenAt: new Date(), username, name },
        create: {
          accountId,
          igScopedId: senderIgsid,
          username,
          name,
          lastSeenAt: new Date(),
        },
      });

      // 2. Conversation upsert (contactId unique)
      const conversation = await this.prisma.conversation.upsert({
        where: { contactId: contact.id },
        update: { lastMessageAt: new Date() },
        create: {
          accountId,
          contactId: contact.id,
          status: 'OPEN',
          aiEnabled: true,
          lastMessageAt: new Date(),
        },
      });

      // 3. Message INBOUND kaydet
      await this.prisma.message.create({
        data: {
          conversationId: conversation.id,
          direction: 'INBOUND',
          sender: 'CONTACT',
          type: messageType as never,
          text,
          igMessageId,
        },
      });

      // 4. Event emit — AiAgent ve Automations bu event'i dinler
      const event: IgMessageReceivedEvent = {
        accountId,
        contactIgsid: senderIgsid,
        username,
        name,
        text,
        type: messageType,
        conversationId: conversation.id,
        contactId: contact.id,
      };

      this.eventEmitter.emit('ig.message.received', event);
      this.logger.log(
        `DM alındı: accountId=${accountId} from=${senderIgsid} conversationId=${conversation.id}`,
      );
    } catch (err: unknown) {
      this.logger.error('handleIncomingDm hatası', err);
      throw err;
    }
  }

  // ─── Gelen yorum işleme ───────────────────────────────────────────────────

  async handleIncomingComment(params: {
    accountId: string;
    postId: string;
    commentId: string;
    fromUsername: string;
    text: string;
  }): Promise<void> {
    const { accountId, postId, commentId, fromUsername, text } = params;

    try {
      const event: IgCommentReceivedEvent = {
        accountId,
        postId,
        commentId,
        fromUsername,
        text,
      };

      this.eventEmitter.emit('ig.comment.received', event);
      this.logger.log(
        `Yorum alındı: accountId=${accountId} postId=${postId} commentId=${commentId} from=${fromUsername}`,
      );
    } catch (err: unknown) {
      this.logger.error('handleIncomingComment hatası', err);
      throw err;
    }
  }
}
