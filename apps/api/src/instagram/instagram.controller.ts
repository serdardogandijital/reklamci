/**
 * InstagramController — OAuth bağlama, webhook, hesap listeleme, dev yardımcıları.
 *
 * Route prefix: /api/instagram  (global prefix 'api' + controller prefix 'instagram')
 */

import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  Req,
  Res,
  UseGuards,
  Logger,
  HttpCode,
  HttpStatus,
  BadRequestException,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Request, Response } from 'express';
import axios from 'axios';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser, AuthUser } from '../auth/current-user.decorator';
import { InstagramService } from './instagram.service';
import { PrismaService } from '../prisma/prisma.service';
import { DevOnlyGuard } from '../common/dev-only.guard';
import { AdsService } from '../ads/ads.service';
import { verifyMetaSignature } from '../meta/meta-signature';
import { graphBase, signState, verifyState, listIgAccounts, upsertIgAccounts, setPageSubscription } from './meta-graph';

const OAUTH_STATE_COOKIE = 'reklamci_ig_oauth_state';
/** Herkese açık demo hesabı — gerçek hesap/reklam bağlantısı alamaz (başkaları içini görür). */
const DEMO_EMAIL = (process.env.DEMO_EMAIL || 'demo@reklamci.ai').toLowerCase();
const isDemoEmail = (email?: string) => (email ?? '').toLowerCase() === DEMO_EMAIL;
const OAUTH_CALLBACK_PATH = '/api/instagram/callback';
const OAUTH_STATE_TTL = 30 * 60 * 1000;

function redirectUri() {
  return process.env.META_REDIRECT_URI ?? `http://localhost:4100${OAUTH_CALLBACK_PATH}`;
}

