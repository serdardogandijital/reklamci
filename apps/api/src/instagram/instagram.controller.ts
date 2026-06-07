/**
 * InstagramController — OAuth bağlama, webhook, hesap listeleme, dev yardımcıları.
 *
 * Route prefix: /api/instagram  (global prefix 'api' + controller prefix 'instagram')
 */

import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  Req,
  Res,
  UseGuards,
  Logger,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser, AuthUser } from '../auth/current-user.decorator';
import { InstagramService } from './instagram.service';
import { PrismaService } from '../prisma/prisma.service';

// ─── DTO'lar (basit inline) ──────────────────────────────────────────────────

interface DevConnectDto {
  // Zorunlu alan yok; workspaceId JWT'den alınır
}

interface SimulateDmDto {
  accountId: string;
  fromUsername: string;
  text: string;
}

interface SimulateCommentDto {
  accountId: string;
  postId: string;
  fromUsername: string;
  text: string;
}

@Controller('instagram')
export class InstagramController {
  private readonly logger = new Logger(InstagramController.name);

  constructor(
    private readonly instagramService: InstagramService,
    private readonly prisma: PrismaService,
  ) {}

  // ─── GET /instagram/connect ────────────────────────────────────────────────
  // Mock modda POST /dev/connect URL'ini döner; gerçek modda Meta OAuth URL.
  @Get('connect')
  @UseGuards(JwtAuthGuard)
  getConnectUrl(@Req() req: Request) {
    if (!process.env.META_APP_ID) {
      // Mock mod: frontend'e dev/connect endpoint'ini göster
      const host = `${req.protocol}://${req.get('host')}`;
      return {
        mock: true,
        message: 'MOCK mod aktif. POST /api/instagram/dev/connect ile test hesabı oluşturun.',
        devConnectUrl: `${host}/api/instagram/dev/connect`,
      };
    }

    // Gerçek mod: Meta OAuth 2.0 URL oluştur
    const appId = process.env.META_APP_ID;
    const redirectUri = encodeURIComponent(
      process.env.META_REDIRECT_URI ?? 'http://localhost:4100/api/instagram/callback',
    );
    const scope = encodeURIComponent(
      'instagram_basic,instagram_manage_insights,instagram_manage_messages,instagram_manage_comments,pages_show_list,pages_read_engagement,business_management',
    );
    const oauthUrl = `https://www.facebook.com/dialog/oauth?client_id=${appId}&redirect_uri=${redirectUri}&scope=${scope}&response_type=code`;

    return { mock: false, oauthUrl };
  }

  // ─── GET /instagram/callback ───────────────────────────────────────────────
  // Meta OAuth callback: code → access token → InstagramAccount kaydet.
  @Get('callback')
  async handleCallback(
    @Query('code') code: string,
    @Query('error') error: string,
    @Res() res: Response,
  ) {
    if (error) {
      this.logger.warn(`Meta OAuth hatası: ${error}`);
      return res.redirect(`${process.env.WEB_URL ?? 'http://localhost:3100'}/settings?ig_error=1`);
    }

    if (!code) {
      return res.redirect(`${process.env.WEB_URL ?? 'http://localhost:3100'}/settings?ig_error=missing_code`);
    }

    if (!process.env.META_APP_ID) {
      // Mock modda callback kullanılmaz
      return res.redirect(`${process.env.WEB_URL ?? 'http://localhost:3100'}/settings?ig_error=mock_mode`);
    }

    try {
      const appId = process.env.META_APP_ID;
      const appSecret = process.env.META_APP_SECRET ?? '';
      const redirectUri = process.env.META_REDIRECT_URI ?? 'http://localhost:4100/api/instagram/callback';

      // Short-lived token al
      const tokenRes = await (await import('axios')).default.get(
        'https://graph.facebook.com/v19.0/oauth/access_token',
        {
          params: {
            client_id: appId,
            client_secret: appSecret,
            redirect_uri: redirectUri,
            code,
          },
        },
      );

      const shortLivedToken: string = tokenRes.data.access_token;

      // Long-lived token al
      const longRes = await (await import('axios')).default.get(
        'https://graph.facebook.com/v19.0/oauth/access_token',
        {
          params: {
            grant_type: 'fb_exchange_token',
            client_id: appId,
            client_secret: appSecret,
            fb_exchange_token: shortLivedToken,
          },
        },
      );

      const longToken: string = longRes.data.access_token;
      const expiresIn: number = longRes.data.expires_in ?? 5183944;

      // IG Business hesabını bul
      const meRes = await (await import('axios')).default.get(
        'https://graph.facebook.com/v19.0/me/accounts',
        { params: { access_token: longToken } },
      );

      const pages: Array<{ id: string; access_token: string }> = meRes.data.data ?? [];
      if (!pages.length) {
        return res.redirect(`${process.env.WEB_URL ?? 'http://localhost:3100'}/settings?ig_error=no_page`);
      }

      // İlk page'e bağlı IG hesabını al
      const page = pages[0];
      const igRes = await (await import('axios')).default.get(
        `https://graph.facebook.com/v19.0/${page.id}/instagram_accounts`,
        {
          params: {
            fields: 'id,username,name,biography,followers_count,profile_picture_url',
            access_token: page.access_token,
          },
        },
      );

      const igAccounts: Array<{
        id: string;
        username: string;
        name?: string;
        biography?: string;
        followers_count?: number;
        profile_picture_url?: string;
      }> = igRes.data.data ?? [];

      if (!igAccounts.length) {
        return res.redirect(`${process.env.WEB_URL ?? 'http://localhost:3100'}/settings?ig_error=no_ig_account`);
      }

      const ig = igAccounts[0];
      const tokenExpiresAt = new Date(Date.now() + expiresIn * 1000);

      // Workspace bilgisi state param üzerinden gelmediği için
      // callback sonrası kullanıcıdan alınacak (veya session middleware ile çözülür).
      // Şimdilik ilk workspace'e kaydediyoruz — production'da state param kullanılmalı.
      // Bu satır intentionally simplified.
      this.logger.warn('Callback: workspaceId state param ile gelmiyor, üretim ortamında düzeltilmeli');

      await this.prisma.instagramAccount.upsert({
        where: { igUserId: ig.id },
        update: {
          username: ig.username,
          name: ig.name,
          bio: ig.biography,
          followersCount: ig.followers_count,
          profilePicUrl: ig.profile_picture_url,
          accessToken: page.access_token,
          tokenExpiresAt,
          facebookPageId: page.id,
          status: 'CONNECTED',
        },
        create: {
          workspaceId: 'PLACEHOLDER', // orchestrator state param ekleyene kadar
          igUserId: ig.id,
          username: ig.username,
          name: ig.name,
          bio: ig.biography,
          followersCount: ig.followers_count,
          profilePicUrl: ig.profile_picture_url,
          accessToken: page.access_token,
          tokenExpiresAt,
          facebookPageId: page.id,
        },
      });

      return res.redirect(`${process.env.WEB_URL ?? 'http://localhost:3100'}/settings?ig_connected=1`);
    } catch (err: unknown) {
      this.logger.error('OAuth callback hatası', err);
      return res.redirect(`${process.env.WEB_URL ?? 'http://localhost:3100'}/settings?ig_error=callback_failed`);
    }
  }

