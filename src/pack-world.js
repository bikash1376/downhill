// Compact mountain: heights and baked bytes are stored as differences from the cell above/left, split into byte planes, then gzipped.
// Lossless for heights quantised to 1/512 m. Shared by the baker, the tests (Node) and the game.
export function encodeWorld(id,H,NRM,BAKE,W){const n=H.length,o=new Uint8Array(4+n*12);new Uint32Array(o.buffer,0,1)[0]=id;const q=new Int32Array(n);for(let i=0;i<n;i++)q[i]=Math.round(H[i]*512);
 for(let i=0;i<n;i++){const a=i%W?q[i-1]:0,b=i>=W?q[i-W]:0,c=i%W&&i>=W?q[i-W-1]:0,d=q[i]-(a+b-c),z=((d<<1)^(d>>31))>>>0;for(let k=0;k<4;k++)o[4+n*k+i]=z>>>(8*k)}
 [NRM,BAKE].forEach((A,s)=>{for(let c=0;c<4;c++){const p=4+n*(4+s*4+c);for(let i=0;i<n;i++)o[p+i]=A[i*4+c]-(i>=W?A[(i-W)*4+c]:i%W?A[(i-1)*4+c]:0)}});return o}
export function decodeWorld(o,W){const n=(o.length-4)/12,H=new Float32Array(n),q=new Int32Array(n),out=[new Uint8Array(n*4),new Uint8Array(n*4)];
 for(let i=0;i<n;i++){const z=(o[4+i]|o[4+n+i]<<8|o[4+n*2+i]<<16|o[4+n*3+i]<<24)>>>0,d=(z>>>1)^-(z&1),a=i%W?q[i-1]:0,b=i>=W?q[i-W]:0,c=i%W&&i>=W?q[i-W-1]:0;q[i]=d+a+b-c;H[i]=q[i]/512}
 out.forEach((A,s)=>{for(let c=0;c<4;c++){const p=4+n*(4+s*4+c);for(let i=0;i<n;i++)A[i*4+c]=o[p+i]+(i>=W?A[(i-W)*4+c]:i%W?A[(i-1)*4+c]:0)}});return{id:(o[0]|o[1]<<8|o[2]<<16|o[3]<<24)>>>0,H,NRM:out[0],BAKE:out[1]}}
export function unpackWorld(T,gz){const zlib=process.getBuiltinModule('zlib'),w=decodeWorld(new Uint8Array(zlib.gunzipSync(gz)),T.NX);T.setBaked(w.H,w.NRM,w.BAKE);return w}
