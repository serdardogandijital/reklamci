import {
  RateLimiter,
  RESET_TOKEN_TTL_MS,
  createResetToken,
  hashResetToken,
  isResetTokenUsable,
  resetLink,
} from './password-reset';

describe('şifre sıfırlama token mantığı', () => {
  const now = new Date('2026-12-19T10:00:00Z');

  it('32 baytlık token üretir, yalnız sha256 hash saklanacak', () => {
    const { token, tokenHash, expiresAt } = createResetToken(now);
    expect(Buffer.from(token, 'base64url')).toHaveLength(32);
    expect(tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(tokenHash).not.toContain(token);
    expect(hashResetToken(token)).toBe(tokenHash);
    expect(expiresAt.getTime() - now.getTime()).toBe(RESET_TOKEN_TTL_MS);
  });

  it('her seferinde farklı token üretir', () => {
    expect(createResetToken(now).token).not.toBe(createResetToken(now).token);
  });

  it('geçerlilik: kullanılmış, süresi dolmuş ve olmayan token reddedilir', () => {
    const later = new Date(now.getTime() + 1000);
    expect(isResetTokenUsable({ expiresAt: later, usedAt: null }, now)).toBe(true);
    expect(isResetTokenUsable({ expiresAt: later, usedAt: now }, now)).toBe(false);
    expect(isResetTokenUsable({ expiresAt: now, usedAt: null }, now)).toBe(false);
    expect(isResetTokenUsable(null, now)).toBe(false);
  });

  it('bağlantı WEB_URL ve token içerir', () => {
    const prev = process.env.WEB_URL;
    process.env.WEB_URL = 'https://reklamci.ai/';
    expect(resetLink('abc_-')).toBe('https://reklamci.ai/sifre-sifirla?token=abc_-');
    if (prev === undefined) delete process.env.WEB_URL;
    else process.env.WEB_URL = prev;
  });

  it('hız sınırı: 15 dakikada 3 deneme, sonra yeniden açılır', () => {
    const rl = new RateLimiter(3, 15 * 60 * 1000);
    const t = 1_000_000;
    expect([rl.hit('a', t), rl.hit('a', t + 1), rl.hit('a', t + 2)]).toEqual([true, true, true]);
    expect(rl.hit('a', t + 3)).toBe(false);
    expect(rl.hit('b', t + 3)).toBe(true);
    expect(rl.hit('a', t + 15 * 60 * 1000 + 1)).toBe(true);
  });
});
