/**
 * competitorLeads.controller + competitorFollowers + leadExport uçtan uca testi.
 * Gerçek Nest HTTP katmanı ayağa kalkar; JWT guard testte kullanıcı atar, dış takipçi sağlayıcısı
 * yerine yerel bir HTTP sunucusu yanıt verir (DB gerektirmez).
 */
import { execFileSync } from 'child_process';
import { mkdtempSync, writeFileSync } from 'fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'http';
import type { AddressInfo } from 'net';
import { tmpdir } from 'os';
import { join } from 'path';
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { AdRadarModule } from '../../ad-radar/ad-radar.module';
import { CompetitorLeadsController } from './competitorLeads.controller';
import { LEAD_CORE_CSV_HEADERS, LEAD_CSV_MIME, LEAD_XLSX_MIME } from './leadExport';

const ENV_KEYS = ['COMPETITOR_FOLLOWERS_API_URL', 'COMPETITOR_FOLLOWERS_API_KEY', 'SCRAPECREATORS_API_KEY'] as const;

const STUB_FOLLOWERS = [
  {
    username: 'laura.vidal',
    full_name: 'Laura Vidal',
    email: 'Laura@NutriLab.es',
    phone: '+34 622 413 214',
    source_url: 'https://www.instagram.com/laura.vidal/',
    confidence: 'high',
  },
  { username: 'telefoncu', full_name: 'Telefoncu Usta', phone: '0532 111 22 33', confidence: 'high' },
  { username: 'iletisimsiz', full_name: 'İletişimsiz Kişi', confidence: 'none' },
];

interface LeadItem {
  username: string;
  fullName: string | null;
  email: string | null;
  phone: string | null;
  competitor: string;
  sourceUrl: string;
  collectedAt: string;
  confidence: string;
}

interface LeadsBody {
  competitor: { username: string; platform: string; profileUrl: string };
  total: number;
  items: LeadItem[];
}

const savedEnv: Record<string, string | undefined> = {};
let stubServer: Server;
let app: INestApplication;
let baseUrl = '';
let stubRequests: { url: string; apiKey: string }[] = [];

beforeAll(async () => {
  for (const key of ENV_KEYS) savedEnv[key] = process.env[key];

  stubRequests = [];
  stubServer = createServer((req: IncomingMessage, res: ServerResponse) => {
    stubRequests.push({ url: req.url ?? '', apiKey: String(req.headers['x-api-key'] ?? '') });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ followers: STUB_FOLLOWERS }));
  });
  await new Promise<void>((resolve) => stubServer.listen(0, '127.0.0.1', () => resolve()));
  const stubPort = (stubServer.address() as AddressInfo).port;
  process.env.COMPETITOR_FOLLOWERS_API_URL = `http://127.0.0.1:${stubPort}/followers`;
  process.env.COMPETITOR_FOLLOWERS_API_KEY = 'test-anahtari';
  delete process.env.SCRAPECREATORS_API_KEY;

  const moduleRef = await Test.createTestingModule({ controllers: [CompetitorLeadsController] })
    .overrideGuard(JwtAuthGuard)
    .useValue({
      canActivate: (ctx: ExecutionContext) => {
        ctx.switchToHttp().getRequest().user = { userId: 'u1', email: 'test@reklamci.ai', workspaceId: 'ws-e2e' };
        return true;
      },
    })
    .compile();

  app = moduleRef.createNestApplication({ logger: false });
  app.setGlobalPrefix('api');
  await app.listen(0, '127.0.0.1');
  const port = (app.getHttpServer().address() as AddressInfo).port;
  baseUrl = `http://127.0.0.1:${port}`;
});

afterAll(async () => {
  if (app) await app.close();
  if (stubServer) await new Promise<void>((resolve) => stubServer.close(() => resolve()));
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
});

const get = (path: string) => fetch(`${baseUrl}${path}`);
const today = () => new Date().toISOString().slice(0, 10);

