import {gunzip,unshuffle} from './util2.js';import {url} from './assets.js';
// High-detail rider + downhill bike. Clothing is sculpted from signed-distance shapes (smooth, no visible polygons), then everything
// is skinned to one 27-bone skeleton so each rider costs a single draw call.
import * as THREE from 'three';import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';import {patch,OPT} from './env.js';import {clamp,lerp,noise,sstep,damp} from './util.js';import {Ragdoll} from './ragdoll.js';import {hAt} from './track.js';import {drawnY} from './bike.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
// ---- joints (bind pose), facing -z
const J={pel:0,mid:1,neck:2,head:3,shL:4,elL:5,haL:6,shR:7,elR:8,haR:9,hpL:10,knL:11,anL:12,toL:13,hpR:14,knR:15,anR:16,toR:17};const NJ=18;
const BJ=[V(0,.96,0),V(0,1.21,-.01),V(0,1.525,0),V(0,1.735,-.02),V(-.185,1.43,0),V(-.40,1.215,.03),V(-.59,1.03,-.02),V(.185,1.43,0),V(.40,1.215,.03),V(.59,1.03,-.02),V(-.095,.93,0),V(-.125,.49,-.035),V(-.135,.06,.02),V(-.145,.01,-.13),V(.095,.93,0),V(.125,.49,-.035),V(.135,.06,.02),V(.145,.01,-.13)];
const LEN={ua:BJ[4].distanceTo(BJ[5]),fa:BJ[5].distanceTo(BJ[6]),th:BJ[10].distanceTo(BJ[11]),sh:BJ[11].distanceTo(BJ[12])};
export const B={hips:0,chest:1,head:2,uaL:3,faL:4,hdL:5,uaR:6,faR:7,hdR:8,thL:9,shL:10,ftL:11,thR:12,shR:13,ftR:14,frame:15,swing:16,steer:17,lower:18,wf:19,wr:20,crank:21,pdL:22,pdR:23};const NB=24;
// ---- sdf helpers
const cap=(p,a,b,ra,rb)=>{const bx=b.x-a.x,by=b.y-a.y,bz=b.z-a.z,px=p.x-a.x,py=p.y-a.y,pz=p.z-a.z,t=clamp((px*bx+py*by+pz*bz)/(bx*bx+by*by+bz*bz),0,1);return Math.hypot(px-bx*t,py-by*t,pz-bz*t)-(ra+(rb-ra)*t)};
const ell=(p,cx,cy,cz,rx,ry,rz)=>{const x=(p.x-cx)/rx,y=(p.y-cy)/ry,z=(p.z-cz)/rz,k=Math.hypot(x,y,z),k2=Math.hypot(x/rx,y/ry,z/rz);return k2<1e-6?-Math.min(rx,ry,rz):k*(k-1)/k2};
const rbox=(p,cx,cy,cz,hx,hy,hz,r)=>{const x=Math.abs(p.x-cx)-hx+r,y=Math.abs(p.y-cy)-hy+r,z=Math.abs(p.z-cz)-hz+r;return Math.hypot(Math.max(x,0),Math.max(y,0),Math.max(z,0))+Math.min(Math.max(x,y,z),0)-r};
const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25},smax=(a,b,k)=>-smin(-a,-b,k);
const n3=(x,y,z)=>noise(x+z*.7,y-z*.4)+.6*noise(z*1.3+5,y*1.1+x*.5);
// naive surface nets: smooth shared-vertex mesh from an SDF
function nets(f,mn,mx,h){const nx=Math.ceil((mx.x-mn.x)/h)+1,ny=Math.ceil((mx.y-mn.y)/h)+1,nz=Math.ceil((mx.z-mn.z)/h)+1,D=new Float32Array(nx*ny*nz).fill(9),p=V(),C=4;
 for(let k=0;k<nz;k+=C)for(let j=0;j<ny;j+=C)for(let i=0;i<nx;i+=C){p.set(mn.x+(i+1.5)*h,mn.y+(j+1.5)*h,mn.z+(k+1.5)*h);const c=f(p);if(Math.abs(c)>h*C*1.5){for(let c0=k;c0<Math.min(k+C,nz);c0++)for(let b=j;b<Math.min(j+C,ny);b++)for(let a=i;a<Math.min(i+C,nx);a++)D[(c0*ny+b)*nx+a]=c;continue}
  for(let c0=k;c0<Math.min(k+C,nz);c0++)for(let b=j;b<Math.min(j+C,ny);b++)for(let a=i;a<Math.min(i+C,nx);a++){p.set(mn.x+a*h,mn.y+b*h,mn.z+c0*h);D[(c0*ny+b)*nx+a]=f(p)}}
 const id=new Int32Array(nx*ny*nz).fill(-1),P=[],I=[],sx=1,sy=nx,sz=nx*ny;
 for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const o=k*sz+j*sy+i;let m=0,x=0,y=0,z=0,c=0;for(let q=0;q<8;q++)if(D[o+(q&1)+((q>>1)&1)*sy+(q>>2)*sz]<0)m|=1<<q;if(m===0||m===255)continue;
  for(let a=0;a<8;a++)for(let e=0;e<3;e++){const b=a|1<<e;if(b===a)continue;const da=D[o+(a&1)+((a>>1)&1)*sy+(a>>2)*sz],db=D[o+(b&1)+((b>>1)&1)*sy+(b>>2)*sz];if((da<0)===(db<0))continue;const t=da/(da-db);x+=(a&1)+(e===0?t:0);y+=((a>>1)&1)+(e===1?t:0);z+=(a>>2)+(e===2?t:0);c++}
  id[o]=P.length/3;P.push(mn.x+(i+x/c)*h,mn.y+(j+y/c)*h,mn.z+(k+z/c)*h)}
 const quad=(a,b,c,d,fl)=>{if(a<0||b<0||c<0||d<0)return;fl?I.push(a,c,b,a,d,c):I.push(a,b,c,a,c,d)};
 for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const o=k*sz+j*sy+i,a=D[o]<0;if(a!==(D[o+sx]<0))quad(id[o-sy-sz],id[o-sz],id[o],id[o-sy],!a);if(a!==(D[o+sy]<0))quad(id[o-sx-sz],id[o-sx],id[o],id[o-sz],!a);if(a!==(D[o+sz]<0))quad(id[o-sx-sy],id[o-sy],id[o],id[o-sx],!a)}
 const N=new Float32Array(P.length),e=h*.6;for(let i=0;i<P.length;i+=3){const x=P[i],y=P[i+1],z=P[i+2];const g=V(f(p.set(x+e,y,z))-f(p.set(x-e,y,z)),f(p.set(x,y+e,z))-f(p.set(x,y-e,z)),f(p.set(x,y,z+e))-f(p.set(x,y,z-e))).normalize();N[i]=g.x;N[i+1]=g.y;N[i+2]=g.z}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setIndex(I);return g}
// ---- clothing
const fold=(p,cx,cy,cz,r,f)=>{const d=Math.hypot(p.x-cx,p.y-cy,p.z-cz);return d>r?0:(1-d/r)*Math.sin((p.y*1.0+p.x*.35)*f+noise(p.x*14,p.z*14+p.y*6)*3.2)};
function jersey(p){const L=p.x<0?-1:1,ax=Math.abs(p.x);let t=ell(p,0,1.33,.012,.182,.250,.130);t=smin(t,ell(p,0,1.09,.004,.156,.23,.118),.14);t=smin(t,cap(p,V(-.145,1.445,.01),V(.145,1.445,.01),.076,.076),.09);t=smin(t,cap(p,V(0,1.47,.01),V(0,1.555,0),.076,.058),.05);
 const q=V(ax,p.y,p.z);let a=cap(q,BJ[7],BJ[8],.076,.064);a=smin(a,cap(q,BJ[8],V(.545,1.075,-.008),.062,.045),.04);t=smin(t,a,.085);
 t+=.0032*n3(p.x*11,p.y*13,p.z*11)+.0040*fold(q,.40,1.215,.03,.17,125)+.0036*fold(q,.17,1.32,.05,.16,95)+.0045*fold(p,0,.98,0,.24,85);
 t=smax(t,.905-p.y+.012*Math.sin(Math.atan2(p.z,p.x)*3),.012);return smax(t,Math.hypot(p.x,p.z)<.12?p.y-1.57:-1,.01)}
function pants(p){const q=V(Math.abs(p.x),p.y,p.z);let t=ell(p,0,.945,.012,.158,.135,.128);let a=cap(q,V(.092,.90,.01),V(.125,.50,-.03),.098,.076);a=smin(a,cap(q,V(.125,.50,-.035),V(.135,.16,.012),.075,.053),.05);a=smin(a,ell(q,.126,.49,-.055,.066,.085,.056),.03);t=smin(t,a,.05);
 t+=.0035*n3(p.x*12,p.y*11,p.z*12)+.0045*fold(q,.13,.47,.03,.19,105)+.0048*fold(q,.13,.17,.0,.13,125)+.004*fold(q,.07,.86,-.05,.15,95);return smax(t,.115-p.y,.012)}
