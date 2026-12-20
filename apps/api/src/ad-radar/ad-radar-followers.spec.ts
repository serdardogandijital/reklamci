import { execFileSync } from 'child_process';
import { mkdtempSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import {
  confidenceOf,
  emailTypeOf,
  filterLeads,
  followersCsv,
  followersXlsx,
  makeLead,
  CSV_CORE_HEADERS,
  CSV_FULL_HEADERS,
  EMPTY_PROFILE,
  type FollowerLead,
} from './ad-radar-followers.model';
import { normalizePhone, normalizeProfile } from './ad-radar-followers.source';
import { profileIdFromHtml } from './instagram-web';

function lead(username: string, patch: Partial<FollowerLead> = {}): FollowerLead {
  const base = makeLead(
    { username, isVerified: false },
    { ...EMPTY_PROFILE, email: `${username}@ornek.com`, emailSource: 'profile', phone: '+905551112233', phoneSource: 'profile' },
    { competitorName: 'Mavi', competitorUsername: 'mavi', sourceUrl: 'https://www.instagram.com/mavi/', scanId: 's1', collectedAt: '2026-12-20T12:00:00.000Z', enrichedAt: null },
  );
  const merged = { ...base, ...patch };
  if (!('emailType' in patch)) merged.emailType = emailTypeOf(merged.email);
  return merged;
}

describe('ad-radar-followers', () => {
  it('emailTypeOf: kurumsal alan adı b2b, gmail b2c', () => {
    expect(emailTypeOf('laura@nutrilab.es')).toBe('b2b');
    expect(emailTypeOf('laura@gmail.com')).toBe('b2c');
    expect(emailTypeOf(null)).toBe('unknown');
  });

  it('confidenceOf: profil > site > yok, doğrulanmış e-posta verified', () => {
    expect(confidenceOf('profile', 'none')).toBe('high');
    expect(confidenceOf('website', 'none')).toBe('medium');
    expect(confidenceOf('none', 'none')).toBe('none');
    expect(confidenceOf('profile', 'none', 'valid')).toBe('verified');
  });

  it('makeLead: zorunlu alanlar ve profil/website kaynağı', () => {
    const fromProfile = lead('ayse');
    expect(fromProfile).toMatchObject({ profileUrl: 'https://www.instagram.com/ayse/', confidence: 'high', confidenceScore: 80, emailSource: 'profile' });
    const fromWeb = makeLead({ username: 'b' }, { ...EMPTY_PROFILE, email: 'x@site.com', emailSource: 'website' }, {
      competitorName: 'Mavi', competitorUsername: 'mavi', sourceUrl: 'u', scanId: 's', collectedAt: 't', enrichedAt: null,
    });
    expect(fromWeb.confidence).toBe('medium');
    const none = makeLead({ username: 'c' }, EMPTY_PROFILE, {
      competitorName: 'Mavi', competitorUsername: 'mavi', sourceUrl: 'u', scanId: 's', collectedAt: 't', enrichedAt: null,
    });
    expect(none).toMatchObject({ confidence: 'none', confidenceScore: 0, email: null });
  });

  it('filterLeads: iletişim filtreleri AND, e-posta tipi b2b gmail dışlar, varsayılan indirme yalnız e-postalı', () => {
    const rows = [
      lead('ayse', { email: 'ayse@firma.com', phone: '+905551112233' }),
      lead('mehmet', { email: 'mehmet@gmail.com', phone: null, phoneSource: 'none' }),
      lead('elif', { email: null, emailSource: 'none', phone: null, phoneSource: 'none', confidence: 'none', confidenceScore: 0, emailType: 'unknown' }),
    ];
    expect(filterLeads(rows, { hasEmail: true, hasPhone: true }).map((r) => r.username)).toEqual(['ayse']);
    expect(filterLeads(rows, { emailType: 'b2b' }).map((r) => r.username)).toEqual(['ayse']);
    expect(filterLeads(rows, { hasEmail: false }).map((r) => r.username)).toEqual(['elif']);
    expect(filterLeads(rows, {}, true).map((r) => r.username)).toEqual(['ayse', 'mehmet']);
    expect(filterLeads(rows, { includeWithoutEmail: true }, true).map((r) => r.username)).toEqual(['ayse', 'mehmet', 'elif']);
  });

  it('filterLeads: q ad, kullanıcı adı, e-posta, telefon ve rakip adında arar', () => {
    const rows = [
      lead('ayse', { fullName: 'Ayşe Kaya', email: 'ayse@firma.com', phone: '+905551112233' }),
      lead('mehmet', { fullName: 'Mehmet Taş', email: 'mehmet@gmail.com', phone: null, phoneSource: 'none' }),
    ];
    expect(filterLeads(rows, { q: 'ayşe' }).map((r) => r.username)).toEqual(['ayse']);
    expect(filterLeads(rows, { q: 'Gmail' }).map((r) => r.username)).toEqual(['mehmet']);
    expect(filterLeads(rows, { q: '555111' }).map((r) => r.username)).toEqual(['ayse']);
    expect(filterLeads(rows, { q: 'MAVİ' }).map((r) => r.username)).toEqual(['ayse', 'mehmet']);
    expect(filterLeads(rows, { q: 'kimse' })).toHaveLength(0);
  });

  it('followersCsv: BOM, CRLF, başlık sırası, formül koruması, telefon dokunulmaz', () => {
    const csv = followersCsv([lead('ayse', { fullName: '=cmd()' })]);
    expect(csv.startsWith('\uFEFF' + CSV_CORE_HEADERS.join(','))).toBe(true);
    expect(csv).toContain('\r\n');
    expect(csv).toContain('"\'=cmd()"');
    expect(csv).toContain('"+905551112233"');
    const full = followersCsv([lead('ayse')], true);
    expect(full.startsWith('\uFEFF' + CSV_FULL_HEADERS.join(','))).toBe(true);
  });

  it('followersXlsx: Takipçi Listesi sayfası ve Türkçe başlıklar', () => {
    const buf = followersXlsx([lead('ayse')]);
    const dir = mkdtempSync(join(tmpdir(), 'xlsx-'));
    const f = join(dir, 't.xlsx');
    writeFileSync(f, buf);
    const sheet = execFileSync('unzip', ['-p', f, 'xl/worksheets/sheet1.xml']).toString();
    expect(sheet).toContain('Rakip Kullanıcı Adı');
    expect(sheet).toContain('ayse@ornek.com');
    expect(execFileSync('unzip', ['-p', f, 'xl/workbook.xml']).toString()).toContain('Takipçi Listesi');
  });

  it('normalizeProfile: ScrapeCreators profili bio + iletişim alanlarını çıkarır', () => {
    const p = normalizeProfile({
      username: 'ayse', full_name: 'Ayşe Kaya', biography: 'El yapımı çanta', external_url: 'https://leather.com',
      public_email: 'SATIS@LEATHER.COM', business_phone_number: '0532 111 22 33', is_business: true, category_name: 'Shopping',
      follower_count: 1234,
    });
    expect(p).toMatchObject({ fullName: 'Ayşe Kaya', email: 'satis@leather.com', phone: '+905321112233', emailSource: 'profile', phoneSource: 'profile', isBusiness: true, followers: 1234 });
    expect(normalizePhone('wa.me/905331234567')).toBe('+905331234567');
  });

  it('web kaynağı: SSR profil HTML inden rakip kullanıcı kimliğini (pk) çıkarır', () => {
    const html = '{"props":{"id":"3661908","page_logging":{"params":{"page_id":"profilePage_3661908","profile_id":"3661908"}}}}';
    expect(profileIdFromHtml(html)).toBe('3661908');
    expect(profileIdFromHtml('<html>yok</html>')).toBeNull();
  });
});
