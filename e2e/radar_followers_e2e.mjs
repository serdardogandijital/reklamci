import { chromium } from 'playwright';
import { existsSync, mkdirSync, readFileSync } from 'fs';
import { join } from 'path';

// Kullanım: test API'si ve web sunucusu ayakta iken: node e2e/radar_followers_e2e.mjs
// API_BASE / WEB_BASE ile hedef adresler değiştirilebilir (varsayılan: dev sunucuları 4100/3100).
// Dış sağlayıcı anahtarı yoksa (dev) API örnek takipçi verisi döndürür; canlıda APIFY_TOKEN + SCRAPECREATORS_API_KEY gerekir.
const API = process.env.API_BASE || 'http://localhost:4100';
const WEB = process.env.WEB_BASE || 'http://localhost:3100';
const OUT = 'shots';
mkdirSync(OUT, { recursive: true });

const log = (...a) => console.log(...a);
const fails = [];
const check = (cond, label) => {
  log((cond ? 'OK   ' : 'FAIL ') + label);
  if (!cond) fails.push(label);
};

// 1) Test kullanıcısı + dev Instagram hesabı
const email = `radar_${Date.now()}@x.ai`;
const su = await (await fetch(API + '/api/auth/signup', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password: 'test123' }),
})).json();
const token = su.accessToken;
if (!token) throw new Error('signup token yok: ' + JSON.stringify(su).slice(0, 200));
await fetch(API + '/api/instagram/dev/connect', { method: 'POST', headers: { Authorization: 'Bearer ' + token } });

const cachedShell = '/Users/serdardogan/Library/Caches/ms-playwright/chromium_headless_shell-1223/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const browser = await chromium.launch(existsSync(cachedShell) ? { executablePath: cachedShell } : {});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
const page = await ctx.newPage();
const consoleErrors = [];
page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
const exportRequests = [];
page.on('request', (r) => { if (r.url().includes('/export.')) exportRequests.push(r.url()); });
await page.addInitScript((t) => localStorage.setItem('reklamci_token', t), token);

