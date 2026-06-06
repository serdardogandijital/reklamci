import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  ValidationPipe,
  Res,
} from '@nestjs/common';
import { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser, AuthUser } from '../auth/current-user.decorator';
import { ContactsService } from './contacts.service';
import { UpdateContactDto } from './dto/update-contact.dto';
import { TagDto } from './dto/tag.dto';
import { ImportContactsDto } from './dto/import-contacts.dto';

@UseGuards(JwtAuthGuard)
@Controller('contacts')
export class ContactsController {
  constructor(private readonly contactsService: ContactsService) {}

  // GET /api/contacts/export?accountId= — özel route, :id'den önce olmalı
  @Get('export')
  async exportCsv(
    @Query('accountId') accountId: string,
    @CurrentUser() user: AuthUser,
    @Res() res: Response,
  ) {
    const csv = await this.contactsService.exportContactsCsv(
      accountId,
      user.workspaceId!,
    );
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="contacts.csv"');
    res.send(csv);
  }

  // POST /api/contacts/import
  @Post('import')
  async importContacts(
    @Body(new ValidationPipe({ whitelist: true })) dto: ImportContactsDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.contactsService.importContacts(
      dto.accountId,
      dto.rows,
      user.workspaceId!,
    );
  }

  // GET /api/contacts?accountId=&search=&tag=&page=
  @Get()
  async listContacts(
    @Query('accountId') accountId: string,
    @Query('search') search: string,
    @Query('tag') tag: string,
    @Query('page') page: string,
    @CurrentUser() user: AuthUser,
  ): Promise<any> {
    return this.contactsService.listContacts(
      accountId,
      user.workspaceId!,
      search,
      tag,
      page ? parseInt(page, 10) : 1,
    );
  }

  // GET /api/contacts/:id
  @Get(':id')
  async getContact(
    @Param('id') contactId: string,
    @CurrentUser() user: AuthUser,
  ): Promise<any> {
    return this.contactsService.getContact(contactId, user.workspaceId!);
  }

  // PATCH /api/contacts/:id
  @Patch(':id')
  async updateContact(
    @Param('id') contactId: string,
    @Body(new ValidationPipe({ whitelist: true })) dto: UpdateContactDto,
    @CurrentUser() user: AuthUser,
  ): Promise<any> {
    return this.contactsService.updateContact(contactId, dto, user.workspaceId!);
  }

  // POST /api/contacts/:id/tags
  @Post(':id/tags')
  async addTag(
    @Param('id') contactId: string,
    @Body(new ValidationPipe({ whitelist: true })) dto: TagDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.contactsService.addTag(contactId, dto.tag, user.workspaceId!);
  }

  // DELETE /api/contacts/:id/tags/:tag
  @Delete(':id/tags/:tag')
  async removeTag(
    @Param('id') contactId: string,
    @Param('tag') tag: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.contactsService.removeTag(contactId, tag, user.workspaceId!);
  }
}
