import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreditsService } from '../credits/credits.service';
import { graphGet } from '../instagram/meta-graph';
import { askJson } from '../prospect/ai';
import { PostRow, RawInsight, byType, engagementRate, metric, postType, series, totals } from './ig-report.metrics';

const DAY = 86_400_000;
const ACCOUNT_METRICS = 'reach,profile_views,accounts_engaged,total_interactions,likes,comments,shares,saves,website_clicks';
const CACHE_MS = 10 * 60 * 1000;
const MEDIA_LIMIT = 24;

export interface IgReport {
  account: { id: string; username: string; name: string | null; picture: string | null; followers: number; mediaCount: number };
  period: { days: number; since: string; until: string };
  totals: Record<string, number>;
  previous: Record<string, number>;
  followers: Array<{ date: string; value: number }>;
  reach: Array<{ date: string; value: number }>;
  posts: PostRow[];
  byType: ReturnType<typeof byType>;
  postsPerWeek: number;
}

export interface IgAdvice {
  score: number;
  summary: string;
  strengths: string[];
  mistakes: Array<{ title: string; fix: string }>;
  ideas: Array<{ format: 'reels' | 'carousel' | 'post' | 'story'; title: string; hook: string; why: string }>;
  weeklyPlan: string;
}

@Injectable()
export class IgReportService {
  private readonly cache = new Map<string, { at: number; report: IgReport }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly credits: CreditsService,
  ) {}

  private async account(workspaceId: string, id: string) {
    const acc = await this.prisma.instagramAccount.findFirst({ where: { id, workspaceId } });
    if (!acc) throw new NotFoundException('Instagram hesabı bulunamadı.');
    if (acc.status !== 'CONNECTED') throw new BadRequestException('Bu hesabın bağlantısı kopmuş; Ayarlar\'dan yeniden bağlayın.');
    if (acc.igUserId.startsWith('mock_')) throw new BadRequestException('Demo hesapta gerçek istatistik yok; gerçek bir Instagram hesabı bağlayın.');
    return acc;
  }

  private async get<T>(path: string, token: string, params: Record<string, string | number> = {}): Promise<T> {
    try {
      return await graphGet<T>(path, token, params);
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }
  }

  /** Hesap düzeyi toplamlar (en çok 30 günlük pencere — Meta sınırı). */
  private async accountTotals(igId: string, token: string, from: number, to: number) {
    const res = await this.get<{ data?: RawInsight[] }>(`${igId}/insights`, token, {
      metric: ACCOUNT_METRICS,
      period: 'day',
      metric_type: 'total_value',
      since: Math.floor(from / 1000),
      until: Math.floor(to / 1000),
    });
    return totals(res.data);
  }

  private async mediaRows(igId: string, token: string, sinceMs: number): Promise<PostRow[]> {
    const res = await this.get<{ data?: any[] }>(`${igId}/media`, token, {
      fields: 'id,caption,media_type,media_product_type,permalink,thumbnail_url,media_url,timestamp,like_count,comments_count',
      limit: MEDIA_LIMIT,
    });
    const media = (res.data ?? []).filter((m) => new Date(m.timestamp).getTime() >= sinceMs - 30 * DAY);
    const rows: PostRow[] = [];
    // Meta'yı boğmamak için 4'erli gruplar
    for (let i = 0; i < media.length; i += 4) {
      const chunk = await Promise.all(
        media.slice(i, i + 4).map(async (m) => {
          const ins = await graphGet<{ data?: RawInsight[] }>(`${m.id}/insights`, token, {
            metric: m.media_product_type === 'REELS' ? 'reach,saved,shares,total_interactions,views' : 'reach,saved,shares,total_interactions',
          }).catch(() => ({ data: [] as RawInsight[] }));
          const reach = metric(ins.data, 'reach');
          const interactions = metric(ins.data, 'total_interactions') || (m.like_count ?? 0) + (m.comments_count ?? 0);
          return {
            id: m.id,
            type: postType(m.media_type, m.media_product_type),
            caption: String(m.caption ?? '').slice(0, 220),
            permalink: m.permalink ?? null,
            thumbnail: m.thumbnail_url ?? (m.media_type === 'IMAGE' || m.media_type === 'CAROUSEL_ALBUM' ? m.media_url : null) ?? null,
            timestamp: m.timestamp,
            likes: m.like_count ?? 0,
            comments: m.comments_count ?? 0,
            reach,
            views: metric(ins.data, 'views'),
            saves: metric(ins.data, 'saved'),
            shares: metric(ins.data, 'shares'),
            interactions,
            engagementRate: engagementRate(interactions, reach),
          } satisfies PostRow;
        }),
      );
      rows.push(...chunk);
    }
    return rows;
  }

  async report(workspaceId: string, id: string, daysRaw: number): Promise<IgReport> {
    const days = Number(daysRaw) === 7 ? 7 : 30;
    const key = `${id}:${days}`;
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.report;

    const acc = await this.account(workspaceId, id);
    const token = acc.accessToken;
    const until = Date.now();
    const since = until - days * DAY;

    const [profile, current, previous, daily, posts] = await Promise.all([
      this.get<{ username: string; name?: string; profile_picture_url?: string; followers_count?: number; media_count?: number }>(
        acc.igUserId,
        token,
        { fields: 'username,name,profile_picture_url,followers_count,media_count' },
      ),
      this.accountTotals(acc.igUserId, token, since, until),
      this.accountTotals(acc.igUserId, token, since - days * DAY, since).catch(() => ({}) as Record<string, number>),
      this.get<{ data?: RawInsight[] }>(`${acc.igUserId}/insights`, token, {
        metric: 'follower_count,reach',
        period: 'day',
        since: Math.floor(Math.max(since, until - 29 * DAY) / 1000),
        until: Math.floor(until / 1000),
      }).catch(() => ({ data: [] as RawInsight[] })),
      this.mediaRows(acc.igUserId, token, since),
    ]);

    const inPeriod = posts.filter((p) => new Date(p.timestamp).getTime() >= since);
    const report: IgReport = {
      account: {
        id: acc.id,
        username: profile.username,
        name: profile.name ?? null,
        picture: profile.profile_picture_url ?? null,
        followers: profile.followers_count ?? 0,
        mediaCount: profile.media_count ?? 0,
      },
      period: { days, since: new Date(since).toISOString().slice(0, 10), until: new Date(until).toISOString().slice(0, 10) },
      totals: current,
      previous,
      followers: series(daily.data, 'follower_count'),
      reach: series(daily.data, 'reach'),
      posts,
      byType: byType(posts),
      postsPerWeek: Math.round((inPeriod.length / days) * 7 * 10) / 10,
    };
    this.cache.set(key, { at: Date.now(), report });
    return report;
  }

  async analyze(workspaceId: string, id: string, days: number): Promise<{ advice: IgAdvice; balance: number }> {
    const r = await this.report(workspaceId, id, days);
    if (!r.posts.length) throw new BadRequestException('Analiz için yeterli gönderi yok.');
    const sorted = [...r.posts].sort((a, b) => b.reach - a.reach);
    const pick = (p: PostRow) => ({ tip: p.type, tarih: p.timestamp.slice(0, 10), metin: p.caption.slice(0, 160), erisim: p.reach, izlenme: p.views, kaydetme: p.saves, paylasim: p.shares, yorum: p.comments, etkilesimOrani: p.engagementRate });
    const advice = await this.credits.charge(workspaceId, 'instagram.audit', 1, () =>
      askJson<IgAdvice>(
        `Sen deneyimli bir Instagram büyüme danışmanısın; Türkiye'deki küçük işletmelere yazıyorsun. Türkçe, samimi ama net yaz.
Kurallar: Yalnız verilen rakamları kullan, veri uydurma. Sektörü gönderi metinlerinden çıkar. Genel tavsiye ("düzenli paylaş") değil, bu hesaba özel öneri ver.
Kaydetme ve paylaşım, beğeniden daha değerli sinyaldir. Erişimi en yüksek ve en düşük gönderiler arasındaki farkı (format, konu, kanca) açıkla.
Çıktı JSON: {"score": 0-100 arası profil karnesi puanı, "summary": 3 cümle,
"strengths": [en çok 4 madde], "mistakes": [{"title","fix"}] en çok 5,
"ideas": [{"format":"reels|carousel|post|story","title","hook": ilk 2 saniyede söylenecek/yazılacak cümle,"why": neden işe yarar (verilere dayanarak)}] tam 8 tane (en az 4 reels),
"weeklyPlan": haftalık paylaşım planı tek paragraf}`,
        JSON.stringify({
          hesap: r.account.username,
          takipci: r.account.followers,
          donemGun: r.period.days,
          donemToplam: r.totals,
          oncekiDonem: r.previous,
          haftalikPaylasim: r.postsPerWeek,
          formatOrtalamalari: r.byType,
          enIyiGonderiler: sorted.slice(0, 5).map(pick),
          enZayifGonderiler: sorted.slice(-5).map(pick),
        }),
        4000,
      ),
    );
    return { advice, balance: await this.credits.balance(workspaceId) };
  }
}
