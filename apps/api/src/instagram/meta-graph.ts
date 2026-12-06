/**
 * Meta Graph API ince yardımcıları + hesap senkronu.
 * OAuth callback ve SerdarHub (sistem token) içe aktarımı aynı kodu kullanır.
 */

import axios, { AxiosError } from 'axios';
import { ServiceUnavailableException } from '@nestjs/common';
import { createHmac, randomBytes, timingSafeEqual } from 'crypto';
import type { PrismaService } from '../prisma/prisma.service';

export function graphBase(): string {
  return `https://graph.facebook.com/${process.env.META_GRAPH_VERSION ?? 'v21.0'}`;
}

/** Meta hata mesajını okunur hale getirir; token'ı asla mesaja koymaz. */
export function metaErrorMessage(err: unknown): string {
  const ax = err as AxiosError<{ error?: { message?: string; code?: number } }>;
  const e = ax?.response?.data?.error;
  if (e?.message) return `Meta #${e.code ?? '?'}: ${e.message}`;
  return err instanceof Error ? err.message : String(err);
}

export async function graphGet<T = any>(
  path: string,
  token: string,
  params: Record<string, string | number> = {},
): Promise<T> {
  try {
    const res = await axios.get<T>(`${graphBase()}/${path}`, {
      params: { ...params, access_token: token },
      timeout: 30000,
    });
    return res.data;
  } catch (err) {
    const ax = err as AxiosError;
    if (!ax?.response) {
      // DNS/ağ/zaman aşımı: Meta'ya hiç ulaşılamadı
      throw new ServiceUnavailableException('Meta sunucusuna ulaşılamadı (internet bağlantısını kontrol edin).');
    }
    throw new Error(metaErrorMessage(err));
  }
}

// ─── OAuth state: workspaceId'yi imzalı taşı ───────────────────────────────

function stateSecret(): string {
  const secret = process.env.JWT_SECRET || process.env.META_APP_SECRET;
  if (!secret) throw new Error('OAuth state secret is not configured');
  return secret;
}

export function signState(workspaceId: string): string {
  const payload = `${workspaceId}.${Date.now()}.${randomBytes(16).toString('hex')}`;
  const sig = createHmac('sha256', stateSecret()).update(payload).digest('hex').slice(0, 32);
  return Buffer.from(`${payload}.${sig}`).toString('base64url');
}

/** Geçerliyse workspaceId döner; 30 dk'dan eski veya imzası bozuksa null. */
export function verifyState(state: string | undefined): string | null {
  if (!state) return null;
  try {
    const [workspaceId, ts, nonce, sig, trailing] = Buffer.from(state, 'base64url').toString().split('.');
    if (!workspaceId || !ts || !nonce || !sig || trailing !== undefined) return null;
    const expected = createHmac('sha256', stateSecret())
      .update(`${workspaceId}.${ts}.${nonce}`)
      .digest('hex')
      .slice(0, 32);
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const age = Date.now() - Number(ts);
    if (!Number.isFinite(age) || age < 0 || age > 30 * 60 * 1000) return null;
    return workspaceId;
  } catch {
    return null;
  }
}

// ─── Kullanıcı token'ından erişilebilen IG işletme hesapları ────────────────

export interface AvailableIgAccount {
  igUserId: string;
  username: string;
  name: string | null;
  bio: string | null;
  followersCount: number | null;
  profilePicUrl: string | null;
  pageId: string;
  pageName: string;
  pageToken: string;
}

export async function listIgAccounts(userToken: string): Promise<AvailableIgAccount[]> {
  const fields =
    'id,name,access_token,instagram_business_account{id,username,name,biography,followers_count,profile_picture_url}';
  const out: AvailableIgAccount[] = [];
  let next: string | null = `me/accounts`;
  let params: Record<string, string | number> = { fields, limit: 100 };
  while (next) {
    const page: any = await graphGet(next, userToken, params);
    for (const p of page.data ?? []) {
      const ig = p.instagram_business_account;
      if (!ig?.id || !p.access_token) continue;
      out.push({
        igUserId: ig.id,
        username: ig.username,
        name: ig.name ?? null,
        bio: ig.biography ?? null,
        followersCount: ig.followers_count ?? null,
        profilePicUrl: ig.profile_picture_url ?? null,
        pageId: p.id,
        pageName: p.name,
        pageToken: p.access_token,
      });
    }
    const after = page.paging?.cursors?.after;
    next = page.paging?.next && after ? 'me/accounts' : null;
    params = { fields, limit: 100, after: after ?? '' };
  }
  return out;
}

/**
 * Hesapları workspace'e yazar. Başka bir workspace'e ait igUserId'ye dokunmaz
 * (igUserId global unique — bir hesabı iki müşteri paylaşamaz).
 */
export async function upsertIgAccounts(
  prisma: PrismaService,
  workspaceId: string,
  accounts: AvailableIgAccount[],
  tokenExpiresAt: Date | null,
  fbUserId?: string,
): Promise<{ imported: string[]; skipped: string[] }> {
  const imported: string[] = [];
  const skipped: string[] = [];
  for (const a of accounts) {
    const where = { workspaceId, igUserId: a.igUserId };
    const data = {
      username: a.username,
      name: a.name,
      bio: a.bio,
      followersCount: a.followersCount,
      profilePicUrl: a.profilePicUrl,
      accessToken: a.pageToken,
      tokenExpiresAt,
      facebookPageId: a.pageId,
      ...(fbUserId ? { fbUserId } : {}),
      status: 'CONNECTED' as const,
    };
    const created = await prisma.instagramAccount.createMany({ data: [{ ...where, ...data }], skipDuplicates: true });
    const written = created.count || (await prisma.instagramAccount.updateMany({ where, data })).count;
    (written ? imported : skipped).push(a.username);
  }
  return { imported, skipped };
}

/**
 * Hesabın Facebook sayfasını uygulamaya abone eder / abonelikten çıkarır.
 * Instagram webhook'ları (DM, yorum) yalnız sayfası abone olan hesaplar için gelir.
 */
export async function setPageSubscription(pageId: string, pageToken: string, enabled: boolean): Promise<void> {
  try {
    await axios.request({
      method: enabled ? 'POST' : 'DELETE',
      url: `${graphBase()}/${pageId}/subscribed_apps`,
      params: { access_token: pageToken, ...(enabled ? { subscribed_fields: 'feed' } : {}) },
      timeout: 20000,
    });
  } catch (err) {
    throw new Error(metaErrorMessage(err));
  }
}
