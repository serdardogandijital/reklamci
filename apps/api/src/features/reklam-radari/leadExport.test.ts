import { execFileSync } from 'child_process';
import { mkdtempSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import {
  LEAD_CORE_CSV_HEADERS,
  LEAD_CORE_XLSX_HEADERS,
  LEAD_CSV_MIME,
  LEAD_FULL_CSV_HEADERS,
  LEAD_XLSX_MIME,
  buildLeadCsv,
  buildLeadExport,
  buildLeadXlsx,
  filterLeads,
  leadExportFilename,
  parseLeadExportFilters,
  sendLeadExport,
  type CompetitorFollowerLead,
} from './leadExport';

const CORE_HEADER =
  'competitor,competitor_username,full_name,username,email,phone,website,email_source,phone_source,profile_url,source_url,collected_at,confidence';
const FULL_HEADER =
  'competitor,competitor_username,competitors,full_name,first_name,last_name,username,email,email_type,email_status,email_source,phone,phone_source,website,email_source_url,profile_url,source_url,source_type,collected_at,enriched_at,confidence,confidence_score,city,country,language,followers,following,posts,is_business,is_verified,category,bio,scan_id';

const lead = (over: Partial<CompetitorFollowerLead> = {}): CompetitorFollowerLead => ({
  competitorName: 'Mavi',
  competitorUsername: 'mavi',
  fullName: 'Laura Vidal',
  username: 'laura.vidal',
  email: 'Laura@NutriLab.es',
  phone: '+34622413214',
  website: 'nutrilab.es',
  emailSource: 'profile',
  phoneSource: 'profile',
  profileUrl: 'https://www.instagram.com/laura.vidal/',
  sourceUrl: 'https://www.instagram.com/mavi/',
  collectedAt: '2026-12-20T12:00:00.000Z',
  confidence: 'high',
  ...over,
});

function readXlsxPart(buf: Buffer, part: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'lead-xlsx-'));
  const f = join(dir, 'leads.xlsx');
  writeFileSync(f, buf);
  return execFileSync('unzip', ['-p', f, part]).toString();
}

function xlsxFile(buf: Buffer): string {
  const dir = mkdtempSync(join(tmpdir(), 'lead-xlsx-'));
  const f = join(dir, 'leads.xlsx');
  writeFileSync(f, buf);
  return f;
}

