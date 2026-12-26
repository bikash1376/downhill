// Crash simulation. The rider is an active ragdoll (weighted joints, joint limits, muscles that brace on
// the way down and go limp afterwards); the bike is a separate rigid body with real contact points.
import * as THREE from 'three';import {hAt,near,waterAt,toTrack,place,limit,inTunnel} from './track.js';import {clamp,lerp} from './util.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),K=1/120,G=9.81;
//            pel mid neck head shL elL haL shR elR haR hpL knL anL toL hpR knR anR toR
const MASS=[13,12,8,5.5,4,2.4,1.2,4,2.4,1.2,7,5,2.6,1,7,5,2.6,1],RAD=[.13,.13,.10,.165,.10,.065,.05,.10,.065,.05,.11,.075,.065,.045,.11,.075,.065,.045];
const W=MASS.map(m=>1/m);
const MU={snow:.24,water:.4,wood:.5,grass:.6,dirt:.58,rock:.66};
const F=V(),R=V(),U=V(),B=V(),a=V(),c=V(),n=V(),d=V(),e=V(),q0=new THREE.Quaternion;
const normal=(x,z,o)=>o.set(hAt(x-.3,z)-hAt(x+.3,z),.6,hAt(x,z-.3)-hAt(x,z+.3)).normalize();
// bike contact points relative to its centre, 0.55 m above the axle line
const BP=[];for(const z of[-.68,.57])for(let i=0;i<8;i++){const t=i/8*6.2832;BP.push(V(0,-.18+Math.sin(t)*.365,z+Math.cos(t)*.365))}
BP.push(V(-.37,.52,-.36),V(.37,.52,-.36),V(0,.43,.30),V(-.2,-.2,.03),V(.2,-.2,.03));const II=[1/.20,1/.19,1/.075];
export class Ragdoll{
 constructor(j,b,rq,rest){this.t=0;this.hits=[];this.cd=0;this.bcd=0;this.mu=(MU[b.surface]||.55)*1.1;this.p=j;const s=Math.hypot(b.vx,b.vz),yaw=b.yaw;if(s>1)F.set(b.vx/s,0,b.vz/s);else F.set(-Math.sin(yaw),0,-Math.cos(yaw));R.set(-F.z,0,F.x);
  const why=b.why||'impact',r=()=>Math.random()-.5,side=b.crashSide||(Math.random()<.5?-1:1),v=V(),w=V(),bv=V(),bw=V();const S=Math.min(s,19);
  if(why==='tree'||why==='post'||why==='rock'||why==='wall'||why==='fence'){ // front wheel stops dead, rider goes over the bars
   v.copy(F).multiplyScalar(S*.62).addScaledVector(R,side*(1.4+S*.07));v.y=2.3+S*.09;w.copy(R).multiplyScalar(-(4.2+S*.13)).addScaledVector(F,side*1.3);bv.copy(F).multiplyScalar(-S*.10).addScaledVector(R,-side*1.8);bv.y=1.9;bw.copy(R).multiplyScalar(-4.4).addScaledVector(F,-side*2.2)}
  else if(why==='sideways'||why==='attack'||why==='bottle'){ // bike washes out from under the rider
   v.copy(F).multiplyScalar(S*.90).addScaledVector(R,side*2.6);v.y=1.3;w.copy(F).multiplyScalar(side*4.2).addScaledVector(R,-1.8);w.y=-side*1.6;bv.copy(F).multiplyScalar(S*.80).addScaledVector(R,-side*1.0);bv.y=.8;bw.copy(F).multiplyScalar(-side*4.0);bw.y=side*2.2}
  else{ // slammed the landing
   v.copy(F).multiplyScalar(S*.84).addScaledVector(R,side*1.0);v.y=1.5;w.copy(R).multiplyScalar(-(3.6+S*.08)).addScaledVector(F,side*1.0);bv.copy(F).multiplyScalar(S*.62).addScaledVector(R,-side*1.5);bv.y=2.6;bw.copy(R).multiplyScalar(-2.6).addScaledVector(F,-side*2.6)}
  const com=V();let M=0;j.forEach((p,i)=>{com.addScaledVector(p,MASS[i]);M+=MASS[i]});com.divideScalar(M);w.multiplyScalar(1+r()*.3);
  this.q=j.map(p=>p.clone().addScaledVector(a.copy(w).cross(c.subVectors(p,com)).add(v),-K));
  // rigid torso, springy spine, exact limb lengths
  const L=(i,k)=>rest[i].distanceTo(rest[k]);this.st=[[0,2],[2,4],[2,7],[4,7],[0,10],[0,14],[10,14],[4,10],[7,14],[4,14],[7,10],[2,10],[2,14],[0,4],[0,7],[2,3],[4,5],[5,6],[7,8],[8,9],[10,11],[11,12],[14,15],[15,16],[12,13],[16,17]].map(([i,k])=>[i,k,L(i,k),i===2&&k===3?.9:1]);this.st.push([0,1,L(0,1),.35],[1,2,L(1,2),.35]);
  this.rg=[[3,4,.84,1.12],[3,7,.84,1.12],[3,1,.86,1.06]].map(([i,k,lo,hi])=>[i,k,L(i,k)*lo,L(i,k)*hi]);this.rg.push([10,12,.36,9],[14,16,.36,9],[4,6,.24,9],[7,9,.24,9],[11,15,.17,9],[12,16,.15,9],[6,0,.22,9],[9,0,.22,9],[6,1,.24,9],[9,1,.24,9],[5,1,.2,9],[8,1,.2,9],[11,13,.40,.56],[15,17,.40,.56],[12,0,.36,9],[16,0,.36,9],[11,1,.30,9],[15,1,.30,9]);
  this.f=new Float32Array(18);this.vn=new Float32Array(18);this.bp=V(b.x,b.y,b.z).add(a.set(0,.55,0).applyQuaternion(rq));this.bq=rq.clone();this.bv=bv;this.bw=bw;this.sp=s;this.vel=v.clone();this.obs=[]}
 frame(){const p=this.p;R.subVectors(p[14],p[10]).add(a.subVectors(p[7],p[4])).normalize();U.subVectors(p[2],p[0]);U.addScaledVector(R,-U.dot(R)).normalize();B.crossVectors(R,U)}
 step(dt){this.acc=(this.acc||0)+dt;let k=0;while(this.acc>=K&&k++<8){this.acc-=K;this.sub()}if(k>=8)this.acc=0}
 sub(){const p=this.p,q=this.q,t=this.t+=K;this.cd-=K;this.bcd-=K;if(((t*120)|0)%12===0){this.obs.length=0;near(p[0].x,p[0].z,o=>{if(o.t[0]!=='s'&&Math.hypot(o.x-p[0].x,o.z-p[0].z)<o.r+4)this.obs.push(o)})}
  const wl=waterAt(p[0].x,p[0].z);
  // tunnel walls and the deck edge stop bodies and bikes too
  if(((t*120)|0)%2===0){const core=[0,3,6,9,12,16];const push=(P,Q,V0)=>{const k=toTrack(P.x,P.z);if(!inTunnel(k.d))return;const s=k.u<0?-1:1,l=limit(k.d,s)+.35;if(Math.abs(k.u)<=l)return;const w=place(k.d,s*l),dx=w.x-P.x,dz=w.z-P.z;P.x=w.x;P.z=w.z;if(Q){Q.x=P.x-(P.x-dx-Q.x)*-.15;Q.z=P.z-(P.z-dz-Q.z)*.9}else V0.x*=-.25};for(const i of core)push(p[i],q[i]);push(this.bp,null,this.bv)}
  for(let i=0;i<18;i++){d.subVectors(p[i],q[i]);q[i].copy(p[i]);let g=G,k=.9994;if(p[i].y<wl){const s=clamp((wl-p[i].y)/.25,0,1);g*=1-1.12*s;k=1-.022*s}p[i].addScaledVector(d,k);p[i].y-=g*K*K;this.f[i]=0;this.vn[i]=d.y/K}
  // muscles: arms out and knees in while airborne, limp once it is over
  this.frame();const ms=(t<.12?t/.12:1)*lerp(.0036,.0005,clamp((t-.75)/.7,0,1)),fx=[0,0,0];
  const mv=(i,o,x,y,z)=>{d.copy(p[o]).addScaledVector(R,x).addScaledVector(U,y).addScaledVector(B,z).sub(p[i]).multiplyScalar(ms);p[i].add(d);fx[0]+=d.x*MASS[i];fx[1]+=d.y*MASS[i];fx[2]+=d.z*MASS[i];e.subVectors(p[i],q[i]).sub(a.subVectors(p[o],q[o]));p[i].addScaledVector(e,-.012)};
  for(const s of[-1,1]){const sh=s<0?4:7,hp=s<0?10:14;mv(sh+1,sh,s*.20,-.10,-.20);mv(sh+2,sh,s*.12,.10,-.44);mv(hp+1,hp,s*.08,-.27,-.33);mv(hp+2,hp,s*.08,-.56,-.06)}
  const mT=33;for(const i of[0,1,2])p[i].x-=fx[0]/mT,p[i].y-=fx[1]/mT,p[i].z-=fx[2]/mT;
  const soft=Math.min(1,.25+t*8);
  for(let it=0;it<9;it++){
   for(const[i,k,l,s]of this.st){d.subVectors(p[k],p[i]);const D=d.length()||1e-4,w=W[i]+W[k],m=(D-l)/D/w*s*soft;p[i].addScaledVector(d,m*W[i]);p[k].addScaledVector(d,-m*W[k])}
   for(const[i,k,lo,hi]of this.rg){d.subVectors(p[k],p[i]);const D=d.length()||1e-4,l=D<lo?lo:D>hi?hi:0;if(l){const w=W[i]+W[k],m=(D-l)/D/w*.5*soft;p[i].addScaledVector(d,m*W[i]);p[k].addScaledVector(d,-m*W[k])}}
   if(it%3===0){this.frame();// knees only fold backwards, elbows only fold forwards
    for(const[A,M,C,s]of[[10,11,12,-1],[14,15,16,-1],[4,5,6,1],[7,8,9,1]]){e.subVectors(p[C],p[A]);const l=e.length()||1e-4;e.divideScalar(l);d.subVectors(p[M],p[A]);const x=d.dot(B)-e.dot(B)*d.dot(e);const g=.015-x*s;if(g>0){const m=g*s*.35;p[M].addScaledVector(B,m);p[A].addScaledVector(B,-m*.35);p[C].addScaledVector(B,-m*.65)}}}
   for(const o of this.obs)for(const i of[0,2,3,4,7,11,15]){if(p[i].y>o.y+o.h)continue;const x=p[i].x-o.x,z=p[i].z-o.z,r=o.r+RAD[i]*.8,D=Math.hypot(x,z);if(D<r&&D>1e-3){const m=(r-D)/D;p[i].x+=x*m;p[i].z+=z*m;this.f[i]+=(r-D)*.5}}
   for(let i=0;i<18;i++){const h=hAt(p[i].x,p[i].z)+RAD[i]-p[i].y;if(h>0){normal(p[i].x,p[i].z,n);const m=h*n.y;p[i].addScaledVector(n,m);this.f[i]+=m}}}
  for(let i=0;i<18;i++)if(this.f[i]>0){normal(p[i].x,p[i].z,n);d.subVectors(p[i],q[i]);const vn=d.dot(n);a.copy(d).addScaledVector(n,-vn);const tl=a.length();const cut=tl>1e-7?Math.min(1,this.mu*2.6*this.f[i]/tl):0;d.addScaledVector(a,-cut);
    const inn=this.vn[i];if(inn<-2&&vn<-inn*.12*K)d.addScaledVector(n,-inn*.12*K-vn);q[i].subVectors(p[i],d);
    if(inn<-2.4&&this.cd<0&&(i<4||i===4||i===7||i===10||i===14)){this.cd=.16;this.hits.push({x:p[i].x,y:p[i].y-RAD[i],z:p[i].z,s:-inn,body:1})}
    else if(i===0&&tl/K>2.5&&Math.random()<.10)this.hits.push({x:p[0].x,y:p[0].y-.1,z:p[0].z,s:.6,slide:1})}
  this.vel.subVectors(p[0],q[0]).multiplyScalar(1/K);if(t>1.3){const v=this.vel.length();if(v<.8)for(let i=0;i<18;i++)q[i].lerp(p[i],.05)}
  this.bike(wl)}
 bike(wl){const v=this.bv,w=this.bw,q=this.bq,x=this.bp;v.y-=G*K*(x.y<wl?.55:1);if(x.y<wl){v.multiplyScalar(.985);w.multiplyScalar(.985)}x.addScaledVector(v,K);const s=w.length();if(s>14)w.multiplyScalar(14/s);if(s>1e-4){q0.setFromAxisAngle(a.copy(w).divideScalar(s),s*K);q.premultiply(q0).normalize()}w.multiplyScalar(.9985);
  const inv=e.copy(q).set?q.clone().invert():q;const iw=o=>{o.applyQuaternion(inv);o.x*=II[0];o.y*=II[1];o.z*=II[2];return o.applyQuaternion(q)};let push=0,hit=0;
  const imp=(r,J)=>{v.add(J);w.add(iw(d.crossVectors(r,J)))};
  for(const b0 of BP){const r=c.copy(b0).applyQuaternion(q),h=hAt(x.x+r.x,x.z+r.z)-(x.y+r.y);if(h<=0)continue;normal(x.x+r.x,x.z+r.z,n);push=Math.max(push,h*n.y);const rv=F.crossVectors(w,r).add(v),vn=rv.dot(n);if(vn<0){hit=Math.max(hit,-vn);const k=1+iw(R.crossVectors(r,n)).cross(r).dot(n);const jn=-(vn<-1.2?1.28:1)*vn/k*.6;const tv=U.copy(rv).addScaledVector(n,-vn),tl=tv.length();imp(r,a.copy(n).multiplyScalar(jn));if(tl>1e-3){tv.divideScalar(tl);const kt=1+iw(R.crossVectors(r,tv)).cross(r).dot(tv);imp(r,a.copy(tv).multiplyScalar(-Math.min(this.mu*.8*jn,tl/kt*.6)))}}}
  if(push>0){x.y+=push*.6;if(v.length()<.5&&w.length()<.8){v.multiplyScalar(.94);w.multiplyScalar(.94)}}
  for(const o of this.obs){if(x.y>o.y+o.h)continue;const dx=x.x-o.x,dz=x.z-o.z,D=Math.hypot(dx,dz)||1e-3,r=o.r+.3;if(D<r){x.x+=dx/D*(r-D);x.z+=dz/D*(r-D);const i=(v.x*dx+v.z*dz)/D;if(i<0){v.x-=dx/D*i*1.3;v.z-=dz/D*i*1.3}}}
  if(hit>2.2&&this.bcd<0){this.bcd=.2;this.hits.push({x:x.x,y:x.y-.3,z:x.z,s:hit,bike:1})}}
}
