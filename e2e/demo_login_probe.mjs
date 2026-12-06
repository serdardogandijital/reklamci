import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

await page.goto('http://localhost:3100/login', { waitUntil: 'networkidle' });

const btn = page.getByRole('button', { name: 'Demo Hesabıyla Gir' });
console.log('buton görünür:', await btn.isVisible());

await btn.click();
await page.waitForURL('**/dashboard', { timeout: 15000 });
console.log('yönlendirilen URL:', page.url());

const token = await page.evaluate(() => localStorage.getItem('reklamci_token'));
console.log('token yazıldı:', token ? 'EVET (' + token.slice(0, 20) + '...)' : 'HAYIR');

await page.waitForTimeout(2500);
await page.screenshot({ path: 'shots/demo_login_dashboard.png', fullPage: false });
console.log('konsol hataları:', errors.length ? errors : 'yok');

await browser.close();
