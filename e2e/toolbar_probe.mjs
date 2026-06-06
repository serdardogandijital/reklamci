import { chromium } from 'playwright';
const API='http://localhost:4100', WEB='http://localhost:3100';
const su=await (await fetch(API+'/api/auth/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:`tb_${Date.now()}@x.ai`,password:'test123'})})).json();
await fetch(API+'/api/instagram/dev/connect',{method:'POST',headers:{Authorization:'Bearer '+su.accessToken}});
const b=await chromium.launch();const c=await b.newContext({viewport:{width:1440,height:900}});const p=await c.newPage();
await p.addInitScript(t=>localStorage.setItem('reklamci_token',t),su.accessToken);
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon'))errs.push(m.text())});
await p.goto(WEB+'/virale',{waitUntil:'domcontentloaded'});await p.waitForTimeout(2000);
let pass=0,fail=0;const ok=(c,m)=>{c?(pass++,console.log('  ✓',m)):(fail++,console.log('  ✗',m))};
// ✨ menü aç
await p.locator('button[title="Araç seç"]').click();await p.waitForTimeout(400);
ok(await p.getByText('Araç seç').isVisible(), '✨ araç menüsü açıldı');
// menüden Carousel seç
await p.getByRole('button',{name:/Carousel Oluştur/}).last().click();await p.waitForTimeout(400);
ok((await p.locator('text=Araç:').first().textContent())?.includes('Carousel'), '✨ menüden araç değişti → Carousel');
// 🔗 link butonu → analiz aracı
await p.locator('button[title="Bağlantı analizi"]').click();await p.waitForTimeout(300);
ok((await p.locator('text=Araç:').first().textContent())?.includes('Analiz'), '🔗 araç → İçeriği Analiz Et');
// bir mesaj gönder, sonra + ile temizle
await p.locator('textarea').fill('test içerik');await p.keyboard.press('Enter');await p.waitForTimeout(2000);
const hadThread = await p.locator('text=test içerik').count() > 0;
await p.locator('button[title="Yeni sohbet"]').click();await p.waitForTimeout(500);
const cleared = await p.getByText('Neler yapabilir?').isVisible();
ok(hadThread && cleared, '+ yeni sohbet → thread temizlendi');
// 🖼 görsel butonu file input tetikliyor mu (input var mı)
ok(await p.locator('input[type=file]').count() > 0, '🖼 görsel için file input mevcut');
console.log('konsol hataları:', errs.length, errs[0]?.slice(0,100)||'');
console.log(`SONUÇ: ${pass}/${pass+fail}`);
await b.close();
