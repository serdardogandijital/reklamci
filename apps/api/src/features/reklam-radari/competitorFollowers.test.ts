import {
  buildFollower,
  collectCompetitorFollowers,
  CompetitorUrlError,
  confidenceLabel,
  confidenceRank,
  createHttpFollowerProvider,
  createScrapeCreatorsProvider,
  createStaticProvider,
  dedupeFollowers,
  extractContactFromText,
  FollowerProviderError,
  FollowerProviderNotConfiguredError,
  normalizeEmail,
  normalizePhone,
  parseCompetitorUrl,
  type CompetitorFollower,
  type RawFollowerInput,
} from './competitorFollowers';

const ENV_KEYS = ['COMPETITOR_FOLLOWERS_API_URL', 'COMPETITOR_FOLLOWERS_API_KEY', 'SCRAPECREATORS_API_KEY'] as const;

/** Test boyunca ortam değişkenlerini sabitler, bitince eski değerleri geri koyar. */
function withEnv(overrides: Partial<Record<(typeof ENV_KEYS)[number], string>>): () => void {
  const saved: Record<string, string | undefined> = {};
  for (const key of ENV_KEYS) {
    saved[key] = process.env[key];
    delete process.env[key];
  }
  for (const [key, value] of Object.entries(overrides)) {
    if (value !== undefined) process.env[key] = value;
  }
  return () => {
    for (const key of ENV_KEYS) {
      const value = saved[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };
}

function fakeJsonFetch(payload: unknown, status = 200) {
  const calls: { url: string; init: { headers?: Record<string, string> } }[] = [];
  const impl = (async (url: unknown, init: { headers?: Record<string, string> } = {}) => {
    calls.push({ url: String(url), init });
    return { ok: status >= 200 && status < 300, status, json: async () => payload };
  }) as unknown as typeof fetch;
  return { impl, calls };
}

describe('competitorFollowers — URL çözümleme', () => {
  it('Instagram URL, @kullanıcı ve çıplak alan adını kanonik biçime çevirir', () => {
    const expected = { platform: 'instagram', username: 'rakip.marka', profileUrl: 'https://www.instagram.com/rakip.marka/' };
    expect(parseCompetitorUrl('https://www.instagram.com/Rakip.Marka/?hl=tr')).toEqual(expected);
    expect(parseCompetitorUrl('@Rakip.Marka')).toEqual(expected);
    expect(parseCompetitorUrl('instagram.com/rakip.marka')).toEqual(expected);
  });

  it('TikTok, X, YouTube, Facebook ve LinkedIn adreslerini tanır', () => {
    expect(parseCompetitorUrl('https://www.tiktok.com/@RakipMarka')).toEqual({
      platform: 'tiktok',
      username: 'rakipmarka',
      profileUrl: 'https://www.tiktok.com/@rakipmarka',
    });
    expect(parseCompetitorUrl('https://twitter.com/RakipMarka')).toEqual({
      platform: 'x',
      username: 'rakipmarka',
      profileUrl: 'https://x.com/rakipmarka',
    });
    expect(parseCompetitorUrl('https://www.youtube.com/@RakipMarka')).toEqual({
      platform: 'youtube',
      username: 'rakipmarka',
      profileUrl: 'https://www.youtube.com/@rakipmarka',
    });
    expect(parseCompetitorUrl('https://www.facebook.com/RakipMarka')).toEqual({
      platform: 'facebook',
      username: 'rakipmarka',
      profileUrl: 'https://www.facebook.com/rakipmarka',
    });
    expect(parseCompetitorUrl('https://www.linkedin.com/company/rakip-marka/')).toEqual({
      platform: 'linkedin',
      username: 'rakip-marka',
      profileUrl: 'https://www.linkedin.com/company/rakip-marka/',
    });
  });

  it('profil olmayan / desteklenmeyen adreslerde CompetitorUrlError fırlatır', () => {
    expect(() => parseCompetitorUrl('https://www.instagram.com/reel/AbC123/')).toThrow(CompetitorUrlError);
    expect(() => parseCompetitorUrl('https://example.com/rakip')).toThrow(CompetitorUrlError);
    expect(() => parseCompetitorUrl('   ')).toThrow(CompetitorUrlError);
  });
});

describe('competitorFollowers — iletişim normalizasyonu', () => {
  it('e-postayı küçük harfe indirger, sarmalı açar, geçersizi null yapar', () => {
    expect(normalizeEmail('  Satis@Rakip.COM ')).toBe('satis@rakip.com');
    expect(normalizeEmail('Rakip Marka <INFO@Rakip.com.tr>')).toBe('info@rakip.com.tr');
    expect(normalizeEmail('mailto:Destek@Site.com')).toBe('destek@site.com');
    expect(normalizeEmail('gecersiz@')).toBeNull();
    expect(normalizeEmail('a b@c.com')).toBeNull();
    expect(normalizeEmail(null)).toBeNull();
  });

  it('Türkiye telefon biçimlerini E.164 biçimine yaklaştırır', () => {
    expect(normalizePhone('0532 123 45 67')).toBe('+905321234567');
    expect(normalizePhone('5321234567')).toBe('+905321234567');
    expect(normalizePhone('+90 (212) 123-45-67')).toBe('+902121234567');
    expect(normalizePhone('0090 532 123 45 67')).toBe('+905321234567');
    expect(normalizePhone('905321234567')).toBe('+905321234567');
    expect(normalizePhone('+90 (0) 532 123 45 67')).toBe('+905321234567');
    expect(normalizePhone('https://wa.me/905321234567')).toBe('+905321234567');
    expect(normalizePhone('(0212) 123 45 67')).toBe('+902121234567');
  });

  it('uluslararası numarayı ve varsayılan ülke kodunu kullanır; geçersizi null yapar', () => {
    expect(normalizePhone('+1 415 555 2671')).toBe('+14155552671');
    expect(normalizePhone('030 12345678', 'DE')).toBe('+493012345678');
    expect(normalizePhone('12345')).toBeNull();
    expect(normalizePhone('telefon yok')).toBeNull();
    expect(normalizePhone('1234567890123456')).toBeNull();
  });

  it('biyografi metninden e-posta ve telefon çıkarır', () => {
    expect(extractContactFromText('Satış: INFO@Rakip.com.tr · Tel: 0532 123 45 67')).toEqual({
      email: 'info@rakip.com.tr',
      phone: '+905321234567',
    });
    expect(extractContactFromText('iletişim yok')).toEqual({ email: null, phone: null });
  });

  it('güven düzeyi yardımcıları sıralamayı ve etiketi verir', () => {
    expect(confidenceRank('verified')).toBeGreaterThan(confidenceRank('high'));
    expect(confidenceRank('high')).toBeGreaterThan(confidenceRank('medium'));
    expect(confidenceRank('medium')).toBeGreaterThan(confidenceRank('low'));
    expect(confidenceRank('low')).toBeGreaterThan(confidenceRank('none'));
    expect(confidenceLabel('verified')).toBe('yüksek');
    expect(confidenceLabel('medium')).toBe('orta');
    expect(confidenceLabel('none')).toBe('düşük');
  });
});

describe('competitorFollowers — kayıt üretimi', () => {
  const account = parseCompetitorUrl('https://www.instagram.com/rakipmarka/');

  it('ham kaydı sözleşmeye çevirir: e-posta küçük harf, telefon E.164, kaynak URL, rakip, tarih, güven', () => {
    const built = buildFollower(
      { fullName: '  Ayşe   Yılmaz ', username: '@Ayse.Y', email: 'AYSE@Example.COM', phone: '0532 111 22 33' },
      { competitor: account.username, profileUrl: account.profileUrl, platform: account.platform, collectedAt: '2026-12-20T10:00:00.000Z' },
    );
    expect(built).toEqual({
      fullName: 'Ayşe Yılmaz',
      username: 'ayse.y',
      email: 'ayse@example.com',
      phone: '+905321112233',
      sourceUrl: 'https://www.instagram.com/ayse.y/',
      competitor: 'rakipmarka',
      collectedAt: '2026-12-20T10:00:00.000Z',
      confidence: 'high',
    } satisfies CompetitorFollower);
  });

  it('geçersiz iletişim alanlarını null yapar, sağlayıcı güvenini ve sourceUrl değerini korur', () => {
    const built = buildFollower(
      { fullName: 'Mehmet', username: 'mehmet.kaya', email: 'bozuk-eposta', phone: '12', sourceUrl: 'https://example.com/mehmet', confidence: 'verified' },
      { competitor: '@RakipMarka', profileUrl: account.profileUrl, platform: account.platform, collectedAt: '2026-12-20T10:00:00.000Z' },
    );
    expect(built.email).toBeNull();
    expect(built.phone).toBeNull();
    expect(built.sourceUrl).toBe('https://example.com/mehmet');
    expect(built.competitor).toBe('rakipmarka');
    expect(built.confidence).toBe('verified');
  });
});

describe('competitorFollowers — sağlayıcı adaptörleri ve toplama', () => {
  it('statik sağlayıcıyla toplar, tekilleştirir, istatistik ve sıralama üretir', async () => {
    const sample: RawFollowerInput[] = [
      { fullName: 'Ayşe Yılmaz', username: '@Ayse.Y', email: 'AYSE@Example.COM', phone: '0532 111 22 33' },
      { fullName: 'Ayşe Yılmaz (tekrar)', username: 'ayse.y', confidence: 'low' },
      { fullName: 'Mehmet Kaya', username: 'mehmet.kaya', email: 'Mehmet@Example.com' },
      { fullName: 'Telefonlu Kişi', username: 'telefonlu', phone: '0212 222 33 44' },
      { fullName: 'Boş Kayıt' },
    ];
    const res = await collectCompetitorFollowers('https://www.instagram.com/rakipmarka/', {
      provider: createStaticProvider(sample),
      now: '2026-12-20T09:00:00.000Z',
    });
    expect(res.provider).toBe('static');
    expect(res.competitor).toEqual({ platform: 'instagram', username: 'rakipmarka', profileUrl: 'https://www.instagram.com/rakipmarka/' });
    expect(res.collectedAt).toBe('2026-12-20T09:00:00.000Z');
    expect(res.stats).toEqual({ total: 3, withEmail: 2, withPhone: 2 });
    expect(res.followers.map((f) => f.username)).toEqual(['ayse.y', 'mehmet.kaya', 'telefonlu']);
    expect(res.followers[0]).toMatchObject({
      fullName: 'Ayşe Yılmaz',
      email: 'ayse@example.com',
      phone: '+905321112233',
      sourceUrl: 'https://www.instagram.com/ayse.y/',
      competitor: 'rakipmarka',
      confidence: 'high',
    });
    expect(res.followers[2]).toMatchObject({ phone: '+902122223344', confidence: 'high' });

    const limited = await collectCompetitorFollowers('https://www.instagram.com/rakipmarka/', {
      provider: createStaticProvider(sample),
      limit: 2,
    });
    expect(limited.stats.total).toBe(1);
  });

  it('dedupeFollowers eksik alanları birleştirir ve yüksek güveni korur', () => {
    const base: CompetitorFollower = {
      fullName: null, username: 'ayse.y', email: null, phone: null,
      sourceUrl: null, competitor: 'rakipmarka', collectedAt: '2026-12-20T09:00:00.000Z', confidence: 'none',
    };
    const merged = dedupeFollowers([
      base,
      { ...base, fullName: 'Ayşe Yılmaz', email: 'ayse@example.com', confidence: 'high' },
      { ...base, username: 'mehmet.kaya', email: 'mehmet@example.com', confidence: 'medium' },
    ]);
    expect(merged).toHaveLength(2);
    expect(merged[0]).toMatchObject({ username: 'ayse.y', fullName: 'Ayşe Yılmaz', email: 'ayse@example.com', confidence: 'high' });
    expect(merged[1].confidence).toBe('medium');
  });

  it('dış servis anahtarı yoksa FollowerProviderNotConfiguredError fırlatır', async () => {
    const restore = withEnv({});
    try {
      await expect(collectCompetitorFollowers('https://www.instagram.com/rakipmarka/')).rejects.toBeInstanceOf(
        FollowerProviderNotConfiguredError,
      );
      await expect(collectCompetitorFollowers('https://www.instagram.com/rakipmarka/', { provider: null })).rejects.toThrow(
        'COMPETITOR_FOLLOWERS_API_URL',
      );
    } finally {
      restore();
    }
  });

  it('COMPETITOR_FOLLOWERS_API_URL verildiğinde HTTP adaptörünü çağırır ve esnek alanları eşler', async () => {
    const restore = withEnv({
      COMPETITOR_FOLLOWERS_API_URL: 'https://leads.example.test/followers',
      COMPETITOR_FOLLOWERS_API_KEY: 'k-123',
    });
    const fake = fakeJsonFetch({
      data: [
        {
          full_name: 'Ayşe Yılmaz', handle: '@ayse.y', mail: 'AYSE@Example.COM', tel: '0532 123 45 67',
          profile_url: 'https://www.instagram.com/ayse.y/', confidence: 'verified',
        },
        {
          fullName: 'Mehmet Kaya', username: 'mehmet.kaya',
          contact: { email: 'MEHMET@example.com', phone: '+90 212 222 33 44' }, score: 0.62,
        },
      ],
    });
    try {
      const res = await collectCompetitorFollowers('https://www.instagram.com/rakipmarka/', {
        fetchImpl: fake.impl,
        now: '2026-12-20T09:00:00.000Z',
      });
      expect(res.provider).toBe('http');
      expect(fake.calls).toHaveLength(1);
      expect(fake.calls[0].url).toBe('https://leads.example.test/followers?platform=instagram&username=rakipmarka&limit=500');
      expect(fake.calls[0].init.headers?.['x-api-key']).toBe('k-123');
      expect(fake.calls[0].init.headers?.Authorization).toBe('Bearer k-123');
      expect(res.followers[0]).toMatchObject({
        fullName: 'Ayşe Yılmaz', username: 'ayse.y', email: 'ayse@example.com', phone: '+905321234567',
        sourceUrl: 'https://www.instagram.com/ayse.y/', confidence: 'verified',
      });
      expect(res.followers[1]).toMatchObject({
        username: 'mehmet.kaya', email: 'mehmet@example.com', phone: '+902122223344',
        sourceUrl: 'https://www.instagram.com/mehmet.kaya/', confidence: 'medium',
      });
    } finally {
      restore();
    }
  });

  it('HTTP adaptörü hata yanıtında FollowerProviderError fırlatır', async () => {
    const fake = fakeJsonFetch({ error: 'upstream' }, 502);
    const provider = createHttpFollowerProvider({ endpoint: 'https://leads.example.test/followers', fetchImpl: fake.impl });
    await expect(
      provider.fetchFollowers({ platform: 'instagram', username: 'rakipmarka', profileUrl: 'https://www.instagram.com/rakipmarka/', limit: 10 }),
    ).rejects.toThrow('HTTP 502');
  });

  it('ScrapeCreators adaptörü TikTok takipçilerini ve biyografideki iletişimi eşler', async () => {
    const restore = withEnv({ SCRAPECREATORS_API_KEY: 'sc-key' });
    const fake = fakeJsonFetch({
      followers: [
        { unique_id: 'Kullanici1', nickname: 'Kullanıcı Bir', signature: 'İletişim: kullanici@example.com · 0532 123 45 67' },
        { unique_id: 'sadeceprofil', nickname: 'Profil' },
      ],
    });
    try {
      const res = await collectCompetitorFollowers('https://www.tiktok.com/@rakipmarka', {
        fetchImpl: fake.impl,
        now: '2026-12-20T09:00:00.000Z',
      });
      expect(res.provider).toBe('scrapecreators');
      expect(fake.calls[0].url).toBe('https://api.scrapecreators.com/v1/tiktok/user/followers?handle=rakipmarka');
      expect(fake.calls[0].init.headers?.['x-api-key']).toBe('sc-key');
      expect(res.followers[0]).toMatchObject({
        fullName: 'Kullanıcı Bir', username: 'kullanici1', email: 'kullanici@example.com', phone: '+905321234567',
        sourceUrl: 'https://www.tiktok.com/@kullanici1', competitor: 'rakipmarka', confidence: 'high',
      });
      expect(res.followers[1]).toMatchObject({ username: 'sadeceprofil', email: null, phone: null, confidence: 'none' });
    } finally {
      restore();
    }
  });

  it('ScrapeCreators adaptörü TikTok dışındaki platformu reddeder', async () => {
    const provider = createScrapeCreatorsProvider('sc-key', fakeJsonFetch({ followers: [] }).impl);
    await expect(
      provider.fetchFollowers({ platform: 'instagram', username: 'rakipmarka', profileUrl: 'https://www.instagram.com/rakipmarka/', limit: 10 }),
    ).rejects.toBeInstanceOf(FollowerProviderError);
  });
});
