// Downloads CC0 assets from polyhaven.com and packs them for the web. usage: node tools/fetch-assets.mjs <rawDir>
import fs from 'fs';import path from 'path';import sharp from 'sharp';
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {weld,simplify,flatten,join,dedup,prune} from '@gltf-transform/functions';import {MeshoptSimplifier} from 'meshoptimizer';
const R=process.argv[2],H={'User-Agent':'cc0-asset-fetch/1.0'};
const get=async(url,f)=>{f=path.join(R,f);if(!fs.existsSync(f)){const r=await fetch(url,{headers:H});if(!r.ok)throw Error(url+' '+r.status);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,Buffer.from(await r.arrayBuffer()))}return f};
const files=async id=>JSON.parse(fs.readFileSync(await get('https://api.polyhaven.com/files/'+id,id+'.json')));
const TEX={trail:'rocky_trail',grass:'aerial_grass_rock',leaves:'leaves_forest_ground',rock:'rock_face_03',snow:'snow_02',mud:'brown_mud_03',wood:'weathered_brown_planks',cobble:'square_cobblestone',plaster:'plastered_stone_wall'};
async function tex(k,id){const f=await files(id);const key=o=>Object.keys(f).find(x=>o.includes(x.toLowerCase()));
 const d=await get(f[key(['diffuse','diff'])]['1k'].jpg.url,id+'_d.jpg'),n=await get(f[key(['nor_gl'])]['1k'].jpg.url,id+'_n.jpg'),r=await get(f[key(['rough'])]['1k'].jpg.url,id+'_r.jpg');
 await sharp(d).resize(1024,1024).jpeg({quality:86}).toFile(`public/tex/${k}_c.jpg`);
 const N=await sharp(n).resize(1024,1024).removeAlpha().raw().toBuffer(),G=await sharp(r).resize(1024,1024).greyscale().raw().toBuffer();
 for(let i=0;i<1024*1024;i++)N[i*3+2]=G[i];
 await sharp(N,{raw:{width:1024,height:1024,channels:3}}).jpeg({quality:90,chromaSubsampling:'4:4:4'}).toFile(`public/tex/${k}_n.jpg`);return k}
async function sky(id){const f=await files(id);const j=await get(f.tonemapped.url,id+'.jpg');await get(f.hdri['1k'].hdr.url,'../'+path.basename(R)+'/'+id+'.hdr');
 const m=await sharp(j,{limitInputPixels:false}).metadata();await sharp(j,{limitInputPixels:false}).extract({left:0,top:0,width:m.width,height:Math.round(m.height*.54)}).resize(4096,Math.round(4096*.27)).jpeg({quality:90}).toFile(`public/sky/${id}.jpg`);
 fs.copyFileSync(path.join(R,id+'.hdr'),`public/sky/${id}.hdr`);return id}
async function model(id,tris){const f=await files(id);const g=f.gltf['1k'].gltf;const p=await get(g.url,id+'/m.gltf');
 await Promise.all(Object.entries(g.include).map(([k,v])=>get(v.url,id+'/'+k)));
 const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);const doc=await io.read(p);let n=0;
 for(const m of doc.getRoot().listMeshes())for(const q of m.listPrimitives())n+=q.getIndices().getCount()/3;
 await doc.transform(dedup(),weld(),simplify({simplifier:MeshoptSimplifier,ratio:Math.min(1,tris/n),error:.05}),flatten(),join(),prune());
 for(const t of doc.getRoot().listTextures()){t.setImage(await sharp(Buffer.from(t.getImage())).resize(1024,1024).jpeg({quality:84}).toBuffer()).setMimeType('image/jpeg').setURI('')}
 let a=0;for(const m of doc.getRoot().listMeshes())for(const q of m.listPrimitives())a+=q.getIndices().getCount()/3;
 fs.writeFileSync(`public/rock/${id}.glb`,await io.writeBinary(doc));return `${id} ${n}->${a|0}`}
const jobs=[...Object.entries(TEX).map(([k,v])=>tex(k,v)),...['kloppenheim_06_puresky'].map(sky),
 model('namaqualand_boulder_02',1600),model('namaqualand_boulder_04',1400),model('rock_07',1200),model('namaqualand_cliff_01',3000),model('tree_stump_01',1500),model('fern_02',1500)];
for(const r of await Promise.allSettled(jobs))console.log(r.status=='fulfilled'?r.value:'FAIL '+r.reason);
