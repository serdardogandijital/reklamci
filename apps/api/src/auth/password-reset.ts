import { createHash, randomBytes } from 'crypto';

export const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 saat
export const RESET_RATE_WINDOW_MS = 15 * 60 * 1000; // 15 dakika
export const RESET_RATE_MAX = 3;

/** sha256(hex). Veritabanında yalnız bu saklanır. */
export function hashResetToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** 32 baytlık rastgele token (URL güvenli) ve hash'i. */
export function createResetToken(now: Date = new Date()) {
  const token = randomBytes(32).toString('base64url');
  return {
    token,
    tokenHash: hashResetToken(token),
    expiresAt: new Date(now.getTime() + RESET_TOKEN_TTL_MS),
  };
}

export interface ResetTokenState {
  expiresAt: Date;
  usedAt: Date | null;
}

export function isResetTokenUsable(t: ResetTokenState | null | undefined, now: Date = new Date()): boolean {
  return !!t && !t.usedAt && t.expiresAt.getTime() > now.getTime();
}

export function resetLink(token: string): string {
  const web = (process.env.WEB_URL ?? 'http://localhost:3100').replace(/\/+$/, '');
  return `${web}/sifre-sifirla?token=${encodeURIComponent(token)}`;
}

/** Basit bellek içi kayan pencere hız sınırı (tek süreç için yeterli). */
export class RateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
  ) {}

  /** İzin verildiyse true döner ve denemeyi kaydeder. */
  hit(key: string, now: number = Date.now()): boolean {
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (recent.length >= this.max) {
      this.hits.set(key, recent);
      return false;
    }
    this.hits.set(key, [...recent, now]);
    if (this.hits.size > 10000) this.prune(now);
    return true;
  }

  private prune(now: number) {
    for (const [k, list] of this.hits) {
      if (list.every((t) => now - t >= this.windowMs)) this.hits.delete(k);
    }
  }
}
