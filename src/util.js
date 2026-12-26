export const clamp=(x,a,b)=>x<a?a:x>b?b:x;
export const lerp=(a,b,t)=>a+(b-a)*t;
export const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
export const damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt));
export const mulberry=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
// fast value-gradient noise (deterministic, cheap enough for millions of samples)
const P=new Uint8Array(512),GX=new Float32Array(256),GY=new Float32Array(256);
{const r=mulberry(77);const p=[...Array(256).keys()];for(let i=255;i>0;i--){const j=r()*(i+1)|0;[p[i],p[j]]=[p[j],p[i]]}
for(let i=0;i<512;i++)P[i]=p[i&255];for(let i=0;i<256;i++){const a=r()*6.2832;GX[i]=Math.cos(a);GY[i]=Math.sin(a)}}
export function noise(x,y){const X=Math.floor(x),Y=Math.floor(y),fx=x-X,fy=y-Y,xi=X&255,yi=Y&255;
 const u=fx*fx*fx*(fx*(fx*6-15)+10),v=fy*fy*fy*(fy*(fy*6-15)+10);
 const a=P[P[xi]+yi],b=P[P[xi+1]+yi],c=P[P[xi]+yi+1],d=P[P[xi+1]+yi+1];
 const n0=GX[a]*fx+GY[a]*fy,n1=GX[b]*(fx-1)+GY[b]*fy,n2=GX[c]*fx+GY[c]*(fy-1),n3=GX[d]*(fx-1)+GY[d]*(fy-1);
 const t=n0+(n1-n0)*u;return(t+(n2+(n3-n2)*u-t)*v)*1.5}
export function fbm(x,y,o=4){let s=0,a=.5;for(let i=0;i<o;i++){s+=a*noise(x,y);x=x*2.03+17.1;y=y*2.03-9.7;a*=.5}return s}
export function ridge(x,y,o=4){let s=0,a=.5,w=1;for(let i=0;i<o;i++){let n=1-Math.abs(noise(x,y));n*=n*w;w=clamp(n*1.6,0,1);s+=a*n;x=x*2.07+3.3;y=y*2.07+8.1;a*=.5}return s}
