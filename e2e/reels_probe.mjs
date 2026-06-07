import { chromium } from 'playwright';
const API='http://localhost:4100', WEB='http://localhost:3100';
const su=await (await fetch(API+'/api/auth/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:`rl_${Date.now()}@x.ai`,password:'test123'})})).json();
const acc=await (await fetch(API+'/api/instagram/dev/connect',{method:'POST',headers:{Authorization:'Bearer '+su.accessToken}})).json();
const accId=acc.account.id;
const b=await chromium.launch();const c=await b.newContext({viewport:{width:1440,height:1000}});const p=await c.newPage();
await p.addInitScript(t=>localStorage.setItem('reklamci_token',t),su.accessToken);
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon'))errs.push(m.text())});
await p.goto(WEB+'/virale',{waitUntil:'domcontentloaded'});await p.waitForTimeout(2000);
// reels fikirleri (varsayılan araç zaten Reels Fikirleri)
await p.locator('textarea').fill('sosyal medya ajansı');
await p.keyboard.press('Enter');
await p.waitForTimeout(35000);
// ilk fikri aç (varsayılan ilk açık olabilir); ikinciye tıkla
const cards = p.locator('button:has-text("🎬")');
await p.screenshot({path:'shots/reels_expanded.png'});
// DB kontrol
const list = await (await fetch(API+`/api/virale/content?accountId=${accId}`,{headers:{Authorization:'Bearer '+su.accessToken}})).json();
console.log('DB kayıt sayısı:', Array.isArray(list)?list.length:'?', '| tool:', list[0]?.tool, '| title:', (list[0]?.title||'').slice(0,30));
// Galeri sekmesine geç
await p.getByRole('button',{name:'Galeri'}).click();await p.waitForTimeout(1500);
await p.screenshot({path:'shots/gallery_db.png'});
console.log('konsol hataları:', errs.length, errs[0]?.slice(0,120)||'');
await b.close();
