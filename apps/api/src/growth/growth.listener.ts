import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { GrowthService } from './growth.service';

/**
 * Instagram'dan gelen yorum event'lerini dinler.
 * Automations modülü ile çakışmamak için:
 * - Sadece AUTO_REPLY_COMMENT growth aracı aktifse işler
 * - Kendi event'ini yayar (automation.comment.reply)
 * - Automations modülü COMMENT_TO_DM tipini, bu listener AUTO_REPLY_COMMENT tipini yönetir
 */
@Injectable()
export class GrowthListener {
  constructor(private readonly growthService: GrowthService) {}

  @OnEvent('ig.comment.received')
  async yorumGeldi(veri: {
    accountId: string;
    commentId: string;
    postId: string;
    fromUsername: string;
    text: string;
  }) {
    await this.growthService.yorumuIsle({
      accountId: veri.accountId,
      commentId: veri.commentId,
      text: veri.text,
    });
  }
}