function stateCookieOptions() {
  return {
    httpOnly: true,
    secure: new URL(redirectUri()).protocol === 'https:',
    sameSite: 'lax' as const,
    path: OAUTH_CALLBACK_PATH,
  };
}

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
    private readonly ads: AdsService,
  ) {}

  // ─── GET /instagram/connect ────────────────────────────────────────────────
  // Mock modda POST /dev/connect URL'ini döner; gerçek modda Meta OAuth URL.
  @Get('connect')
  @UseGuards(JwtAuthGuard)
  getConnectUrl(@CurrentUser() user: AuthUser, @Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'no-store');
    const appId = process.env.META_APP_ID;
    if (!appId || !process.env.META_APP_SECRET) {
      if (process.env.NODE_ENV === 'production') {
        throw new ServiceUnavailableException('Instagram bağlantısı için Meta uygulaması yapılandırılmamış.');
      }
      return { mock: true };
    }

    if (!user.workspaceId) throw new BadRequestException('Çalışma alanı bulunamadı.');
    if (isDemoEmail(user.email)) throw new BadRequestException('Demo hesabına gerçek Instagram hesabı bağlanamaz. Kendi hesabınla giriş yap.');
    const state = signState(user.workspaceId);
    res.cookie(OAUTH_STATE_COOKIE, state, { ...stateCookieOptions(), maxAge: OAUTH_STATE_TTL });
    const params = new URLSearchParams({
      client_id: appId,
      redirect_uri: redirectUri(),
      scope: 'instagram_basic,instagram_manage_insights,instagram_manage_messages,instagram_manage_comments,pages_show_list,pages_read_engagement,pages_manage_metadata,business_management,ads_read,ads_management',
      response_type: 'code',
      state,
    });

    return { mock: false, oauthUrl: `https://www.facebook.com/dialog/oauth?${params}` };
  }

  // ─── GET /instagram/callback ───────────────────────────────────────────────
  // Meta OAuth callback: code → access token → InstagramAccount kaydet.
  @Get('callback')
  async handleCallback(
    @Query('code') code: string,
    @Query('error') error: string,
    @Query('state') state: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const settings = `${process.env.WEB_URL ?? 'http://localhost:3100'}/settings`;
    res.setHeader('Cache-Control', 'no-store');
    const cookie = req.headers.cookie?.split(';').some((part) => part.trim() === `${OAUTH_STATE_COOKIE}=${state}`);
    const workspaceId = cookie && verifyState(state);
    if (!workspaceId) return res.redirect(`${settings}?ig_error=bad_state`);
    const demoMember = await this.prisma.workspaceMember.findFirst({
      where: { workspaceId, user: { email: DEMO_EMAIL } },
      select: { userId: true },
    });
    if (demoMember) return res.redirect(`${settings}?ig_error=demo`);
    res.clearCookie(OAUTH_STATE_COOKIE, stateCookieOptions());

    if (error) {
      return res.redirect(`${settings}?ig_error=access_denied`);
    }
    if (!code) {
      return res.redirect(`${settings}?ig_error=missing_code`);
    }
    const appId = process.env.META_APP_ID;
    const appSecret = process.env.META_APP_SECRET;
    if (!appId || !appSecret) {
      return res.redirect(`${settings}?ig_error=callback_failed`);
    }

    try {
      const tokenEndpoint = `${graphBase()}/oauth/access_token`;
      const tokenRes = await axios.get<{ access_token: string }>(
        tokenEndpoint,
        {
          timeout: 15000,
          params: {
            client_id: appId,
            client_secret: appSecret,
            redirect_uri: redirectUri(),
            code,
          },
        },
      );

      const longRes = await axios.get<{ access_token: string; expires_in?: number }>(
        tokenEndpoint,
        {
          timeout: 15000,
          params: {
            grant_type: 'fb_exchange_token',
            client_id: appId,
            client_secret: appSecret,
            fb_exchange_token: tokenRes.data.access_token,
          },
        },
      );

      const longToken: string = longRes.data.access_token;
      const expiresIn: number = longRes.data.expires_in ?? 5183944;

      const tokenExpiresAt = new Date(Date.now() + expiresIn * 1000);
      const me = await axios
        .get<{ id?: string }>(`${graphBase()}/me`, { timeout: 15000, params: { fields: 'id', access_token: longToken } })
        .then((r) => r.data.id)
        .catch(() => undefined);
      // Reklam modülü için kullanıcı token'ı (IG hesabı olmasa da saklanır)
      await this.ads.saveConnection(workspaceId, longToken, tokenExpiresAt, me);

      const accounts = await listIgAccounts(longToken);
      if (!accounts.length) {
        return res.redirect(`${settings}?ig_error=no_ig_account`);
      }
      const result = await upsertIgAccounts(this.prisma, workspaceId, accounts, tokenExpiresAt, me);
      this.logger.log(`OAuth: ${result.imported.length} hesap bağlandı, ${result.skipped.length} atlandı`);

      return res.redirect(`${settings}?${result.imported.length ? 'ig_connected=1' : 'ig_error=account_in_use'}`);
    } catch {
      this.logger.error('Meta OAuth callback tamamlanamadı.');
      return res.redirect(`${settings}?ig_error=callback_failed`);
    }
  }

  // ─── POST /instagram/dev/connect ──────────────────────────────────────────
  // Mock mod: workspace'e sahte InstagramAccount oluşturur.
  @Post('dev/connect')
  @UseGuards(DevOnlyGuard, JwtAuthGuard)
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
          webhookEnabled: true,
        },
        orderBy: { connectedAt: 'desc' },
      });

      return { accounts };
    } catch (err: unknown) {
      this.logger.error('getAccounts hatası', err);
      throw err;
    }
  }

  // ─── POST /instagram/accounts/:id/webhook ─────────────────────────────────
  // Hesap için canlı DM/yorum olaylarını açar/kapatır (sayfa aboneliği).
  @Post('accounts/:id/webhook')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async setWebhook(
    @Param('id') id: string,
    @Body() dto: { enabled?: boolean },
    @CurrentUser() user: AuthUser,
  ) {
    const enabled = dto?.enabled === true;
    const account = await this.prisma.instagramAccount.findFirst({
      where: { id, workspaceId: user.workspaceId ?? '' },
      select: { id: true, facebookPageId: true, accessToken: true },
    });
    if (!account) throw new BadRequestException('Hesap bulunamadı.');
    if (process.env.META_APP_ID) {
      if (!account.facebookPageId || !account.accessToken) {
        throw new BadRequestException('Bu hesabın sayfa bağlantısı eksik; hesabı yeniden bağlayın.');
      }
      try {
        await setPageSubscription(account.facebookPageId, account.accessToken, enabled);
      } catch (err) {
        throw new BadRequestException(`Meta aboneliği değiştirilemedi: ${(err as Error).message}`);
      }
    }
    await this.prisma.instagramAccount.update({ where: { id }, data: { webhookEnabled: enabled } });
    return { id, webhookEnabled: enabled };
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
    const expectedToken = process.env.META_WEBHOOK_VERIFY_TOKEN;

    if (expectedToken && mode === 'subscribe' && verifyToken === expectedToken) {
      this.logger.log('Meta webhook doğrulandı');
      // Düz metin olarak challenge döndür
      return res.status(HttpStatus.OK).send(challenge);
    }

    this.logger.warn(`Webhook doğrulama başarısız: mode=${mode}`);
    return res.status(HttpStatus.FORBIDDEN).send('Doğrulama başarısız');
  }

  // ─── POST /instagram/webhook ───────────────────────────────────────────────
  // Meta'dan gelen gerçek event'leri işle.
  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  async handleWebhookEvent(@Req() req: Request, @Body() body: {
    object?: string;
    entry?: Array<{
      id: string;
      messaging?: Array<{
        sender: { id: string };
        recipient: { id: string };
        timestamp?: number;
        message?: { mid: string; text?: string; attachments?: unknown[]; is_echo?: boolean };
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
      // İmza: gerçek modda (META_APP_SECRET var) X-Hub-Signature-256 zorunlu
      if (!verifyMetaSignature(req)) {
        this.logger.warn('Webhook imzası geçersiz — olay reddedildi');
        throw new ForbiddenException('Geçersiz imza');
      }
      if (body.object !== 'instagram') {
        return { ok: true };
      }

      for (const entry of body.entry ?? []) {
        const igUserId = entry.id;

        // Hesabı igUserId ile bul
        const account = await this.prisma.instagramAccount.findUnique({
          where: { igUserId },
          select: { id: true, webhookEnabled: true },
        });

        if (!account) {
          this.logger.warn(`Webhook: igUserId=${igUserId} için hesap bulunamadı`);
          continue;
        }
        if (!account.webhookEnabled) continue;
        // Kendi gönderdiğimiz mesajların yankısını işleme

        // DM mesajları (messaging array)
        for (const messaging of entry.messaging ?? []) {
          if (messaging.message && !messaging.message.is_echo && messaging.sender.id !== igUserId) {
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
          if (change.field === 'comments' && change.value && change.value.from?.id !== igUserId) {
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
      if (err instanceof ForbiddenException) throw err;
      this.logger.error('Webhook event işleme hatası', err);
      // Meta 200 bekler, hata fırlatma
      return { ok: true };
    }
  }

  // ─── POST /instagram/dev/simulate-dm ──────────────────────────────────────
  // Webhook'tan gelmiş gibi DM event simüle eder (mock + test amaçlı).
  @Post('dev/simulate-dm')
  @UseGuards(DevOnlyGuard)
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
  @UseGuards(DevOnlyGuard)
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