describe('Rakip takipçi uçları — uçtan uca (controller + competitorFollowers + leadExport)', () => {
  it('AdRadarModule, CompetitorLeadsController\'ı kaydeder (uçlar uygulamada erişilebilir)', () => {
    const controllers = Reflect.getMetadata('controllers', AdRadarModule) as unknown[];
    expect(controllers).toContain(CompetitorLeadsController);
  });

  it('GET /api/ad-radar/competitors/leads: takipçileri sağlayıcıdan çeker, filtreler ve önbelleğe alır', async () => {
    const res = await get('/api/ad-radar/competitors/leads?competitor=@Mavi');
    expect(res.status).toBe(200);
    const body = (await res.json()) as LeadsBody;
    expect(body.total).toBe(3);
    expect(body.items).toHaveLength(3);
    expect(body.competitor).toEqual({ username: 'mavi', platform: 'instagram', profileUrl: 'https://www.instagram.com/mavi/' });
    const laura = body.items.find((l) => l.username === 'laura.vidal') as LeadItem;
    expect(laura).toMatchObject({
      fullName: 'Laura Vidal',
      email: 'laura@nutrilab.es',
      phone: '+34622413214',
      competitor: 'mavi',
      sourceUrl: 'https://www.instagram.com/laura.vidal/',
      confidence: 'high',
    });
    expect(typeof laura.collectedAt).toBe('string');

    expect(stubRequests).toHaveLength(1);
    const sent = new URL(`http://stub${stubRequests[0].url}`);
    expect(sent.searchParams.get('platform')).toBe('instagram');
    expect(sent.searchParams.get('username')).toBe('mavi');
    expect(sent.searchParams.get('limit')).toBe('5000');
    expect(stubRequests[0].apiKey).toBe('test-anahtari');

    const again = await get('/api/ad-radar/competitors/leads?competitor=mavi&contact=email');
    expect(again.status).toBe(200);
    const filtered = (await again.json()) as LeadsBody;
    expect(filtered.items.map((l) => l.username)).toEqual(['laura.vidal']);
    expect(stubRequests).toHaveLength(1);
  });

  it('CSV indirme: varsayılan yalnız e-postalılar; BOM, referans başlık, Content-Type ve Disposition', async () => {
    const res = await get('/api/ad-radar/competitors/leads/export.csv?competitor=mavi');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe(LEAD_CSV_MIME);
    expect(res.headers.get('content-disposition')).toBe(
      `attachment; filename="reklam-radari-takipci-mavi-${today()}.csv"`,
    );
    const buf = Buffer.from(await res.arrayBuffer());
    expect([...buf.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const lines = buf.toString('utf8').slice(1).trimEnd().split('\r\n');
    expect(lines[0]).toBe(LEAD_CORE_CSV_HEADERS.join(','));
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('"laura.vidal","laura@nutrilab.es","+34622413214"');

    const allRes = await get('/api/ad-radar/competitors/leads/export.csv?competitor=mavi&includeWithoutEmail=true&contact=any');
    expect(allRes.status).toBe(200);
    const allLines = Buffer.from(await allRes.arrayBuffer()).toString('utf8').slice(1).trimEnd().split('\r\n');
    expect(allLines).toHaveLength(4);
    const headers: readonly string[] = LEAD_CORE_CSV_HEADERS;
    const phoneOnly = allLines.find((l) => l.includes('telefoncu')) as string;
    const phoneCells = phoneOnly.split(',');
    expect(phoneCells[headers.indexOf('email')]).toBe('""');
    expect(phoneCells[headers.indexOf('phone')]).toBe('"+905321112233"');
    const none = allLines.find((l) => l.includes('iletisimsiz')) as string;
    const noneCells = none.split(',');
    expect(noneCells[headers.indexOf('email')]).toBe('""');
    expect(noneCells[headers.indexOf('phone')]).toBe('""');
    expect(allLines.join('\n')).not.toContain('null');
    expect(allLines.join('\n')).not.toContain('undefined');
  });

  it('XLSX indirme: Excel MIME, dosya adı, geçerli zip ve filtreli satırlar', async () => {
    const res = await get('/api/ad-radar/competitors/leads/export.xlsx?competitor=mavi&contact=phone&includeWithoutEmail=true');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe(LEAD_XLSX_MIME);
    expect(res.headers.get('content-disposition')).toBe(
      `attachment; filename="reklam-radari-takipci-mavi-${today()}.xlsx"`,
    );
    const buf = Buffer.from(await res.arrayBuffer());
    expect([...buf.subarray(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
    const dir = mkdtempSync(join(tmpdir(), 'lead-xlsx-e2e-'));
    const f = join(dir, 'leads.xlsx');
    writeFileSync(f, buf);
    expect(execFileSync('unzip', ['-t', f]).toString()).toContain('No errors');
    const sheet = execFileSync('unzip', ['-p', f, 'xl/worksheets/sheet1.xml']).toString();
    expect(sheet).toContain('E-posta');
    expect(sheet).toContain('laura@nutrilab.es');
    expect(sheet).toContain('telefoncu');
    expect(sheet).not.toContain('iletisimsiz');
  });

  it('hatalar: competitor yok → 400, sağlayıcı anahtarı yok → 503', async () => {
    const missing = await get('/api/ad-radar/competitors/leads');
    expect(missing.status).toBe(400);
    expect(((await missing.json()) as { message: string }).message).toBe('Rakip kullanıcı adı gerekli.');

    delete process.env.COMPETITOR_FOLLOWERS_API_URL;
    delete process.env.COMPETITOR_FOLLOWERS_API_KEY;
    const unconfigured = await get('/api/ad-radar/competitors/leads?competitor=baskahesap');
    expect(unconfigured.status).toBe(503);
    expect(String(((await unconfigured.json()) as { message: string }).message)).toContain('etkin değil');
  });
});