describe('leadExport', () => {
  it('CSV çekirdek başlık referans sırayla ve UTF-8 BOM ile başlar', () => {
    const csv = buildLeadCsv([lead()], {}, { competitorSlug: 'mavi', date: new Date('2026-12-20T00:00:00Z') });
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(Buffer.from(csv, 'utf8').subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
    expect(LEAD_CORE_CSV_HEADERS.join(',')).toBe(CORE_HEADER);
    const [header, row] = csv.slice(1).split('\r\n');
    expect(header).toBe(CORE_HEADER);
    expect(row).toContain('"Mavi","mavi","Laura Vidal","laura.vidal","laura@nutrilab.es","+34622413214","nutrilab.es","profile","profile"');
    expect(row).toContain('"2026-12-20T12:00:00.000Z","high"');
    expect(csv.endsWith('\r\n')).toBe(true);
  });

  it('CSV tam kapsam başlığı 4.3 sırasıyla birebir aynı', () => {
    expect(LEAD_FULL_CSV_HEADERS.join(',')).toBe(FULL_HEADER);
    const csv = buildLeadCsv([lead()], {}, { scope: 'full' });
    const header = csv.slice(1).split('\r\n')[0];
    expect(header).toBe(FULL_HEADER);
  });

  it('CSV alan kaçışı: virgül, çift tırnak, satır sonu ve formül enjeksiyonu; telefon + korunur', () => {
    const csv = buildLeadCsv(
      [
        lead({
          fullName: 'Ali "Veli", Usta\n2. Şube',
          bio: '=HYPERLINK("x")',
          category: '+ekstra',
          city: '-Konya',
          email: 'ali@usta.com',
          phone: '+90 555 111 22 33',
        }),
      ],
      {},
      { scope: 'full' },
    );
    expect(csv).toContain('"Ali ""Veli"", Usta\n2. Şube"');
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain(`"'+ekstra"`);
    expect(csv).toContain(`"'-Konya"`);
    expect(csv).toContain('"+90 555 111 22 33"');
    expect(csv).not.toContain(`"'+90 555`);
  });

  it('boş e-posta ve boş telefon: hücreler boş kalır, null/undefined yazılmaz; varsayılan indirme e-postalıları alır', () => {
    const leads = [
      lead({ username: 'tam', email: 'tam@ornek.com', phone: '+905551112233' }),
      lead({ username: 'sadeceTel', email: null, phone: '+905551112244', emailSource: 'none', phoneSource: 'profile', confidence: 'high' }),
      lead({ username: 'iletisimsiz', email: '', phone: '', emailSource: 'none', phoneSource: 'none', confidence: 'none' }),
    ];
    const headers = LEAD_CORE_CSV_HEADERS;

    const defLines = buildLeadCsv(leads, {}).slice(1).trimEnd().split('\r\n');
    expect(defLines).toHaveLength(2);
    expect(defLines[1]).toContain('"tam@ornek.com"');

    const allLines = buildLeadCsv(leads, { includeWithoutEmail: true }).slice(1).trimEnd().split('\r\n');
    expect(allLines).toHaveLength(4);
    expect(allLines.slice(1).join('\n')).not.toContain('null');
    expect(allLines.slice(1).join('\n')).not.toContain('undefined');

    const phoneOnly = allLines.find((l) => l.includes('sadeceTel')) as string;
    const phoneOnlyCells = phoneOnly.split(',');
    expect(phoneOnlyCells[headers.indexOf('email')]).toBe('""');
    expect(phoneOnlyCells[headers.indexOf('phone')]).toBe('"+905551112244"');

    const none = allLines.find((l) => l.includes('iletisimsiz')) as string;
    const noneCells = none.split(',');
    expect(noneCells[headers.indexOf('email')]).toBe('""');
    expect(noneCells[headers.indexOf('phone')]).toBe('""');
    expect(noneCells[headers.indexOf('confidence')]).toBe('"none"');

    expect(filterLeads(leads, { contact: 'email' }).map((l) => l.username)).toEqual(['tam']);
    expect(filterLeads(leads, { contact: 'phone' }).map((l) => l.username).sort()).toEqual(['sadeceTel', 'tam']);
    expect(filterLeads(leads, { contact: 'both' }).map((l) => l.username)).toEqual(['tam']);
    expect(filterLeads(leads, { contact: 'any' })).toHaveLength(3);
  });

  it('filtreler: AND/OR, e-posta tipi, güven eşiği, rakip, arama, sayı aralığı, boş sonuç', () => {
    const rows = [
      lead({ username: 'a', competitorUsername: 'mavi', competitorName: 'Mavi', fullName: 'Ayşe Yılmaz', email: 'info@mavikafe.com', phone: '+905551112233', followers: 5000, confidence: 'high' }),
      lead({ username: 'b', competitorUsername: 'mavi', competitorName: 'Mavi', fullName: 'Burak Demir', email: 'ayse@gmail.com', phone: '', emailSource: 'profile', phoneSource: 'none', followers: 100, confidence: 'medium' }),
      lead({ username: 'c', competitorUsername: 'kirmizi', competitorName: 'Kırmızı', fullName: 'Ceren Ak', email: 'info@kirmizi.com', phone: '+905551113344', followers: 900, confidence: 'low' }),
    ];

    expect(filterLeads(rows, { hasEmail: true, hasPhone: true }).map((l) => l.username)).toEqual(['a', 'c']);
    expect(filterLeads(rows, { includeWithoutEmail: true, emailType: 'b2c' }).map((l) => l.username)).toEqual(['b']);
    expect(filterLeads(rows, { includeWithoutEmail: true, emailType: 'b2b' }).map((l) => l.username).sort()).toEqual(['a', 'c']);
    expect(filterLeads(rows, { includeWithoutEmail: true, minConfidence: 'medium' }).map((l) => l.username)).toEqual(['a', 'b']);
    expect(filterLeads(rows, { includeWithoutEmail: true, competitor: '@mavi' }).map((l) => l.username)).toEqual(['a', 'b']);
    expect(filterLeads(rows, { includeWithoutEmail: true, q: 'burak' }).map((l) => l.username)).toEqual(['b']);
    expect(filterLeads(rows, { includeWithoutEmail: true, followersMin: 500, sort: 'followers' }).map((l) => l.username)).toEqual(['a', 'c']);
    expect(filterLeads(rows, { includeWithoutEmail: true }).map((l) => l.username)).toEqual(['a', 'b', 'c']);
    expect(rows.map((r) => r.username)).toEqual(['a', 'b', 'c']); // girdi dizisi değişmez

    const empty = buildLeadExport(rows, 'csv', { q: 'boyle-biri-yok' }, { competitorSlug: 'mavi' });
    expect(empty.count).toBe(0);
    expect(empty.body).toBe('\uFEFF' + CORE_HEADER + '\r\n');

    const emptyXlsx = buildLeadXlsx(rows, { q: 'boyle-biri-yok' });
    const f = xlsxFile(emptyXlsx);
    expect(execFileSync('unzip', ['-t', f]).toString()).toContain('No errors');
    expect(execFileSync('unzip', ['-p', f, 'xl/worksheets/sheet1.xml']).toString()).toContain('<autoFilter ref="A1:M1"/>');
  });

  it('parseLeadExportFilters sorgu parametrelerini sözleşmeye çevirir', () => {
    const f = parseLeadExportFilters({
      competitor: 'mavi',
      q: 'laura',
      contact: 'both',
      minConfidence: 'high',
      hasPhone: 'true',
      includeWithoutEmail: 'false',
      followersMin: '100',
      emailType: 'b2b',
      isBusiness: '1',
      sort: 'followers',
    });
    expect(f).toMatchObject({
      competitor: 'mavi',
      q: 'laura',
      contact: 'both',
      minConfidence: 'high',
      hasPhone: true,
      includeWithoutEmail: false,
      followersMin: 100,
      emailType: 'b2b',
      isBusiness: true,
      sort: 'followers',
    });
    expect(parseLeadExportFilters({ competitor: 'mavi,kirmizi' }).competitor).toEqual(['mavi', 'kirmizi']);
    expect(parseLeadExportFilters({ minConfidence: '80' }).minConfidence).toBe(80);
    expect(parseLeadExportFilters({})).toEqual({});
  });

  it('XLSX: geçerli zip, Takipçi Listesi sayfası, Türkçe başlıklar, otofiltre, sayısal/boş hücreler', () => {
    expect(LEAD_CORE_XLSX_HEADERS).toEqual([
      'Rakip', 'Rakip Kullanıcı Adı', 'Ad Soyad', 'Kullanıcı Adı', 'E-posta', 'Telefon', 'Web Sitesi',
      'E-posta Kaynağı', 'Telefon Kaynağı', 'Profil URL', 'Kaynak URL', 'Toplanma Tarihi', 'Güven Düzeyi',
    ]);
    const buf = buildLeadXlsx(
      [
        lead({
          followers: 1234,
          email: null,
          phone: null,
          emailSource: 'none',
          phoneSource: 'none',
          bio: '=cmd() & <x>',
          city: 'İstanbul',
        }),
      ],
      { includeWithoutEmail: true },
      { competitorSlug: 'mavi' },
    );
    const f = xlsxFile(buf);
    expect(execFileSync('unzip', ['-t', f]).toString()).toContain('No errors');
    expect(readXlsxPart(buf, 'xl/workbook.xml')).toContain('name="Takipçi Listesi"');
    const sheet = readXlsxPart(buf, 'xl/worksheets/sheet1.xml');
    expect(sheet).toContain('Rakip');
    expect(sheet).toContain('Güven Düzeyi');
    expect(sheet).toContain('Toplanma Tarihi');
    expect(sheet).toContain('<pane ySplit="1"');
    expect(sheet).toContain('<autoFilter ref="A1:M2"/>');
    expect(sheet).not.toContain('r="E2"');
    expect(sheet).not.toContain('r="F2"');
    expect(sheet).not.toContain('null');
    expect(sheet).not.toContain('undefined');

    const full = buildLeadXlsx([lead({ bio: '=cmd() & <x>', followers: 1234, city: 'İstanbul' })], {}, { scope: 'full' });
    const fullSheet = readXlsxPart(full, 'xl/worksheets/sheet1.xml');
    expect(fullSheet).toContain("'=cmd() &amp; &lt;x&gt;");
    expect(fullSheet).toContain('>+34622413214<');
    expect(fullSheet).toContain('<v>1234</v>');
    expect(fullSheet).toContain('İstanbul');
    expect(fullSheet).toContain('<autoFilter ref="A1:AG2"/>');
  });

  it('dosya adı, Content-Type/Disposition ve sendLeadExport başlıkları', () => {
    expect(leadExportFilename('csv', { competitorSlug: '@Mavi.Kafe', date: new Date('2026-12-20T00:00:00Z') })).toBe(
      'reklam-radari-takipci-mavi-kafe-2026-12-20.csv',
    );
    expect(leadExportFilename('xlsx', { competitor: 'Çiçekçi Şükran', date: new Date('2026-12-20T00:00:00Z') })).toBe(
      'reklam-radari-takipci-cicekci-sukran-2026-12-20.xlsx',
    );

    const headers: Record<string, string> = {};
    let body: unknown;
    const res = {
      setHeader: (name: string, value: string) => {
        headers[name] = value;
        return res;
      },
      send: (value: unknown) => {
        body = value;
        return res;
      },
    };
    const result = sendLeadExport(res, [lead()], 'xlsx', {}, { competitorSlug: 'mavi', date: new Date('2026-12-20T00:00:00Z') });
    expect(headers['Content-Type']).toBe(LEAD_XLSX_MIME);
    expect(headers['Content-Disposition']).toBe('attachment; filename="reklam-radari-takipci-mavi-2026-12-20.xlsx"');
    expect(Buffer.isBuffer(body)).toBe(true);
    expect(result.count).toBe(1);

    const csvResult = buildLeadExport([lead()], 'csv', {}, { competitorSlug: 'mavi', date: new Date('2026-12-20T00:00:00Z') });
    expect(csvResult.contentType).toBe(LEAD_CSV_MIME);
    expect(csvResult.disposition).toBe('attachment; filename="reklam-radari-takipci-mavi-2026-12-20.csv"');
    expect(typeof csvResult.body).toBe('string');
  });
});