function shoe(p){const x=p.x,z=p.z,y=p.y;let t=ell(p,.0,.045,-.055,.052,.056,.135);t=smin(t,ell(p,0,.088,.045,.046,.075,.062),.045);t=smax(t,-y+.004,.01);const s=rbox(p,0,.004,-.05,.054+.006*Math.sin(z*18),.017,.150,.016);t=Math.min(smin(t,s,.006),t);t+=.0016*Math.sin(z*150)*sstep(.05,.09,y)*(z<0.02&&z>-.12?1:0);return Math.min(t,cap(p,V(0,.10,.03),V(0,.21,.03),.040,.040))}
function glove(p){ // fist around a grip running along x
 let t=rbox(p,0,.012,.052,.044,.022,.040,.018);for(let i=0;i<4;i++){const x=-.036+i*.024,r=.0118-(i===3||i===0?.001:0);t=smin(t,cap(p,V(x,.031,.022),V(x,.034,-.016),r,r),.007);t=smin(t,cap(p,V(x,.034,-.016),V(x,.004,-.036),r,r),.006);t=smin(t,cap(p,V(x,.004,-.036),V(x,-.026,-.020),r,r*.9),.006)}
 const s=.045;t=smin(t,Math.min(cap(p,V(s,.006,.045),V(s*.95,-.020,.012),.014,.012),cap(p,V(-s,.006,.045),V(-s*.95,-.020,.012),.0,.0)+.004),.008);t=smin(t,cap(p,V(0,.022,.075),V(0,.062,.150),.034,.038),.03);return t+.0009*Math.sin(p.x*260)*(p.z<0?1:0)}
function helmet(p){const ax=Math.abs(p.x),q=V(ax,p.y,p.z);let t=ell(p,0,.042,.012,.126,.137,.160);let c=cap(q,V(.0,-.085,-.178),V(.070,-.083,-.142),.036,.036);c=Math.min(c,cap(q,V(.070,-.083,-.142),V(.112,-.045,-.02),.036,.040));t=smin(t,c,.05);t=smin(t,ell(p,0,-.06,.055,.112,.075,.100),.05);
 const ins=ell(p,0,.012,-.02,.100,.122,.132);t=smax(t,-ins,.008);t=smax(t,-rbox(p,0,.004,-.17,.092,.050,.13,.035),.012);t=smax(t,-ell(p,0,-.18,.0,.085,.085,.095),.01);
 for(const[x,y,z,a,b,d]of[[.035,.165,-.07,.012,.03,.055],[.085,.135,.0,.011,.03,.05],[.045,.15,.10,.012,.035,.045],[.095,.05,.10,.028,.012,.04]])t=smax(t,-ell(q,x,y,z,a,b,d),.008);
 t=smax(t,-rbox(q,.030,-.088,-.215,.017,.011,.03,.006),.005);t=smin(t,cap(p,V(0,.185,-.03),V(0,.13,.15),.012,.010),.03);
 const py=.150+(p.z+.12)*-.36+ax*ax*-1.5;const pk=Math.max(Math.abs(p.y-py)-.0055,ax-.098+(p.z+.29)*-.12,p.z+.085,-p.z-.275+ax*ax*2.6);t=smin(t,pk,.012);return t}
