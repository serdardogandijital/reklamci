import { SendGuard } from './send-guard.service';

const HOUR = 3600_000;

function make(opts: { lastInboundAgoMs?: number | null; accountCount?: number; recent?: string[] }) {
  const prisma = {
    message: {
      findFirst: async () =>
        opts.lastInboundAgoMs == null ? null : { createdAt: new Date(Date.now() - opts.lastInboundAgoMs) },
      count: async () => opts.accountCount ?? 0,
      findMany: async () => (opts.recent ?? []).map((text) => ({ text })),
    },
  };
  return new SendGuard(prisma as never);
}

const base = { accountId: 'a', conversationId: 'c', text: 'merhaba', source: 'automation' as const };

describe('SendGuard', () => {
  it('24 saat penceresi içinde izin verir', async () => {
    expect((await make({ lastInboundAgoMs: HOUR }).allowDm(base)).ok).toBe(true);
  });

  it('pencere dışında ve hiç gelen mesaj yokken engeller', async () => {
    expect((await make({ lastInboundAgoMs: 25 * HOUR }).allowDm(base)).ok).toBe(false);
    expect((await make({ lastInboundAgoMs: null }).allowDm(base)).ok).toBe(false);
  });

  it('saatlik tavan ve aynı metin tekrarını engeller', async () => {
    expect((await make({ lastInboundAgoMs: HOUR, accountCount: 500 }).allowDm(base)).ok).toBe(false);
    expect((await make({ lastInboundAgoMs: HOUR, recent: ['merhaba'] }).allowDm(base)).ok).toBe(false);
  });

  it('bir yoruma türü başına tek yanıt', () => {
    const g = make({});
    expect(g.allowCommentReply('a', 'yorum1', 'private').ok).toBe(true);
    expect(g.allowCommentReply('a', 'yorum1', 'private').ok).toBe(false);
    expect(g.allowCommentReply('a', 'yorum1', 'public').ok).toBe(true);
  });

  it('Meta politika hatasında hesabı susturur', async () => {
    const g = make({ lastInboundAgoMs: HOUR });
    g.reportError('a', { response: { data: { error: { code: 368 } } } });
    expect((await g.allowDm(base)).ok).toBe(false);
    expect(g.allowCommentReply('a', 'y2', 'public').ok).toBe(false);
  });
});