  // ─── POST /instagram/dev/connect ──────────────────────────────────────────
  // Mock mod: workspace'e sahte InstagramAccount oluşturur.
  @Post('dev/connect')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  async devConnect(@CurrentUser() user: AuthUser) {
    if (!user.workspaceId) {
      return { error: 'JWT içinde workspaceId bulunamadı' };
    }

    try {
      const randomSuffix = Math.floor(Math.random() * 9000) + 1000;
      const mockIgUserId = `mock_ig_${user.workspaceId}_${randomSuffix}`;
      const followersCount = Math.floor(Math.random() * 50000) + 100;

      // Workspace'e ait mevcut mock hesap varsa güncelle, yoksa oluştur
      const account = await this.prisma.instagramAccount.upsert({
        where: { igUserId: mockIgUserId },
        update: { followersCount },
        create: {
          workspaceId: user.workspaceId,
          igUserId: mockIgUserId,
          username: 'test_isletme',
          name: 'Test İşletme',
          bio: 'Bu bir mock Instagram hesabıdır. Test amaçlı oluşturuldu.',
          followersCount,
          accessToken: `mock_token_${Date.now()}`,
          status: 'CONNECTED',
        },
      });

      this.logger.log(
        `[MOCK] Dev connect: workspaceId=${user.workspaceId} accountId=${account.id}`,
      );

      return {
        message: 'Mock Instagram hesabı başarıyla oluşturuldu',
        account: {
          id: account.id,
          username: account.username,
          name: account.name,
          followersCount: account.followersCount,
        },
      };
    } catch (err: unknown) {
      this.logger.error('devConnect hatası', err);
      throw err;
    }
  }

  // ─── GET /instagram/accounts ───────────────────────────────────────────────
  // Workspace'e ait tüm IG hesaplarını döner.
  @Get('accounts')
  @UseGuards(JwtAuthGuard)
  async getAccounts(@CurrentUser() user: AuthUser) {
    if (!user.workspaceId) {
      return { accounts: [] };
    }

    try {
      const accounts = await this.prisma.instagramAccount.findMany({
        where: { workspaceId: user.workspaceId },
        select: {
          id: true,
          igUserId: true,
          username: true,
          name: true,
          profilePicUrl: true,
          followersCount: true,
          status: true,
          connectedAt: true,
        },
        orderBy: { connectedAt: 'desc' },
      });

      return { accounts };
    } catch (err: unknown) {
      this.logger.error('getAccounts hatası', err);
      throw err;
    }
  }

