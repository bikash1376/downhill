// Every file is requested at once, real bytes drive the progress bar, and a file that goes quiet is fetched again.
const M=new Map,SZ=typeof __SIZES__==="undefined"?{}:__SIZES__;export const url=u=>M.get(u)||u;
async function grab(path,onBytes){for(let a=0;;a++){let got=0;const c=new AbortController;let timer;const alive=()=>{clearTimeout(timer);timer=setTimeout(()=>c.abort(),14000+a*8000)};
 try{alive();const r=await fetch(path+(__V__?'?v='+__V__:''),{signal:c.signal});if(!r.ok)throw Error(path+' '+r.status);const rd=r.body.getReader(),parts=[];for(;;){const{done,value}=await rd.read();if(done)break;alive();parts.push(value);got+=value.length;onBytes(value.length)}clearTimeout(timer);return new Blob(parts,{type:r.headers.get('content-type')||''})}
 catch(e){clearTimeout(timer);onBytes(-got);if(a>=4)throw e;await new Promise(r=>setTimeout(r,400*2**a))}}}
export async function fetchAll(list,onProgress){let got=0;const total=list.reduce((n,[,f])=>n+(SZ[f]||2e5),0);const tell=()=>onProgress(Math.min(1,got/total),got/1e6,total/1e6);tell();
 await Promise.all(list.map(async([name,file])=>M.set(name,URL.createObjectURL(await grab(file,n=>{got+=n;tell()})))))}
