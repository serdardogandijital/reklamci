import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

// Period türleri
export type Period = 'day' | 'month' | 'year';

export interface SeriesPoint {
  date: string;
  contacts: number;
  conversions: number;
}

export interface AnalyticsOverview {
  contacts: number;
  conversions: number;
  totalConversion: number; // yüzde
  series: SeriesPoint[];
}

export interface AutomationStat {
  id: string;
  name: string;
  usersCount: number;
  conversions: number;
  conversionRate: number;
}

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  // ─── Workspace doğrulaması ───────────────────────────────────
  private async dogrulaHesap(accountId: string, workspaceId: string) {
    const hesap = await this.prisma.instagramAccount.findUnique({
      where: { id: accountId },
      select: { workspaceId: true },
    });
    if (!hesap) throw new NotFoundException('Instagram hesabı bulunamadı');
    if (hesap.workspaceId !== workspaceId)
      throw new ForbiddenException('Bu hesaba erişim yetkiniz yok');
  }

  // ─── Period'a göre tarih aralığı hesapla ────────────────────
  private tarihAraligiHesapla(period: Period): { baslangic: Date; bitis: Date } {
    const bitis = new Date();
    const baslangic = new Date();

    if (period === 'day') {
      baslangic.setDate(baslangic.getDate() - 30); // son 30 gün
    } else if (period === 'month') {
      baslangic.setMonth(baslangic.getMonth() - 12); // son 12 ay
    } else {
      baslangic.setFullYear(baslangic.getFullYear() - 5); // son 5 yıl
    }

    return { baslangic, bitis };
  }

  // ─── Seri etiketleri üret (veri yoksa bile grafik çizilsin) ─
  private seriEtiketleriUret(period: Period, baslangic: Date, bitis: Date): string[] {
    const etiketler: string[] = [];
    const kursor = new Date(baslangic);

    while (kursor <= bitis) {
      if (period === 'day') {
        etiketler.push(kursor.toISOString().split('T')[0]); // YYYY-MM-DD
        kursor.setDate(kursor.getDate() + 1);
      } else if (period === 'month') {
        etiketler.push(
          `${kursor.getFullYear()}-${String(kursor.getMonth() + 1).padStart(2, '0')}`,
        );
        kursor.setMonth(kursor.getMonth() + 1);
      } else {
        etiketler.push(`${kursor.getFullYear()}`);
        kursor.setFullYear(kursor.getFullYear() + 1);
      }
    }

    return etiketler;
  }

  // ─── Ana analytics endpoint ──────────────────────────────────
  async getirGenel(
    accountId: string,
    workspaceId: string,
    period: Period,
  ): Promise<AnalyticsOverview> {
    await this.dogrulaHesap(accountId, workspaceId);

    const { baslangic, bitis } = this.tarihAraligiHesapla(period);

    // Tüm event'leri çek
    const eventler = await this.prisma.analyticsEvent.findMany({
      where: {
        accountId,
        createdAt: { gte: baslangic, lte: bitis },
      },
      select: { type: true, createdAt: true },
    });

    // Toplam sayılar
    const toplamKontakt = eventler.filter((e) => e.type === 'contact_created').length;
    const toplamDonusum = eventler.filter((e) => e.type === 'conversion').length;
    const donusumOrani =
      toplamKontakt > 0
        ? Math.round((toplamDonusum / toplamKontakt) * 100 * 10) / 10
        : 0;

    // Seri oluştur
    const etiketler = this.seriEtiketleriUret(period, baslangic, bitis);
    const seriMap: Record<string, SeriesPoint> = {};

    for (const etiket of etiketler) {
      seriMap[etiket] = { date: etiket, contacts: 0, conversions: 0 };
    }

    for (const event of eventler) {
      let anahtar: string;
      if (period === 'day') {
        anahtar = event.createdAt.toISOString().split('T')[0];
      } else if (period === 'month') {
        const t = event.createdAt;
        anahtar = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`;
      } else {
        anahtar = `${event.createdAt.getFullYear()}`;
      }

      if (seriMap[anahtar]) {
        if (event.type === 'contact_created') seriMap[anahtar].contacts++;
        if (event.type === 'conversion') seriMap[anahtar].conversions++;
      }
    }

    return {
      contacts: toplamKontakt,
      conversions: toplamDonusum,
      totalConversion: donusumOrani,
      series: Object.values(seriMap),
    };
  }

  // ─── Automation bazlı istatistik ────────────────────────────
  async getirAutomasyonBazli(
    accountId: string,
    workspaceId: string,
  ): Promise<AutomationStat[]> {
    await this.dogrulaHesap(accountId, workspaceId);

    const otomasyonlar = await this.prisma.automation.findMany({
      where: { accountId },
      select: {
        id: true,
        name: true,
        usersCount: true,
        conversions: true,
      },
    });

    return otomasyonlar.map((o) => ({
      id: o.id,
      name: o.name,
      usersCount: o.usersCount,
      conversions: o.conversions,
      conversionRate:
        o.usersCount > 0
          ? Math.round((o.conversions / o.usersCount) * 100 * 10) / 10
          : 0,
    }));
  }

  // ─── Analytic event yaz (diğer modüller kullanabilir) ───────
  async izle(
    accountId: string,
    type: string,
    refId?: string,
    value?: number,
  ): Promise<void> {
    try {
      await this.prisma.analyticsEvent.create({
        data: {
          accountId,
          type,
          refId: refId ?? null,
          value: value ?? null,
        },
      });
    } catch (hata) {
      // Analytics hatası asıl akışı engellemesin, sadece logla
      console.error('[AnalyticsService] izle hatası:', hata);
    }
  }
}
