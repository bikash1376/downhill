// Renders the rider's portrait for the loading screen from the game's own model. usage: node tools/face.mjs   -> src/rider-face.webp
import {chromium} from 'playwright-core';import sharp from 'sharp';import fs from 'fs';const F='src/rider-face.webp';
if(!fs.existsSync(F))await sharp({create:{width:4,height:4,channels:4,background:'#0000'}}).webp().toFile(F);
const b=await chromium.launch({channel:'msedge',headless:true,args:['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu']});const p=await b.newPage({viewport:{width:900,height:600}});p.on('pageerror',e=>{console.log('ERR',e.message.slice(0,300));process.exit(1)});
await p.goto('http://localhost:5180/?q=ultra');await p.waitForFunction('window.__ready',null,{timeout:45000});await p.waitForTimeout(800);
const [W,H]=[2080,1600],raw=await p.evaluate(async([W,H,turn])=>{window.__hold=1;const g=__g,{r,scene,cam,P}=g,B=P.b;await new Promise(r=>setTimeout(r,200));P.v.hi.visible=true;
 const keep=new Set;for(let o=P.v.hi;o;o=o.parent)keep.add(o);P.v.hi.traverse(o=>keep.add(o));for(const c of scene.children)if(!keep.has(c)&&!c.isLight)c.visible=false;
 cam.view=null;cam.aspect=W/H;cam.fov=13;const y=B.y+1.66;cam.position.set(B.x+Math.sin(turn)*3.4,y+.02,B.z-Math.cos(turn)*3.4);cam.lookAt(B.x,y,B.z-.22);cam.updateProjectionMatrix();cam.updateMatrixWorld();
 // the rider writes 0 to alpha (the motion mask), so a background of 1 gives an inverted cutout
 const RT=new g.post.rt.constructor(W,H,{type:1015});r.setClearColor(0,1);r.setRenderTarget(RT);r.clear();r.render(scene,cam);const a=new Float32Array(W*H*4);r.readRenderTargetPixels(RT,0,0,W,H,a);
 const o=new Uint8Array(W*H*4),f=x=>{x*=1.15;x=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14);return 255*Math.pow(Math.min(1,Math.max(0,x)),1/2.2)};for(let j=0;j<H;j++)for(let i=0;i<W;i++){const s=((H-1-j)*W+i)*4,d=(j*W+i)*4,A=1-Math.min(1,a[s+3]);for(let k=0;k<3;k++)o[d+k]=f(a[s+k]/Math.max(A,.01));o[d+3]=A*255}
 let t='';for(let i=0;i<o.length;i+=32768)t+=String.fromCharCode(...o.subarray(i,i+32768));return btoa(t)},[W,H,+process.argv[2]||.75]);await b.close();
await sharp(Buffer.from(raw,'base64'),{raw:{width:W,height:H,channels:4}}).resize(1170,900).extract({left:142,top:96,width:780,height:474}).webp({quality:82,alphaQuality:90}).toFile(F);console.log(F,fs.statSync(F).size,'bytes');
