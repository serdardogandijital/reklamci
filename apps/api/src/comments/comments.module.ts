import { Module } from '@nestjs/common';
import { InstagramModule } from '../instagram/instagram.module';
import { CommentsController } from './comments.controller';
import { CommentsService } from './comments.service';

/** Yorumlar: kendi gönderilerindeki yorumları listele, herkese açık / özel yanıt ver (instagram_manage_comments) */
@Module({
  imports: [InstagramModule],
  controllers: [CommentsController],
  providers: [CommentsService],
})
export class CommentsModule {}
