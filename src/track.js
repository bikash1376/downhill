// World generation: everything about the mountain is defined in track space (d = metres downhill, u = metres right of centre).
import {clamp,lerp,sstep,noise,fbm,ridge,mulberry} from './util.js';
export const L=3400, FIN=3310, D0=-68, NX=449, X0=-224, NZ=3585; // height grid: 1 m cells
export const SUN=(()=>{const v=[.40,.40,-.83],n=Math.hypot(...v);return v.map(a=>a/n)})();
const curve=pts=>x=>{let i=0;while(i<pts.length-1&&pts[i+1][0]<x)i++;if(x<=pts[0][0])return pts[0][1];if(i>=pts.length-1)return pts.at(-1)[1];const[a,b]=pts[i],[c,e]=pts[i+1];return lerp(b,e,sstep(a,c,x))};
const slope=curve([[-70,.0],[16,.0],[26,.46],[110,.40],[300,.30],[520,.27],[800,.26],[1050,.22],[1300,.22],[1400,.14],[1500,.13],[1530,.2],[1556,.0],[1690,.0],[1712,.26],[2000,.25],[2400,.27],[2900,.25],[3080,.2],[3160,.12],[3240,.03],[3340,.015],[3420,.03],[4200,.05],[9000,.02]]);
export const halfW=curve([[0,9],[60,13],[400,14],[560,10],[900,11],[1200,13],[1370,8],[1400,7],[1500,7],[1530,11],[1700,13],[2000,14],[2300,10],[2600,10],[2900,12],[3150,13],[3260,13],[3400,20]]);
// side character: + = rises into a wall, - = falls away as a cliff
export const sideL=curve([[0,.35],[200,.5],[420,.9],[600,1],[900,.6],[1000,-.7],[1160,-.6],[1250,.7],[1370,1.2],[1520,1.2],[1560,.0],[1690,.0],[1760,.5],[2000,.35],[2300,.9],[2600,.5],[2850,.4],[3100,.25],[3250,.08],[3500,.1]]);
export const sideR=curve([[0,.1],[120,-.5],[480,-.8],[640,-.9],[880,-.5],[960,.6],[1200,.8],[1370,1.2],[1520,1.2],[1570,.35],[1700,.5],[1800,-.5],[2100,-.6],[2280,.4],[2600,.9],[2850,-.35],[3100,-.3],[3220,.03],[3500,.06]]);
export const snowAmt=d=>1-sstep(330,640,d), forestAmt=d=>sstep(1950,2300,d)*(1-sstep(3080,3180,d));
export const LAKES=[{d0:1562,d1:1688,u0:-150,u1:24,x:0},{d0:3250,d1:3480,u0:34,u1:150}];
export const TUN={d0:1398,d1:1502};
export const CHECK=[420,870,1300,1760,2230,2640,3030];
export const drops=[{d:236,H:4.5},{d:455,H:7},{d:742,H:9},{d:1010,H:8},{d:1236,H:9},{d:1548,H:5},{d:1716,H:7},{d:1965,H:9},{d:2330,H:6},{d:2520,H:11},{d:2790,H:8},{d:3050,H:9.5}];
export const feats=[
 {k:'kick',d:150,u:-4,w:3,h:1.5,len:9},{k:'kick',d:330,u:5,w:3,h:1.9,len:10},{k:'roll',d0:360,d1:410,h:.7,p:12.5},
 {k:'isle',d0:540,d1:650,u:-1,w:2.6,h:6},{k:'shelf',d0:660,d1:738,s:1,H:5},{k:'kick',d:812,u:0,w:4,h:1.7,len:9},
 {k:'kick',d:930,u:-4,w:3,h:2,len:10},{k:'shelf',d0:1060,d1:1150,s:1,H:8,bd:1},{k:'isle',d0:1165,d1:1212,u:0,w:2,h:4},
 {k:'roll',d0:1320,d1:1370,h:.6,p:12.5},{k:'kick',d:1790,u:5,w:3,h:2.1,len:10},{k:'kick',d:1845,u:-3,w:3.4,h:2.2,len:10},{k:'shelf',d0:1880,d1:1950,s:-1,H:7,bd:1},
 {k:'kick',d:2040,u:0,w:4,h:2.2,len:11},{k:'isle',d0:2085,d1:2180,u:0,w:3.2,h:7},{k:'kick',d:2420,u:2,w:2.6,h:1.7,len:9},
 {k:'shelf',d0:2560,d1:2620,s:1,H:6,bd:1},{k:'roll',d0:2670,d1:2720,h:.7,p:12.5},{k:'kick',d:2880,u:-4,w:3,h:2,len:10},{k:'kick',d:2960,u:4,w:3,h:2.2,len:10},{k:'kick',d:3178,u:0,w:4,h:1.8,len:10}];
