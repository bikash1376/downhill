import {execSync} from 'node:child_process';
// The mirror serves the last pushed commit that touched public/, so it is only used when those files are committed.
const git=c=>{try{return execSync('git '+c,{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()}catch{return ''}};
const mirror=()=>{const h=git('log -1 --format=%H origin/main -- public');return h&&!git('status --porcelain -- public')&&!git('diff --name-only origin/main -- public')?`https://cdn.jsdelivr.net/gh/bikash1376/downhill@${h}/public/`:''};
import {defineConfig} from 'vite';import fs from 'fs';import path from 'path';import crypto from 'crypto';
// dev only: the running game reports its own frame rate to docs/perf.log on this machine
const perf={name:'perf-log',configureServer(s){s.ws.on('perf',d=>fs.appendFile('docs/perf.log',new Date().toLocaleTimeString()+' '+JSON.stringify(d)+'\n',()=>{}))}};
// file sizes drive the loading bar; the content hash lets browsers keep files forever and still get new ones after a deploy
const walk=(d,b='')=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name),b+e.name+'/'):[b+e.name]);
// Cloudflare serves dist/, with the game in /game; the old address forwards there
const hosting={name:'hosting',apply:'build',closeBundle(){for(const f of fs.readdirSync('dist'))if(f!=='game')fs.rmSync('dist/'+f,{recursive:true});
 fs.writeFileSync('dist/_headers',['assets/*','tex/*','rock/*','sky/*','world.bin','rider.bin','trees.bin','rider.json','trees.json'].map(p=>`/game/${p}\n  ! Cache-Control\n  Cache-Control: public, max-age=31536000, immutable\n`).join('\n'));fs.writeFileSync('dist/_redirects','/ /game 302\n')}};
export default defineConfig(({command})=>{const files=walk('public').filter(f=>f!=='_headers'),h=crypto.createHash('md5');const sizes={};for(const f of files){const b=fs.readFileSync('public/'+f);sizes[f]=b.length;h.update(f).update(b)}
 return{base:command==='build'?'/game/':'/',plugins:[perf,hosting],define:{__MIRROR__:JSON.stringify(command==='build'?mirror():''),__SIZES__:JSON.stringify(sizes),__V__:JSON.stringify(command==='build'?h.digest('hex').slice(0,10):'')},server:{port:5180,strictPort:true},preview:{port:5181},build:{outDir:'dist/game',emptyOutDir:true,chunkSizeWarningLimit:2000,cssMinify:false},optimizeDeps:{include:['three']}}});
