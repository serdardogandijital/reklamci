// reklamci.ai — uçtan uca smoke + screenshot
// API (4100) ve Web (3100) ayakta olmalı.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const API = 'http://localhost:4100';
const WEB = 'http://localhost:3100';
const OUT = new URL('./shots/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const log = (...a) => console.log('•', ...a);
let pass = 0;
let fail = 0;
const ok = (c, m) => {
  if (c) {
    pass++;
    log('PASS:', m);
  } else {
    fail++;
    console.error('  ✗ FAIL:', m);
  }
};

async function jpost(path, body, token) {
  const r = await fetch(API + path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const text = await r.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: r.status, json };
}

async function jget(path, token) {
  const r = await fetch(API + path, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const text = await r.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: r.status, json };
}

async function main() {
  // 1) Health
  const health = await jget('/api/health');
  ok(health.status === 200, `health: ${health.status}`);

  // 2) Signup
  const email = `e2e_${Date.now()}@reklamci.ai`;
  const su = await jpost('/api/auth/signup', { email, password: 'test123', name: 'E2E' });
  ok(su.status === 201 || su.status === 200, `signup: ${su.status}`);
  const token = su.json.accessToken;
  ok(!!token, 'token alındı');

  // 3) Instagram mock bağla
  const conn = await jpost('/api/instagram/dev/connect', {}, token);
  ok(conn.status < 400, `IG dev/connect: ${conn.status}`);
  const pickAccount = (d) => {
    const arr = Array.isArray(d) ? d : (d?.data ?? d?.accounts ?? []);
    return arr[0]?.id;
  };
  const accountId = conn.json?.account?.id ?? pickAccount((await jget('/api/instagram/accounts', token)).json);
  ok(!!accountId, `accountId: ${accountId}`);

  // 4) API smoke (modüller)
  const checks = [
    ['POST', `/api/virale/reels-ideas`, { niche: 'kahve dükkanı' }, 'virale reels-ideas'],
    ['POST', `/api/ai-agent`, { accountId, name: 'Satış Asistanı', enabled: true }, 'ai-agent create'],
    [
      'POST',
      `/api/automations?accountId=${accountId}`,
      {
        name: 'Karşılama',
        type: 'KEYWORD',
        triggerType: 'DM_KEYWORD',
        triggerConfig: { keywords: ['merhaba'], matchMode: 'contains' },
        flow: { nodes: [{ type: 'message', text: 'Hoş geldiniz!' }] },
      },
      'automation create',
    ],
    ['GET', `/api/contacts?accountId=${accountId}`, null, 'contacts list'],
    ['GET', `/api/inbox/conversations?accountId=${accountId}`, null, 'inbox list'],
    ['GET', `/api/broadcasts?accountId=${accountId}`, null, 'broadcasts list'],
    ['GET', `/api/analytics?accountId=${accountId}&period=month`, null, 'analytics'],
    ['GET', `/api/growth?accountId=${accountId}`, null, 'growth list'],
  ];
  for (const [method, path, body, name] of checks) {
    const res = method === 'POST' ? await jpost(path, body ?? {}, token) : await jget(path, token);
    ok(res.status < 400, `${name}: ${res.status}`);
  }

  // 5) DM simülasyonu (AI/automation cevabı tetikler)
  const dm = await jpost(
    '/api/instagram/dev/simulate-dm',
    { accountId, fromUsername: 'musteri_ali', text: 'merhaba fiyat nedir?' },
    token,
  );
  ok(dm.status < 400, `simulate-dm: ${dm.status}`);

  // 6) Tarayıcı ile sayfa screenshot'ları
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();

  // token'ı localStorage'a enjekte et
  await page.addInitScript((t) => {
    localStorage.setItem('reklamci_token', t);
  }, token);

  const routes = [
    '/',
    '/login',
    '/signup',
    '/dashboard',
    '/automations',
    '/ai-agent',
    '/virale',
    '/inbox',
    '/contacts',
    '/broadcasts',
    '/analytics',
    '/growth',
    '/settings',
  ];

  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') pageErrors.push('console: ' + m.text());
  });

  for (const route of routes) {
    pageErrors.length = 0;
    try {
      const resp = await page.goto(WEB + route, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await page.waitForTimeout(2500);
      const name = route === '/' ? 'home' : route.slice(1).replace(/\//g, '_');
      await page.screenshot({ path: `${OUT}${name}.png`, fullPage: true });
      const status = resp?.status() ?? 0;
      const clean = pageErrors.filter(
        (e) => !e.includes('favicon') && !e.includes('Download the React DevTools'),
      );
      if (clean.length) {
        fail++;
        console.error(`  ✗ web ${route}: runtime error → ${clean[0].slice(0, 160)}`);
      } else {
        ok(status < 400, `web ${route}: ${status}`);
      }
    } catch (e) {
      fail++;
      console.error(`  ✗ web ${route}:`, e.message.slice(0, 120));
    }
  }

  await browser.close();

  console.log(`\n=== SONUÇ: ${pass} PASS / ${fail} FAIL ===`);
  process.exit(fail > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error('FATAL', e);
  process.exit(1);
});