function goggle(p){let t=ell(p,0,.004,-.045,.098,.052,.098);return smax(t,Math.abs(p.y-.004)-.042,.01)}
function face(p){return Math.min(ell(p,0,0,.005,.088,.118,.105),cap(p,V(0,-.10,.02),V(0,-.20,.03),.056,.062))}
// ---- assembly: attributes  aR = (region, roughness, metalness)
const R={JER:0,PAN:1,GLO:2,SHO:3,SKIN:4,HEL:5,GOG:6,PAINT:7,RAW:8,TYRE:9};
function tag(g,reg,ro,me,col,bones,wf){g=g.index?g:g;const n=g.attributes.position.count,a=new Float32Array(n*3),c=new Float32Array(n*3),si=new Uint16Array(n*4),sw=new Float32Array(n*4),bp=new Float32Array(g.attributes.position.array);const C=new THREE.Color(col??0xffffff),p=V();
 for(let i=0;i<n;i++){a.set([reg,ro,me],i*3);c.set([C.r,C.g,C.b],i*3);if(wf){p.fromBufferAttribute(g.attributes.position,i);const w=wf(p);w.sort((x,y)=>y[1]-x[1]);let s=0;for(let k=0;k<4;k++)s+=w[k]?w[k][1]:0;for(let k=0;k<4;k++)if(w[k]){si[i*4+k]=w[k][0];sw[i*4+k]=w[k][1]/s}}else{si[i*4]=bones;sw[i*4]=1}}
 g.setAttribute('aR',new THREE.BufferAttribute(a,3));g.setAttribute('aC',new THREE.BufferAttribute(c,3));g.setAttribute('aB',new THREE.BufferAttribute(bp,3));g.setAttribute('skinIndex',new THREE.BufferAttribute(si,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(sw,4));g.deleteAttribute('uv');if(!g.index){const x=[];for(let i=0;i<n;i++)x.push(i);g.setIndex(x)}return g}
const seg=(p,a,b,r)=>Math.max(cap(p,a,b,0,0),.004)/r;
const W=(...l)=>p=>l.map(([b,a,c,r])=>[b,Math.pow(1/seg(p,a,c,r),5)]);
function body(h){const o=[];
 o.push(tag(nets(jersey,V(-.66,.86,-.22),V(.66,1.62,.22),h),R.JER,.78,0,0xffffff,0,p=>{const s=p.x<0?0:3,ax=Math.abs(p.x);const l=[[B.hips,Math.pow(1/seg(p,V(0,.90,0),V(0,1.12,0),.17),5)],[B.chest,Math.pow(1/seg(p,V(0,1.26,0),V(0,1.46,0),.17),5)]];if(ax>.10)l.push([B.uaL+s,Math.pow(1/seg(p,BJ[4+s],BJ[5+s],.085),5)*sstep(.12,.215,ax)],[B.faL+s,Math.pow(1/seg(p,BJ[5+s],BJ[6+s],.07),5)*sstep(.3,.4,ax)]);if(ax>.23){l[0][1]*=.02;l[1][1]*=sstep(.34,.2,ax)}return l}));
 o.push(tag(nets(pants,V(-.27,.08,-.20),V(.27,1.12,.20),h),R.PAN,.72,0,0xffffff,0,p=>{const s=p.x<0?0:3,ax=Math.abs(p.x);const a=[[B.hips,Math.pow(1/seg(p,V(0,.95,0),V(0,1.1,0),.13),5)],[B.thL+s,Math.pow(1/seg(p,BJ[s?14:10],BJ[s?15:11],.10),5)*sstep(.0,.05,ax)],[B.shL+s,Math.pow(1/seg(p,BJ[s?15:11],BJ[s?16:12],.075),5)*sstep(.72,.5,p.y)]];return a}));
 for(const s of[0,1]){const a=BJ[s?16:12],g=nets(shoe,V(-.09,-.03,-.23),V(.09,.27,.13),h*.62).translate(a.x,a.y-.06,a.z);o.push(tag(g,R.SHO,.55,0,0xffffff,s?B.ftR:B.ftL));
  const f=nets(glove,V(-.08,-.06,-.07),V(.08,.12,.21),h*.5);if(!s){f.scale(-1,1,1);const x=f.index.array;for(let i=0;i<x.length;i+=3){const t=x[i];x[i]=x[i+1];x[i+1]=t}}const q=BJ[s?9:6];o.push(tag(f.translate(q.x,q.y,q.z),R.GLO,.7,0,0xffffff,s?B.hdR:B.hdL))}
 const H=BJ[3];o.push(tag(nets(helmet,V(-.17,-.17,-.32),V(.17,.23,.22),h*.55).scale(.92,.95,.92).translate(H.x,H.y,H.z),R.HEL,.22,.05,0xffffff,B.head),tag(nets(goggle,V(-.13,-.07,-.17),V(.13,.08,.07),h*.7).scale(.92,.95,.85).translate(H.x,H.y,H.z),R.GOG,.06,.85,0xffffff,B.head),tag(nets(face,V(-.12,-.29,-.13),V(.12,.14,.14),h).scale(.90,.95,.90).translate(H.x,H.y,H.z),R.SKIN,.6,0,0xb98060,B.head));
 return o}
// ---- bike, dimensions in metres; wheels r=.37, axles z=-.68/.57
const AF=V(0,.37,-.68),AR=V(0,.37,.57),BBp=V(0,.365,.03),HT=V(0,.985,-.375),HB=V(0,.845,-.442),PV=V(0,.47,.09);export const STA=HT.clone().sub(HB).normalize();
function bike(hi){const o=[],q=new THREE.Quaternion,Y=V(0,1,0),S=hi?20:9;
 const tube=(a,b,r1,r2=r1,n=S)=>{const d=b.clone().sub(a),g=new THREE.CylinderGeometry(r2,r1,d.length(),n,1);g.applyQuaternion(q.setFromUnitVectors(Y,d.normalize())).translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);return g};
 const curve=(pts,r,n=hi?28:10,m=S,flat=1)=>{const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),n,r,m);return g};
 const ax=(c,r,w,n=S*2)=>new THREE.CylinderGeometry(r,r,w,n).rotateZ(Math.PI/2).translate(c.x,c.y,c.z);const T=(g,reg,ro,me,c,b)=>o.push(tag(g,reg,ro,me,c,b));const blk=0x101114,sil=0xc4c9cf,gun=0x3a3d44,gold=0xd29a3a;
 // front triangle: hydroformed curves
 T(curve([HB.clone().add(V(0,.01,.01)),V(0,.70,-.33),V(0,.50,-.16),BBp.clone().add(V(0,.03,-.03))],.037),R.PAINT,.25,.25,0,B.frame);T(curve([HT.clone().add(V(0,-.02,.01)),V(0,.86,-.16),V(0,.76,.06),V(0,.70,.17)],.027),R.PAINT,.25,.25,0,B.frame);T(curve([BBp,V(0,.52,.10),V(0,.68,.16),V(0,.76,.185)],.027),R.PAINT,.25,.25,0,B.frame);T(tube(V(0,.60,.13),V(0,.74,.0),.014),R.PAINT,.25,.25,0,B.frame);T(tube(HB,HT,.031,.029),R.PAINT,.25,.25,0,B.frame);
 T(ax(BBp,.034,.078),R.RAW,.35,.8,gun,B.frame);T(tube(V(0,.74,.18),V(0,.875,.235),.0155),R.RAW,.3,.6,blk,B.frame);
 {const s=new THREE.SphereGeometry(1,hi?28:12,hi?18:8).scale(.062,.026,.135).translate(0,.892,.262);const p=s.attributes.position;for(let i=0;i<p.count;i++){const z=p.getZ(i),t=(z-.262)/.135;p.setX(i,p.getX(i)*(t<0?.42+.4*(1+t):.9+.35*t));p.setY(i,p.getY(i)+.012*t*t)}s.computeVertexNormals();T(s,R.RAW,.55,0,0x17181b,B.frame)}
 // shock with coil spring
 {const a=V(0,.655,-.04),b=V(0,.485,.055);T(tube(a,b,.012),R.RAW,.2,.9,sil,B.frame);const d=b.clone().sub(a),pts=[];for(let i=0;i<=90;i++){const t=i/90,an=t*Math.PI*13,c=a.clone().addScaledVector(d,.14+t*.66);pts.push(c.add(V(Math.cos(an)*.030,Math.sin(an)*.030*.49,Math.sin(an)*.030*.87)))}T(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),hi?200:50,.0052,hi?8:4),R.RAW,.35,.4,0xd8412f,B.frame);T(tube(a,a.clone().addScaledVector(d,.15),.026),R.RAW,.3,.8,blk,B.frame)}
 // rear triangle
 for(const s of[-1,1]){T(curve([V(s*.03,.44,.10),V(s*.058,.40,.26),V(s*.072,.375,.45),V(s*.074,.37,.57)],.0155),R.PAINT,.25,.25,0,B.swing);T(curve([V(s*.03,.66,.17),V(s*.058,.57,.34),V(s*.074,.40,.56)],.0115),R.PAINT,.25,.25,0,B.swing);T(ax(V(s*.075,.37,.57),.020,.016),R.RAW,.3,.8,gun,B.swing)}
 T(ax(V(0,.44,.10),.021,.10),R.RAW,.3,.8,gun,B.swing);T(ax(V(0,.66,.17),.016,.09),R.RAW,.3,.8,gun,B.swing);T(new THREE.BoxGeometry(.018,.05,.05).translate(.07,.415,.50),R.RAW,.35,.6,blk,B.swing);{const dr=V(.074,.27,.60);T(new THREE.BoxGeometry(.014,.10,.035).rotateX(-.3).translate(dr.x,dr.y,dr.z),R.RAW,.35,.6,blk,B.swing);T(ax(V(.066,.235,.60),.022,.008),R.RAW,.4,.5,blk,B.swing)}
 // fork (dual crown), bars, stem
 const st=STA,off=V(0,0,-.055);const cT=HT.clone().addScaledVector(st,.012),cB=HB.clone().addScaledVector(st,-.012);for(const c of[cT,cB])T(new THREE.BoxGeometry(.205,.026,.062,1,1,1).applyQuaternion(q.setFromUnitVectors(Y,st)).translate(c.x,c.y,c.z-.030),R.RAW,.3,.75,blk,B.steer);
 const low=V(0,.47,-.72);for(const s of[-1,1]){const top=cT.clone().add(off).add(V(s*.092,.02,0)),dir=V(s*.092,AF.y,AF.z).sub(top).normalize();const x=t=>top.clone().addScaledVector(dir,t);const l=V(s*.092,AF.y,AF.z).distanceTo(top);T(tube(x(0),x(l*.62),.0195),R.RAW,.12,.95,gold,B.steer);T(tube(x(l*.42),x(l*.985),.0265,.0245),R.RAW,.35,.3,0xe9e4da,B.lower);T(ax(V(s*.092,.37,-.68),.024,.030),R.RAW,.35,.4,0xe9e4da,B.lower)}
 {const a=[];for(let i=0;i<=10;i++){const t=(i/10-.5)*2;a.push(V(t*.092,.725+.028*(1-t*t),-.60-.015*(1-t*t)))}T(curve(a,.014),R.RAW,.35,.3,0xe9e4da,B.lower)}T(ax(AF,.010,.2),R.RAW,.3,.8,gun,B.lower);T(new THREE.BoxGeometry(.03,.07,.045).translate(-.075,.45,-.60),R.RAW,.35,.6,blk,B.lower);
 const bz=-.395,by=1.045;T(new THREE.BoxGeometry(.055,.045,.070).translate(0,1.018,-.395),R.RAW,.3,.7,blk,B.steer);T(curve([V(-.395,by+.028,bz+.045),V(-.24,by+.026,bz+.028),V(-.10,by-.002,bz),V(0,by-.006,bz-.004),V(.10,by-.002,bz),V(.24,by+.026,bz+.028),V(.395,by+.028,bz+.045)],.0128,hi?48:14),R.RAW,.3,.7,blk,B.steer);
 for(const s of[-1,1]){T(tube(V(s*.27,by+.027,bz+.032),V(s*.402,by+.028,bz+.046),.0178),R.RAW,.85,0,0x1b1b1d,B.steer);for(const k of[.268,.402])T(tube(V(s*k,by+.027,bz+.032),V(s*(k+.008),by+.028,bz+.033),.0205),R.RAW,.3,.8,gold,B.steer);T(curve([V(s*.225,by+.012,bz+.01),V(s*.25,by+.0,bz-.035),V(s*.33,by-.004,bz-.045)],.0055),R.RAW,.3,.8,gun,B.steer);T(curve([V(s*.22,by+.01,bz),V(s*.13,by-.03,bz-.09),V(s*.05,.86,-.52),V(s*.08,.62,-.60)],.0032,hi?24:8,hi?6:4),R.RAW,.5,.1,blk,B.steer)}
 {const pl=new THREE.BoxGeometry(.17,.19,.006,6,6,1),p=pl.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,p.getZ(i)+p.getX(i)**2*3);pl.computeVertexNormals();T(pl.rotateX(-.42).translate(0,.965,-.485),R.PAINT,.4,0,0,B.steer)}
 // wheels
 for(const[c,b]of[[AF,B.wf],[AR,B.wr]]){const tr=new THREE.TorusGeometry(.341,.0295,hi?18:8,hi?88:36).rotateY(Math.PI/2);T(tr.translate(c.x,c.y,c.z),R.TYRE,.88,0,0x161514,b);
  const kn=[];const N=hi?66:0;for(let i=0;i<N;i++){const a=i/N*6.2832;for(const[x,r,wd,ln]of(i&1)?[[-.009,.3705,.013,.017],[.009,.3705,.013,.017]]:[[-.0235,.3595,.010,.020],[.0235,.3595,.010,.020],[0,.371,.016,.011]]){const k=new THREE.BoxGeometry(wd,.010,ln).toNonIndexed();k.deleteAttribute('uv');if(Math.abs(x)>.02)k.rotateZ(-Math.sign(x)*.75);k.translate(x,r,0).rotateX(a).translate(c.x,c.y,c.z);kn.push(k)}}if(kn.length)T(mergeGeometries(kn),R.TYRE,.9,0,0x1b1a18,b);
  const rp=[[.302,-.0165],[.318,-.0165],[.322,-.012],[.314,0],[.322,.012],[.318,.0165],[.302,.0165],[.297,.0],[.302,-.0165]].map(([r,x])=>new THREE.Vector2(r,x));T(new THREE.LatheGeometry(rp,hi?80:32).rotateZ(Math.PI/2).translate(c.x,c.y,c.z),R.RAW,.25,.75,0x1d1f24,b);
  T(ax(c,.017,.10),R.RAW,.3,.8,gold,b);for(const s of[-1,1])T(ax(V(s*.032,c.y,c.z),.027,.006),R.RAW,.3,.8,gold,b);const sp=[];const NS=hi?32:16;for(let i=0;i<NS;i++){const a=i/NS*6.2832,b2=a+(i%4<2?.42:-.42),s=i&1?1:-1;sp.push(tube(V(s*.031,c.y+Math.cos(b2)*.025,c.z+Math.sin(b2)*.025),V(0,c.y+Math.cos(a)*.302,c.z+Math.sin(a)*.302),.0011,.0011,hi?5:3))}T(mergeGeometries(sp),R.RAW,.3,.9,sil,b);
  const dx=-.052;const di=new THREE.RingGeometry(.070,.100,hi?48:20,1).rotateY(Math.PI/2),d2=di.clone();T(new THREE.TorusGeometry(.085,.0145,3,hi?48:20).scale(1,1,.10).rotateY(Math.PI/2).translate(dx,c.y,c.z),R.RAW,.22,.95,sil,b);for(let i=0;i<5;i++){const a=i*1.2566;T(tube(V(dx,c.y+Math.cos(a)*.02,c.z+Math.sin(a)*.02),V(dx,c.y+Math.cos(a+.4)*.074,c.z+Math.sin(a+.4)*.074),.0035),R.RAW,.3,.9,gun,b)}
  if(b===B.wr)for(let i=0;i<7;i++){const r=.024+i*.0062;T(ax(V(.040+(6-i)*.0042,c.y,c.z),r,.0022),R.RAW,.3,.9,sil,b)}}
 // cranks, ring, pedals
 T(new THREE.CylinderGeometry(.073,.073,.005,hi?56:20).rotateZ(Math.PI/2).translate(.052,BBp.y,BBp.z),R.RAW,.3,.8,gun,B.crank);T(new THREE.TorusGeometry(.073,.005,4,hi?34:16).scale(1,1,.6).rotateY(Math.PI/2).translate(.052,BBp.y,BBp.z),R.RAW,.3,.85,blk,B.crank);
 for(const s of[-1,1]){const y=s>0?-1:1;T(tube(V(s*.068,BBp.y,BBp.z),V(s*.082,BBp.y+y*.17,BBp.z),.017,.012),R.RAW,.25,.75,blk,B.crank);const pc=V(s*.137,BBp.y+y*.17,BBp.z);T(new THREE.BoxGeometry(.098,.013,.100).translate(pc.x,pc.y,pc.z),R.RAW,.35,.7,s?0x9a2b22:0,s>0?B.pdR:B.pdL);const pins=[];if(hi)for(const x of[-.04,0,.04])for(const z of[-.042,.042])for(const q2 of[-1,1])pins.push(new THREE.CylinderGeometry(.0025,.0025,.006,6).translate(pc.x+x,pc.y+q2*.0095,pc.z+z));if(pins.length)T(mergeGeometries(pins),R.RAW,.3,.9,sil,s>0?B.pdR:B.pdL)}
 // chain runs
 for(const y of[1,-1])T(tube(V(.054,BBp.y+y*.071,BBp.z),V(y>0?.052:.066,y>0?AR.y+.036:.215,y>0?AR.z:.60),.0042,.0042,5),R.RAW,.4,.8,gun,B.swing);
 return o}
