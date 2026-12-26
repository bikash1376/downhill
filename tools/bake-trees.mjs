// Pre-generates ez-tree (MIT) geometry so the game ships compact tree meshes. usage: node tools/bake-trees.mjs
import {registerHooks} from 'module';import fs from 'fs';
registerHooks({resolve(s,c,n){if(s.startsWith('.')&&!/\.(m?js|json|jpg|png)$/.test(s))s+='.js';const r=n(s,c);if(/\.(json|jpg|png)$/.test(r.url))return{...r,importAttributes:{},format:'module',shortCircuit:true};return r},
 load(u,c,n){if(/\.(jpg|png)$/.test(u))return{format:'module',source:'export default ""',shortCircuit:true};if(u.endsWith('.json'))return{format:'module',source:'export default '+fs.readFileSync(new URL(u),'utf8'),shortCircuit:true};if(u.includes('ez-tree'))return{format:'module',source:fs.readFileSync(new URL(u),'utf8'),shortCircuit:true};return n(u,c)}});
globalThis.document={createElementNS:()=>({addEventListener(){},removeEventListener(){},style:{}})};
const L='../node_modules/@dgreenheck/ez-tree/src/lib/';
const {Tree}=await import(L+'tree.js');const P=n=>JSON.parse(fs.readFileSync(new URL(L+'presets/'+n+'.json',import.meta.url)));
const defs={aspenA:['aspen_medium',11,o=>{o.branch.sections[0]=7;o.branch.segments[0]=6;o.branch.sections[1]=4;o.branch.segments[1]=4;o.branch.sections[2]=3;o.branch.segments[2]=3;o.branch.start[1]=.35;o.branch.children[0]=14;o.leaves.count=9;o.leaves.size=3.6}],
 aspenB:['aspen_medium',902,o=>{o.branch.sections[0]=7;o.branch.segments[0]=6;o.branch.sections[1]=4;o.branch.segments[1]=4;o.branch.sections[2]=3;o.branch.segments[2]=3;o.branch.start[1]=.28;o.branch.children[0]=16;o.leaves.count=9;o.leaves.size=3.7}],
 pineA:['pine_medium',21,o=>{o.branch.children[0]=64;o.branch.start[1]=.12;o.branch.sections[1]=3;o.branch.segments[1]=3;o.leaves.count=13;o.leaves.size=3}],
 pineB:['pine_large',5,o=>{o.branch.children[0]=70;o.branch.start[1]=.14;o.branch.sections[1]=3;o.branch.segments[1]=3;o.leaves.count=14;o.leaves.size=3.2}],
 bush:['bush_1',4,o=>{}]};
const out={},bufs=[];let off=0;const put=a=>{const r={o:off,n:a.length};const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength);bufs.push(b);off+=b.length;return r};
for(const [k,[p,seed,f]] of Object.entries(defs)){const t=new Tree();const o=P(p);o.seed=seed;f(o);t.options.copy(o);t.generate();out[k]={};
 for(const [n,m] of [['bark',t.branchesMesh],['leaf',t.leavesMesh]]){const g=m.geometry;out[k][n]={p:put(new Float32Array(g.attributes.position.array)),n:put(new Float32Array(g.attributes.normal.array)),u:put(new Float32Array(g.attributes.uv.array)),i:put(new Uint32Array(g.index.array))};out[k][n+'Tris']=g.index.count/3}
 t.branchesMesh.geometry.computeBoundingBox();out[k].h=t.branchesMesh.geometry.boundingBox.max.y;console.log(k,out[k].barkTris,out[k].leafTris,out[k].h.toFixed(1))}
fs.writeFileSync('public/trees.json',JSON.stringify(out));fs.writeFileSync('public/trees.bin',Buffer.concat(bufs));
const A='node_modules/@dgreenheck/ez-tree/src/lib/assets/';for(const f of ['bark/birch_color_1k.jpg','bark/pine_color_1k.jpg','bark/pine_normal_1k.jpg','leaves/aspen_color.png','leaves/pine_color.png','leaves/ash_color.png'])fs.copyFileSync(A+f,'public/tex/'+f.split('/')[1]);
