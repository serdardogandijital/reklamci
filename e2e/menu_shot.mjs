import { chromium } from 'playwright';
const API='http://localhost:4100', WEB='http://localhost:3100';
const su=await (await fetch(API+'/api/auth/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:`ms_${Date.now()}@x.ai`,password:'test123'})})).json();
await fetch(API+'/api/instagram/dev/connect',{method:'POST',headers:{Authorization:'Bearer '+su.accessToken}});
const b=await chromium.launch();const c=await b.newContext({viewport:{width:1440,height:900}});const p=await c.newPage();
await p.addInitScript(t=>localStorage.setItem('reklamci_token',t),su.accessToken);
await p.goto(WEB+'/virale',{waitUntil:'domcontentloaded'});await p.waitForTimeout(2000);
await p.locator('button[title="Araç seç"]').click();await p.waitForTimeout(400);
await p.screenshot({path:'shots/virale_toolmenu.png'});await b.close();