  // ─── GET /instagram/webhook ────────────────────────────────────────────────
  // Meta webhook doğrulaması (hub.challenge).
  @Get('webhook')
  handleWebhookVerification(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') verifyToken: string,
    @Query('hub.challenge') challenge: string,
    @Res() res: Response,
  ) {
    const expectedToken = process.env.META_WEBHOOK_VERIFY_TOKEN ?? 'reklamci_webhook_secret';

    if (mode === 'subscribe' && verifyToken === expectedToken) {
      this.logger.log('Meta webhook doğrulandı');
      // Düz metin olarak challenge döndür
      return res.status(HttpStatus.OK).send(challenge);
    }

    this.logger.warn(`Webhook doğrulama başarısız: mode=${mode} token=${verifyToken}`);
    return res.status(HttpStatus.FORBIDDEN).send('Doğrulama başarısız');
  }

  // ─── POST /instagram/webhook ───────────────────────────────────────────────
  // Meta'dan gelen gerçek event'leri işle.
  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  async handleWebhookEvent(@Body() body: {
    object?: string;
    entry?: Array<{
      id: string;
      messaging?: Array<{
        sender: { id: string };
        recipient: { id: string };
        timestamp?: number;
        message?: { mid: string; text?: string; attachments?: unknown[] };
      }>;
      changes?: Array<{
        field: string;
        value: {
          from?: { id: string; username?: string };
          id?: string;
          media?: { id?: string };
          text?: string;
          timestamp?: number;
        };
      }>;
    }>;
  }) {
    try {
      if (body.object !== 'instagram') {
        return { ok: true };
      }

      for (const entry of body.entry ?? []) {
        const igUserId = entry.id;

        // Hesabı igUserId ile bul
        const account = await this.prisma.instagramAccount.findUnique({
          where: { igUserId },
          select: { id: true },
        });

        if (!account) {
          this.logger.warn(`Webhook: igUserId=${igUserId} için hesap bulunamadı`);
          continue;
        }

        // DM mesajları (messaging array)
        for (const messaging of entry.messaging ?? []) {
          if (messaging.message) {
            await this.instagramService.handleIncomingDm({
              accountId: account.id,
              senderIgsid: messaging.sender.id,
              text: messaging.message.text ?? '',
              messageType: 'TEXT',
              igMessageId: messaging.message.mid,
            });
          }
        }

        // Yorumlar (changes array)
        for (const change of entry.changes ?? []) {
          if (change.field === 'comments' && change.value) {
            const val = change.value;
            await this.instagramService.handleIncomingComment({
              accountId: account.id,
              postId: val.media?.id ?? '',
              commentId: val.id ?? '',
              fromUsername: val.from?.username ?? val.from?.id ?? '',
              text: val.text ?? '',
            });
          }
        }
      }

      return { ok: true };
    } catch (err: unknown) {
      this.logger.error('Webhook event işleme hatası', err);
      // Meta 200 bekler, hata fırlatma
      return { ok: true };
    }
  }

  // ─── POST /instagram/dev/simulate-dm ──────────────────────────────────────
  // Webhook'tan gelmiş gibi DM event simüle eder (mock + test amaçlı).
  @Post('dev/simulate-dm')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async simulateDm(
    @Body() dto: SimulateDmDto,
    @CurrentUser() user: AuthUser,
  ) {
    if (!user.workspaceId) return { error: 'workspaceId gerekli' };

    try {
      // Hesabın bu workspace'e ait olduğunu doğrula
      await this.instagramService.assertAccountOwnership(dto.accountId, user.workspaceId);

      // Sahte IGSID oluştur (username'den deterministik)
      const fakeIgsid = `sim_${dto.fromUsername.replace(/[^a-zA-Z0-9]/g, '')}_${dto.accountId.slice(0, 8)}`;

      await this.instagramService.handleIncomingDm({
        accountId: dto.accountId,
        senderIgsid: fakeIgsid,
        username: dto.fromUsername,
        name: dto.fromUsername,
        text: dto.text,
        messageType: 'TEXT',
        igMessageId: `sim_${Date.now()}`,
      });

      return { message: 'DM simüle edildi', igsid: fakeIgsid };
    } catch (err: unknown) {
      this.logger.error('simulateDm hatası', err);
      throw err;
    }
  }

  // ─── POST /instagram/dev/simulate-comment ─────────────────────────────────
  // Webhook'tan gelmiş gibi yorum event simüle eder.
  @Post('dev/simulate-comment')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async simulateComment(
    @Body() dto: SimulateCommentDto,
    @CurrentUser() user: AuthUser,
  ) {
    if (!user.workspaceId) return { error: 'workspaceId gerekli' };

    try {
      await this.instagramService.assertAccountOwnership(dto.accountId, user.workspaceId);

      const fakeCommentId = `sim_comment_${Date.now()}`;

      await this.instagramService.handleIncomingComment({
        accountId: dto.accountId,
        postId: dto.postId,
        commentId: fakeCommentId,
        fromUsername: dto.fromUsername,
        text: dto.text,
      });

      return { message: 'Yorum simüle edildi', commentId: fakeCommentId };
    } catch (err: unknown) {
      this.logger.error('simulateComment hatası', err);
      throw err;
    }
  }
}
