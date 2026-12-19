import { Injectable, Logger } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { CreditsService } from '../credits/credits.service';
import { creditPackages } from './shopier-packages';
import { MailService, mailLayout } from '../mail/mail.service';

export interface ShopierResult {
  email?: string;
  orderid?: string | number;
  price?: string | number;
  buyername?: string;
  buyersurname?: string;
  productcount?: string | number;
  productid?: string | number;
  productlist?: unknown;
  chartdetails?: unknown;
  customernote?: string;
  istest?: string | number;
}

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

@Injectable()
export class ShopierService {
  private readonly log = new Logger('Shopier');

  constructor(
    private readonly prisma: PrismaService,
    private readonly credits: CreditsService,
    private readonly mail: MailService,
  ) {}

  /** "Kredin yüklendi" e-postası. Beklenmez, asla fırlatmaz; anahtar yoksa atlanır. */
  private notifyCredited(workspaceId: string, credits: number, balance: number) {
    if (!this.mail.enabled) return;
    const web = (process.env.WEB_URL ?? 'http://localhost:3100').replace(/\/+$/, '');
    this.prisma.workspace
      .findUnique({ where: { id: workspaceId }, select: { owner: { select: { email: true } } } })
      .then((ws) => {
        if (!ws?.owner.email) return;
        const html = mailLayout(
          'Kredin yüklendi',
          [`Hesabına ${credits} kredi yüklendi. Güncel bakiyen: ${balance} kredi.`, 'Teşekkür ederiz!'],
          { label: 'Panele git', url: `${web}/dashboard` },
        );
        return this.mail.send({ to: ws.owner.email, subject: `${credits} kredi hesabına yüklendi`, html });
      })
      .catch((e: Error) => this.log.warn(`Kredi e-postası gönderilemedi: ${e.message}`));
  }

  /** OSB imzası: hmac_sha256(res + kullanıcıAdı, şifre). Kimlik yoksa hiçbir bildirim kabul edilmez. */
  verify(res: string, hash: string): ShopierResult | null {
    const user = process.env.SHOPIER_OSB_USER;
    const key = process.env.SHOPIER_OSB_KEY;
    if (!user || !key || !res || !hash) return null;
    const expected = Buffer.from(
      createHmac('sha256', key)
        .update(res + user)
        .digest('hex'),
    );
    const given = Buffer.from(String(hash).toLowerCase());
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
    try {
      return JSON.parse(Buffer.from(res, 'base64').toString('utf8')) as ShopierResult;
    } catch {
      return null;
    }
  }

  /** Siparişteki paketlerin toplam kredisi: chartdetails [{id, quantity}] varsa adetli, yoksa productid/productlist. */
  private creditsFor(r: ShopierResult): { ids: string[]; credits: number } {
    const paketler = new Map(creditPackages().map((p) => [p.productId, p.credits]));
    const sepet = Array.isArray(r.chartdetails) ? (r.chartdetails as { id?: unknown; quantity?: unknown }[]) : [];
    if (sepet.length) {
      const ids = sepet.map((x) => String(x?.id ?? ''));
      const credits = sepet.reduce(
        (t, x) => t + (paketler.get(String(x?.id ?? '')) ?? 0) * Math.max(1, Math.trunc(Number(x?.quantity) || 1)),
        0,
      );
      return { ids, credits };
    }
    const text = `${r.productid ?? ''} ${typeof r.productlist === 'string' ? r.productlist : JSON.stringify(r.productlist ?? '')}`;
    const ids = [...new Set(text.match(/\d{5,}/g) ?? [])];
    const bulunan = ids.filter((id) => paketler.has(id));
    if (bulunan.length === 1) {
      const adet = Math.max(1, Math.trunc(Number(r.productcount) || 1));
      return { ids, credits: (paketler.get(bulunan[0]) ?? 0) * adet };
    }
    return { ids, credits: bulunan.reduce((t, id) => t + (paketler.get(id) ?? 0), 0) };
  }

