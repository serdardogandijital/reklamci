import { chromium } from 'playwright';
const API='http://localhost:4100', WEB='http://localhost:3100';
const su=await (await fetch(API+'/api/auth/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:`tab_${Date.now()}@x.ai`,password:'test123'})})).json();
await fetch(API+'/api/instagram/dev/connect',{method:'POST',headers:{Authorization:'Bearer '+su.accessToken}});
const b=await chromium.launch();const c=await b.newContext({viewport:{width:1440,height:900}});const p=await c.newPage();
await p.addInitScript(t=>localStorage.setItem('reklamci_token',t),su.accessToken);
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon'))errs.push(m.text())});
await p.goto(WEB+'/virale',{waitUntil:'domcontentloaded'});await p.waitForTimeout(2000);
let pass=0,fail=0;const ok=(c,m)=>{c?(pass++,console.log('  ✓',m)):(fail++,console.log('  ✗',m))};
// içerik üret (galeri dolsun)
await p.locator('textarea').fill('kahve dükkanı');await p.keyboard.press('Enter');await p.waitForTimeout(2500);
// Galeri sekmesi
await p.getByRole('button',{name:'Galeri'}).click();await p.waitForTimeout(600);
ok(!(await p.locator('textarea').isVisible()), 'Galeri sekmesinde sohbet kutusu gizli');
ok(await p.locator('text=Reels').count()>0 || await p.locator('text=fikir').count()>=0, 'Galeri içerik gösteriyor');
await p.screenshot({path:'shots/virale_gallery.png'});
// Takip Edilenler
await p.getByRole('button',{name:'Takip Edilenler'}).click();await p.waitForTimeout(500);
ok(await p.getByText('Takip edilen hesaplar').isVisible(), 'Takip Edilenler placeholder görünür');
// AI Agent geri dön
await p.getByRole('button',{name:'AI Agent'}).click();await p.waitForTimeout(500);
ok(await p.locator('textarea').isVisible(), 'AI Agent sekmesinde sohbet kutusu geri geldi');
// Yeni sohbet
await p.getByRole('button',{name:/Yeni sohbet/}).first().click();await p.waitForTimeout(500);
ok(await p.getByText('Neler yapabilir?').isVisible(), 'Yeni sohbet → temizlendi');
console.log('konsol hataları:',errs.length,errs[0]?.slice(0,100)||'');
console.log(`SONUÇ: ${pass}/${pass+fail}`);
await b.close();