export const GEO={};export {body,bike,crowdGeo};
// meshes are pre-sculpted and simplified by tools/bake.mjs
// Opaque stochastic coverage needs fragments between the spokes. Append two-sided
// strips once per LOD. Inner vertices expand only in the colour pass (no disc shadows).
function wheelStrips(g,lo){
 const A=g.attributes,n=A.position.count,N=lo?32:64,I=g.index.array,idx=new Uint32Array(I.length+48*N);idx.set(I);
 for(const k in A){const a=A[k],v=new a.array.constructor(a.array.length+16*N*a.itemSize);v.set(a.array);g.setAttribute(k,new THREE.BufferAttribute(v,a.itemSize,a.normalized))}
 let v=n,t=I.length;
 for(const b of[B.wf,B.wr])for(const disc of[0,1])for(const side of[-1,1]){
  const c=b===B.wf?AF:AR,r=disc?.074:.302,start=v;
  for(let i=0;i<N;i++){const a=i*2*Math.PI/N,u=start+2*((i+1)%N);
   for(let h=0;h<2;h++,v++){A.position.setXYZ(v,disc?-.052:0,c.y+r*Math.cos(a),c.z+r*Math.sin(a));A.normal.setXYZ(v,side,0,0);A.skinIndex.setX(v,b);A.skinWeight.setX(v,1);A.aR.setXYZW(v,10+disc,76,229,h);A.aC.setXYZ(v,...(disc?[52/255,56/255,63/255]:[189/255,195/255,202/255]))}
   idx.set(side>0?[v-2,v-1,u,v-1,u+1,u]:[v-2,u,v-1,v-1,u,u+1],t);t+=6}}
 g.setIndex(new THREE.BufferAttribute(idx,1))}
export async function loadGeo(){const [j,b]=await Promise.all([fetch(url('rider.json')).then(r=>r.json()),fetch(url('rider.bin')).then(gunzip).then(unshuffle)]);for(const k in j){const o=j[k],g=new THREE.BufferGeometry,A=(n,C,s,norm)=>{if(o[n])g.setAttribute(n,new THREE.BufferAttribute(new C(b,o[n][0],o[n][1]),s,norm))};A('position',Float32Array,3);A('normal',Int8Array,4,true);A('aR',Uint8Array,4);A('aC',Uint8Array,4,true);A('skinIndex',Uint8Array,4);A('skinWeight',Uint8Array,4,true);g.setIndex(new THREE.BufferAttribute(new Uint32Array(b,o.index[0],o.index[1]),1));g.boundingSphere=new THREE.Sphere(V(0,1,0),2.2);if(g.attributes.skinIndex&&['hi','mid','lo'].includes(k))wheelStrips(g,k==='lo');GEO[k]=g}return GEO}
let numTex;const LOOKS=[ // jersey a, jersey b, pants, helmet, frame, accent
 ['#c4101c','#8d0a14','#1b2a49','#f3efe6','#c4101c','#ffffff'],['#f2a516','#5a2a86','#241a38','#f2a516','#5a2a86','#ffffff'],['#1d7fd1','#0d2f57','#20262e','#1d7fd1','#eef3f7','#ffd24a'],['#e9e6de','#15171b','#5b5a45','#d8322b','#15171b','#d8322b'],['#2f9e62','#0f3b2a','#26231f','#e8f2e4','#2f9e62','#f4e04d'],['#f06a1d','#1c1c20','#1c1c20','#f06a1d','#f06a1d','#ffffff'],['#19b5b0','#103f4c','#2b2f36','#ffffff','#19b5b0','#ff5c72'],['#d94f8a','#3b1430','#262030','#d94f8a','#f5e9ef','#ffe08a'],['#8a8f98','#23262b','#3a2c22','#23262b','#caa14a','#caa14a'],['#ffe14d','#0f2f6b','#0f2f6b','#ffe14d','#0f2f6b','#ffffff']];
