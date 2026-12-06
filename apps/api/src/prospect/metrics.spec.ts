import { computeMetrics, extractMentions, extractPublicContact, extractHashtags, normalizeUsername } from './metrics';

describe('metrics', () => {
  const profile = {
    username: 'rakip',
    followers_count: 1000,
    media: {
      data: [
        { like_count: 90, comments_count: 10, media_type: 'VIDEO', media_product_type: 'REELS', timestamp: '2026-11-10T17:00:00+0000', caption: 'Yeni sezon #Kuaför @ortak.hesap @rakip' },
        { like_count: 40, comments_count: 0, media_type: 'IMAGE', timestamp: '2026-11-03T09:00:00+0000', caption: '#kuaför #saç' },
        { like_count: 20, comments_count: 0, media_type: 'CAROUSEL_ALBUM', timestamp: '2026-10-27T09:00:00+0000', caption: 'mail@ornek.com' },
      ],
    },
  };

  it('etkileşim oranı ve haftalık paylaşım', () => {
    const m = computeMetrics(profile);
    expect(m.sampleSize).toBe(3);
    expect(m.avgLikes).toBe(50);
    expect(m.engagementRate).toBeCloseTo(5.33, 2);
    expect(m.postsPerWeek).toBeCloseTo(1, 0);
    expect(m.lastPostAt).toBe('2026-11-10T17:00:00.000Z');
  });

  it('format, gün/saat (TR saati) ve en iyi gönderi', () => {
    const m = computeMetrics(profile);
    expect(m.formatMix.REELS).toEqual({ count: 1, avgEngagement: 100 });
    expect(m.bestHours[0].hour).toBe(20); // 17 UTC = 20 TR
    expect(m.bestWeekdays[0].day).toBe('Salı');
    expect(m.topPosts[0].likes).toBe(90);
  });

  it('hashtag ve mention, kendi hesabını hariç tutar, e-postayı mention saymaz', () => {
    const m = computeMetrics(profile);
    expect(m.topHashtags[0]).toEqual({ tag: 'kuaför', count: 2 });
    expect(m.mentions).toEqual(['ortak.hesap']);
    expect(extractMentions('yaz: mail@ornek.com')).toEqual([]);
    expect(extractHashtags('#Çiçek_2')).toEqual(['çiçek_2']);
  });

  it('boş medya güvenli', () => {
    const m = computeMetrics({ username: 'x', followers_count: 0 });
    expect(m.engagementRate).toBeNull();
    expect(m.postsPerWeek).toBeNull();
  });

  it('herkese açık iletişim', () => {
    expect(extractPublicContact('Randevu: 0532 123 45 67 · info@salon.com')).toEqual({ email: 'info@salon.com', phone: '+905321234567' });
    expect(extractPublicContact('', 'https://wa.me/905551112233').phone).toBe('+905551112233');
    expect(extractPublicContact('Kadıköy No 103/1', null)).toEqual({ email: null, phone: null });
  });

  it('kullanıcı adı normalizasyonu', () => {
    expect(normalizeUsername('https://www.instagram.com/San.Kuafor/?hl=tr')).toBe('san.kuafor');
    expect(normalizeUsername('@abc')).toBe('abc');
    expect(normalizeUsername('a b')).toBeNull();
  });
});
