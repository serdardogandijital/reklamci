/**
 * Müşteri API anahtarlarını (Trendyol vb.) veritabanında şifreli saklamak için AES-256-GCM.
 * Anahtar: SECRETS_KEY (yoksa JWT_SECRET) → sha256.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';

function key(): Buffer {
  const raw = process.env.SECRETS_KEY || process.env.JWT_SECRET;
  if (!raw) throw new Error('SECRETS_KEY / JWT_SECRET tanımlı değil');
  return createHash('sha256').update(raw).digest();
}

export function seal(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const body = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((b) => b.toString('base64url')).join('.');
}

export function open(sealed: string): string {
  const [iv, tag, body] = sealed.split('.').map((p) => Buffer.from(p, 'base64url'));
  if (!iv || !tag || !body) throw new Error('Şifreli değer bozuk');
  const decipher = createDecipheriv('aes-256-gcm', key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8');
}
