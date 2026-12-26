import {defineConfig} from 'vite';import fs from 'fs';import path from 'path';import crypto from 'crypto';
// dev only: the running game reports its own frame rate to docs/perf.log on this machine
const perf={name:'perf-log',configureServer(s){s.ws.on('perf',d=>fs.appendFile('docs/perf.log',new Date().toLocaleTimeString()+' '+JSON.stringify(d)+'\n',()=>{}))}};
// file sizes drive the loading bar; the content hash lets browsers keep files forever and still get new ones after a deploy
const walk=(d,b='')=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name),b+e.name+'/'):[b+e.name]);
export default defineConfig(({command})=>{const files=walk('public').filter(f=>f!=='_headers'),h=crypto.createHash('md5');const sizes={};for(const f of files){const b=fs.readFileSync('public/'+f);sizes[f]=b.length;h.update(f).update(b)}
 return{base:'./',plugins:[perf],define:{__SIZES__:JSON.stringify(sizes),__V__:JSON.stringify(command==='build'?h.digest('hex').slice(0,10):'')},server:{port:5180,strictPort:true},preview:{port:5181},build:{chunkSizeWarningLimit:2000,cssMinify:false},optimizeDeps:{include:['three']}}});
