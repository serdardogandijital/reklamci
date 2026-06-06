// automations.controller.ts — REST endpoint'leri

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
import { AutomationsService } from './automations.service';
import {
  CreateAutomationDto,
  UpdateAutomationDto,
  TestAutomationDto,
  GenerateAutomationDto,
} from './dto/automation.dto';

@UseGuards(JwtAuthGuard)
@Controller('automations')
export class AutomationsController {
  constructor(private readonly service: AutomationsService) {}

  // GET /api/automations?accountId=
  @Get()
  findAll(
    @Query('accountId') accountId: string,
    @CurrentUser() user: AuthUser,
  ) {
    if (!accountId) throw new BadRequestException('accountId gerekli.');
    if (!user.workspaceId) throw new BadRequestException('Workspace bulunamadı.');
    return this.service.findAll(accountId, user.workspaceId);
  }

  // GET /api/automations/:id
  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    if (!user.workspaceId) throw new BadRequestException('Workspace bulunamadı.');
    return this.service.findOne(id, user.workspaceId);
  }

  // POST /api/automations (accountId: query veya body'den kabul edilir)
  @Post()
  create(
    @Query('accountId') qAccountId: string,
    @Body() dto: CreateAutomationDto & { accountId?: string; keywords?: string[]; isActive?: boolean },
    @CurrentUser() user: AuthUser,
  ) {
    const accountId = qAccountId ?? dto.accountId;
    if (!accountId) throw new BadRequestException('accountId gerekli.');
    if (!user.workspaceId) throw new BadRequestException('Workspace bulunamadı.');
    if (!dto.name) throw new BadRequestException('name gerekli.');
    if (!dto.triggerType) throw new BadRequestException('triggerType gerekli.');

    // Frontend düz keywords dizisi gönderebilir → triggerConfig'e taşı
    const normalizedDto: CreateAutomationDto = {
      name: dto.name,
      type: dto.type,
      triggerType: dto.triggerType,
      enabled: dto.enabled ?? (dto.isActive as boolean | undefined),
      triggerConfig: dto.triggerConfig ?? (dto.keywords?.length ? { keywords: dto.keywords } : {}),
      flow: dto.flow ? AutomationsController.normalizeFlow(dto.flow) : undefined,
    };

    return this.service.create(accountId, user.workspaceId, normalizedDto);
  }

  // PATCH /api/automations/:id
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateAutomationDto & { isActive?: boolean },
    @CurrentUser() user: AuthUser,
  ) {
    if (!user.workspaceId) throw new BadRequestException('Workspace bulunamadı.');

    // isActive → enabled normalizasyonu
    const normalizedDto: UpdateAutomationDto = {
      ...dto,
      enabled: dto.enabled ?? (dto.isActive as boolean | undefined),
    };

    return this.service.update(id, user.workspaceId, normalizedDto);
  }

  // DELETE /api/automations/:id
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    if (!user.workspaceId) throw new BadRequestException('Workspace bulunamadı.');
    return this.service.remove(id, user.workspaceId);
  }

  // POST /api/automations/:id/test
  @Post(':id/test')
  testFlow(
    @Param('id') id: string,
    @Body() dto: TestAutomationDto,
    @CurrentUser() user: AuthUser,
  ) {
    if (!user.workspaceId) throw new BadRequestException('Workspace bulunamadı.');
    if (!dto.sampleInput) throw new BadRequestException('sampleInput gerekli.');
    return this.service.testFlow(id, user.workspaceId, dto.sampleInput);
  }

  // POST /api/automations/generate
  @Post('generate')
  @HttpCode(HttpStatus.OK)
  async generateWithAI(
    @Body() dto: GenerateAutomationDto,
    @CurrentUser() user: AuthUser,
  ) {
    if (!dto.prompt) throw new BadRequestException('prompt gerekli.');
    if (!user.workspaceId) throw new BadRequestException('Workspace bulunamadı.');
    const flow = await this.service.generateWithAI(dto.prompt, user.workspaceId);
    return { flow };
  }

  /**
   * Frontend ReactFlow formatı (nodes[]={id,type,data:{text},position}) varsa
   * backend AutomationFlow formatına (nodes[]={id,type,text}) çevirir.
   */
  private static normalizeFlow(flow: any): any {
    if (!flow?.nodes) return flow;
    return {
      ...flow,
      nodes: flow.nodes.map((n: any) => ({
        id: n.id,
        type: n.type,
        text: n.text ?? n.data?.text,
        seconds: n.seconds ?? n.data?.seconds,
        buttons: n.buttons ?? n.data?.buttons,
        condition: n.condition ?? n.data?.condition,
        action: n.action ?? n.data?.action,
        next: n.next ?? undefined,
      })),
    };
  }
}
