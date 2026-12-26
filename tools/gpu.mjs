// usage: node tools/gpu.mjs <q> <d> : interleaved A/B GPU timings (robust to clock drift)
import {chromium} from 'playwright-core';const [,,q,D]=process.argv;
const b=await chromium.launch({channel:'msedge',headless:true,args:['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu']});const p=await b.newPage({viewport:{width:1536,height:730}});p.on('pageerror',e=>console.log('PAGEERR',e.stack.slice(0,600)));
await p.goto('http://localhost:5180/?q='+q);await p.waitForFunction('window.__ready',null,{timeout:60000});
const o=await p.evaluate(async D=>{window.__test=window.__hold=window.__auto=1;const g=__g,gl=g.r.getContext(),px=new Uint8Array(4);g.start('pro');g.S.mode='race';g.R.forEach((x,i)=>x.b.reset(+D-i*3+9,(i%5-2)*1.8,14));for(let i=0;i<20;i++)g.sim(1/30);g.post.scale=.8;g.post.resize();
 const one=()=>{const t=performance.now();for(let i=0;i<3;i++)g.post.render(g.scene,g.cam,1/60,1);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return(performance.now()-t)/3};
 g.show(1/60,1);for(let i=0;i<20;i++)one();const med=a=>a.sort((x,y)=>x-y)[a.length>>1];
 const inst=f=>{const s=[];g.scene.traverse(x=>{if(x.isMesh&&x.visible&&f(x))s.push(x)});return{on:()=>s.forEach(x=>x.layers.enableAll()),off:()=>s.forEach(x=>x.layers.disableAll()),init:s.map(x=>x.layers.mask),s}};
 const G={riders:x=>x.isSkinnedMesh,treesNear:x=>x.isInstancedMesh&&x.geometry.index?.count>3000&&x.material.type.includes('Lambert'),lambertx:x=>!x.isInstancedMesh&&!x.isSkinnedMesh&&x.material.type.includes('Lambert'),standardx:x=>!x.isSkinnedMesh&&x.material.type.includes('Standard'),shader:x=>x.material.type.includes('Shader'),grass:x=>!!x.geometry.attributes.iG,impostors:x=>!!x.geometry.attributes.iP&&!!x.geometry.attributes.iK};
 const T={};for(const k in G){const i=inst(G[k]);T[k]=[i.off,()=>i.s.forEach((x,j)=>x.layers.mask=i.init[j])]}
 const O=g.scene.overrideMaterial;T.shadows=[()=>{g.r.shadowMap.autoUpdate=false},()=>{g.r.shadowMap.autoUpdate=true}];const pp=g.post.pass,P=g.post,skip=f=>[()=>P.pass=function(m,t){if(!f(m))pp.call(this,m,t)},()=>P.pass=pp];
 T.taa=skip(m=>m===P.taa);T.bloom=skip(m=>m===P.down||m===P.up);T.rays=skip(m=>m===P.rays);const cheap=P.down;T.finalCheap=[()=>P.pass=function(m,t){pp.call(this,m===P.fin?cheap:m,t)},()=>P.pass=pp];
 const taps=P.fin.defines.TAPS;T.sky=[()=>g.scene.children.forEach(x=>{if(x.renderOrder===1000)x.layers.mask=0}),()=>g.scene.children.forEach(x=>{if(x.renderOrder===1000)x.layers.mask=1})];
 T.terrainNear=[()=>g.scene.children.forEach(x=>{if(x.material===g.ter.mat)x.layers.mask=0}),()=>g.scene.children.forEach(x=>{if(x.material===g.ter.mat)x.layers.mask=1})];T.terrainFar=[()=>g.ter.far.layers.mask=0,()=>g.ter.far.layers.mask=1];
 T.scale6=[()=>{P.scale=.6;P.resize()},()=>{P.scale=.8;P.resize()}];
 const out=[];for(const k in T){const a=[],b2=[];for(let i=0;i<5;i++){a.push(one());T[k][0]();one();b2.push(one());T[k][1]();one()}out.push(k.padEnd(12)+' saves '+(med(a)-med(b2)).toFixed(1)+'  (base '+med(a).toFixed(1)+')')}return out},D);console.log(o.join('\n'));await b.close();
