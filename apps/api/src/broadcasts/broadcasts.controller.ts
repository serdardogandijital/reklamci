import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser, AuthUser } from '../auth/current-user.decorator';
import { BroadcastsService } from './broadcasts.service';
import { CreateBroadcastDto } from './dto/create-broadcast.dto';
import { UpdateBroadcastDto } from './dto/update-broadcast.dto';

@UseGuards(JwtAuthGuard)
@Controller('broadcasts')
export class BroadcastsController {
  constructor(private readonly broadcastsService: BroadcastsService) {}

  // GET /api/broadcasts?accountId=
  @Get()
  async listBroadcasts(
    @Query('accountId') accountId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<any> {
    return this.broadcastsService.listBroadcasts(accountId, user.workspaceId!);
  }

  // POST /api/broadcasts
  @Post()
  async createBroadcast(
    @Body() rawDto: CreateBroadcastDto & { message?: any; segment?: any },
    @CurrentUser() user: AuthUser,
  ): Promise<any> {
    // Frontend string mesaj gönderebilir → message objesine dönüştür
    const dto: CreateBroadcastDto = {
      ...rawDto,
      message:
        typeof rawDto.message === 'string'
          ? { text: rawDto.message }
          : rawDto.message,
      // segment string (e.g. "all") ise objeye çevir
      segment:
        typeof rawDto.segment === 'string'
          ? {}
          : rawDto.segment,
    };
    return this.broadcastsService.createBroadcast(dto, user.workspaceId!);
  }

  // GET /api/broadcasts/:id → istatistik dahil
  @Get(':id')
  async getBroadcast(
    @Param('id') broadcastId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<any> {
    return this.broadcastsService.getBroadcast(broadcastId, user.workspaceId!);
  }

  // PATCH /api/broadcasts/:id
  @Patch(':id')
  async updateBroadcast(
    @Param('id') broadcastId: string,
    @Body() rawDto: UpdateBroadcastDto & { message?: any },
    @CurrentUser() user: AuthUser,
  ): Promise<any> {
    const dto: UpdateBroadcastDto = {
      ...rawDto,
      message:
        typeof rawDto.message === 'string'
          ? { text: rawDto.message }
          : rawDto.message,
    };
    return this.broadcastsService.updateBroadcast(broadcastId, dto, user.workspaceId!);
  }

  // POST /api/broadcasts/:id/send
  @Post(':id/send')
  async sendBroadcast(
    @Param('id') broadcastId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<any> {
    return this.broadcastsService.sendBroadcast(broadcastId, user.workspaceId!);
  }
}
