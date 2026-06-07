/**
 * AI Agent controller.
 * Tüm endpoint'ler JWT korumalı.
 */

import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser, AuthUser } from '../auth/current-user.decorator';
import { AiAgentService } from './ai-agent.service';
import {
  CreateAiAgentDto,
  UpdateAiAgentDto,
  AddDocumentDto,
  SimulateDto,
} from './dto';

@Controller('ai-agent')
@UseGuards(JwtAuthGuard)
export class AiAgentController {
  constructor(private readonly agentSvc: AiAgentService) {}

  /** GET /api/ai-agent?accountId= — Agent config + doküman listesi */
  @Get()
  async getAgent(
    @Query('accountId') accountId: string,
    @CurrentUser() user: AuthUser,
  ) {
    if (!accountId) throw new BadRequestException('accountId zorunlu.');
    if (!user.workspaceId) throw new BadRequestException('workspaceId yok.');
    return this.agentSvc.getAgent(accountId, user.workspaceId);
  }

  /** POST /api/ai-agent — Yeni agent oluştur */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createAgent(
    @Body() dto: CreateAiAgentDto,
    @CurrentUser() user: AuthUser,
  ) {
    if (!dto.accountId) throw new BadRequestException('accountId zorunlu.');
    if (!user.workspaceId) throw new BadRequestException('workspaceId yok.');
    return this.agentSvc.createAgent(dto, user.workspaceId);
  }

  /** PATCH /api/ai-agent/:id — Agent güncelle */
  @Patch(':id')
  async updateAgent(
    @Param('id') id: string,
    @Body() dto: UpdateAiAgentDto,
    @CurrentUser() user: AuthUser,
  ) {
    if (!user.workspaceId) throw new BadRequestException('workspaceId yok.');
    return this.agentSvc.updateAgent(id, dto, user.workspaceId);
  }

  /** GET /api/ai-agent/:id/status — Eğitim durumu */
  @Get(':id/status')
  async getStatus(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
  ) {
    if (!user.workspaceId) throw new BadRequestException('workspaceId yok.');
    return this.agentSvc.getTrainingStatus(id, user.workspaceId);
  }

  /** POST /api/ai-agent/:id/documents — Doküman + embedding ekle */
  @Post(':id/documents')
  @HttpCode(HttpStatus.CREATED)
  async addDocument(
    @Param('id') id: string,
    @Body() dto: AddDocumentDto,
    @CurrentUser() user: AuthUser,
  ) {
    if (!dto.title || !dto.rawText) {
      throw new BadRequestException('title ve rawText zorunlu.');
    }
    if (!user.workspaceId) throw new BadRequestException('workspaceId yok.');
    return this.agentSvc.addDocument(id, dto, user.workspaceId);
  }

  /** GET /api/ai-agent/:id/documents — Doküman listesi */
  @Get(':id/documents')
  async listDocuments(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
  ) {
    if (!user.workspaceId) throw new BadRequestException('workspaceId yok.');
    return this.agentSvc.listDocuments(id, user.workspaceId);
  }

  /** POST /api/ai-agent/:id/train — Eğitim başlat */
  @Post(':id/train')
  @HttpCode(HttpStatus.ACCEPTED)
  async train(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
  ) {
    if (!user.workspaceId) throw new BadRequestException('workspaceId yok.');
    return this.agentSvc.startTraining(id, user.workspaceId);
  }

  /** POST /api/ai-agent/:id/simulate — Mesaj simüle et */
  @Post(':id/simulate')
  async simulate(
    @Param('id') id: string,
    @Body() dto: SimulateDto,
    @CurrentUser() user: AuthUser,
  ) {
    if (!dto.message) throw new BadRequestException('message zorunlu.');
    if (!user.workspaceId) throw new BadRequestException('workspaceId yok.');
    return this.agentSvc.simulate(id, dto.message, user.workspaceId);
  }

  // ─── ChatGPT tarzı kalıcı sohbet ───

  /** POST /api/ai-agent/:id/chat/sessions — Yeni sohbet oturumu */
  @Post(':id/chat/sessions')
  @HttpCode(HttpStatus.CREATED)
  async createChatSession(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
  ) {
    if (!user.workspaceId) throw new BadRequestException('workspaceId yok.');
    return this.agentSvc.createChatSession(id, user.workspaceId);
  }

  /** GET /api/ai-agent/:id/chat/sessions — Oturum listesi */
  @Get(':id/chat/sessions')
  async listChatSessions(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
  ) {
    if (!user.workspaceId) throw new BadRequestException('workspaceId yok.');
    return this.agentSvc.listChatSessions(id, user.workspaceId);
  }

  /** GET /api/ai-agent/chat/sessions/:sessionId/messages — Oturum mesajları */
  @Get('chat/sessions/:sessionId/messages')
  async getChatMessages(
    @Param('sessionId') sessionId: string,
    @CurrentUser() user: AuthUser,
  ) {
    if (!user.workspaceId) throw new BadRequestException('workspaceId yok.');
    return this.agentSvc.getChatMessages(sessionId, user.workspaceId);
  }

  /** POST /api/ai-agent/chat/sessions/:sessionId/messages — Mesaj gönder */
  @Post('chat/sessions/:sessionId/messages')
  @HttpCode(HttpStatus.OK)
  async sendChatMessage(
    @Param('sessionId') sessionId: string,
    @Body() dto: SimulateDto,
    @CurrentUser() user: AuthUser,
  ) {
    if (!dto.message) throw new BadRequestException('message zorunlu.');
    if (!user.workspaceId) throw new BadRequestException('workspaceId yok.');
    return this.agentSvc.sendChatMessage(sessionId, dto.message, user.workspaceId);
  }

  /** DELETE /api/ai-agent/chat/sessions/:sessionId — Oturumu sil */
  @Delete('chat/sessions/:sessionId')
  async deleteChatSession(
    @Param('sessionId') sessionId: string,
    @CurrentUser() user: AuthUser,
  ) {
    if (!user.workspaceId) throw new BadRequestException('workspaceId yok.');
    return this.agentSvc.deleteChatSession(sessionId, user.workspaceId);
  }
}
