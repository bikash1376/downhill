// Every file is requested at once and real bytes drive the progress bar. Our own host sometimes stalls on long routes,
// so when it goes quiet the same file is also requested from a public mirror of the repository, and the first to finish wins.
const M=new Map,SZ=typeof __SIZES__==="undefined"?{}:__SIZES__,MIRROR=typeof __MIRROR__==="undefined"?'':__MIRROR__;export const url=u=>M.get(u)||import.meta.env.BASE_URL+u;
const BASE=import.meta.env.BASE_URL;const HOSTS=[p=>BASE+p+(__V__?'?v='+__V__:''),...(MIRROR?[p=>MIRROR+p]:[])],heard=HOSTS.map(()=>0),slow=HOSTS.map(()=>0),now=()=>performance.now();
async function pull(path,h,signal,onBytes){const r=await fetch(HOSTS[h](path),{signal,credentials:'omit'});if(!r.ok)throw Error(path+' '+r.status);const rd=r.body.getReader(),parts=[];for(;;){const{done,value}=await rd.read();if(done)break;heard[h]=now();parts.push(value);onBytes(value.length)}return new Blob(parts,{type:r.headers.get('content-type')||''})}
function grab(path,onBytes){return new Promise((ok,bad)=>{const runs=[];let best=0,over=false,tries=0,lastErr;
 const start=h=>{const c=new AbortController,run={h,c,got:0,t:now(),last:now(),live:true};runs.push(run);tries++;pull(path,h,c.signal,n=>{run.got+=n;run.last=now();if(!over&&run.got>best){onBytes(run.got-best);best=run.got}}).then(b=>{if(over)return;over=true;clearInterval(timer);if(run!==runs[0])slow[runs[0].h]++;for(const x of runs)if(x!==run)x.c.abort();ok(b)},e=>{run.live=false;lastErr=e})};
 const pick=()=>slow.indexOf(Math.min(...slow));
 const timer=setInterval(()=>{if(over)return;const t=now(),live=runs.filter(r=>r.live);for(const r of live)if(t-r.last>20000){r.live=false;r.c.abort()}
  if(!live.length){if(tries>=8){over=true;clearInterval(timer);bad(lastErr||Error(path));return}if(t-runs[runs.length-1].last>400*2**Math.min(tries,4))start((runs[runs.length-1].h+1)%HOSTS.length);return}
  if(live.length<HOSTS.length){const r=live[0];if(t-Math.max(r.t,heard[r.h])>2000||(t-r.last>4000))start((r.h+1)%HOSTS.length)}},250);
 start(pick())})}
export async function fetchAll(list,onProgress){let got=0;const total=list.reduce((n,[,f])=>n+(SZ[f]||2e5),0);const tell=()=>onProgress(Math.min(1,got/total),got/1e6,total/1e6);tell();
 await Promise.all(list.map(async([name,file])=>M.set(name,URL.createObjectURL(await grab(file,n=>{got+=n;tell()})))))}
