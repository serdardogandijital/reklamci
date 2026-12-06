import { PrismaService } from '../prisma/prisma.service';
import { graphGet } from '../instagram/meta-graph';

interface GraphMessage {
  id: string;
  message?: string;
  created_time: string;
  from?: { id: string; username?: string };
}
interface GraphConversation {
  id: string;
  updated_time: string;
  participants?: { data: Array<{ id: string; username?: string }> };
  messages?: { data: GraphMessage[] };
}

const CONV_LIMIT = 25;
const MSG_LIMIT = 20;

/**
 * Instagram Direct geçmişini (son 25 konuşma × son 20 mesaj) gelen kutusuna aktarır.
 * Yalnız okuma; hiçbir olay yayınlanmaz, içe aktarılan konuşmalarda AI kapalı başlar.
 */
export async function syncInbox(
  prisma: PrismaService,
  account: { id: string; igUserId: string; accessToken: string; facebookPageId: string | null },
): Promise<{ conversations: number; messages: number }> {
  if (!account.facebookPageId) throw new Error('Hesabın Facebook sayfası bilinmiyor; yeniden bağlayın.');
  const res = await graphGet<{ data?: GraphConversation[] }>(`${account.facebookPageId}/conversations`, account.accessToken, {
    platform: 'instagram',
    fields: `id,updated_time,participants,messages.limit(${MSG_LIMIT}){id,message,created_time,from}`,
    limit: CONV_LIMIT,
  });

  let convCount = 0;
  let msgCount = 0;
  for (const conv of res.data ?? []) {
    const other = conv.participants?.data.find((p) => p.id !== account.igUserId);
    if (!other) continue;
    const contact = await prisma.contact.upsert({
      where: { accountId_igScopedId: { accountId: account.id, igScopedId: other.id } },
      update: { username: other.username ?? undefined },
      create: { accountId: account.id, igScopedId: other.id, username: other.username ?? null },
    });
    const conversation = await prisma.conversation.upsert({
      where: { contactId: contact.id },
      update: { lastMessageAt: new Date(conv.updated_time) },
      create: { accountId: account.id, contactId: contact.id, aiEnabled: false, lastMessageAt: new Date(conv.updated_time) },
    });
    convCount += 1;

    const msgs = conv.messages?.data ?? [];
    const known = new Set(
      (
        await prisma.message.findMany({
          where: { conversationId: conversation.id, igMessageId: { in: msgs.map((m) => m.id) } },
          select: { igMessageId: true },
        })
      ).map((m) => m.igMessageId),
    );
    const fresh = msgs.filter((m) => !known.has(m.id));
    if (fresh.length) {
      await prisma.message.createMany({
        data: fresh.map((m) => {
          const inbound = m.from?.id !== account.igUserId;
          return {
            conversationId: conversation.id,
            direction: inbound ? 'INBOUND' : 'OUTBOUND',
            sender: inbound ? 'CONTACT' : 'HUMAN_OPERATOR',
            type: 'TEXT',
            text: m.message || (inbound ? '(medya)' : ''),
            igMessageId: m.id,
            createdAt: new Date(m.created_time),
          } as const;
        }),
      });
      msgCount += fresh.length;
    }
  }
  return { conversations: convCount, messages: msgCount };
}
