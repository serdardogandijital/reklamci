import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser, AuthUser } from '../auth/current-user.decorator';
import { InboxService } from './inbox.service';
import { ReplyDto } from './dto/reply.dto';
import { UpdateConversationDto } from './dto/update-conversation.dto';

@UseGuards(JwtAuthGuard)
@Controller('inbox')
export class InboxController {
  constructor(private readonly inboxService: InboxService) {}

  // GET /api/inbox/conversations?accountId=&status=
  @Get('conversations')
  async listConversations(
    @Query('accountId') accountId: string,
    @Query('status') status: string,
    @CurrentUser() user: AuthUser,
  ): Promise<any> {
    return this.inboxService.listConversations(accountId, user.workspaceId!, status);
  }

  // POST /api/inbox/sync?accountId=
  @Post('sync')
  async sync(@Query('accountId') accountId: string, @CurrentUser() user: AuthUser): Promise<any> {
    return this.inboxService.sync(accountId, user.workspaceId!);
  }

  // GET /api/inbox/conversations/:id/messages
  @Get('conversations/:id/messages')
  async getMessages(
    @Param('id') conversationId: string,
    @Query('accountId') accountId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<any> {
    return this.inboxService.getMessages(conversationId, accountId, user.workspaceId!);
  }

  // POST /api/inbox/conversations/:id/reply
  @Post('conversations/:id/reply')
  async reply(
    @Param('id') conversationId: string,
    @Query('accountId') accountId: string,
    @Body(new ValidationPipe({ whitelist: true })) dto: ReplyDto,
    @CurrentUser() user: AuthUser,
  ): Promise<any> {
    return this.inboxService.replyToConversation(
      conversationId,
      dto.text,
      accountId,
      user.workspaceId!,
    );
  }

  // PATCH /api/inbox/conversations/:id
  @Patch('conversations/:id')
  async updateConversation(
    @Param('id') conversationId: string,
    @Query('accountId') accountId: string,
    @Body(new ValidationPipe({ whitelist: true })) dto: UpdateConversationDto,
    @CurrentUser() user: AuthUser,
  ): Promise<any> {
    return this.inboxService.updateConversation(
      conversationId,
      dto,
      accountId,
      user.workspaceId!,
    );
  }
}
