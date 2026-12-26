export const gunzip=r=>new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
// float and index data packs far better once the 1st, 2nd, 3rd and 4th bytes of every word are grouped together
export const shuffle=b=>{const n=b.length>>2,o=new Uint8Array(n*4);for(let i=0;i<n;i++)for(let k=0;k<4;k++)o[n*k+i]=b[i*4+k];return o};
export const unshuffle=ab=>{const b=new Uint8Array(ab),n=b.length>>2,o=new Uint8Array(n*4);for(let i=0;i<n;i++){o[i*4]=b[i];o[i*4+1]=b[n+i];o[i*4+2]=b[n*2+i];o[i*4+3]=b[n*3+i]}return o.buffer};
