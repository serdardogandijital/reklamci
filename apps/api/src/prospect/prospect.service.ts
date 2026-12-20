/**
 * Keşif servisi: işletme/lead bulucu, rakip istihbaratı, hedef kitle önerisi.
 *
 * Veri kaynağı yalnız resmi Graph API:
 *  - business_discovery → herkese açık İŞLETME/creator profilleri
 *  - ig_hashtag_search + top/recent_media → gönderi metinlerindeki @etiketler (aday işletmeler)
 *  - search?type=adinterest → Meta reklam ilgi alanları
 * Kişisel takipçi listesi çekilmez, saklanmaz.
 */

import { BadRequestException, Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { Prisma, ProspectStatus } from '@reklamci/db';
import { PrismaService } from '../prisma/prisma.service';
import { graphGet } from '../instagram/meta-graph';
import { isSystemAdmin } from '../instagram/serdarhub.controller';
import { askJson } from './ai';
import { buildXlsx } from '../common/xlsx';
import {
  BdProfile,
  ProfileMetrics,
  computeMetrics,
  extractMentions,
  extractPublicContact,
  normalizeUsername,
  USERNAME_RE,
} from './metrics';

export { normalizeUsername };

const MAX_BATCH = 50;
const CONCURRENCY = 3;
async function mapLimit<T, R>(items: T[], limit: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx]);
    }
  });
  await Promise.all(workers);
  return out;
}

export interface LookupResult {
  username: string;
  ok: boolean;
  error?: string;
  profile?: ReturnType<ProspectService['summarize']>;
}

@Injectable()
export class ProspectService {
  private readonly logger = new Logger(ProspectService.name);

  constructor(private readonly prisma: PrismaService) {}

  // ─── Hesap / token ───────────────────────────────────────────────────────

  private async account(workspaceId: string, accountId?: string) {
    if (!process.env.META_APP_ID) {
      throw new BadRequestException('Meta bağlantısı yok (META_APP_ID boş). Ayarlar → Instagram bağla.');
    }
    const acc = await this.prisma.instagramAccount.findFirst({
      where: { workspaceId, ...(accountId ? { id: accountId } : {}), status: 'CONNECTED' },
      orderBy: { connectedAt: 'asc' },
    });
    if (!acc) throw new NotFoundException('Bağlı Instagram işletme hesabı bulunamadı.');
    if (acc.accessToken.startsWith('mock')) {
      throw new BadRequestException('Seçili hesap test (mock) hesabı. Gerçek bir hesap seçin.');
    }
    return acc;
  }

  async fetchProfile(igUserId: string, token: string, username: string, mediaLimit: number) {
    const fields =
      `business_discovery.username(${username}){username,name,biography,website,followers_count,` +
      `follows_count,media_count,profile_picture_url,media.limit(${mediaLimit})` +
      `{caption,like_count,comments_count,media_type,media_product_type,permalink,timestamp,thumbnail_url,media_url}}`;
    const res = await graphGet<{ business_discovery?: BdProfile }>(igUserId, token, { fields });
    if (!res.business_discovery) throw new Error('Profil bulunamadı');
    return res.business_discovery;
  }

  summarize(p: BdProfile, m: ProfileMetrics) {
    const contact = extractPublicContact(p.biography, p.website);
    return {
      username: p.username,
      name: p.name ?? null,
      bio: p.biography ?? null,
      website: p.website ?? null,
      profilePicUrl: p.profile_picture_url ?? null,
      followers: p.followers_count ?? null,
      following: p.follows_count ?? null,
      mediaCount: p.media_count ?? null,
      engagementRate: m.engagementRate,
      postsPerWeek: m.postsPerWeek,
      lastPostAt: m.lastPostAt,
      publicEmail: contact.email,
      publicPhone: contact.phone,
      metrics: m,
    };
  }