export const LOOK=LOOKS;
function material(i,env,mask){if(!numTex){const c=document.createElement('canvas');c.width=1280;c.height=128;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,1280,128);g.fillStyle='#fff';g.font='italic 900 104px Arial Black,Arial';g.textAlign='center';g.textBaseline='middle';[47,12,8,23,91,5,64,31,77,19].forEach((n,k)=>g.fillText(n,k*128+62,68,116));numTex=new THREE.CanvasTexture(c);numTex.anisotropy=8}
 const l0=LOOKS[i%10],l1=LOOKS[(i+3)%10],l=(i<10?l0:[l1[1],l0[0],l1[2],l0[3],l1[4],l0[5]]).map(c=>new THREE.Color(c));const m=new THREE.MeshStandardMaterial({envMap:env,envMapIntensity:.75,roughness:1,metalness:1});
 return patch(m,{mask,uniforms:{cA:{value:l[0]},cB:{value:l[1]},cP:{value:l[2]},cH:{value:l[3]},cF:{value:l[4]},cX:{value:l[5]},uNum:{value:numTex},uNi:{value:i%10},uWheel:m.userData.wheel={value:new THREE.Vector4},uMud:m.userData.mud={value:0},uGhost:m.userData.ghost={value:0},uNear:m.userData.near={value:0},uFP:m.userData.fp={value:0}},
  vpars:'attribute vec4 aR,aC;varying vec3 vR,vC,vB,vBn;varying vec3 vWheel;uniform vec4 uWheel;',vert:`vR=vec3(aR.x,aR.yz/255.);vC=aC.rgb*aC.rgb;vBn=normal;vWheel=vec3(0.);
  if(skinIndex.x==19.||skinIndex.x==20.){
   vec2 center=vec2(.37,skinIndex.x==19.?-.68:.57);
   // low, close tread: the baked knobs stand too proud and make the outline jagged
   if(aR.x==9.&&aR.y>226.){vec2 k=position.yz-center;float r=length(k);if(r>.3705)transformed.yz=center+k*(mix(r,.3705,.7)/r);}
   if(aR.x>=10.){
    if(uWheel.x<.001)transformed.yz=center;
    else if(aR.w<.5)transformed.yz=center+normalize(position.yz-center)*(aR.x==10.?.025:.020);
   }
   vWheel=vec3(transformed.yz-center,1.);
  }vB=transformed;`,
  pars:`varying vec3 vWheel;uniform vec4 uWheel;varying vec3 vR,vC,vB,vBn;uniform vec3 cA,cB,cP,cH,cF,cX;uniform sampler2D uNum;uniform float uNi,uMud,uGhost,uNear,uFP;float gRo,gMe,gRim;
  float n31(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(0.,57.,113.,170.)+dot(i,vec3(1.,57.,113.)))*43758.5);vec4 k=fract(sin(vec4(1.,58.,114.,171.)+dot(i,vec3(1.,57.,113.)))*43758.5);vec4 m=mix(h,k,f.x);vec2 q=mix(m.xz,m.yw,f.y);return mix(q.x,q.y,f.z);}
  float aa(float e){return clamp(e/max(fwidth(e),1e-5)+.5,0.,1.);}`,
  color:`if(uGhost>.0&&fract(gl_FragCoord.x*.5+gl_FragCoord.y*.5+floor(uTime*14.)*.5)<.25&&fract(uTime*7.)<uGhost)discard;if(uNear>0.){float nd=length(vW-cameraPosition);if(fract(dot(floor(gl_FragCoord.xy),vec2(.5,.25)))+.12>(nd-1.1)/1.7)discard;}if(uFP>.5&&(vR.x>3.5&&vR.x<6.5||vR.x<.5&&abs(vB.x)<.25))discard;gRo=vR.y;gMe=vR.z;gRim=0.;float rg=floor(vR.x+.5);vec3 q=vB;float ax=abs(q.x);vec3 c=vC;
  if(rg<.5){float sl=aa(ax-.235+(q.y-1.32)*.25);c=mix(cA,cB,sl);float ch=aa(.018-abs(fract((q.y-1.02+ax*.55)*3.2)-.5)*.31)*aa(1.16-q.y)*step(ax,.3);c=mix(c,cB,ch*.9);c=mix(c,cX,aa(.007-abs(ax-.235+(q.y-1.32)*.25))*.95);
   if(vBn.z>.12&&ax<.105&&q.y>1.18&&q.y<1.385){vec2 u=vec2((q.x+.105)/.21,(q.y-1.18)/.205);c=mix(c,cX,texture2D(uNum,vec2((uNi+u.x)*.1,u.y)).r);}
   if(vBn.z<-.1&&ax<.10&&abs(q.y-1.33)<.028)c=mix(c,cX,aa(.024-abs(q.y-1.33)));c=mix(c,cX*.8,aa(q.y-1.55));gRim=.5;${OPT.clean?'':'gRo+=n31(q*300.)*.12-.05;'}}
  else if(rg<1.5){c=cP*(.86+.28*n31(q*vec3(420.,60.,420.)));float kn=aa(.075-length(vec2(ax-.127,(q.y-.49)*.62)))*step(vBn.z,0.);c=mix(c,cP*.45,kn);c=mix(c,cA,aa(.013-abs(q.z-.01))*step(.1,ax)*aa(q.y-.2));c=mix(c,vec3(.02),aa(.150-q.y));gRim=.35;}
  else if(rg<2.5){c=mix(cB*.7,cA,aa(q.y-1.05));gRim=.3;}
  else if(rg<3.5){float y=q.y;c=mix(vec3(.80,.78,.74),cA,aa(y-.075)*.0);c=mix(c,vec3(.93,.91,.87),aa(.022-y));c=mix(c,vec3(.03),aa(.006-y));c=mix(c,vec3(.05),aa(y-.150));c=mix(c,cA,aa(.012-abs(y-.052+q.z*.25))*step(q.z,.05));}
  else if(rg<4.5){float hy=q.y-1.72;c=mix(vC,mix(vec3(.022),cX*.35,aa(.006-abs(q.y-1.60))),aa(-hy));gRim=.2*step(hy,0.);}
  else if(rg<5.5){vec3 h=q-vec3(0.,1.735,-.02);float s1=aa(.021-abs(ax-.045-h.z*.10));float s2=aa(.018-abs(h.y+.015-h.z*.42));c=mix(cH,cA,s1*step(.03,h.y));c=mix(c,cB,s2);c=mix(c,vec3(.02),aa(.0032-abs(h.y+.052))*step(-.08,h.z));if(h.z<-.09&&h.y>.10)c=mix(c,cB,aa(.0-h.z-.215));gRo=.16;}
  else if(rg<6.5){vec3 h=q-vec3(0.,1.735,-.02);float ln=step(h.z,-.085)*aa(.082-ax)*aa(.050-abs(h.y-.008));c=mix(vec3(.02),mix(vec3(.40,.10,.03),vec3(.10,.07,.16),smoothstep(-.03,.05,h.y)),ln);gMe=ln*.9;gRo=mix(.6,.07,ln);}
  else if(rg<7.5){c=cF;float w=aa(.035-abs(fract(q.z*2.6+q.y*1.1)-.5)*.6);c=mix(c,cX,w*.85);}
  if(vWheel.z>.5){
   float r=length(vWheel.xy),blur=uWheel.x;
   bool knob=rg==9.&&gRo>.89;
   if(rg==9.)blur=uWheel.w;
   bool bar=rg==8.&&gMe>.87&&gMe<.92&&q.x<.037;
   float d=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
   if((bar||knob)&&d<blur)discard;
   // Circumferential duty cycle = count * projected width / circumference.
   float a=atan(vWheel.y,vWheel.x+1e-8)+uWheel.y;
   float streak=cos(3.*a+5.*r);
   if(rg>=10.){
    float fill=(rg==10.?uWheel.z*.0022:5.*.007)/(6.2831853*max(r,.019));
    float grain=fract(52.9829189*fract(dot(floor(gl_FragCoord.yx),vec2(.06711056,.00583715)))+rg*.37);
    if(d>=blur||grain>fill*(1.+.18*streak))discard;
   }
   if(rg==9.&&!knob){
    float duty=mix(.014,.020,smoothstep(.016,.022,ax))*33./(6.2831853*r);
    c=mix(c,vec3(.0104,.0096,.0085),blur*duty*smoothstep(.348,.363,r));
   }
   c*=1.+streak*mix(.045,.10,blur);
   // Average rotating speckle rather than letting it alias on solid rings.
   q=mix(q,vec3(q.x,.37+r,0.),blur);
  }
  if(rg>.5&&rg!=5.&&rg!=6.||rg<.5){float md=smoothstep(1.15,.1,q.y)*uMud*smoothstep(.42,.72,n31(q*26.)*.6+n31(q*90.)*.4);c=mix(c,vec3(.115,.075,.045),md*.92);gRo=mix(gRo,.92,md);gMe*=1.-md;}
  diffuseColor.rgb=c;`,
  normal:`roughnessFactor=clamp(gRo,.05,1.);metalnessFactor=clamp(gMe,0.,1.);${OPT.clean?'':'{float rg=floor(vR.x+.5);if(rg<2.5){float e=.0035;float a=n31(vB*130.),b=n31(vB*130.+vec3(.5,0.,0.)),d=n31(vB*130.+vec3(0.,.5,0.));float f1=n31(vB*34.);vec3 bump=vec3(b-a,d-a,(b+d)*.5-a)*.30+vec3(n31(vB*34.+vec3(.4,0.,0.))-f1,n31(vB*34.+vec3(0.,.4,0.))-f1,0.)*.30;float fd=smoothstep(14.,3.,length(vW-cameraPosition));normal=normalize(normal+(viewMatrix*vec4(bump,0.)).xyz*fd);}}'}`,
  out:`{vec3 vd=normalize(cameraPosition-vW);vec3 wn=inverseTransformDirection(normal,viewMatrix);float r=pow(1.-max(dot(wn,vd),0.),3.);float b=pow(max(dot(-vd,uSunDir),0.),2.);outgoingLight+=(diffuseColor.rgb*.7+.06)*vec3(1.,.72,.42)*r*(b*2.4+.15)*bSun*(1.+gRim);}`})}