// 2) Keşif › Reklam Radarı › Rakip Takipçileri
await page.goto(WEB + '/kesif', { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.getByRole('heading', { name: 'Keşif' }).waitFor({ timeout: 60000 });
await page.waitForTimeout(2000);
await page.getByRole('button', { name: 'Reklam Radarı' }).click({ timeout: 30000 });
const followersSubTab = page.locator('button', { hasText: 'Rakip Takipçileri' }).first();
await followersSubTab.waitFor({ state: 'visible', timeout: 30000 });
await followersSubTab.click();
await page.getByRole('heading', { name: 'Rakip Takipçileri' }).waitFor({ timeout: 60000 });
check(await page.getByRole('heading', { name: 'Rakip Takipçileri' }).isVisible(), 'panel Reklam Radarı sekmesinde görünür');
check((await page.locator('text=Henüz rakip takipçisi taranmadı').count()) > 0, 'boş durum mesajı gösterilir');
await page.screenshot({ path: join(OUT, 'radar_followers_empty.png') });

// 3) Rakip takipçi taraması başlat (dev mock veri)
await page.getByLabel('Rakip Instagram kullanıcı adı').fill('mavi');
await page.getByRole('button', { name: /Rakibin takipçilerini getir/ }).click();
await page.locator('table').waitFor({ timeout: 45000 });
const rowCount = await page.locator('tbody tr').count();
log('satır sayısı:', rowCount);
check(rowCount > 0, 'takipçi tablosu dolduruldu (' + rowCount + ' satır)');

// 4) Sütun başlıkları + erişilebilirlik
const headers = await page.locator('thead th').evaluateAll((els) => els.map((e) => (e.textContent || '').trim()));
check(['Ad', 'Kullanıcı adı', 'E-posta', 'Telefon', 'Kaynak', 'Güven', 'Takipçi'].every((h) => headers.map((x) => x.trim()).includes(h)), 'tablo sütunları: ' + headers.join(' | '));
check((await page.locator('table caption').count()) === 1, 'tablo caption (erişilebilirlik) var');
check((await page.locator('thead th[scope="col"]').count()) === 7, 'th scope=col');
check((await page.locator('tbody th[scope="row"]').count()) > 0, 'th scope=row');
check((await page.getByRole('button', { name: 'Takipçi listesini CSV olarak indir' }).count()) === 1, 'CSV indir düğmesi aria-label');
check((await page.getByRole('button', { name: 'Takipçi listesini Excel olarak indir' }).count()) === 1, 'Excel indir düğmesi aria-label');
check((await page.getByRole('group', { name: /Rakip seçimi/ }).count()) === 1, 'rakip seçimi grup etiketi');
check((await page.locator('table').innerHTML()).includes('mailto:'), 'e-posta bağlantısı tabloda');
await page.screenshot({ path: join(OUT, 'radar_followers_table.png'), fullPage: false });

// 5) Arama + iletişim bilgisi filtresi
const totalText = await page.locator('[role="status"]').last().innerText();
log('özet:', totalText.replace(/\s+/g, ' '));
await page.getByLabel('İletişim bilgisi').selectOption('email');
await page.waitForTimeout(300);
const emailRows = await page.locator('tbody tr').count();
await page.getByLabel('İletişim bilgisi').selectOption('phone');
await page.waitForTimeout(300);
const phoneRows = await page.locator('tbody tr').count();
await page.getByLabel('İletişim bilgisi').selectOption('both');
await page.waitForTimeout(300);
const bothRows = await page.locator('tbody tr').count();
log('filtre satırları — e-posta:', emailRows, 'telefon:', phoneRows, 'ikisi:', bothRows);
check(emailRows > 0 && emailRows < rowCount, 'e-posta filtresi listeyi daraltır (' + emailRows + '/' + rowCount + ')');
check(phoneRows > 0 && phoneRows <= emailRows, 'telefon filtresi');
check(bothRows > 0 && bothRows <= Math.min(emailRows, phoneRows), 'ikisi de filtresi');
const hasEmptyEmail = await page.locator('tbody tr td:nth-child(3)').allInnerTexts();
check(hasEmptyEmail.every((t) => t.trim() !== '—'), 'e-posta+telefon filtresinde e-postasız satır yok');

// arama
await page.getByLabel('İletişim bilgisi').selectOption('any');
await page.getByLabel('Ara', { exact: true }).fill('ceren');
await page.waitForTimeout(300);
const searchRows = await page.locator('tbody tr').count();
log('arama (ceren) satırı:', searchRows);
check(searchRows === 1 && (await page.locator('tbody tr').innerText()).includes('@ceren.aksesuar'), 'arama kullanıcı adıyla filtreler');
await page.getByRole('button', { name: 'Filtreleri temizle' }).first().click();
await page.waitForTimeout(200);

// 6) CSV indir (filtre uygulanmış halde çağrıldığını doğrula)
await page.getByLabel('İletişim bilgisi').selectOption('both');
const [csvDl] = await Promise.all([
  page.waitForEvent('download', { timeout: 30000 }),
  page.getByRole('button', { name: 'Takipçi listesini CSV olarak indir' }).click(),
]);
const csvName = csvDl.suggestedFilename();
const csvPath = join(OUT, 'radar_followers_indirilen.csv');
await csvDl.saveAs(csvPath);
const csvText = readFileSync(csvPath, 'utf8');
log('CSV dosya:', csvName, 'boyut:', csvText.length);
check(/\.csv$/.test(csvName) && csvName.includes('mavi'), 'CSV dosya adı anlamlı: ' + csvName);
check(csvText.includes('competitor_username') && csvText.includes('ayse.leather'), 'CSV başlık ve satır içeriği');
const csvDataLines = csvText.replace(/^\uFEFF/, '').trim().split(/\r?\n/).length - 1;
log('CSV veri satırı:', csvDataLines, '(filtre: both =', bothRows + ')');
check(csvDataLines === bothRows, 'CSV içeriği ekrandaki filtreyle aynı satır sayısında');
const lastCsvReq = exportRequests.find((u) => u.includes('export.csv')) || '';
log('CSV istek URL:', lastCsvReq);
check(lastCsvReq.includes('/api/ad-radar/followers/scans/') && lastCsvReq.includes('export.csv') && lastCsvReq.includes('hasEmail=true') && lastCsvReq.includes('hasPhone=true'), 'CSV indirme düğmesi export ucunu filtre parametreleriyle çağırır');

// 6b) Arama filtresi de indirmeye yansır
await page.getByLabel('İletişim bilgisi').selectOption('any');
await page.getByLabel('Ara', { exact: true }).fill('ceren');
await page.waitForTimeout(200);
const reqBefore = exportRequests.length;
const [csvSearchDl] = await Promise.all([
  page.waitForEvent('download', { timeout: 30000 }),
  page.getByRole('button', { name: 'Takipçi listesini CSV olarak indir' }).click(),
]);
const csvSearchPath = join(OUT, 'radar_followers_indirilen_arama.csv');
await csvSearchDl.saveAs(csvSearchPath);
const csvSearchText = readFileSync(csvSearchPath, 'utf8');
const searchReq = exportRequests[reqBefore] || exportRequests[exportRequests.length - 1];
log('arama CSV istek URL:', searchReq);
check(decodeURIComponent(searchReq).includes('q=ceren') && csvSearchText.includes('ceren.aksesuar') && !csvSearchText.includes('ayse.leather'), 'arama filtresi indirmeye de uygulanır');
await page.getByRole('button', { name: 'Filtreleri temizle' }).first().click();
await page.waitForTimeout(200);
await page.getByLabel('İletişim bilgisi').selectOption('both');

// 7) Excel indir
const [xlsxDl] = await Promise.all([
  page.waitForEvent('download', { timeout: 30000 }),
  page.getByRole('button', { name: 'Takipçi listesini Excel olarak indir' }).click(),
]);
const xlsxName = xlsxDl.suggestedFilename();
const xlsxPath = join(OUT, 'radar_followers_indirilen.xlsx');
await xlsxDl.saveAs(xlsxPath);
const xlsxHead = readFileSync(xlsxPath).subarray(0, 2).toString();
log('XLSX dosya:', xlsxName, 'imza:', JSON.stringify(xlsxHead));
check(/\.xlsx$/.test(xlsxName) && xlsxHead === 'PK', 'XLSX indirme düğmesi geçerli xlsx üretti: ' + xlsxName);
check(exportRequests.some((u) => u.includes('export.xlsx') && u.includes('hasEmail=true')), 'Excel indirme export.xlsx ucunu çağırır');

// 8) Filtreye uymayan arama → boş durum + indirme düğmesi devre dışı
await page.getByLabel('Ara', { exact: true }).fill('zzzz-olmayan-kullanici');
await page.waitForTimeout(300);
check((await page.locator('text=Filtreye uyan takipçi yok').count()) > 0, 'filtreye uyan yok boş durumu');
check(await page.getByRole('button', { name: 'Takipçi listesini CSV olarak indir' }).isDisabled(), 'sonuç yokken indirme düğmesi devre dışı');

await page.screenshot({ path: join(OUT, 'radar_followers_filtered.png') });
log('konsol hataları:', consoleErrors.length ? consoleErrors.slice(0, 5) : 'yok');
await browser.close();
if (fails.length) { log('FAILED CHECKS:', fails.join('; ')); process.exit(1); }
log('TÜM KONTROLLER GEÇTİ');
