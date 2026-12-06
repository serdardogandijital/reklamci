import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { InstagramService } from '../instagram/instagram.service';
import { SendGuard } from '../instagram/send-guard.service';
import { graphGet, metaErrorMessage } from '../instagram/meta-graph';

interface GraphComment {
  id: string;
  text?: string;
  username?: string;
  timestamp: string;
  like_count?: number;
  replies?: { data: Array<{ id: string; text?: string; username?: string; timestamp: string }> };
}

const MEDIA_LIMIT = 8;
const COMMENT_LIMIT = 15;

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly instagram: InstagramService,
    private readonly guard: SendGuard,
  ) {}

  private async account(workspaceId: string, accountId: string) {
    const acc = await this.prisma.instagramAccount.findFirst({ where: { id: accountId, workspaceId } });
    if (!acc) throw new NotFoundException('Instagram hesabı bulunamadı.');
    if (acc.igUserId.startsWith('mock_')) throw new BadRequestException('Gerçek bir Instagram hesabı seçin.');
    return acc;
  }

  /** Son gönderiler ve altlarındaki yorumlar (yanıtlarıyla). */
  async list(workspaceId: string, accountId: string) {
    const acc = await this.account(workspaceId, accountId);
    try {
      const media = await graphGet<{ data?: any[] }>(`${acc.igUserId}/media`, acc.accessToken, {
        fields: 'id,caption,media_type,media_product_type,permalink,thumbnail_url,media_url,timestamp,comments_count',
        limit: MEDIA_LIMIT,
      });
      const withComments = (media.data ?? []).filter((m) => (m.comments_count ?? 0) > 0);
      return await Promise.all(
        withComments.map(async (m) => {
          const c = await graphGet<{ data?: GraphComment[] }>(`${m.id}/comments`, acc.accessToken, {
            fields: 'id,text,username,timestamp,like_count,replies{id,text,username,timestamp}',
            limit: COMMENT_LIMIT,
          }).catch(() => ({ data: [] as GraphComment[] }));
          return {
            id: m.id,
            caption: String(m.caption ?? '').slice(0, 160),
            permalink: m.permalink ?? null,
            thumbnail: m.thumbnail_url ?? m.media_url ?? null,
            timestamp: m.timestamp,
            commentsCount: m.comments_count ?? 0,
            comments: (c.data ?? []).map((x) => ({
              id: x.id,
              text: x.text ?? '',
              username: x.username ?? '',
              timestamp: x.timestamp,
              likes: x.like_count ?? 0,
              replies: (x.replies?.data ?? []).map((r) => ({ id: r.id, text: r.text ?? '', username: r.username ?? '', timestamp: r.timestamp })),
              repliedByUs: (x.replies?.data ?? []).some((r) => r.username === acc.username),
            })),
          };
        }),
      );
    } catch (err) {
      throw new BadRequestException(metaErrorMessage(err));
    }
  }

  /** Yorumun bu hesabın gönderisine ait olduğunu doğrula — başka hesabın yorumuna dokunma. */
  private async assertOwnComment(acc: { igUserId: string; accessToken: string }, commentId: string) {
    if (!/^\d+$/.test(commentId)) throw new BadRequestException('Geçersiz yorum.');
    const c = await graphGet<{ media?: { id: string; owner?: { id: string } } }>(commentId, acc.accessToken, { fields: 'media{id,owner}' }).catch(
      (err) => {
        throw new BadRequestException(metaErrorMessage(err));
      },
    );
    if (c.media?.owner?.id && c.media.owner.id !== acc.igUserId) throw new ForbiddenException('Bu yorum bu hesabın gönderisine ait değil.');
  }

  async reply(workspaceId: string, accountId: string, commentId: string, text: string, isPrivate: boolean) {
    const clean = String(text ?? '').trim();
    if (!clean || clean.length > 1000) throw new BadRequestException('Yanıt metni 1-1000 karakter olmalı.');
    const acc = await this.account(workspaceId, accountId);
    await this.assertOwnComment(acc, commentId);
    const kind = isPrivate ? 'private' : 'public';
    const allowed = this.guard.allowCommentReply(acc.id, commentId, kind);
    if (!allowed.ok) throw new BadRequestException(`Gönderilmedi: ${allowed.reason}`);
    try {
      if (isPrivate) await this.instagram.sendPrivateReplyToComment(acc.id, commentId, { text: clean });
      else await this.instagram.replyToComment(acc.id, commentId, clean);
    } catch (err) {
      this.guard.reportError(acc.id, err);
      throw new BadRequestException(metaErrorMessage(err));
    }
    return { ok: true, commentId, kind };
  }
}