// ---- pose + skeleton
const M=()=>new THREE.Matrix4,x1=V(),y1=V(),z1=V(),t1=V(),t2=V(),t3=V(),qa=new THREE.Quaternion,qb=new THREE.Quaternion,ea=new THREE.Euler;
function frameM(m,a,b,pole){y1.subVectors(b,a).normalize();x1.crossVectors(y1,pole);if(x1.lengthSq()<1e-6)x1.set(1,0,0);x1.normalize();z1.crossVectors(x1,y1);return m.makeBasis(x1,y1,z1).setPosition(a)}
// Shared temporaries only live during a synchronous pose solve.
const mats=Array.from({length:48},M),vecs=Array.from({length:40},()=>V());
let mi=0,vi=0;
const mat=()=>mats[mi++],vec=(x=0,y=0,z=0)=>vecs[vi++].set(x,y,z);
function ik(a,t,l1,l2,pole,out,end){t1.subVectors(t,a);let d=t1.length();const mx=(l1+l2)*.998,soft=.045;if(d>mx-soft)d=mx-soft*Math.exp((mx-soft-d)/soft);d=Math.max(d,Math.abs(l1-l2)+.02);t1.normalize();end.copy(a).addScaledVector(t1,d);const c=(l1*l1+d*d-l2*l2)/(2*l1*d),h=l1*Math.sqrt(Math.max(0,1-c*c));t2.copy(pole).addScaledVector(t1,-pole.dot(t1)).normalize();out.copy(a).addScaledVector(t1,l1*c).addScaledVector(t2,h)}
const BIND=[...Array(NB)].map(M);
function bones(j,out,pol){ // joints -> rigid bone frames
 const back=pol.back;frameM(out[B.hips],j[J.pel],j[J.mid],pol.hz||back);frameM(out[B.chest],j[J.mid],j[J.neck],pol.cz||back);
 for(const[s,o]of[['L',0],['R',3]]){frameM(out[B.uaL+o],j[J['sh'+s]],j[J['el'+s]],pol['a'+s]);frameM(out[B.faL+o],j[J['el'+s]],j[J['ha'+s]],pol['a'+s]);frameM(out[B.thL+o],j[J['hp'+s]],j[J['kn'+s]],pol['k'+s]);frameM(out[B.shL+o],j[J['kn'+s]],j[J['an'+s]],pol['k'+s])}}
{bones(BJ,BIND,{back:V(0,0,1),aL:V(0,0,1),aR:V(0,0,1),kL:V(0,0,-1),kR:V(0,0,-1)});BIND[B.head].setPosition(BJ[3]);BIND[B.hdL].setPosition(BJ[6]);BIND[B.hdR].setPosition(BJ[9]);BIND[B.ftL].setPosition(BJ[12]);BIND[B.ftR].setPosition(BJ[16])}
const INV=BIND.map(m=>m.clone().invert());const PAIRS=[[0,1],[1,2],[2,3],[2,4],[2,7],[4,7],[4,5],[5,6],[7,8],[8,9],[0,10],[0,14],[10,14],[10,11],[11,12],[14,15],[15,16],[1,4],[1,7],[4,10],[7,14],[4,14],[7,10],[3,4],[3,7],[1,3]].map(([a,b])=>[a,b,BJ[a].distanceTo(BJ[b])]);const MIND=[[10,12,.45],[14,16,.45],[4,6,.28],[7,9,.28],[11,15,.16],[0,3,.62]];
export class RiderView{constructor(scene,i,env,isMe){this.me=isMe;const bs=[...Array(NB)].map(()=>{const b=new THREE.Bone;b.matrixAutoUpdate=false;b.matrixWorldAutoUpdate=false;return b});this.bones=bs;this.sk=new THREE.Skeleton(bs,INV);this.mat=material(i,env,0);const mk=g=>{const m=new THREE.SkinnedMesh(g,this.mat);m.bindMode=THREE.DetachedBindMode;m.bind(this.sk,new THREE.Matrix4);m.frustumCulled=false;m.castShadow=m.receiveShadow=true;scene.add(m);return m};this.hi=mk(GEO.hi);this.mid=mk(GEO.mid);this.mid.visible=false;this.lo=mk(GEO.lo);this.hi.visible=false;
  this.j=[...Array(NJ)].map(()=>V());this.root=M();this.bk=M();this.pol={back:V(),hz:V(),cz:V(),aL:V(),aR:V(),kL:V(),kR:V()};this.sit=0;this.tr={superman:0,cancan:0,tabletop:0,nohander:0};this.atk=0;this.atkS=1;this.atkK=0;this.hx=0;this.t=Math.random()*9;this.rag=null;this.cheer=0;this.lm=M();this.rq=new THREE.Quaternion;this.look=0;this.mud=0;this.drive=this.sway=this.phase=0;this.ped=[[0,0,0],[0,0,0]];this._b=Array.from({length:NB},M)}
 attack(side,kick){this.atk=1;this.atkS=side;this.atkK=kick?1:0}
 startRag(b){this.rag=new Ragdoll(this.j.map(v=>v.clone().add(this.pos)),b,this.rq,BJ)}
 // Rests both tyres on the surface as drawn. The frame follows the ground smoothly, fork and shock take up the rest,
 // so neither wheel ever cuts into the track or hovers over it. In the air it only stops a wheel going through the ground.
 settle(b,dt,D){const g=this.gr||(this.gr={y:0,p:0,f:0,r:0});if(this.rag||b.flip||b.crash>0||D>90){g.y=g.p=g.f=g.r=0;return g}
  const P=this.pos,fx=-Math.sin(b.yaw),fz=-Math.cos(b.yaw),cl=Math.cos(b.lean),sF=b.sF||0,sR=b.sR||0,oF=(sF+sR)*.32-STA.y*sF*.75,oR=(sF+sR)*.32-.47*Math.sin(clamp(sR*1.5,-.3,.1));
  const top=a=>{let m=-1e9;for(let i=-3;i<=3;i++){const s=i*.1,h=drawnY(P.x+fx*(a+s),P.z+fz*(a+s))+(Math.sqrt(.341*.341-s*s)*cl+.0312);if(h>m)m=h}return m};
  const err=(y,p,k)=>{const c=Math.cos(p),s=Math.sin(p);return k?top(-.57*c-.37*s)-(y+.37*c*cl-.57*s+oR):top(.68*c-.37*s)-(y+.37*c*cl+.68*s+oF)};
  if(b.grounded){let y=b.y+g.y,p=b.pitch+g.p;for(let k=0;k<3;k++){const f=err(y,p,0),r=err(y,p,1);y+=(f*.57+r*.68)/1.25;p+=(f-r)/1.25}
   const ty=clamp(y-b.y,-.5,.5),tp=clamp(p-b.pitch,-.6,.6),far=Math.abs(ty-g.y)>.3;g.y=far?ty:damp(g.y,ty,26,dt);g.p=far?tp:damp(g.p,tp,26,dt)}
  else{g.y=damp(g.y,0,7,dt);g.p=damp(g.p,0,7,dt)}
  let f=err(b.y+g.y,b.pitch+g.p,0),r=err(b.y+g.y,b.pitch+g.p,1);if(!b.grounded){f=Math.max(0,f);r=Math.max(0,r)}
  const over=Math.max(0,f-.13,r-.13);g.y+=over;g.f=clamp(f-over,-.10,.13);g.r=clamp(r-over,-.10,.13);P.y+=g.y;return g}
 update(b,dt,cam,ghost=0){mi=vi=0;this.t+=dt;const P=this.pos=(this.pos||V()).set(b.x,b.y,b.z);const D=cam.position.distanceTo(P);if(!this.me&&(D>330||(D>16&&(cam._f||(cam._f=V())).dot(t1.subVectors(P,cam.position))<-6))){this.hi.visible=this.mid.visible=this.lo.visible=false;if(b.crash<=0)this.rag=null;return}const hi=this.me||D<(this.hiDist||14);const fine=hi&&(!this.lite||(this.me&&(D<3.1||this.close)));this.hi.visible=fine;this.mid.visible=hi&&!fine;this.lo.visible=!hi&&D<420;this.mat.userData.ghost.value=ghost;this.mat.userData.near.value=this.me&&!this.rag?0:1;this.mud=Math.min(1,this.mud+dt*(b.surface==='water'?-.25:b.v*.0009));this.mat.userData.mud.value=Math.max(0,this.mud);
  if(b.crash>0&&!this.rag&&this.j[0].y!==0)this.startRag(b);if(b.crash<=0)this.rag=null;const j=this.j,O=this.lm,pol=this.pol,bw=this.bones;
  const sprint=b.pedalling&&b.cad>10.2,wantSit=b.pedalling&&!sprint&&b.grounded?1:0;this.sit=damp(this.sit,wantSit,5,dt);for(const k in this.tr)this.tr[k]=damp(this.tr[k],b.trick===k?b.tw:0,14,dt);const T=this.tr;this.atk=Math.max(0,this.atk-dt*2.6);
  // bike frame of reference
  const delta=b.wheel-this.lastWheel,step=delta>=0&&delta<6.284?delta:Math.abs(b.v)*dt/.37,ns=hi?32:16;this.lastWheel=b.wheel;
  // Phase in bind coordinates cancels the real bone spin and adds a forward-only cue.
  this.phase=(this.phase+Math.min(step,.35))%(2*Math.PI);
  this.mat.userData.wheel.value.set(sstep(.32,1,step*ns/Math.PI),this.phase-b.wheel%(2*Math.PI),ns,sstep(.32,1,step*66/Math.PI));
  this.drive=damp(this.drive,b.pedalling?1:0,12,dt);this.sway=damp(this.sway,b.pedalling?(sprint?.13:.028):0,9,dt);
  const prev=this.ca??b.crank,err=b.crank-prev,limit=dt*Math.max(6,Math.abs(b.cad)*1.25);
  const ca=this.ca=prev+clamp(Math.atan2(Math.sin(err),Math.cos(err)),-limit,limit),sway=Math.sin(ca)*this.sway;
  const lift=((b.sF||0)+(b.sR||0))*.32;
  const gr=this.settle(b,dt,D);
  ea.set(b.pitch+gr.p,b.yaw,0,'YXZ');qa.setFromEuler(ea);qb.setFromAxisAngle(t1.set(0,0,1),-b.lean*-1);qa.multiply(qb);if(b.flip){qb.setFromAxisAngle(t1.set(1,0,0),b.flip);qa.multiply(qb)}
  const co=t2.set(0,b.flip?.95:0,0);this.rq.copy(qa);this.root.makeRotationFromQuaternion(qa);t3.copy(co).applyQuaternion(qa);this.root.setPosition(co.x-t3.x,co.y-t3.y,co.z-t3.z);
  // extra bike-only motion (sway, tabletop)
  const tt=T.tabletop;ea.set(tt*.25,tt*.55,sway+tt*1.18,'YXZ');this.bk.makeRotationFromEuler(ea);const pv=t1.set(0,.62*tt,0),pr=vec().copy(pv).applyMatrix4(this.bk);this.bk.setPosition(pv.x-pr.x+tt*.10,pv.y-pr.y+tt*.22,pv.z-pr.z);
  
  const st=clamp(-b.steer*.42*Math.max(.18,1-b.v/22)-b.skid*b.steer*-.25,-.6,.6)*(b.grounded?1:.5);const Rs=mat().makeTranslation(HB.x,HB.y,HB.z).multiply(mat().makeRotationAxis(STA,st)).multiply(mat().makeTranslation(-HB.x,-HB.y,-HB.z));
  const bikeM=mat().multiplyMatrices(this.root,this.bk),steerM=mat().multiplyMatrices(bikeM,Rs);
  if(this.rag){const r=this.rag;r.step(dt);{const p=r.p[0];b.x=p.x;b.z=p.z;b.y=hAt(p.x,p.z);b.vx=r.vel.x;b.vz=r.vel.z}for(let i=0;i<NJ;i++)j[i].copy(r.p[i]).sub(P);bikeM.makeRotationFromQuaternion(r.bq);t1.set(0,-.55,0).applyQuaternion(r.bq);bikeM.setPosition(r.bp.x-P.x+t1.x,r.bp.y-P.y+t1.y,r.bp.z-P.z+t1.z);steerM.copy(bikeM).multiply(Rs.makeTranslation(HB.x,HB.y,HB.z).multiply(mat().makeRotationAxis(STA,.7)).multiply(mat().makeTranslation(-HB.x,-HB.y,-HB.z)));
   const right=t3.subVectors(j[J.hpR],j[J.hpL]).normalize(),up=vec().subVectors(j[J.neck],j[J.pel]).normalize(),bk=vec().crossVectors(right,up).normalize();const sr=vec().subVectors(j[J.shR],j[J.shL]).normalize(),cb=vec().crossVectors(sr,up).normalize();pol.hz.copy(bk);pol.cz.copy(cb);pol.back.copy(bk);
   const po=(a,m,c,df)=>{const l=vec().subVectors(j[c],j[a]).normalize(),v=vec().subVectors(j[m],j[a]);v.addScaledVector(l,-v.dot(l));return v.addScaledVector(df,.05)};pol.aL.copy(po(4,5,6,cb));pol.aR.copy(po(7,8,9,cb));const f=vec().copy(bk).negate();pol.kL.copy(po(10,11,12,f));pol.kR.copy(po(14,15,16,f));bones(j,this._b,pol);const o=this._b;
   const hq=mat().makeBasis(sr,up,cb);o[B.head].copy(hq).setPosition(j[3]);for(const[k,a,m]of[[B.hdL,6,5],[B.hdR,9,8]]){frameM(o[k],j[m],j[a],cb);o[k].multiply(mat().makeRotationX(Math.PI/2+.4)).setPosition(j[a])}for(const[k,a,t]of[[B.ftL,12,13],[B.ftR,16,17]]){z1.subVectors(j[a],j[t]).normalize();x1.crossVectors(t1.subVectors(j[a-1],j[a]),z1).normalize();y1.crossVectors(z1,x1);o[k].makeBasis(x1,y1,z1).setPosition(j[a])}
  }else{const sq=b.body||0,sit=this.sit,tk=b.tuck,sup=T.superman,nh=T.nohander,cc=T.cancan;const A=this.atk>0?Math.sin(Math.min(1,(1-this.atk)*1.5)*Math.PI)*(1-Math.max(0,.33-this.atk)):0;
   // hips and spine in rider space
   const air=b.grounded?0:sstep(0,.35,b.air);let px=-b.lean*.05-sway*.35-cc*.10,py=lerp(1.15,1.045,sit)-tk*.035+sq*.95-air*.03,pz=lerp(.27,.27,sit)+tk*.07+air*.05+Math.max(0,b.pitch*-1)*.16;py+=sup*.24+nh*.05+tt*.02;pz+=sup*.50-nh*.05;px+=tt*-.02;
   const pel=j[0].set(px,py,pz);const tilt=lerp(.74,.70,sit)+tk*.34-Math.min(0,sq)*.7+sup*.52-nh*.78-tt*.1+(b.skid*.1);const br=Math.sin(this.breath=(this.breath||0)+dt*(2+1.2*this.drive))*.008;const cx=px*.35+b.lean*.05+(this.atkS*A*-.05);
   const nk=j[2].set(cx-px*.1,py+Math.cos(tilt)*.565+br,pz-Math.sin(tilt)*.565);j[1].copy(pel).lerp(nk,.44);j[1].y+=.028;j[1].z+=.022;
   const tw=(-b.steer*.12+A*this.atkS*-.45+cc*.25);const rx=Math.cos(tw),rz=Math.sin(tw);const drop=b.lean*.12;j[4].set(nk.x-.185*rx,nk.y-.055-drop*.4,nk.z+.045-.185*rz);j[7].set(nk.x+.185*rx,nk.y-.055+drop*.4,nk.z+.045+.185*rz);
   const hy=clamp(-b.steer*.35+this.look,-1,1);this.hy=damp(this.hy||0,hy,6,dt);j[3].set(nk.x+Math.sin(this.hy)*-.04,nk.y+.180-tk*.05-sup*.03,nk.z-.095-sup*.05);
   const hr=.10;j[10].set(px-.095,py-.035,pz-.005);j[14].set(px+.095,py-.035,pz-.005);
   // everything above is relative to the root; contact points come from the bike itself
   for(const i of[0,1,2,3,4,7,10,14])j[i].applyMatrix4(this.root);
   const wp=(m,x,y,z)=>vec(x,y,z).applyMatrix4(m);const rot=v=>v.applyQuaternion(this.rq);
   const gL=wp(steerM,-.342,1.073,-.358),gR=wp(steerM,.342,1.073,-.358);
   const ank=s=>lerp(-.10,.16*s*Math.cos(ca),this.drive);
   const ankle=s=>{const p=this.ped[s>0?1:0],an=ank(s);
    p[0]=s*.137;p[1]=BBp.y+lift-s*.17*Math.sin(ca);p[2]=BBp.z-s*.17*Math.cos(ca);
    return wp(bikeM,p[0],p[1]+.080*Math.cos(an)-.055*Math.sin(an),p[2]+.055*Math.cos(an)+.080*Math.sin(an))};
   const aL=ankle(-1),aR=ankle(1);
   if(sup){const w=Math.sin(this.t*1.4)*.03;aL.lerp(wp(this.root,-.36,1.42+w,1.38),sup);aR.lerp(wp(this.root,.36,1.46-w,1.38),sup)}if(cc){aR.lerp(wp(this.root,-.62,1.02,-.30),cc);const up=Math.sin(Math.min(1,cc)*Math.PI);aR.y+=up*.35}
   if(nh){gL.lerp(wp(this.root,-.78,1.78,.10),nh);gR.lerp(wp(this.root,.78,1.78,.10),nh)}
   if(this.cheer){gL.lerp(wp(this.root,-.42,2.05+Math.sin(this.t*9)*.06,-.02),this.cheer);gR.lerp(wp(this.root,.42,2.05+Math.cos(this.t*9)*.06,-.02),this.cheer)}
   if(A>0){const s=this.atkS;if(this.atkK)(s>0?aR:aL).lerp(wp(this.root,s*.98,.78,-.08),A);else(s>0?gR:gL).lerp(wp(this.root,s*.90,1.38,-.34),A)}
   pol.back.copy(rot(vec(0,0,1)));const rt=rot(vec(rx,0,rz));const sp=vec().subVectors(j[2],j[0]).normalize();pol.cz.crossVectors(rt,sp).normalize();pol.hz.crossVectors(rot(vec(1,0,0)),vec().subVectors(j[1],j[0]).normalize()).normalize();
   const el=s=>rot(vec(s*(.95-tk*.35),.18+(nh?-.6*nh:0),.62+sup*.2));pol.aL.copy(el(-1));pol.aR.copy(el(1));const kn=s=>rot(vec(s*(.24+b.lean*s*.35+sup*.3)+(s>0?-cc*.2:0),.35-sup*1.3,-1+sup*.4));pol.kL.copy(kn(-1));pol.kR.copy(kn(1));
   ik(j[4],gL,LEN.ua,LEN.fa,pol.aL,j[5],j[6]);ik(j[7],gR,LEN.ua,LEN.fa,pol.aR,j[8],j[9]);ik(j[10],aL,LEN.th,LEN.sh,pol.kL,j[11],j[12]);ik(j[14],aR,LEN.th,LEN.sh,pol.kR,j[15],j[16]);
   // Keep contact through soft extension, sharing any residual reach across both segments.
   for(let s=0;s<2;s++){const k=12+4*s,w=Math.max(s?cc:0,sup,this.atkK&&(this.atkS>0)===!!s?A:0);
    t1.subVectors(s?aR:aL,j[k]).multiplyScalar(1-w);j[k-1].addScaledVector(t1,.5);j[k].add(t1)}
   const o=this._b;
   // limb frames use the real bend plane so sleeves and knees never twist
   const bend=(a,m,e,pl,sg)=>{const l=vec().subVectors(j[e],j[a]).normalize(),v=vec().subVectors(j[m],j[a]);v.addScaledVector(l,-v.dot(l));if(v.length()>.02)pl.copy(v.normalize())};bend(4,5,6,pol.aL);bend(7,8,9,pol.aR);bend(10,11,12,pol.kL);bend(14,15,16,pol.kR);bones(j,o,pol);
   ea.set(-.10-b.pitch*.35-tk*.05+sup*.1,b.yaw*0+this.hy,b.lean*-.55,'YXZ');const hq=qa.copy(this.rq).multiply(qb.setFromEuler(ea));o[B.head].makeRotationFromQuaternion(hq).setPosition(j[3]);
   const hs=(k,h,e,free,s)=>{if(free<.4){o[k].copy(steerM).multiply(mat().makeRotationX(-.12)).setPosition(j[h])}else{frameM(o[k],j[e],j[h],pol.back);o[k].multiply(mat().makeRotationX(Math.PI/2+.4)).setPosition(j[h])}};const fh=Math.max(nh,this.cheer),atL=A&&this.atkS<0&&!this.atkK?A:0,atR=A&&this.atkS>0&&!this.atkK?A:0;hs(B.hdL,6,5,Math.max(fh,atL),-1);hs(B.hdR,9,8,Math.max(fh,atR),1);
   const ft=(k,a,s,free)=>{const an=ank(s)+free*-.9;o[k].copy(free>.5?this.root:bikeM).multiply(mat().makeRotationX(an)).multiply(mat().makeRotationY(-s*.10)).setPosition(j[a])};ft(B.ftL,12,-1,Math.max(sup));ft(B.ftR,16,1,Math.max(sup,cc*.6));
   }
  const o=this._b,bk=(k,m)=>bw[k].matrixWorld.copy(m);for(let i=0;i<15;i++)bk(i,o[i]);
  // bike parts, in bind space
  const sF=b.sF||0,sR=b.sR||0;bk(B.frame,mat().copy(bikeM).multiply(mat().makeTranslation(0,(sF+sR)*.32,0)));const fm=bw[B.frame].matrixWorld;const around=(m,p,r)=>mat().copy(m).multiply(mat().makeTranslation(p.x,p.y,p.z)).multiply(r).multiply(mat().makeTranslation(-p.x,-p.y,-p.z));
  bk(B.swing,around(fm,vec(0,.44,.10),mat().makeRotationX(clamp(sR*1.5,-.3,.1)-(this.rag?0:this.gr.r/.47))));const sm=around(fm,HB,mat().makeRotationAxis(STA,this.rag?.7:st));this.fm=fm;bk(B.steer,sm);const lo=(this.rag?0:this.gr.f/STA.y)-sF*.75,low=mat().copy(sm).multiply(mat().makeTranslation(0,STA.y*lo,STA.z*lo));bk(B.lower,low);
  bk(B.wf,around(low,AF,mat().makeRotationX(-b.wheel)));bk(B.wr,around(bw[B.swing].matrixWorld,AR,mat().makeRotationX(-b.wheel)));const cr=around(fm,BBp,mat().makeRotationX(Math.PI*.5-ca));bk(B.crank,cr);
  for(const s of[-1,1]){const pc=vec(s*.137,BBp.y+(s>0?-1:1)*.17,BBp.z);bk(s>0?B.pdR:B.pdL,around(cr,pc,mat().makeRotationX(ca-Math.PI*.5)))}
  // last word: on lips and steep side slopes, lift the whole bike by whatever a tyre is still inside the ground
  if(!this.rag&&!b.flip&&b.crash<=0&&D<90){const fx=-Math.sin(b.yaw),fz=-Math.cos(b.yaw),cl=Math.cos(b.lean);let pen=0;for(const[k,a]of[[B.wf,AF],[B.wr,AR]]){t1.copy(a).applyMatrix4(bw[k].matrixWorld);for(let i=-4;i<=4;i++){const s=i*.08;pen=Math.max(pen,drawnY(P.x+t1.x+fx*s,P.z+t1.z+fz*s)+Math.sqrt(.341*.341-s*s)*cl+.0302-P.y-t1.y)}}P.y+=Math.min(pen,1.1)}
  for(const m of[this.hi,this.mid,this.lo]){if(!m.visible)continue;m.position.copy(P);m.updateMatrixWorld()}}
 vis(v){if(!v)this.hi.visible=this.lo.visible=false}}
