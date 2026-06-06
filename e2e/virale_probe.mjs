import { chromium } from 'playwright';
const API='http://localhost:4100', WEB='http://localhost:3100';
const su=await (await fetch(API+'/api/auth/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:`v_${Date.now()}@x.ai`,password:'test123'})})).json();
await fetch(API+'/api/instagram/dev/connect',{method:'POST',headers:{Authorization:'Bearer '+su.accessToken}});
const b=await chromium.launch();const c=await b.newContext({viewport:{width:1440,height:900}});const p=await c.newPage();
await p.addInitScript(t=>localStorage.setItem('reklamci_token',t),su.accessToken);
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon'))errs.push(m.text())});
await p.goto(WEB+'/virale',{waitUntil:'domcontentloaded'});
await p.waitForTimeout(2500);
await p.screenshot({path:'shots/virale_start.png',fullPage:false});
// chat input'a yaz + reels fikri gönder
const ta=p.locator('textarea').first();
await ta.fill('butik kahve dükkanı');
await p.keyboard.press('Enter');
await p.waitForTimeout(2500);
await p.screenshot({path:'shots/virale_result.png',fullPage:false});
console.log('konsol/runtime hataları:', errs.length, errs[0]?.slice(0,120)||'');
await b.close();
