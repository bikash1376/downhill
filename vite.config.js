import {defineConfig} from 'vite';import fs from 'fs';
// dev only: the running game reports its own frame rate to docs/perf.log on this machine
const perf={name:'perf-log',configureServer(s){s.ws.on('perf',d=>fs.appendFile('docs/perf.log',new Date().toLocaleTimeString()+' '+JSON.stringify(d)+'\n',()=>{}))}};
export default defineConfig({base:'./',plugins:[perf],server:{port:5180,strictPort:true},preview:{port:5181},build:{chunkSizeWarningLimit:2000},optimizeDeps:{include:['three']}});