function crowdGeo(){const p=body(.034),pick=[p[0],p[1],p[2],p[4],p[8]];const H=BJ[3];const hat=nets(q=>{let t=ell(q,0,.045,.01,.104,.088,.118);return Math.min(smax(t,.02-q.y,.01),Math.max(Math.abs(q.y-.035+q.z*.1)-.006,Math.hypot(q.x,q.z+.07)-.098,q.z+.03))},V(-.14,-.02,-.2),V(.14,.16,.16),.02).translate(H.x,H.y,H.z);pick.push(tag(hat,R.HEL,.8,0,0xffffff,B.head));const g=mergeGeometries(pick),P=g.attributes.position,N=g.attributes.normal,I=g.attributes.skinIndex,W2=g.attributes.skinWeight;
 for(let i=0;i<P.count;i++){let wl=0,wr=0;for(let k=0;k<4;k++){const b=I.getComponent(i,k),w=W2.getComponent(i,k);if(b>=3&&b<=5)wl+=w;if(b>=6&&b<=8)wr+=w}for(const[w,s,a]of[[wl,-1,2.15],[wr,1,1.95]])if(w>.01){const sh=BJ[s<0?4:7],an=a*w*s,c=Math.cos(an),n=Math.sin(an);let x=P.getX(i)-sh.x,y=P.getY(i)-sh.y;P.setXY(i,sh.x+x*c-y*n,sh.y+x*n+y*c);x=N.getX(i);y=N.getY(i);N.setXY(i,x*c-y*n,x*n+y*c)}}
 for(const k of['skinIndex','skinWeight','aB'])g.deleteAttribute(k);return g}