// --- tables along d
const TN=10200,T0=-1200,cxT=new Float32Array(TN),yT=new Float32Array(TN),lineT=new Float32Array(TN);
{let y=1000;for(let i=0;i<TN;i++){const d=i+T0;
 const a=sstep(40,220,d)*(1-sstep(3120,3240,d)),t=1-sstep(1380,1410,d)*(1-sstep(1495,1540,d))*.0;
 cxT[i]=a*t*(30*Math.sin(d/118+.6)+15*Math.sin(d/53+2.1)+5*Math.sin(d/29))-a*0;
 lineT[i]=(noise(d/70,3.3)*6)*sstep(60,140,d)*(1-sstep(3180,3260,d))*(1-sstep(1385,1400,d)*(1-sstep(1500,1530,d)));
 y-=d<D0?-.05:slope(d);yT[i]=y}
 for(const f of drops){for(let i=0;i<TN;i++){const e=i+T0-f.d;yT[i]+= e<=0? .9*Math.pow(clamp((e+10)/10,0,1),2) : .9*(1-clamp(e/2.5,0,1)) - f.H*(.50*clamp(e/2.5,0,1)+.50*sstep(-6,46,e))}}}
const tab=(T,d)=>{const f=clamp(d-T0,0,TN-1.001),i=f|0;return T[i]+(T[i+1]-T[i])*(f-i)};
export const cx=d=>tab(cxT,d), Yd=d=>tab(yT,d), line=d=>tab(lineT,d);
export const dcx=d=>(cx(d+2)-cx(d-2))/4;
export const curv=d=>(dcx(d+4)-dcx(d-4))/8;
for(const l of LAKES){l.level=Yd((l.d0+l.d1)/2)+(l===LAKES[0]?.12:-1.6)}
export function toTrack(x,z){let d=-z,u=0;for(let i=0;i<3;i++){const s=dcx(d),n=Math.sqrt(1+s*s);u=(x-cx(d))/n+0;u=(x-cx(d))*n/(1+s*s);const e=x-cx(d);u=e/n;d=-z+clamp(u,-45,45)*s/n}
 return{d,u}}
