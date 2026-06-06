import { chromium } from 'playwright';
const API='http://localhost:4100', WEB='http://localhost:3100';
const su=await (await fetch(API+'/api/auth/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:`p_${Date.now()}@x.ai`,password:'test123'})})).json();
await fetch(API+'/api/instagram/dev/connect',{method:'POST',headers:{Authorization:'Bearer '+su.accessToken}});
const b=await chromium.launch();const c=await b.newContext();const p=await c.newPage();
await p.addInitScript(t=>localStorage.setItem('reklamci_token',t),su.accessToken);
p.on('console',m=>{if(m.type()==='error'&&m.text().includes('Cannot update'))console.log('>>',m.text().split('at ').slice(1,4).join(' <- ').slice(0,300))});
await p.goto(WEB+'/contacts',{waitUntil:'domcontentloaded'});
await p.waitForTimeout(3000);await b.close();
