// usage: node tools/sweep.mjs <q> <d> : delivered fps in the normal loop for each configuration (2.3 s each)
import {chromium} from 'playwright-core';const [,,q,D]=process.argv;
const b=await chromium.launch({channel:'msedge',headless:true,args:['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu']});const p=await b.newPage({viewport:{width:1280,height:610},deviceScaleFactor:1.5});p.on('pageerror',e=>console.log('PAGEERR',e.stack.slice(0,600)));
await p.goto('http://localhost:5180/?q='+q);await p.waitForFunction('window.__ready',null,{timeout:60000});
console.log(await p.evaluate(async D=>{window.__test=window.__auto=window.__noAdapt=1;const g=__g,P=g.post,gl=g.r.getContext();g.start('pro');g.S.mode='race';const X=gl.getExtension('EXT_disjoint_timer_query_webgl2');
 const put=()=>g.R.forEach((x,i)=>{x.v.rag=null;x.b.reset(+D-i*3,(i%5-2)*1.8,14)});const out=[];
 const size=(k,s)=>{const w=Math.round(1920*k),h=Math.round(915*k);g.r.setSize(w,h,false);P.scale=s;P.size(w,h)};
 const run=async(n,on,off)=>{put();on&&on();await new Promise(r=>setTimeout(r,400));P.gpu=0;const f=[];let l=performance.now(),t0=l;await new Promise(r=>{const k=t=>{const n=performance.now();f.push(n-l);l=n;n-t0<1500?requestAnimationFrame(k):r()};requestAnimationFrame(k)});off&&off();out.push(n.padEnd(26)+(f.length/1.5).toFixed(0)+' fps  gpu '+P.gpu.toFixed(1))};
 const hide=f=>{const s=[];return[()=>g.scene.traverse(x=>{if(x.isMesh&&f(x)){s.push([x,x.layers.mask]);x.layers.mask=0}}),()=>s.splice(0).forEach(([x,m])=>x.layers.mask=m)]};
 size(1,.6);await run('warm');await run('base');
 const L=x=>x.material.type.includes('Lambert'),near=x=>x.isInstancedMesh&&L(x)&&x.geometry.index?.count>3000&&x.count<200;
 for(const[n,f]of[['near trees+rocks',near],['impostor trees',x=>!!x.geometry.attributes.iK],['grass',x=>!!x.geometry.attributes.iG],['riders',x=>x.isSkinnedMesh],['far mountains',x=>x===g.ter.far],['static props',x=>!x.isSkinnedMesh&&x.material.type.includes('Standard')],['near terrain',x=>x.material===g.ter.mat],['sky',x=>x.renderOrder===1000],['all but terrain',x=>x.material!==g.ter.mat]]){const h=hide(f);await run('without '+n,...h)}
 return out.join('\n')},D));await b.close();