  private async findWorkspace(emails: string[]): Promise<string | null> {
    for (const email of emails) {
      const m = await this.prisma.workspaceMember.findFirst({
        where: { user: { email: { equals: email, mode: 'insensitive' } } },
        orderBy: { createdAt: 'asc' },
        select: { workspaceId: true },
      });
      if (m) return m.workspaceId;
    }
    return null;
  }

  /** Bildirimi işler. Aynı sipariş birden çok kez gelebilir: orderId benzersiz, ikinci gelişte hiçbir şey yapılmaz. */
  async handle(r: ShopierResult): Promise<void> {
    const orderId = String(r.orderid ?? '').trim();
    if (!orderId) return;
    const email = String(r.email ?? '')
      .trim()
      .toLowerCase();
    const istest = String(r.istest ?? '0') === '1';
    const { ids, credits } = this.creditsFor(r);
    // OSB mağazanın tüm siparişlerini bildirir; kredi paketi olmayanları (başka ürün satışları) hiç saklama.
    if (!credits && !istest) return;
    const notEpostalari = (String(r.customernote ?? '').match(EMAIL_RE) ?? []).map((e) =>
      e.toLowerCase(),
    );
    const workspaceId =
      istest || !credits
        ? null
        : await this.findWorkspace([email, ...notEpostalari].filter(Boolean));
    const status = istest ? 'test' : workspaceId ? 'granted' : 'unmatched';

    const kayit = await this.prisma.shopierOrder
      .create({
        data: {
          orderId,
          email,
          buyerName: [r.buyername, r.buyersurname].filter(Boolean).join(' ') || null,
          productIds: ids.join(','),
          price: r.price != null ? String(r.price) : null,
          credits,
          status,
          workspaceId,
          raw: JSON.parse(JSON.stringify(r)),
        },
      })
      .catch((e: { code?: string }) => {
        if (e?.code === 'P2002') return null; // daha önce işlendi
        throw e;
      });
    if (!kayit) return;

    if (status === 'granted' && workspaceId) {
      try {
        const balance = await this.credits.change(
          workspaceId,
          credits,
          'purchase',
          `shopier:${orderId}`,
          `Shopier sipariş ${orderId}`,
        );
        this.notifyCredited(workspaceId, credits, balance);
      } catch (err) {
        this.log.error(`Shopier ${orderId} kredi yüklenemedi: ${(err as Error).message}`);
        await this.prisma.shopierOrder.update({
          where: { orderId },
          data: { status: 'error', note: (err as Error).message.slice(0, 200) },
        });
      }
    }
    this.log.log(`Shopier ${orderId}: ${status} (${credits} kredi)`);
  }

  /** Yönetici: eşleşmeyen siparişi bir kullanıcıya bağlayıp krediyi yükler. */
  async assign(orderId: string, email: string): Promise<{ balance: number }> {
    const o = await this.prisma.shopierOrder.findUnique({ where: { orderId } });
    if (!o || !['unmatched', 'error'].includes(o.status) || o.credits <= 0)
      throw new Error('Sipariş bağlanabilir durumda değil.');
    const ws = await this.findWorkspace([email.trim().toLowerCase()]);
    if (!ws) throw new Error('Bu e-postayla kullanıcı yok.');
    const done = await this.prisma.shopierOrder.updateMany({
      where: { orderId, status: o.status },
      data: { status: 'granted', workspaceId: ws, note: `elle bağlandı: ${email}` },
    });
    if (!done.count) throw new Error('Sipariş başka bir işlemle güncellendi.');
    const balance = await this.credits.change(
      ws,
      o.credits,
      'purchase',
      `shopier:${orderId}`,
      `Shopier sipariş ${orderId}`,
    );
    this.notifyCredited(ws, o.credits, balance);
    return { balance };
  }

  pending() {
    return this.prisma.shopierOrder.findMany({
      where: { status: { in: ['unmatched', 'error'] } },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        orderId: true,
        email: true,
        buyerName: true,
        credits: true,
        status: true,
        price: true,
        createdAt: true,
      },
    });
  }
}
