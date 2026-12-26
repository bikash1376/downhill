// usage: node tools/shot.mjs <outDir> <url-query> <name:js-expression>...  — real-GPU screenshots of the running game
import {chromium} from 'playwright-core';const [,,out,q,...ex]=process.argv;
const b=await chromium.launch({channel:'msedge',headless:true,args:['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu']});const p=await b.newPage({viewport:{width:1280,height:610},deviceScaleFactor:1.5});
const seen=new Set;p.on('console',m=>{const t=m.text().slice(0,900);if(/error|warn/.test(m.type())&&!seen.has(t)&&seen.size<4){seen.add(t);console.log('['+m.type()+']',t)}});p.on('pageerror',e=>console.log('PAGEERR',e.stack.slice(0,900)));
await p.goto('http://localhost:5180/?'+q);const t=Date.now();await p.waitForFunction('window.__ready',null,{timeout:80000}).catch(e=>console.log('NOT READY'));console.log('ready',Date.now()-t,'ms');
for(const e of ex){const i=e.indexOf(':');const r=await p.evaluate(e.slice(i+1)).catch(x=>'ERR '+x.message.slice(0,500));console.log(e.slice(0,i),JSON.stringify(r)?.slice(0,1500));if(!e.startsWith('_'))await p.screenshot({path:`${out}/${e.slice(0,i)}.jpg`,type:'jpeg',quality:85})}
await b.close();
