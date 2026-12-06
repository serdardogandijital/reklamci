/**
 * Meta imza yardımcıları: webhook X-Hub-Signature-256 ve signed_request (veri silme).
 */
import { createHmac, timingSafeEqual } from 'crypto';
import type { Request } from 'express';

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Webhook gövdesinin imzasını doğrular. META_APP_SECRET yoksa (mock mod)
 * doğrulama atlanır; secret varsa imza ZORUNLU.
 */
export function verifyMetaSignature(req: Request & { rawBody?: Buffer }): boolean {
  const secret = process.env.META_APP_SECRET;
  if (!secret) return true;
  const header = req.headers['x-hub-signature-256'];
  if (typeof header !== 'string' || !req.rawBody) return false;
  const expected = 'sha256=' + createHmac('sha256', secret).update(req.rawBody).digest('hex');
  return safeEqual(header, expected);
}

/** signed_request → payload (imza geçersizse null). */
export function parseSignedRequest(signed: string | undefined): { user_id?: string } | null {
  const secret = process.env.META_APP_SECRET;
  if (!secret || !signed) return null;
  const [sig, payload, extra] = signed.split('.');
  if (!sig || !payload || extra !== undefined) return null;
  const expected = createHmac('sha256', secret).update(payload).digest('base64url');
  if (!safeEqual(sig, expected)) return null;
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}