export function toWorld(d,u){const s=dcx(d),n=Math.sqrt(1+s*s);return{x:cx(d)+u*n-clamp(u,-45,45)*s*s/n*0-0+ (0),z:-(d-clamp(u,-45,45)*s/n),yaw:Math.atan2(-s,1)}}
// exact inverse used for placement: iterate so that toTrack(toWorld(p))==p
export function place(d,u){let {x,z}=toWorld(d,u);for(let i=0;i<4;i++){const t=toTrack(x,z);x+=(u-t.u);z-=(d-t.d)}return{x,z,yaw:Math.atan2(-dcx(d),1)}}
function lakeMask(l,d,u){const cd=(l.d0+l.d1)/2,cu=(l.u0+l.u1)/2,a=(d-cd)/((l.d1-l.d0)/2),b=(u-cu)/((l.u1-l.u0)/2);const r=Math.pow(Math.pow(Math.abs(a),3)+Math.pow(Math.abs(b),3),1/3);return r+noise(d/18,u/18)*.08}
export function heightAt(x,z){const {d,u}=toTrack(x,z);const W=halfW(d),au=Math.abs(u),v=Math.max(0,au-W),k=u<0?sideL(d):sideR(d);
 let h=Yd(d);const inC=1-sstep(W-2,W+3,au);
 // corridor detail
 const c=clamp(curv(d)*60,-.5,.5);h+=clamp(u,-W,W)*c*.35+ (c*u<0?0:Math.abs(c)*3.2*sstep(W*.5,W+2,au));
 const calm=sstep(40,90,d)*(1-sstep(3200,3260,d));
 h+=inC*calm*(noise(x/5,z/5)*.16+noise(x/14,z/14)*.55);
 for(const f of feats){if(f.k==='kick'){const e=d-f.d;if(e>-f.len&&e<1.5){const m=1-sstep(f.w,f.w+1.6,Math.abs(u-f.u-line(f.d)*0));const t=(e+f.len)/f.len;h+=m*f.h*(e<=0?t*t:1-e/1.5)}}
  else if(d>f.d0-2&&d<f.d1+3){const t=(d-f.d0)/(f.d1-f.d0);
   if(f.k==='roll')h+=f.h*(1-Math.cos((d-f.d0)*6.2832/f.p))*.5*inC*(t>0&&t<1?1:0);
   if(f.k==='isle'){const m=sstep(0,.16,t)*(1-sstep(.84,1,t));h+=m*f.h*(1-sstep(f.w*.55,f.w+1.1,Math.abs(u-f.u)))*(1+noise(x/4,z/4)*.5)}
   if(f.k==='shelf'){const m=sstep(1.5,4,u*f.s)*(1-sstep(W+4,W+14,u*f.s));h+=m*f.H*(d<=f.d1?sstep(0,.7,t)+ .1*sstep(.86,1,t):1.1*(1-(d-f.d1)/3))}}}
 // valley sides
 if(v>0){const n1=fbm(x/38,z/38,4),r=ridge(x/60+5,z/60,4);
  if(k>=0){h+=k*(.30*v+20*sstep(2,24,v)*(.75+r*.9)+34*sstep(22,95,v)*(.6+r))+n1*sstep(0,14,v)*5*(.3+k);h+=k*ridge(x/13,z/13,3)*3.4*sstep(2,9,v)}
  else{h+=k*(5*sstep(.5,6,v)+62*sstep(3,58,v)*(.8+r*.5)+.55*v)+n1*sstep(4,20,v)*7+ridge(x/13,z/13,3)*3*sstep(3,10,v)*-k}
  // big mountains frame the course far out
  const far=sstep(110,900,au);if(far>0){const M=ridge(x/760+2.2,z/760+7.7,5);h+=far*(M*620-190)+far*sstep(700,2200,au)*140}}
 for(const l of LAKES){if(d>l.d0-60&&d<l.d1+60&&u>l.u0-70&&u<l.u1+60){const r=lakeMask(l,d,u);const dep=l===LAKES[0]?lerp(3.2,.32,sstep(-W-5,-4,u)*(1-sstep(12,20,u)*.0)):3;
  if(r<1.0)h=lerp(h,l.level-dep*sstep(1,.8,r),sstep(1.06,.98,r));
  const rim=sstep(.93,1.0,r)*(1-sstep(1.12,1.32,r));if(rim>0&&r>=.93)h=Math.max(h,lerp(h,l.level+(.12+1.1*sstep(1,1.12,r))*(au<W?.5:1),rim))}}
 if(d>1545&&d<1705&&u<-140)h+=52*sstep(-147,-163,u)*sstep(1545,1575,d)*(1-sstep(1675,1705,d))*(1+noise(x/9,z/9)*.25);
 if(d>3225&&au<30&&d<3400)h=lerp(h,Yd(d),.8);
 return h}
