/**
 * Reklam Radarı servisi — rakip markaların Meta reklamlarını çeker, AI ile çözer, kaydeder.
 * Tarama arka planda çalışır; istemci GET /ad-radar/scans/:id ile durumu izler.
 * Kredi taramanın başında düşer; tarama düşerse iade edilir.
 */

import { BadRequestException, Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { Prisma } from '@reklamci/db';
import { PrismaService } from '../prisma/prisma.service';
import { CreditsService, CREDIT_COST } from '../credits/credits.service';
import { askJson } from '../prospect/ai';
import { buildXlsx } from '../common/xlsx';
import { companyAds, radarConfigured, searchCompanies, RadarSourceError, type RawAd } from './scrapecreators';
import { aggregate, labelAds, scoreAds, writeInsights, type DecodedAd, type RadarAnalysis } from './ad-radar.decode';

const MAX_BRANDS = 5;
const PAGES_PER_BRAND = 3; // ScrapeCreators istek sayısı (marka başı); ~30 reklam/sayfa
const MAX_ADS = 300;
const STALE_MS = 20 * 60_000;

export interface BrandInput {
  pageId: string;
  name: string;
  image?: string | null;
}

@Injectable()
export class AdRadarService {
  private readonly log = new Logger(AdRadarService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly credits: CreditsService,
  ) {}

  private ensureConfigured() {
    if (!radarConfigured()) {
      throw new ServiceUnavailableException('Reklam Radarı henüz etkin değil (veri kaynağı anahtarı tanımlı değil).');
    }
  }

  async search(query: string) {
    this.ensureConfigured();
    const q = query.trim();
    if (q.length < 2) throw new BadRequestException('En az 2 harf yazın.');
    try {
      return await searchCompanies(q);
    } catch (err) {
      throw new ServiceUnavailableException(err instanceof RadarSourceError ? err.message : 'Marka araması yapılamadı.');
    }
  }

  async start(workspaceId: string, input: { brands: BrandInput[]; country: string; myContext?: string }) {
    this.ensureConfigured();
    const brands = input.brands.slice(0, MAX_BRANDS);
    if (!brands.length) throw new BadRequestException('En az bir marka seçin.');
    if (!/^[A-Z]{2}$|^ALL$/.test(input.country)) throw new BadRequestException('Ülke kodu geçersiz.');
    const running = await this.prisma.adRadarScan.count({ where: { workspaceId, status: 'RUNNING', updatedAt: { gt: new Date(Date.now() - STALE_MS) } } });
    if (running) throw new BadRequestException('Devam eden bir taramanız var; bitmesini bekleyin.');

    const scan = await this.prisma.adRadarScan.create({
      data: {
        workspaceId,
        brands: brands as unknown as Prisma.InputJsonValue,
        country: input.country,
        myContext: input.myContext?.slice(0, 1000) || null,
        stage: 'Başlıyor',
      },
    });
    await this.credits.change(workspaceId, -CREDIT_COST['radar.scan'], 'radar.scan', scan.id).catch(async (err) => {
      await this.prisma.adRadarScan.delete({ where: { id: scan.id } });
      throw err;
    });
    void this.run(scan.id, workspaceId, brands, input.country, input.myContext ?? null);
    return scan;
  }

  private stage(id: string, stage: string) {
    return this.prisma.adRadarScan.update({ where: { id }, data: { stage } }).catch(() => undefined);
  }

  private async run(id: string, workspaceId: string, brands: BrandInput[], country: string, myContext: string | null) {
    try {
      const raw: RawAd[] = [];
      for (const [i, b] of brands.entries()) {
        await this.stage(id, `Reklamlar çekiliyor: ${b.name} (${i + 1}/${brands.length})`);
        const ads = await companyAds(b.pageId, country, PAGES_PER_BRAND);
        raw.push(...ads.map((a) => ({ ...a, pageId: b.pageId, pageName: a.pageName || b.name })));
      }
      const unique = [...new Map(raw.map((a) => [a.adArchiveId, a])).values()].slice(0, MAX_ADS);
      if (!unique.length) throw new RadarSourceError(`Seçilen markaların ${country === 'ALL' ? '' : country + ' için '}reklamı bulunamadı.`);

      await this.stage(id, `${unique.length} reklam çözümleniyor (hook, teklif, açı)`);
      const labels = await labelAds(unique, askJson);
      const decoded: DecodedAd[] = scoreAds(unique).map((a) => ({
        ...a,
        ...(labels.get(a.adArchiveId) ?? { hook: a.body.split(/[.!?\n]/)[0].slice(0, 120), offer: 'Diğer' as const, angle: '' }),
      }));

      await this.stage(id, 'İçgörüler ve reklam fikirleri yazılıyor');
      const agg = aggregate(decoded, new Map(brands.map((b) => [b.pageId, b.name])));
      const text = await writeInsights(decoded, agg, myContext, askJson).catch((err) => {
        this.log.warn(`radar içgörü: ${err instanceof Error ? err.message : err}`);
        return { summary: '', insights: [], ideas: [] };
      });
      const analysis: RadarAnalysis = { ...agg, ...text };
      await this.prisma.adRadarScan.update({
        where: { id },
        data: {
          status: 'DONE',
          stage: null,
          adCount: decoded.length,
          ads: decoded as unknown as Prisma.InputJsonValue,
          analysis: analysis as unknown as Prisma.InputJsonValue,
        },
      });
    } catch (err) {
      const message = err instanceof RadarSourceError ? err.message : 'Tarama tamamlanamadı, krediniz iade edildi.';
      this.log.error(`radar ${id}: ${err instanceof Error ? err.message : err}`);
      await this.fail(id, workspaceId, message);
    }
  }

  private async fail(id: string, workspaceId: string, message: string) {
    const { count } = await this.prisma.adRadarScan.updateMany({ where: { id, status: 'RUNNING' }, data: { status: 'FAILED', stage: null, error: message } });
    if (count) await this.credits.change(workspaceId, CREDIT_COST['radar.scan'], 'refund', id, 'radar.scan başarısız');
  }

  async list(workspaceId: string) {
    return this.prisma.adRadarScan.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
      take: 30,
      select: { id: true, brands: true, country: true, status: true, stage: true, adCount: true, error: true, createdAt: true },
    });
  }

  async get(workspaceId: string, id: string) {
    let scan = await this.prisma.adRadarScan.findFirst({ where: { id, workspaceId } });
    if (!scan) throw new NotFoundException('Tarama bulunamadı.');
    if (scan.status === 'RUNNING' && Date.now() - scan.updatedAt.getTime() > STALE_MS) {
      await this.fail(id, workspaceId, 'Tarama yarıda kaldı, krediniz iade edildi.');
      scan = (await this.prisma.adRadarScan.findFirst({ where: { id, workspaceId } }))!;
    }
    return scan;
  }

  async xlsx(workspaceId: string, id: string): Promise<Buffer> {
    const scan = await this.get(workspaceId, id);
    const ads = (scan.ads ?? []) as unknown as DecodedAd[];
    const rows = [...ads]
      .sort((a, b) => b.score - a.score)
      .map((a) => [
        a.pageName,
        a.isActive ? 'Yayında' : 'Bitti',
        a.activeDays,
        a.variants,
        a.score,
        a.winner ? 'Evet' : '',
        a.format,
        a.offer,
        a.angle,
        a.hook,
        a.body,
        a.title,
        a.cta,
        a.linkUrl,
        a.startDate?.slice(0, 10),
        `https://www.facebook.com/ads/library/?id=${a.adArchiveId}`,
      ]);
    return buildXlsx(
      'Rakip reklamlar',
      ['Marka', 'Durum', 'Yayında gün', 'Kopya', 'Kazanan puanı', 'Kazanan', 'Format', 'Teklif', 'Açı', 'Hook', 'Metin', 'Başlık', 'CTA', 'Link', 'Başlangıç', 'Kütüphane'],
      rows,
      [22, 9, 11, 7, 13, 9, 10, 22, 18, 40, 60, 24, 14, 30, 11, 45],
    );
  }
}
