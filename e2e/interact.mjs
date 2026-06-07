// reklamci.ai — UI etkileşim testi: gerçek create/toggle akışlarını tarayıcıdan dener.
// Contract mismatch'leri (query vs body, alan adları) yakalar.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const API = 'http://localhost:4100';
const WEB = 'http://localhost:3100';
const OUT = new URL('./shots/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

let pass = 0,
  fail = 0;
const ok = (c, m) => {
  if (c) {
    pass++;
    console.log('  ✓', m);
  } else {
    fail++;
    console.error('  ✗ FAIL:', m);
  }
};

async function main() {
  // Hazırlık: token + hesap (API ile, hızlı)
  const su = await (
    await fetch(API + '/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: `ui_${Date.now()}@reklamci.ai`, password: 'test123' }),
    })
  ).json();
  const token = su.accessToken;
  await fetch(API + '/api/instagram/dev/connect', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token },
  });

  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.addInitScript((t) => localStorage.setItem('reklamci_token', t), token);

  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('favicon')) errors.push('console:' + m.text());
  });

  const apiResults = [];
  page.on('response', (r) => {
    const u = r.url();
    if (u.includes('/api/') && (r.request().method() !== 'GET')) {
      apiResults.push({ method: r.request().method(), url: u.replace(API, ''), status: r.status() });
    }
  });

  const clickByText = async (text) => {
    const el = page.getByText(text, { exact: false }).first();
    await el.click({ timeout: 5000 });
  };

  // ─── AI AGENT oluştur ───
  errors.length = 0;
  apiResults.length = 0;
  await page.goto(WEB + '/ai-agent', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  try {
    await clickByText('Ajan Oluştur');
    await page.waitForTimeout(500);
    const input = page.locator('input[type="text"], input:not([type])').first();
    await input.fill('Test Asistanı');
    // modal içindeki onay butonu
    await page.getByRole('button', { name: /oluştur|kaydet|create/i }).last().click();
    await page.waitForTimeout(2000);
    const created = apiResults.find((r) => r.method === 'POST' && r.url.includes('/ai-agent'));
    ok(created && created.status < 400, `AI agent create POST status=${created?.status}`);
  } catch (e) {
    ok(false, `AI agent create UI: ${e.message.slice(0, 80)}`);
  }
  await page.screenshot({ path: `${OUT}interact_ai-agent.png`, fullPage: true });

  // ─── AUTOMATION oluştur ───
  apiResults.length = 0;
  await page.goto(WEB + '/automations', { waitUntil: 'domcontentloaded' });
  // Hesap selector'ın yüklenmesini bekle (activeAccountId set edilene kadar buton disabled)
  await page.waitForFunction(() => {
    const btns = [...document.querySelectorAll('button')];
    return btns.some(b => /yeni/i.test(b.textContent ?? '') && !b.disabled);
  }, { timeout: 10000 }).catch(() => null);
  await page.waitForTimeout(500);
  try {
    // "Yeni" butonuna tıkla (AI modal değil, form modal açar)
    await page.getByRole('button', { name: /^Yeni$/i }).click();
    await page.waitForTimeout(600);
    const inputs = page.locator('input:not([type="checkbox"]), textarea');
    const n = await inputs.count();
    if (n > 0) await inputs.nth(0).fill('Karşılama Otomasyonu');
    if (n > 1) await inputs.nth(1).fill('merhaba');
    if (n > 2) await inputs.nth(2).fill('Hoş geldiniz!');
    // Modal içindeki "Oluştur" submit butonu
    await page.getByRole('button', { name: /^Oluştur$/i }).click();
    await page.waitForTimeout(2000);
    const created = apiResults.find((r) => r.method === 'POST' && /\/automations$/.test(r.url.split('?')[0]));
    ok(created && created.status < 400, `Automation create POST status=${created?.status}`);
  } catch (e) {
    ok(false, `Automation create UI: ${e.message.slice(0, 80)}`);
  }
  await page.screenshot({ path: `${OUT}interact_automations.png`, fullPage: true });

  // Doğrula: automation gerçekten DB'de mi (frontend listesi)
  await page.waitForTimeout(500);

  // ─── VIRALE içerik üret ───
  apiResults.length = 0;
  await page.goto(WEB + '/virale', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  try {
    const chat = page.locator('input, textarea').last();
    await chat.fill('kahve dükkanı için reels fikri');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(30000);
    const gen = apiResults.find((r) => r.method === 'POST' && r.url.includes('/virale'));
    ok(gen && gen.status < 400, `Virale generate POST status=${gen?.status}`);
  } catch (e) {
    ok(false, `Virale UI: ${e.message.slice(0, 80)}`);
  }
  await page.screenshot({ path: `${OUT}interact_virale.png`, fullPage: true });

  // ─── GROWTH araç oluştur ───
  apiResults.length = 0;
  await page.goto(WEB + '/growth', { waitUntil: 'domcontentloaded' });
  // Hesap yüklenene kadar butonun enabled olmasını bekle
  await page.waitForFunction(() => {
    const btns = [...document.querySelectorAll('button')];
    return btns.some(b => /yeni/i.test(b.textContent ?? '') && !b.disabled);
  }, { timeout: 10000 }).catch(() => null);
  await page.waitForTimeout(500);
  try {
    await page.getByRole('button', { name: /new|yeni|oluştur|ekle/i }).first().click();
    await page.waitForTimeout(600);
    const inputs = page.locator('input:not([type="checkbox"]), textarea');
    if ((await inputs.count()) > 0) await inputs.first().fill('Referans Kampanyası');
    await page.getByRole('button', { name: /oluştur|kaydet|create|ekle/i }).last().click();
    await page.waitForTimeout(1500);
    const created = apiResults.find((r) => r.method === 'POST' && r.url.includes('/growth'));
    ok(created && created.status < 400, `Growth create POST status=${created?.status}`);
  } catch (e) {
    ok(false, `Growth create UI: ${e.message.slice(0, 80)}`);
  }
  await page.screenshot({ path: `${OUT}interact_growth.png`, fullPage: true });

  // ─── BROADCAST oluştur ───
  apiResults.length = 0;
  await page.goto(WEB + '/broadcasts', { waitUntil: 'domcontentloaded' });
  // Hesap yüklenene kadar butonun enabled olmasını bekle
  await page.waitForFunction(() => {
    const btns = [...document.querySelectorAll('button')];
    return btns.some(b => /(yeni broadcast|yeni)/i.test(b.textContent ?? '') && !b.disabled);
  }, { timeout: 10000 }).catch(() => null);
  await page.waitForTimeout(500);
  try {
    await page.getByRole('button', { name: /new|yeni|oluştur|ekle/i }).first().click();
    await page.waitForTimeout(600);
    const inputs = page.locator('input:not([type="checkbox"]), textarea');
    if ((await inputs.count()) > 0) await inputs.first().fill('Duyuru');
    if ((await inputs.count()) > 1) await inputs.nth(1).fill('Yeni ürünlerimiz geldi!');
    await page.getByRole('button', { name: /oluştur|kaydet|create|gönder|ekle/i }).last().click();
    await page.waitForTimeout(1500);
    const created = apiResults.find((r) => r.method === 'POST' && r.url.includes('/broadcasts'));
    ok(created && created.status < 400, `Broadcast create POST status=${created?.status}`);
  } catch (e) {
    ok(false, `Broadcast create UI: ${e.message.slice(0, 80)}`);
  }
  await page.screenshot({ path: `${OUT}interact_broadcasts.png`, fullPage: true });

  ok(errors.length === 0, `konsol/runtime hatası: ${errors.length} ${errors[0] ? '→ ' + errors[0].slice(0, 100) : ''}`);

  await browser.close();
  console.log(`\n=== ETKİLEŞİM: ${pass} PASS / ${fail} FAIL ===`);
  process.exit(fail > 0 ? 1 : 0);
}
main().catch((e) => {
  console.error('FATAL', e);
  process.exit(1);
});