export let H,NRM,BAKE; // height, normals(+tree shadow, puddle), light bake
// surface direction and ambient occlusion follow from the heights alone, so they are computed on load instead of downloaded
export function derive(NR,BK){const N=NX*NZ,B=new Float32Array(N),R=5;for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){let s=0,c=0;const l=i<NX-4?i+4:NX-1,m=i>4?i-4:0;for(let q=-R;q<=R;q+=2){const a=(j+q<0?0:j+q>=NZ?NZ-1:j+q)*NX;s+=H[a+i]+H[a+l]+H[a+m];c+=3}B[j*NX+i]=s/c}
 for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const o=j*NX+i,i0=i?i-1:0,i1=i<NX-1?i+1:i,j0=j?j-1:0,j1=j<NZ-1?j+1:j,nx=(H[j*NX+i0]-H[j*NX+i1])/(i1-i0),nz=(H[j1*NX+i]-H[j0*NX+i])/(j1-j0),l=1/Math.sqrt(nx*nx+1+nz*nz);NR[o*4]=(nx*l*.5+.5)*255;NR[o*4+1]=(nz*l*.5+.5)*255;BK[o*4+1]=clamp(1-(B[o]-H[o])*.26,.35,1)*255}}
export function setBaked(h,n,b){H=h;NRM=n;BAKE=b}
export function buildHeights(progress){H=new Float32Array(NX*NZ);for(let j=0;j<NZ;j++){const z=-(j+D0);for(let i=0;i<NX;i++)H[j*NX+i]=heightAt(X0+i,z)}}
export function hAt(x,z){const fx=clamp(x-X0,0,NX-1.001),fz=clamp(-z-D0,0,NZ-1.001),i=fx|0,j=fz|0,a=fx-i,b=fz-j,o=j*NX+i;return(H[o]*(1-a)+H[o+1]*a)*(1-b)+(H[o+NX]*(1-a)+H[o+NX+1]*a)*b}
export function nAt(x,z,o,e=.7){const a=hAt(x-e,z)-hAt(x+e,z),b=hAt(x,z-e)-hAt(x,z+e),l=Math.hypot(a,2*e,b);o.x=a/l;o.y=2*e/l;o.z=b/l;return o}
export const waterAt=(x,z)=>{const t=toTrack(x,z);for(const l of LAKES)if(t.d>l.d0-4&&t.d<l.d1+4&&t.u>l.u0-6&&t.u<l.u1+6)return l.level;return -1e9};
// --- scatter
export const trees=[],rocks=[],bushes=[],stumps=[],fences=[],crowd=[],houses=[];
export const obst=new Map();const key=(x,z)=>(Math.floor(x/8)+500)*10000+Math.floor(-z/8)+100;
export const addObst=(x,z,r,h,t)=>{const o={x,z,r,h,t,y:hAt(x,z)};const k=key(x,z);(obst.get(k)||obst.set(k,[]).get(k)).push(o)};
// everything built along the course that a bike can hit: arch towers and billboard posts (positions shared with props.js)
export const BOARDS=[[118,-1,0],[505,-1,1],[905,-1,2],[1282,1,3],[1755,-1,1],[2205,-1,3],[2700,-1,0],[3150,-1,2],[3270,-1,1]];
export function addBuilt(){for(const d of[25,...CHECK,FIN])for(const s of[-1,1]){const p=place(d,s*(halfW(d)+.9));addObst(p.x,p.z,.45,9,'post')}
 for(const[d,s]of BOARDS){const p=place(d,s*(halfW(d)+7)),c=Math.cos(p.yaw),n=Math.sin(p.yaw);for(const k of[-1,1]){const lx=2.6*k,lz=1.1*s*k;addObst(p.x+lx*c+lz*n,p.z-lx*n+lz*c,.16,9,'post')}}}
