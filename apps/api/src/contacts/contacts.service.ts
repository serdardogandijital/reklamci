import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateContactDto } from './dto/update-contact.dto';
import { ImportRowDto } from './dto/import-contacts.dto';

@Injectable()
export class ContactsService {
  constructor(private readonly prisma: PrismaService) {}

  // Workspace'e ait hesap kontrolü
  private async validateAccount(accountId: string, workspaceId: string): Promise<any> {
    const account = await this.prisma.instagramAccount.findFirst({
      where: { id: accountId, workspaceId },
    });
    if (!account) {
      throw new ForbiddenException('Bu hesaba erişim yetkiniz yok.');
    }
    return account;
  }

  // GET /api/contacts?accountId=&search=&tag=&page=
  async listContacts(
    accountId: string,
    workspaceId: string,
    search?: string,
    tag?: string,
    page = 1,
    limit = 20,
  ): Promise<any> {
    await this.validateAccount(accountId, workspaceId);

    const skip = (page - 1) * limit;

    const where: any = { accountId };

    // Arama: username veya name üzerinden
    if (search) {
      where.OR = [
        { username: { contains: search, mode: 'insensitive' } },
        { name: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Tag filtresi
    if (tag) {
      where.tags = { some: { tag } };
    }

    const [contacts, total] = await this.prisma.$transaction([
      this.prisma.contact.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { tags: true },
      }),
      this.prisma.contact.count({ where }),
    ]);

    return {
      data: contacts.map((c) => ({
        ...c,
        tags: c.tags.map((t) => t.tag),
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  // GET /api/contacts/:id
  async getContact(contactId: string, workspaceId: string): Promise<any> {
    const contact = await this.prisma.contact.findUnique({
      where: { id: contactId },
      include: { tags: true, conversation: true },
    });

    if (!contact) {
      throw new NotFoundException('Contact bulunamadı.');
    }

    // Workspace erişim kontrolü
    await this.validateAccount(contact.accountId, workspaceId);

    return {
      ...contact,
      tags: contact.tags.map((t) => t.tag),
    };
  }

  // PATCH /api/contacts/:id
  async updateContact(
    contactId: string,
    dto: UpdateContactDto,
    workspaceId: string,
  ): Promise<any> {
    const contact = await this.prisma.contact.findUnique({
      where: { id: contactId },
    });
    if (!contact) {
      throw new NotFoundException('Contact bulunamadı.');
    }

    await this.validateAccount(contact.accountId, workspaceId);

    const updated = await this.prisma.contact.update({
      where: { id: contactId },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.fields !== undefined && { fields: dto.fields }),
      },
      include: { tags: true },
    });

    return { ...updated, tags: updated.tags.map((t) => t.tag) };
  }

  // POST /api/contacts/:id/tags
  async addTag(contactId: string, tag: string, workspaceId: string) {
    const contact = await this.prisma.contact.findUnique({
      where: { id: contactId },
    });
    if (!contact) {
      throw new NotFoundException('Contact bulunamadı.');
    }

    await this.validateAccount(contact.accountId, workspaceId);

    // upsert: aynı tag iki kez eklenmez
    await this.prisma.contactTag.upsert({
      where: { contactId_tag: { contactId, tag } },
      create: { contactId, tag },
      update: {},
    });

    return { message: `'${tag}' etiketi eklendi.` };
  }

  // DELETE /api/contacts/:id/tags/:tag
  async removeTag(contactId: string, tag: string, workspaceId: string) {
    const contact = await this.prisma.contact.findUnique({
      where: { id: contactId },
    });
    if (!contact) {
      throw new NotFoundException('Contact bulunamadı.');
    }

    await this.validateAccount(contact.accountId, workspaceId);

    await this.prisma.contactTag.deleteMany({
      where: { contactId, tag },
    });

    return { message: `'${tag}' etiketi silindi.` };
  }

  // GET /api/contacts/export?accountId= → CSV
  async exportContactsCsv(
    accountId: string,
    workspaceId: string,
  ): Promise<string> {
    await this.validateAccount(accountId, workspaceId);

    const contacts = await this.prisma.contact.findMany({
      where: { accountId },
      include: { tags: true },
      orderBy: { createdAt: 'desc' },
    });

    // CSV başlık
    const header = 'id,igScopedId,username,name,tags,createdAt';
    const rows = contacts.map((c) => {
      const tags = c.tags.map((t) => t.tag).join('|');
      // Virgüllü değerleri tırnak içine al
      const safeUsername = `"${(c.username ?? '').replace(/"/g, '""')}"`;
      const safeName = `"${(c.name ?? '').replace(/"/g, '""')}"`;
      return `${c.id},${c.igScopedId},${safeUsername},${safeName},"${tags}",${c.createdAt.toISOString()}`;
    });

    return [header, ...rows].join('\n');
  }

  // POST /api/contacts/import
  async importContacts(
    accountId: string,
    rows: ImportRowDto[],
    workspaceId: string,
  ) {
    await this.validateAccount(accountId, workspaceId);

    let created = 0;
    let updated = 0;
    let skipped = 0;

    for (const row of rows) {
      // igScopedId yoksa username'i geçici IGSID olarak kullan (test senaryosu)
      const igScopedId = row.igScopedId ?? `import_${row.username}`;

      try {
        const existing = await this.prisma.contact.findUnique({
          where: { accountId_igScopedId: { accountId, igScopedId } },
        });

        if (existing) {
          await this.prisma.contact.update({
            where: { id: existing.id },
            data: {
              username: row.username,
              name: row.name,
            },
          });
          updated++;
        } else {
          await this.prisma.contact.create({
            data: {
              accountId,
              igScopedId,
              username: row.username,
              name: row.name,
            },
          });
          created++;
        }
      } catch {
        skipped++;
      }
    }

    return { created, updated, skipped, total: rows.length };
  }
}
