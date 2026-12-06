import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../auth/current-user.decorator';
import { CommentsService } from './comments.service';

@Controller('comments')
@UseGuards(JwtAuthGuard)
export class CommentsController {
  constructor(private readonly service: CommentsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query('accountId') accountId: string): Promise<unknown> {
    return this.service.list(user.workspaceId as string, accountId);
  }

  @Post(':commentId/reply')
  reply(
    @CurrentUser() user: AuthUser,
    @Param('commentId') commentId: string,
    @Body() dto: { accountId?: string; text?: string; private?: boolean },
  ): Promise<unknown> {
    return this.service.reply(user.workspaceId as string, String(dto?.accountId ?? ''), commentId, String(dto?.text ?? ''), dto?.private === true);
  }
}