// furthest a bike may get from the centre line on side s (-1 left, 1 right): walls, fences, gate deck, open verge
export const VERGE=6.5;const HW=9.6;
export function limit(d,s){const W=halfW(d);let l=W+VERGE;if(d<22)l=Math.min(l,8.75);for(const f of fences)if(f.s===s&&d>f.d0&&d<f.d1)l=Math.min(l,W+.36);
 const o=d<TUN.d0?TUN.d0-1.5-d:d>TUN.d1?d-TUN.d1-1.5:0;if(o<12)l=Math.min(l,8.35+Math.max(0,o)*.75);return l}
export const inTunnel=d=>d>TUN.d0-1.5&&d<TUN.d1+1.5;
export const ceiling=(d,u)=>Yd(d)+1.5+(9-1.2)*Math.sqrt(Math.max(.04,1-(u/HW)**2))-1.9;
export function near(x,z,f){for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const a=obst.get(key(x+i*8,z+j*8));if(a)for(const o of a)f(o)}}
export function scatter(){const r=mulberry(4242),n={};const occ=new Set();
 const inWater=(x,z)=>hAt(x,z)<waterAt(x,z)+.25;
 for(let i=0;i<26000;i++){const d=r()*3560-50,u=(r()*2-1)*Math.min(210,30+r()*190),W=halfW(d),v=Math.abs(u)-W;
  if(v<2.2||(d<60&&v<16))continue;const f=forestAmt(d);if(d>TUN.d0-14&&d<TUN.d1+16&&v<34)continue;
  const p=place(d,u);if(Math.abs(p.x)>216)continue;nAt(p.x,p.z,n,2);const cl=noise(p.x/34+9,p.z/34);
  const dens=lerp(sstep(420,900,d)*.35+.03,1,f)*(v<14?1:.75);if(r()>dens*(.55+cl)||n.y<.62||inWater(p.x,p.z))continue;
  if(d>3170&&(Math.abs(u)<44||(u>0&&d>3240)))continue;
  const c=(Math.round(p.x/3.2)+400)*9000+Math.round(-p.z/3.2);if(occ.has(c))continue;occ.add(c);
  const pine=r()<(d<1000?.92:lerp(.32,.42,f)),s=(pine?.8+r()*.7:.75+r()*.6)*(d<800?.65:1);const k=(pine?2:0)+(r()<.5?1:0),rot=r()*6.283,hue=r();
  // saplings by the trail can be ridden through; anything with a real trunk stops a bike
  const thin=v<18&&(hue*17.3)%1<.42,sz=thin?.34+(hue*7.1%1)*.17:Math.max(.64,s*1.08);
  trees.push({x:p.x,z:p.z,y:hAt(p.x,p.z)-.25*(thin?.4:1),s:sz,k,rot,hue,d,u});if(v<40)addObst(p.x,p.z,thin?.10:.30*sz+.08,thin?4:9,thin?(pine?'sapP':'sapA'):'tree')}
 // a handful of trees standing inside the forest corridor force line choice
 for(const [d,u] of [[2290,-4],[2365,5],[2395,-6],[2470,5.5],[2580,-6],[2655,3],[2745,-6],[2835,6],[2905,5],[3010,-2]]){const p=place(d,u);trees.push({x:p.x,z:p.z,y:hAt(p.x,p.z)-.25,s:1.35,k:r()<.5?2:0,rot:r()*6,hue:r(),d,u});addObst(p.x,p.z,.5,9,'tree')}
 for(let i=0;i<9000;i++){const d=r()*3400,u=(r()*2-1)*(8+r()*90),W=halfW(d),v=Math.abs(u)-W;const p=place(d,u);nAt(p.x,p.z,n,1.5);
  if(d<70||d>3190||(d>TUN.d0-10&&d<TUN.d1+10)||Math.abs(p.x)>215)continue;const rk=d<1300?.34:.13;if(v<.6||n.y<.76||r()>rk*(1+noise(p.x/20,p.z/20)*2))continue;
  const s=Math.pow(r(),3)*(v>8?4.2:1.9)+.35;rocks.push({x:p.x,z:p.z,y:hAt(p.x,p.z)-s*(.12+.5*(1-n.y)),s,k:r()*4|0,rot:r()*6.283,tilt:(r()-.5)*.5,d,u});if(s>.7&&v<30)addObst(p.x,p.z,s*(s>2.6?.88:.62),s*(s>2.6?1.3:.9),'rock')}
 for(let i=0;i<5000;i++){const d=560+r()*2600,u=(r()*2-1)*(9+r()*40),v=Math.abs(u)-halfW(d);if(v<.4||(d>TUN.d0-6&&d<TUN.d1+6))continue;const p=place(d,u);nAt(p.x,p.z,n,1);if(n.y<.7||inWater(p.x,p.z)||r()>.4+.5*forestAmt(d)+noise(p.x/12,p.z/12))continue;bushes.push({x:p.x,z:p.z,y:hAt(p.x,p.z)-.05,s:.6+r()*.9,rot:r()*6.28,hue:r()})}
 for(let i=0;i<60;i++){const d=2000+r()*1100,u=(r()<.5?-1:1)*(halfW(d)+1+r()*8),p=place(d,u);stumps.push({x:p.x,z:p.z,y:hAt(p.x,p.z)-.1,s:.8+r()*.6,rot:r()*6.28});addObst(p.x,p.z,.45,.6,'rock')}
 // banner fences guard the cliff sides
 for(const s of [-1,1]){let cur=null;for(let d=60;d<3400;d+=3){const k=(s<0?sideL:sideR)(d);const on=(k<-.12||(d>3150&&d<3400))&&!(d>1390&&d<1510);if(on){if(!cur){cur={s,d0:d,d1:d};fences.push(cur)}cur.d1=d}else cur=null}}
 for(let i=0;i<150;i++){const s=r()<.5?-1:1,d=i<100?3185+r()*170:CHECK[r()*7|0]+(r()-.3)*22,u=s*(halfW(d)+(i<100?1.4:7.2)+r()*2.6),p=place(d,u);if(inWater(p.x,p.z))continue;crowd.push({x:p.x,z:p.z,y:hAt(p.x,p.z),s:.94+r()*.12,face:s,rot:p.yaw+s*(1.57)+(r()-.5)*.6,hue:r(),ph:r()*6.28})}
 for(const [d,u,w] of [[3190,-32,1],[3216,-46,1.15],[3240,-30,.95],[3266,-48,1.2],[3292,-33,1.1],[3322,-50,1.25],[3350,-34,1],[3385,-28,1.2],[3182,34,1],[3205,52,1.1],[3228,33,1],[3422,-12,1.5],[3426,22,1.4]]){const p=place(d,u);houses.push({x:p.x,z:p.z,y:Math.min(hAt(p.x,p.z),hAt(p.x+5,p.z),hAt(p.x-5,p.z)),s:w,rot:p.yaw+(d>3400?0:u<0?-1.57:1.57)+(r()-.5)*.25})}
}
// --- light bake: terrain self shadow, ambient occlusion, trail wear, snow
export function bake(){const N=NX*NZ;NRM=new Uint8Array(N*4);BAKE=new Uint8Array(N*4);const [sx,sy,sz]=SUN,sh=Math.hypot(sx,sz),dx=sx/sh,dz=sz/sh,tan=sy/sh;
 // blurred heights for AO
 const B=new Float32Array(N),T=new Float32Array(N),R=5;for(let j=0;j<NZ;j++){let s=0;for(let i=-R;i<NX+R;i++){s+=H[j*NX+clamp(i+R,0,NX-1)]-(i-R-1>=-R-1?H[j*NX+clamp(i-R-1,0,NX-1)]:0);if(i<0)continue;if(i<NX)T[j*NX+i]=s}}
 for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){let s=0,c=0;for(let q=-R;q<=R;q+=2){const jj=clamp(j+q,0,NZ-1),a=jj*NX;s+=H[a+i]+H[a+clamp(i+4,0,NX-1)]+H[a+clamp(i-4,0,NX-1)];c+=3}B[j*NX+i]=s/c}
 const treeS=new Float32Array(N);
 for(const t of trees){const pine=t.k>1,len=(pine?10:11)*t.s/tan*.9,w=(pine?1.5:2.2)*t.s;for(let q=0;q<len;q+=.8){const f=q/len,rad=w*(pine?1.15-f*.95:f<.3?.25:1.1-Math.abs(f-.65)),x=t.x-dx*q-X0,z=-(t.z-dz*q)-D0;
   for(let a=Math.ceil(x-rad);a<=x+rad;a++)for(let b=Math.ceil(z-rad);b<=z+rad;b++)if(a>=0&&b>=0&&a<NX&&b<NZ){const o=b*NX+a;treeS[o]=Math.min(1,treeS[o]+.22)}}}
 for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const o=j*NX+i,h=H[o],i0=Math.max(0,i-1),i1=Math.min(NX-1,i+1),j0=Math.max(0,j-1),j1=Math.min(NZ-1,j+1);
  let nx=(H[j*NX+i0]-H[j*NX+i1])/(i1-i0),nz=(H[j1*NX+i]-H[j0*NX+i])/(j1-j0);const l=1/Math.hypot(nx,1,nz);nx*=l;nz*=l;
  let vis=1;for(let q=1.5,st=1.5;q<230;q+=st,st*=1.09){const x=i+dx*q,z=j-dz*q;if(x<0||z<0||x>=NX||z>=NZ)break;const e=h+tan*q+.15-H[(z|0)*NX+(x|0)];vis=Math.min(vis,.5+e/(q*.09+.4)*.5);if(vis<=0){vis=0;break}}
  const ao=clamp(1-(B[o]-h)*.26,.35,1.0),x=X0+i,z=-(j+D0),t=toTrack(x,z),W=halfW(t.d),au=Math.abs(t.u);
  const ln=line(t.d),jag=noise(x/2.3,z/2.3)*.9+noise(x/7,z/7)*1.2;let dirt=Math.max(1-sstep(1.6,3.8,Math.abs(t.u-ln)+jag),.9*(1-sstep(1.1,2.6,Math.abs(t.u+ln*.6-W*.45)+jag)),.85*(1-sstep(1,2.4,Math.abs(t.u+ln*.4+W*.5)+jag)));
  dirt=Math.max(dirt,(1-sstep(W-4,W+1,au+jag))*.42);dirt*=sstep(-10,30,t.d);if(t.d>TUN.d0-6&&t.d<TUN.d1+6)dirt=1;
  const alt=snowAmt(t.d+noise(x/40,z/40)*170+au*-.6),snow=clamp(alt*(1.35-dirt*.55)+noise(x/9,z/9)*.35*sstep(0,.2,alt),0,1)*sstep(.55,.8,l);
  if(t.d>TUN.d0+1&&t.d<TUN.d1-1&&au<W+5){vis*=Math.max(1-sstep(TUN.d0,TUN.d0+6,t.d),0)}
  let pud=dirt*sstep(.18,.42,noise(x/6.5+40,z/6.5)+.05)*sstep(.9,.96,l)*sstep(650,800,t.d);if(t.d>TUN.d0&&t.d<TUN.d1+20)pud=Math.max(pud,sstep(.0,.3,noise(x/5,z/5)));
  for(const q of LAKES){const e=h-q.level;if(e<.9&&t.d>q.d0-20&&t.d<q.d1+20&&t.u>q.u0-20&&t.u<q.u1+20)pud=Math.max(pud,.75*sstep(.9,.1,e))}
  NRM[o*4]=(nx*.5+.5)*255;NRM[o*4+1]=(nz*.5+.5)*255;NRM[o*4+2]=(1-treeS[o]*.8)*255;NRM[o*4+3]=pud*255;
  BAKE[o*4]=vis*255;BAKE[o*4+1]=ao*255;BAKE[o*4+2]=dirt*255;BAKE[o*4+3]=snow*255}
 derive(NRM,BAKE);
}