  private friendly(err: unknown): string {
    const msg = err instanceof Error ? err.message : String(err);
    if (/#110|Invalid user id|cannot be found|Profil bulunamadı/i.test(msg)) {
      return 'Bulunamadı veya kişisel hesap (yalnız işletme/creator hesapları görülebilir)';
    }
    if (/#4|#17|#32|#613|limit/i.test(msg)) return 'Meta istek limiti doldu, biraz sonra tekrar deneyin';
    return msg;
  }

  // ─── Lead bulucu ─────────────────────────────────────────────────────────

  async lookup(
    workspaceId: string,
    input: { accountId?: string; usernames: string[]; listName?: string; source?: string; sourceDetail?: string; save?: boolean },
  ): Promise<LookupResult[]> {
    const acc = await this.account(workspaceId, input.accountId);
    const names = [...new Set(input.usernames.map(normalizeUsername).filter((x): x is string => !!x))];
    if (!names.length) throw new BadRequestException('Geçerli kullanıcı adı yok.');
    if (names.length > MAX_BATCH) throw new BadRequestException(`Tek seferde en fazla ${MAX_BATCH} hesap.`);

    return mapLimit(names, CONCURRENCY, async (username) => {
      try {
        const p = await this.fetchProfile(acc.igUserId, acc.accessToken, username, 25);
        const summary = this.summarize(p, computeMetrics(p));
        if (input.save !== false) await this.saveProspect(workspaceId, summary, input);
        return { username, ok: true, profile: summary };
      } catch (err) {
        return { username, ok: false, error: this.friendly(err) };
      }
    });
  }

  async followerContacts(workspaceId: string, input: { accountId?: string; usernames: string[] }) {
    const usernames = [...new Set(input.usernames.map(normalizeUsername).filter((name): name is string => !!name))];
    if (usernames.length < 1 || usernames.length > 12) {
      throw new BadRequestException('Bir istekte 1–12 Instagram kullanıcı adı gönderin.');
    }
    const account = await this.account(workspaceId, input.accountId);

    return mapLimit(usernames, CONCURRENCY, async (username) => {
      try {
        const { business_discovery: profile } = await graphGet<{ business_discovery?: BdProfile }>(
          account.igUserId,
          account.accessToken,
          { fields: `business_discovery.username(${username}){username,name,biography,website}` },
        );
        if (!profile) return { username, status: 'unavailable' };
        const { email, phone } = extractPublicContact(profile.biography, profile.website);
        return {
          username,
          status: 'found',
          contact: {
            username: profile.username,
            name: profile.name ?? null,
            publicEmail: email,
            publicPhone: phone,
            website: profile.website ?? null,
          },
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : '';
        if (/#110\b|cannot find user|user .+ (?:cannot be found|not found)|invalid user(?:name| id)/i.test(message)) {
          return { username, status: 'unavailable' };
        }
        if (/#(?:4|17|32|613|80002)\b|rate limit/i.test(message)) {
          return { username, status: 'retry', error: 'Meta istek sınırına ulaşıldı. Bir süre sonra taramaya devam edin.' };
        }
        if (/#(?:10|190|200|294)\b|permission|access token/i.test(message)) {
          return { username, status: 'retry', error: 'Ayarlar’dan Instagram hesabının bağlantısını ve izinlerini kontrol edip devam edin.' };
        }
        return { username, status: 'retry', error: 'Meta profil sorgusu tamamlanamadı. Bir süre sonra tekrar deneyin.' };
      }
    });
  }

  private async saveProspect(
    workspaceId: string,
    s: ReturnType<ProspectService['summarize']>,
    input: { listName?: string; source?: string; sourceDetail?: string },
  ) {
    const data = {
      name: s.name,
      bio: s.bio,
      website: s.website,
      followers: s.followers,
      following: s.following,
      mediaCount: s.mediaCount,
      engagementRate: s.engagementRate,
      postsPerWeek: s.postsPerWeek,
      lastPostAt: s.lastPostAt ? new Date(s.lastPostAt) : null,
      publicEmail: s.publicEmail,
      publicPhone: s.publicPhone,
      metrics: { ...s.metrics, profilePicUrl: s.profilePicUrl } as unknown as Prisma.InputJsonValue,
    };
    await this.prisma.prospect.upsert({
      where: { workspaceId_username: { workspaceId, username: s.username } },
      update: data,
      create: {
        ...data,
        workspaceId,
        username: s.username,
        listName: input.listName?.trim() || 'Genel',
        source: input.source ?? 'manual',
        sourceDetail: input.sourceDetail ?? null,
      },
    });
  }

  /**
   * Aday keşfi: hashtag gönderilerindeki ve tohum hesapların gönderilerindeki
   * @etiketlerden aday işletmeleri toplar, business_discovery ile doğrular.
   * Not: Meta, bir IG hesabı için 7 günde en fazla 30 farklı hashtag aramasına izin verir.
   */
  async discover(
    workspaceId: string,
    input: {
      accountId?: string;
      hashtags?: string[];
      seeds?: string[];
      minFollowers?: number;
      maxFollowers?: number;
      bioKeyword?: string;
      limit?: number;
      aiQuery?: string;
    },
  ) {
    const acc = await this.account(workspaceId, input.accountId);
    const tags = (input.hashtags ?? [])
      .map((t) => t.replace(/^#/, '').trim().toLocaleLowerCase('tr'))
      .filter(Boolean)
      .slice(0, 5);
    const seeds = (input.seeds ?? []).map(normalizeUsername).filter((x): x is string => !!x).slice(0, 10);
    const aiQuery = input.aiQuery?.trim();
    if (!tags.length && !seeds.length && !aiQuery) {
      throw new BadRequestException('Sektör/şehir, hashtag veya tohum hesaptan en az birini girin.');
    }

    const origin = new Map<string, string>();
    const warnings: string[] = [];

    for (const tag of tags) {
      try {
        const found = await graphGet<{ data: { id: string }[] }>('ig_hashtag_search', acc.accessToken, {
          user_id: acc.igUserId,
          q: tag,
        });
        const hid = found.data?.[0]?.id;
        if (!hid) continue;
        for (const edge of ['top_media', 'recent_media']) {
          const media = await graphGet<{ data: { caption?: string }[] }>(`${hid}/${edge}`, acc.accessToken, {
            user_id: acc.igUserId,
            fields: 'caption',
            limit: 50,
          }).catch(() => ({ data: [] }));
          for (const m of media.data ?? []) {
            for (const h of extractMentions(m.caption ?? '')) if (!origin.has(h)) origin.set(h, `#${tag}`);
          }
        }
      } catch (err) {
        warnings.push(`#${tag}: ${this.friendly(err)}`);
      }
    }

    for (const seed of seeds) {
      try {
        const p = await this.fetchProfile(acc.igUserId, acc.accessToken, seed, 50);
        for (const h of computeMetrics(p).mentions) if (!origin.has(h)) origin.set(h, `@${seed}`);
      } catch (err) {
        warnings.push(`@${seed}: ${this.friendly(err)}`);
      }
    }
    if (aiQuery) {
      // AI aday önerir; listeye yalnız business_discovery ile DOĞRULANANLAR girer
      const ai = await askJson<{ usernames: string[] }>(
        'Türkiye Instagram ekosistemini bilen bir pazar araştırmacısısın.',
        `"${aiQuery}" için Instagram'da var olduğunu bildiğin işletme/creator kullanıcı adlarını listele (en fazla 40). ` +
          'Emin olmadığın adları uydurma; yerel işletmeler, zincirler ve sektör liderleri karışık olabilir. Şema: {"usernames": string[]}',
        800,
      ).catch((err) => {
        warnings.push(`AI önerisi alınamadı: ${String(err)}`);
        return { usernames: [] };
      });
      for (const u of ai.usernames ?? []) {
        const h = normalizeUsername(String(u));
        if (h && !origin.has(h)) origin.set(h, 'AI önerisi');
      }
    }
    for (const s of seeds) origin.delete(s);

    const known = new Set(
      (await this.prisma.prospect.findMany({ where: { workspaceId }, select: { username: true } })).map((p) => p.username),
    );
    const limit = Math.min(Math.max(input.limit ?? 30, 1), MAX_BATCH);
    const candidates = [...origin.keys()].filter((u) => USERNAME_RE.test(u)).slice(0, limit);

    const checked = await mapLimit(candidates, CONCURRENCY, async (username) => {
      try {
        const p = await this.fetchProfile(acc.igUserId, acc.accessToken, username, 12);
        return this.summarize(p, computeMetrics(p));
      } catch {
        return null; // kişisel hesap veya yok — atla
      }
    });

    const kw = input.bioKeyword?.trim().toLocaleLowerCase('tr');
    const results = checked
      .filter((p): p is NonNullable<typeof p> => !!p)
      .filter((p) => (input.minFollowers ? (p.followers ?? 0) >= input.minFollowers : true))
      .filter((p) => (input.maxFollowers ? (p.followers ?? 0) <= input.maxFollowers : true))
      .filter((p) => (kw ? `${p.bio ?? ''} ${p.name ?? ''}`.toLocaleLowerCase('tr').includes(kw) : true))
      .map((p) => ({ ...p, foundVia: origin.get(p.username) ?? '', alreadySaved: known.has(p.username) }))
      .sort((a, b) => (b.followers ?? 0) - (a.followers ?? 0));

    return { scanned: candidates.length, totalMentions: origin.size, results, warnings };
  }

  // ─── Rakip istihbaratı ───────────────────────────────────────────────────

  async competitor(workspaceId: string, input: { accountId?: string; username: string; withAi?: boolean; myContext?: string }) {
    const acc = await this.account(workspaceId, input.accountId);
    const username = normalizeUsername(input.username);
    if (!username) throw new BadRequestException('Geçersiz kullanıcı adı.');

    let p: BdProfile;
    try {
      p = await this.fetchProfile(acc.igUserId, acc.accessToken, username, 50);
    } catch (err) {
      if (err instanceof ServiceUnavailableException) throw err;
      throw new BadRequestException(`@${username}: ${this.friendly(err)}`);
    }
    const metrics = computeMetrics(p);
    const summary = this.summarize(p, metrics);

    const previous = await this.prisma.competitorSnapshot.findFirst({
      where: { workspaceId, username },
      orderBy: { createdAt: 'desc' },
    });
    const change = previous
      ? {
          since: previous.createdAt,
          followers: (p.followers_count ?? 0) - (previous.followers ?? 0),
          posts: (p.media_count ?? 0) - (previous.mediaCount ?? 0),
        }
      : null;

    let analysis: CompetitorAnalysis | null = null;
    if (input.withAi !== false) {
      analysis = await this.analyze(summary, input.myContext).catch((err) => {
        this.logger.warn(`AI analizi başarısız: ${String(err)}`);
        return null;
      });
    }

    await this.prisma.competitorSnapshot.create({
      data: {
        workspaceId,
        username,
        followers: p.followers_count ?? null,
        mediaCount: p.media_count ?? null,
        metrics: metrics as unknown as Prisma.InputJsonValue,
        analysis: analysis ? JSON.stringify(analysis) : null,
      },
    });

    return { profile: summary, change, analysis };
  }

  private analyze(s: ReturnType<ProspectService['summarize']>, myContext?: string) {
    const m = s.metrics;
    const data = {
      kullanici: s.username,
      isim: s.name,
      bio: s.bio,
      takipci: s.followers,
      gonderiSayisi: s.mediaCount,
      etkilesimOrani: m.engagementRate,
      haftalikPaylasim: m.postsPerWeek,
      sonPaylasim: m.lastPostAt,
      formatlar: m.formatMix,
      enIyiGunler: m.bestWeekdays,
      enIyiSaatler: m.bestHours,
      hashtagler: m.topHashtags.slice(0, 10),
      enIyiGonderiler: m.topPosts.map((t) => ({ format: t.format, begeni: t.likes, yorum: t.comments, metin: t.caption.slice(0, 200) })),
    };
    return askJson<CompetitorAnalysis>(
      'Sen Türkiye pazarını bilen kıdemli bir sosyal medya ve performans reklamı stratejistisin. ' +
        'Bir rakibin herkese açık Instagram verisini analiz edip müşterimizin sektörde büyümesi için olumlu, uygulanabilir bir plan çıkarırsın. Agresif/saldırgan dil kullanma. ' +
        'Uydurma rakam verme; yalnız verilen veriden çıkarım yap. Türkçe yaz.',
      `Rakip verisi:\n${JSON.stringify(data)}\n\n${myContext ? `Bizim işletme: ${myContext}\n\n` : ''}` +
        'Şu JSON şemasıyla cevap ver:\n' +
        '{"ozet": string, "gucluYanlar": string[], "zayifYanlar": string[], "icerikBosluklari": string[], ' +
        '"buyumePlani": string[], "reklamKreatifFikirleri": [{"baslik": string, "hook": string, "format": string, "neden": string}], ' +
        '"teklifFikirleri": string[], "ilgiAlaniAramaTerimleri": string[] /* Meta reklam ilgi alanı aramasında kullanılacak 5-10 İNGİLİZCE terim */ }',
    );
  }

  async history(workspaceId: string, username: string) {
    const u = normalizeUsername(username);
    if (!u) throw new BadRequestException('Geçersiz kullanıcı adı.');
    return this.prisma.competitorSnapshot.findMany({
      where: { workspaceId, username: u },
      orderBy: { createdAt: 'asc' },
      select: { id: true, followers: true, mediaCount: true, createdAt: true, metrics: true, analysis: true },
    });
  }

  async trackedCompetitors(workspaceId: string) {
    const rows = await this.prisma.competitorSnapshot.groupBy({
      by: ['username'],
      where: { workspaceId },
      _count: { _all: true },
      _max: { createdAt: true },
    });
    return rows
      .map((r) => ({ username: r.username, snapshots: r._count._all, lastAt: r._max.createdAt }))
      .sort((a, b) => (b.lastAt?.getTime() ?? 0) - (a.lastAt?.getTime() ?? 0));
  }

  // ─── Hedef kitle (Meta ilgi alanları) ────────────────────────────────────

  async audience(user: { email?: string }, input: { terms: string[]; translate?: boolean }) {
    const token = process.env.META_SYSTEM_TOKEN;
    if (!token || !isSystemAdmin(user.email)) {
      throw new BadRequestException('İlgi alanı araması için operatör reklam bağlantısı (SerdarHub) gerekir.');
    }
    let terms = [...new Set((input.terms ?? []).map((t) => t.trim()).filter(Boolean))].slice(0, 10);
    if (!terms.length) throw new BadRequestException('En az bir terim girin.');

    // Meta ilgi alanı veritabanı çoğunlukla İngilizce adlarla aranır
    if (input.translate !== false) {
      const tr = await askJson<{ terms: string[] }>(
        'Meta reklam ilgi alanı uzmanısın.',
        `Şu Türkçe iş/kitle tanımlarını Meta Ads ilgi alanı aramasında sonuç verecek İngilizce terimlere çevir ve genişlet (en fazla 12 terim, marka adlarını koru): ${JSON.stringify(terms)}. Şema: {"terms": string[]}`,
        600,
      ).catch(() => ({ terms: [] }));
      terms = [...new Set([...terms, ...(tr.terms ?? [])])].slice(0, 15);
    }

    const seen = new Map<string, Interest>();
    for (const q of terms) {
      const res = await graphGet<{ data: any[] }>('search', token, { type: 'adinterest', q, limit: 8, locale: 'tr_TR' }).catch(
        () => ({ data: [] }),
      );
      for (const i of res.data ?? []) {
        if (!seen.has(i.id)) {
          seen.set(i.id, {
            id: i.id,
            name: i.name,
            path: i.path ?? [],
            sizeLower: i.audience_size_lower_bound ?? null,
            sizeUpper: i.audience_size_upper_bound ?? null,
            matchedBy: q,
          });
        }
      }
    }

    await this.filterRelevant(seen, input.terms);
    const base = [...seen.values()].slice(0, 5).map((i) => i.name);
    if (base.length) {
      const sug = await graphGet<{ data: any[] }>('search', token, {
        type: 'adinterestsuggestion',
        interest_list: JSON.stringify(base),
        limit: 15,
        locale: 'tr_TR',
      }).catch(() => ({ data: [] }));
      for (const i of sug.data ?? []) {
        if (!seen.has(i.id)) {
          seen.set(i.id, {
            id: i.id,
            name: i.name,
            path: i.path ?? [],
            sizeLower: i.audience_size ?? null,
            sizeUpper: i.audience_size ?? null,
            matchedBy: 'öneri',
          });
        }
      }
    }

    await this.filterRelevant(seen, input.terms);
    const interests = [...seen.values()].sort((a, b) => (b.sizeUpper ?? 0) - (a.sizeUpper ?? 0));
    return {
      searchedTerms: terms,
      interests,
      targetingTemplate: {
        geo_locations: { countries: ['TR'] },
        age_min: 18,
        age_max: 65,
        flexible_spec: [{ interests: interests.slice(0, 10).map((i) => ({ id: i.id, name: i.name })) }],
      },
    };
  }

  /** Meta'nın bulanık eşleşmelerini (ör. "hair salon" → film) AI ile ayıkla; hata olursa dokunma. */
  private async filterRelevant(seen: Map<string, Interest>, terms: string[]) {
    if (seen.size < 3) return;
    const items = [...seen.values()].map((i) => ({ id: i.id, ad: i.name, yol: i.path.join(' > ') }));
    const res = await askJson<{ keep: string[] }>(
      'Meta reklam hedefleme uzmanısın.',
      `Hedef: ${JSON.stringify(terms)}. Aşağıdaki ilgi alanlarından bu hedef kitleyle GERÇEKTEN ilgili olanların id'lerini döndür; alakasızları (film, alakasız marka vb.) çıkar.\n${JSON.stringify(items)}\nŞema: {"keep": string[]}`,
      1500,
    ).catch(() => null);
    if (!res?.keep?.length) return;
    const keep = new Set(res.keep.map(String));
    for (const id of [...seen.keys()]) if (!keep.has(id)) seen.delete(id);
  }

  // ─── Liste / CRM ─────────────────────────────────────────────────────────

  async list(workspaceId: string, q: { listName?: string; status?: string; search?: string }) {
    const status = q.status && q.status in ProspectStatus ? (q.status as ProspectStatus) : undefined;
    return this.prisma.prospect.findMany({
      where: {
        workspaceId,
        ...(q.listName ? { listName: q.listName } : {}),
        ...(status ? { status } : {}),
        ...(q.search
          ? {
              OR: [
                { username: { contains: q.search, mode: 'insensitive' } },
                { name: { contains: q.search, mode: 'insensitive' } },
                { bio: { contains: q.search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 1000,
    });
  }

  async lists(workspaceId: string) {
    const rows = await this.prisma.prospect.groupBy({ by: ['listName'], where: { workspaceId }, _count: { _all: true } });
    return rows.map((r) => ({ name: r.listName, count: r._count._all }));
  }

  async update(workspaceId: string, id: string, patch: { status?: string; notes?: string; listName?: string }) {
    const p = await this.prisma.prospect.findFirst({ where: { id, workspaceId } });
    if (!p) throw new NotFoundException('Kayıt bulunamadı.');
    const data: Prisma.ProspectUpdateInput = {};
    if (patch.status !== undefined) {
      if (!(patch.status in ProspectStatus)) throw new BadRequestException('Geçersiz durum.');
      data.status = patch.status as ProspectStatus;
    }
    if (typeof patch.notes === 'string') data.notes = patch.notes.slice(0, 5000);
    if (typeof patch.listName === 'string' && patch.listName.trim()) data.listName = patch.listName.trim().slice(0, 80);
    return this.prisma.prospect.update({ where: { id }, data });
  }

  async remove(workspaceId: string, id: string) {
    const res = await this.prisma.prospect.deleteMany({ where: { id, workspaceId } });
    if (!res.count) throw new NotFoundException('Kayıt bulunamadı.');
    return { ok: true };
  }

  async csv(workspaceId: string, listName?: string): Promise<string> {
    const rows = await this.list(workspaceId, { listName });
    const head = ['kullanici', 'isim', 'takipci', 'etkilesim_%', 'haftalik_paylasim', 'son_paylasim', 'email', 'telefon', 'web', 'liste', 'durum', 'kaynak', 'not', 'profil'];
    const esc = (v: unknown) => {
      let s = v === null || v === undefined ? '' : String(v);
      if (/^[=+\-@]/.test(s)) s = `'${s}`; // CSV formül enjeksiyonu
      return `"${s.replace(/"/g, '""')}"`;
    };
    const lines = rows.map((r) =>
      [
        r.username,
        r.name,
        r.followers,
        r.engagementRate,
        r.postsPerWeek,
        r.lastPostAt?.toISOString().slice(0, 10),
        r.publicEmail,
        r.publicPhone,
        r.website,
        r.listName,
        r.status,
        r.sourceDetail ? `${r.source} ${r.sourceDetail}` : r.source,
        r.notes,
        `https://instagram.com/${r.username}`,
      ]
        .map(esc)
        .join(','),
    );
    return '﻿' + [head.join(','), ...lines].join('\n');
  }

  /** Lead listesi — Excel (.xlsx) */
  async xlsx(workspaceId: string, listName?: string): Promise<Buffer> {
    const rows = await this.list(workspaceId, { listName });
    return buildXlsx(
      'Lead listesi',
      ['Kullanıcı', 'İsim', 'Takipçi', 'Etkileşim %', 'Haftalık paylaşım', 'Son paylaşım', 'E-posta', 'Telefon', 'Web', 'Liste', 'Durum', 'Kaynak', 'Not', 'Profil'],
      rows.map((r) => [
        r.username,
        r.name,
        r.followers,
        r.engagementRate,
        r.postsPerWeek,
        r.lastPostAt?.toISOString().slice(0, 10),
        r.publicEmail,
        r.publicPhone,
        r.website,
        r.listName,
        r.status,
        r.sourceDetail ? `${r.source} ${r.sourceDetail}` : r.source,
        r.notes,
        `https://instagram.com/${r.username}`,
      ]),
      [20, 22, 10, 11, 10, 12, 28, 15, 28, 16, 12, 18, 30, 34],
    );
  }
}

export interface CompetitorAnalysis {
  ozet: string;
  gucluYanlar: string[];
  zayifYanlar: string[];
  icerikBosluklari: string[];
  buyumePlani: string[];
  reklamKreatifFikirleri: { baslik: string; hook: string; format: string; neden: string }[];
  teklifFikirleri: string[];
  ilgiAlaniAramaTerimleri: string[];
}

export interface Interest {
  id: string;
  name: string;
  path: string[];
  sizeLower: number | null;
  sizeUpper: number | null;
  matchedBy: string;
}
