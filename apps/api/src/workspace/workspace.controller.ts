import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser, AuthUser } from '../auth/current-user.decorator';
import { WorkspaceService } from './workspace.service';

@UseGuards(JwtAuthGuard)
@Controller('workspace')
export class WorkspaceController {
  constructor(private svc: WorkspaceService) {}

  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.svc.get(user.workspaceId!);
  }

  @Patch()
  rename(@CurrentUser() user: AuthUser, @Body('name') name: string) {
    return this.svc.rename(user.workspaceId!, name);
  }
}
