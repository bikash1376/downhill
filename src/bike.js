// Bike simulation. Position is the midpoint between the two contact patches. Fixed-step, deterministic, no rendering.
import * as T from './track.js';import {clamp,lerp,damp,sstep} from './util.js';
export const EDGE=4;// metres of verge before the course ends
export const WR=.37,G=9.81,WB=.62;
const GEARS=[1.35,1.65,2.0,2.45,3.0,3.65,4.4,5.3]; // wheel revs per crank rev
export const SURF={dirt:{mu:1.12,grip:8,roll:.26},rock:{mu:1.05,grip:7.5,roll:.24},grass:{mu:.9,grip:5.5,roll:.52},snow:{mu:.74,grip:3.6,roll:.36},wood:{mu:1.1,grip:9,roll:.15},water:{mu:1.38,grip:9.5,roll:.22}};
export const TRICKS={superman:{n:'Superman',base:50,rate:62,key:'KeyJ'},cancan:{n:'Can Can',base:57,rate:46,key:'KeyK'},tabletop:{n:'Table Top',base:38,rate:52,key:'KeyL'},nohander:{n:'No Hander',base:60,rate:58,key:'KeyI'},backflip:{n:'Backflip',base:220,rate:0,key:'KeyU'}};
const n={x:0,y:1,z:0};
const bk=(x,z,k)=>{const i=clamp(Math.round(x-T.X0),0,T.NX-1),j=clamp(Math.round(-z-T.D0),0,T.NZ-1);return(k<4?T.BAKE:T.NRM)[(j*T.NX+i)*4+(k&3)]/255};
// the start deck's planks stand above the terrain, with a short ramp off the end
export const deckH=(x,z)=>z>-22.4&&z<14.3&&x>-9.6&&x<9.6?.065*clamp((z+22.4)/.7,0,1):0;
// height of the surface as it is drawn: the terrain mesh is flat triangles, the physics height is a smooth blend between the same points
export function drawnY(x,z){const fx=clamp(x-T.X0,0,T.NX-1.001),fz=clamp(-z-T.D0,0,T.NZ-1.001),i=fx|0,j=fz|0,a=fx-i,b=fz-j,o=j*T.NX+i,H=T.H,p=H[o],q=H[o+T.NX+1];return Math.max(p+(a>=b?a*(H[o+1]-p)+b*(q-H[o+1]):b*(H[o+T.NX]-p)+a*(q-H[o+T.NX])),T.waterAt(x,z)-.20)+deckH(x,z)}
export class Bike{
 constructor(id=0){this.id=id;this.power=1;this.dragK=1;this.gripK=1;this.tough=1;this.ev=[];this.reset(0,0,0)}
 reset(d,u,speed=0){const p=T.place(d,u);Object.assign(this,{x:p.x,z:p.z,y:this.ground(p.x,p.z),yaw:p.yaw,vy:0,pitch:0,lean:0,steer:0,grounded:true,air:0,crank:this.crank||0,cad:0,gear:2,wheel:0,sF:0,sR:0,vF:0,vR:0,body:0,vB:0,flip:0,flipV:0,trick:null,tw:0,crash:0,skid:0,tuck:0,load:0,launchY:0,slope:0,inv:1.6,surface:'dirt',depth:0,pedalling:false,hopQ:0,lastImpact:0,yawR:0,fN:0,fD:0,fT:0});
  this.vx=-Math.sin(p.yaw)*speed;this.vz=-Math.cos(p.yaw)*speed;const t=T.toTrack(p.x,p.z);this.d=t.d;this.u=t.u;this.maxAir=0}
 get v(){return Math.hypot(this.vx,this.vz)}
 get speed(){return Math.hypot(this.vx,this.vy,this.vz)}
 emit(t,a){this.ev.push([t,a])}
 ground(x,z){const h=T.hAt(x,z)+deckH(x,z),w=T.waterAt(x,z)-.20;return h>w?h:w} // at speed the tyres plane, so deep water never swallows the bike
 surf(){const s=bk(this.x,this.z,3),dirt=bk(this.x,this.z,2);const wl=T.waterAt(this.x,this.z);this.depth=Math.max(0,wl-T.hAt(this.x,this.z));if(this.depth>.04)return'water';if(this.d<22)return'wood';if(s>.45)return'snow';if(this.d<560||n.y<.74)return'rock';return dirt>.35?'dirt':'grass'}
 doCrash(why,sev=1){if(this.crash>0||this.inv>0)return;this.crash=2.9;this.why=why;this.crashSide=this.steer>.25?1:this.steer<-.25?-1:0;this.trick=null;this.emit('crash',{why,sev})}
 step(dt,I){ // I:{steer,pedal,brake,hop(bool),sprint,trick,pitch}
  if(this.inv>0)this.inv-=dt;if(this.crash>0){this.crash-=dt;const f=Math.exp(-1.6*dt);this.vx*=f;this.vz*=f;this.x+=this.vx*dt;this.z+=this.vz*dt;this.y=this.ground(this.x,this.z);this.vy=0;this.track();if(this.crash<=0){this.respawn(7);this.emit('respawn')}return}
  this.steer=damp(this.steer,clamp(I.steer||0,-1,1),this.grounded?9:6,dt);
  const v=this.v,sf=SURF[this.surface]||SURF.dirt;
  const px=this.x,pz=this.z;if(this.grounded)this.rideStep(dt,I,v,sf);else this.airStep(dt,I,v);
  this.collide(dt);this.bound(dt);this.drive(dt,I);this.springs(dt);this.track();
  if(!isFinite(this.x+this.y+this.z+this.vx+this.vz)){console.error('nan bike');this.respawn(5)}
 }
 rideStep(dt,I,v,sf){T.nAt(this.x,this.z,n,.9);if(this.depth>.22)n.set?n.set(0,1,0):(n.x=n.z=0,n.y=1);const fx=-Math.sin(this.yaw),fz=-Math.cos(this.yaw),rx=-fz,rz=fx;let vf=this.vx*fx+this.vz*fz,vs=this.vx*rx+this.vz*rz;
  // steering: limited by available lateral grip, helped by banked ground
  const bank=clamp(-(n.x*rx+n.z*rz)*Math.sign(this.steer)*-1,-.3,.6),mu=sf.mu*this.gripK*(1+Math.max(0,bank)*1.2);const slide=I.brake&&Math.abs(this.steer)>.35&&v>7?1:0;this.skid=damp(this.skid,slide?1:(I.brake&&v>3?.45:0),7,dt);
  const lim=Math.min(2.5,mu*G*1.32/Math.max(v,3.6));this.yawR=damp(this.yawR,-this.steer*lim*(1+this.skid*.45)*sstep(0,3,v),12,dt);this.yaw+=this.yawR*dt;
  // slope gravity in the plane of the ground
  vf+=G*n.y*(n.x*fx+n.z*fz)*dt;vs+=G*n.y*(n.x*rx+n.z*rz)*dt*.55;
  // tyres pull sideways velocity back in line; most of it is redirected forward rather than lost
  const g=Math.exp(-sf.grip*this.gripK*(1-this.skid*.62)*dt),vs2=vs*g,lost=vs*vs-vs2*vs2;const e2=vf*vf+lost*.86*(1-this.skid*.5);vf=Math.sign(vf||1)*Math.sqrt(e2);vs=vs2;
  // drive, drag, rolling, brakes
  if(this.pedalling){const spr=I.sprint?1.75:1;vf+=this.power*Math.min(4.6*spr,46*spr/Math.max(vf,3))*dt}
  if(this.nitro>0)vf+=this.nitro*Math.max(0,10.5*(1-vf/47))*dt;
  const wet=0;vf-=Math.sign(vf)*Math.min(Math.abs(vf),(sf.roll+(lerp(.0043,.0031,this.tuck)*this.dragK+wet)*vf*vf)*dt);
  if(I.brake)vf-=Math.sign(vf)*Math.min(Math.abs(vf),(slide?5.2:8.2)*sf.mu*dt);
  this.vx=fx*vf+rx*vs;this.vz=fz*vf+rz*vs;const vh=this.v||1e-6,dx=this.vx/vh,dz=this.vz/vh;
  // a face too steep to ride is a wall
  const h0=this.ground(this.x,this.z),hA=this.ground(this.x+dx*.9,this.z+dz*.9);if(vh>1&&hA-h0>1.35){const nl=Math.hypot(n.x,n.z)||1,wx=n.x/nl,wz=n.z/nl,into=-(this.vx*wx+this.vz*wz);if(into>0){if(this.inv<=0&&(into>13||(!this.soft&&into>3&&Math.abs(this.u)>T.halfW(this.d)+1)))return this.doCrash('wall',into/13);this.vx+=wx*into*1.25;this.vz+=wz*into*1.25;this.vx*=.93;this.vz*=.93;if(into>3)this.emit('bump',into)}}
  this.x+=this.vx*dt;this.z+=this.vz*dt;const h=this.ground(this.x,this.z);
  const back=(h-this.ground(this.x-dx*1.1,this.z-dz*1.1))/1.1,fwd=(this.ground(this.x+dx*.8,this.z+dz*.8)-h)/.8;this.slope=damp(this.slope,(back+fwd)/2,18,dt);
  // hop: hold to preload the suspension, release to pop
  if(I.hop){this.load=Math.min(1,this.load+dt*2.6)}
  let pop=0;if(!I.hop&&this.load>0){pop=2.6+this.load*2.7;this.load=0}
  // leave the ground only when the ballistic arc really clears the terrain ahead (suspension and arms soak up the rest)
  const ty=Math.min(back,1.1)*vh,tau=.2,py=h+ty*tau-.5*G*tau*tau,pg=this.ground(this.x+this.vx*tau,this.z+this.vz*tau);
  if(pop||(vh>4.5&&py-pg>.23)){this.grounded=false;this.vy=ty+pop;this.y=h+.01;this.air=0;this.launchY=h;this.launchV=vh;if(pop)this.emit('hop',pop);else this.emit('launch',{vy:this.vy});return}
  this.y=h;this.vy=this.slope*vh;const tp=Math.atan(this.pitchSlope(fx,fz));this.pitch=damp(this.pitch,tp,22,dt);
  const tl=clamp(Math.atan(-this.yawR*vh/G)*.58,-.48,.48);this.lean=damp(this.lean,tl,6.5,dt);this.air=0;this.fD=0;this.fN=0;this.flip=damp(this.flip,0,14,dt)}
 pitchSlope(fx,fz){return(this.ground(this.x+fx*WB,this.z+fz*WB)-this.ground(this.x-fx*WB,this.z-fz*WB))/(2*WB)}
 airStep(dt,I,v){this.air+=dt;this.load=0;this.vy-=G*dt;if(this.nitro>0){const a=this.nitro*5*dt*Math.max(0,1-this.speed/50);this.vx-=Math.sin(this.yaw)*a;this.vz-=Math.cos(this.yaw)*a}const dr=.0011*this.speed*dt;this.vx*=1-dr;this.vz*=1-dr;
  const fx=-Math.sin(this.yaw),fz=-Math.cos(this.yaw),rx=-fz,rz=fx;this.vx+=rx*this.steer*3.6*dt;this.vz+=rz*this.steer*3.6*dt;
  // bike yaws to follow its flight path, with some style steering
  const want=Math.atan2(-this.vx,-this.vz);let e=want-this.yaw;e=Math.atan2(Math.sin(e),Math.cos(e));this.yawR=damp(this.yawR,e*2.4-this.steer*.5,6,dt);this.yaw+=this.yawR*dt;
  // rider reads the landing: pitch eases from flight path to the slope below
  const gy=this.ground(this.x,this.z),alt=this.y-gy,ls=Math.atan(this.pitchSlope(fx,fz)),fp=Math.atan2(this.vy,Math.max(v,3))*.62;const tp=lerp(ls,fp,sstep(.4,3.5,alt))+(I.pitch||0)*.38;this.pitch=damp(this.pitch,clamp(tp,-1,.8),4.2,dt);
  this.lean=damp(this.lean,this.steer*.16,4,dt);
  // tricks
  if(I.trick&&TRICKS[I.trick]&&this.air>.12){if(I.trick==='backflip'){if(!this.flipV&&this.trick!=='backflip'&&this.airLeft()>(this.fD?1.05:.7)){this.trick='backflip';this.flip=0;this.flipV=-.01;this.fN=1;this.fT=0;this.emit('trick','backflip')}}else if(this.trick!==I.trick&&!this.flipV&&(this.tw<.25||!this.trick)){this.trick=I.trick;this.emit('trick',I.trick)}}
  const hold=this.trick&&I.trick===this.trick;if(this.flipV)this.spin(dt,I.trick==='backflip');else{this.tw=damp(this.tw,hold?1:0,hold?9:13,dt);if(!hold&&this.tw<.06)this.trick=null}
  this.x+=this.vx*dt;this.y+=this.vy*dt;this.z+=this.vz*dt;const h=this.ground(this.x,this.z);
  if(this.y<=h){T.nAt(this.x,this.z,n,.9);let vn=-(this.vx*n.x+this.vy*n.y+this.vz*n.z);this.y=h;this.lastImpact=vn;
   if(vn<=0){this.y=h+.02;return}
   const fr=this.flip-6.28319*Math.round(this.flip/6.28319),fe=Math.abs(fr),fl=this.fN>0,bad=fl?null:this.flip&&fe>1.05?'flip':(this.trick&&!this.flipV&&this.tw>.5)?'trick':Math.abs(e)>1.25&&v>6?'sideways':vn>17.5*this.tough?'impact':null;
   this.maxAir=Math.max(this.maxAir,this.air);const air=this.air;
   if(bad){this.grounded=true;this.emit('land',{vn,air,bad});this.flip=this.flipV=0;return this.doCrash(bad,clamp(vn/12,.5,1.5))}
   this.flip=fr;this.flipV=0;this.vx+=n.x*vn;this.vz+=n.z*vn;const l=fl?1:1-clamp((vn-5)*.016,0,.2);if(fl){this.fN=0;this.inv=Math.max(this.inv,.9);vn=Math.min(vn,13);this.yaw=want}// a flip always rolls out: soaked up, straightened, speed kept
   this.vx*=l;this.vz*=l;this.grounded=true;this.trick=null;this.tw=0;this.vF-=vn*.42;this.vR-=vn*.52;this.vB-=vn*.60;this.emit('land',{vn,air});this.surface=this.surf()}}
 // Backflip: a short wind-up, a tucked snap round, quicker while inverted, then the rider opens up and floats the last part in.
 // Holding the key rolls straight into another turn for as long as there is air for it.
 spin(dt,held){const TAU=6.28319;this.fT+=dt;let rem=this.fN*TAU-this.flip;const left=this.airLeft()-.10;
  if(held&&this.fN<5&&rem<2.6&&left>rem/8.5+.74){this.fN++;rem+=TAU;this.emit('flip',this.fN)}
  const more=rem>TAU*.5,cruise=8.8-1.9*Math.cos(this.flip),ease=.35+Math.sqrt(2*8.5*Math.max(0,rem-.12));let w=this.fT<.10?-1.7:Math.min(cruise,more?99:ease);w=Math.max(w,this.fT<.10&&left>.8?-9:Math.min(15,rem/Math.max(left,.07)));
  this.flipV=damp(this.flipV,w,this.fT<.10?20:w<this.flipV?30:11,dt)||.001;this.flip+=this.flipV*dt;this.tw=damp(this.tw,rem>1.9&&this.fT>.10?1:0,rem>1.9?9:6,dt);
  if(this.fT>.2&&this.flip>=this.fN*TAU-.015){this.flip=0;this.flipV=0;this.tw=0;this.trick=null;this.fD=1;this.emit('flipdone',this.fN)}}
 airLeft(){let t=0,x=this.x,y=this.y,z=this.z,vy=this.vy;for(;t<4;t+=.08){vy-=G*.08;y+=vy*.08;x+=this.vx*.08;z+=this.vz*.08;if(y<this.ground(x,z))break}return t}
 drive(dt,I){ // drivetrain: crank speed is locked to the wheel through the gear whenever the rider is pedalling
  const v=this.v,want=I.pedal&&!I.brake&&this.grounded,opt=I.sprint?11.6:9.2,max=I.sprint?16:13.4;let c=v/(WR*GEARS[this.gear]);if(this.grounded){if(c>opt*1.17&&this.gear<GEARS.length-1){this.gear++;this.emit('shift')}else if(c<opt*.80&&this.gear>0){this.gear--}}
  c=v/(WR*GEARS[this.gear]);const spun=c>max*(this.pedalling?1:.94);this.pedalling=want&&!spun;this.tuck=damp(this.tuck,want&&spun?1:0,3,dt);
  if(this.pedalling){this.cad=damp(this.cad,Math.max(c,2.4),14,dt);this.crank+=this.cad*dt}
  else{this.cad=damp(this.cad,0,7,dt);// coast with level cranks, outside foot down in a hard corner
   const lvl=Math.abs(this.lean)>.27&&this.grounded?(this.lean>0?Math.PI/2:-Math.PI/2):0,b=this.crank-lvl,m=Math.round(b/6.2832)*6.2832+lvl;const m2=lvl===0?Math.round(this.crank/3.14159)*3.14159:m;this.crank+=this.cad*dt;this.crank=damp(this.crank,m2,5,dt)}
  this.wheel+=(this.grounded?(this.skid>.8?v*.35:v):v*.96)/WR*dt}
 springs(dt){ // fork, shock and rider legs react to real wheel-height changes
  const fx=-Math.sin(this.yaw),fz=-Math.cos(this.yaw);let aF=0,aR=0;if(this.grounded&&this.crash<=0){const c=this.ground(this.x,this.z),hf=this.ground(this.x+fx*WB,this.z+fz*WB),hr=this.ground(this.x-fx*WB,this.z-fz*WB);const kf=hf-c,kr=hr-c;const df=(kf-(this._kf??kf))/dt,dr=(kr-(this._kr??kr))/dt;this._kf=kf;this._kr=kr;const chat=this.v>2?Math.sin(this.wheel*2.7)*Math.min(this.v,22)*.055*(this.surface==='rock'||this.surface==='dirt'?1:.4):0;aF=-df*7+chat*22;aR=-dr*7-chat*17}
  const sg=this.grounded?-.045-this.load*.10:.03;this.vF+=(-(this.sF-sg)*330-this.vF*20+aF)*dt;this.vR+=(-(this.sR-sg)*300-this.vR*19+aR)*dt;this.sF=clamp(this.sF+this.vF*dt,-.19,.035);this.sR=clamp(this.sR+this.vR*dt,-.19,.035);
  const bt=this.grounded?-this.load*.24-this.tuck*.10-this.skid*.05:.05;this.vB+=(-(this.body-bt)*120-this.vB*13+(aF+aR)*.10)*dt;this.body=clamp(this.body+this.vB*dt,-.36,.12)}
 collide(dt){const alt=this.y-this.ground(this.x,this.z);
  T.near(this.x,this.z,o=>{if(o.t==='sapA'||o.t==='sapP'){const ex=this.x-o.x,ez=this.z-o.z;if(ex*ex+ez*ez<.36&&this.y<o.y+o.h&&this.sap!==o){this.sap=o;this.vx*=.965;this.vz*=.965;this.emit('brush',o)}return}const dx=this.x-o.x,dz=this.z-o.z,r=o.r+.32,q=dx*dx+dz*dz;if(q>r*r||this.y>o.y+o.h)return;const l=Math.sqrt(q)||1e-3,ax=dx/l,az=dz/l,into=-(this.vx*ax+this.vz*az);this.x=o.x+ax*r;this.z=o.z+az*r;if(into>0){if(into>(o.t==='tree'?(o.r<.36?10.5:8):9.5)&&this.inv<=0)return this.doCrash(o.t,into/12);this.vx+=ax*into*1.3;this.vz+=az*into*1.3;if(into>1.5)this.emit('bump',into)}});
  const t=T.toTrack(this.x,this.z);if(alt<1.25)for(const f of T.fences)if(t.d>f.d0&&t.d<f.d1){const lim=T.halfW(t.d)+.35,o=t.u*f.s-lim;if(o>0&&o<3){const p=T.place(t.d,f.s*lim),s=T.dcx(t.d),m=Math.sqrt(1+s*s),rx=f.s/m,rz=f.s*s/m;const into=this.vx*rx+this.vz*rz;this.x=p.x;this.z=p.z;if(this.grounded)this.y=this.ground(this.x,this.z);if(into>0){if(into>(this.soft?14:1.5)&&this.inv<=0&&t.d<T.FIN)return this.doCrash('fence',1);this.vx-=rx*into*1.28;this.vz-=rz*into*1.28;let e=T.place(t.d,0).yaw-this.yaw;e=Math.atan2(Math.sin(e),Math.cos(e));this.yaw+=e*Math.min(1,into*.03);if(into>1.5)this.emit('fence',into)}}}
 }
 // course limits: a strip of rough verge, then the edge, and going over the edge is a crash, on the ground or in the air.
 // A rider who has just been put back on the trail, and the rivals (soft), are held in instead.
 bound(dt){const t=T.toTrack(this.x,this.z),W=T.halfW(t.d),s=t.u<0?-1:1,au=Math.abs(t.u);let lim=T.limit(t.d,s),hit=false;
  // gate rails keep each rider in their own lane until they clear the deck
  let u=t.u;if(t.d>-7.4&&t.d<5.3){const c=-8.1+1.8*clamp(Math.round((t.u+8.1)/1.8),0,9);u=clamp(u,c-.52,c+.52);hit=u!==t.u}
  if(Math.abs(u)>lim){u=s*lim;hit=true}
  const d=clamp(t.d,-12,3396);if(d!==t.d)hit=true;
  const ov=au-W,c=T.dcx(t.d),m=Math.sqrt(1+c*c),open=lim>W+1;
  const keep=this.inv>0||this.soft;if(!keep&&t.d>22&&t.d<T.FIN&&!T.inTunnel(t.d)&&au>Math.min(lim,W+EDGE)&&(this.vx*s+this.vz*s*c)/m>.5)return this.doCrash('out',1);
  if(open&&ov>.6&&!T.inTunnel(t.d)){const rx=s/m,rz=s*c/m,k=clamp((ov-.6)/4.5,0,1),vo=this.vx*rx+this.vz*rz,q=vo>0&&keep?vo*(1-Math.exp(-(2+k*9)*dt)):0;this.vx-=rx*q;this.vz-=rz*q;const g=Math.exp(-k*(this.grounded?1.9:.5)*dt);this.vx*=g;this.vz*=g;if(keep){let e=T.place(t.d,0).yaw+s*.25-this.yaw;e=Math.atan2(Math.sin(e),Math.cos(e));this.yaw+=e*Math.min(1,k*2.4*dt)}}
  if(hit){const o=u<t.u?1:-1,rx=o/m,rz=o*c/m,p=T.place(d,u);this.x=p.x;this.z=p.z;if(d!==t.d)this.vx=this.vz=0;const h=this.ground(this.x,this.z);this.y=this.grounded?h:Math.max(this.y,h);const vo=this.vx*rx+this.vz*rz;
   if(vo>0&&u!==t.u){if(T.inTunnel(t.d)&&vo>12&&this.inv<=0)return this.doCrash('wall',1);const f=vo>1?1.18:1;this.vx-=rx*vo*f;this.vz-=rz*vo*f;if(vo>1){this.vx*=.97;this.vz*=.97;let e=p.yaw-this.yaw;e=Math.atan2(Math.sin(e),Math.cos(e));this.yaw+=e*Math.min(1,vo*.05);if(vo>1.6)this.emit('bump',vo)}}}
  if(!this.grounded&&T.inTunnel(t.d)){const y=T.ceiling(t.d,u);if(this.y>y){this.y=y;if(this.vy>0)this.vy=-.5}}}
 track(){const t=T.toTrack(this.x,this.z);this.d=t.d;this.u=t.u;if(this.grounded)this.surface=this.surf();const W=T.halfW(t.d);if(Math.abs(t.u)>W+26||this.y<T.Yd(t.d)-26){this.emit('lost');this.respawn(8)}}
 respawn(sp=8){const d=Math.max(this.d-2,1);let u=clamp(this.u,-T.halfW(d)+3,T.halfW(d)-3);for(const f of T.feats)if((f.k==='isle')&&d>f.d0-6&&d<f.d1+4)u=f.u+(u<f.u?-1:1)*(f.w+3);
  for(let k=0;k<6;k++){let hit=false;const p=T.place(d,u);T.near(p.x,p.z,o=>{if(Math.hypot(o.x-p.x,o.z-p.z)<o.r+1.2)hit=true});if(!hit)break;u+=u>0?-1.7:1.7}
  const c=this.crank;this.reset(d,u,sp);this.crank=c;this.inv=2.2}
}
// ---- rider brain, shares exactly the same physics as the player
export class Bot{constructor(b,skill,seed){this.b=b;this.skill=skill;this.seed=seed;this.off=(seed%7-3)*1.1;this.t=seed*1.7;this.I={};this.trT=0}
 think(dt,band){const b=this.b,I=this.I;this.t+=dt;const v=b.v,look=5+v*.62,d=b.d+look;let u=T.line(d)*.8+this.off+Math.sin(this.t*.23+this.seed)*1.7;const W=T.halfW(d);
  for(const f of T.feats)if(d>(f.d0??f.d-26)-16&&d<(f.d1??f.d+2)+3){if(f.k==='isle'){const s=(this.seed&1)?1:-1;if(u*s<f.u*s+f.w+2.4)u=f.u+s*(f.w+2.9)}else if(f.k==='shelf'){const up=(this.seed%3)==0;u=up?f.s*(W*.55+1):Math.min(u*f.s,-1.5)*f.s}else if(f.k==='kick'&&(this.seed+(f.d|0))%2)u=f.u}
  u=clamp(u,-W+2,W-2);if(this.av!=null&&Math.abs(u-this.av)<2.6){const s=(b.u>=this.av&&this.av<W-4)||this.av<-W+4?1:-1;u=this.av+s*2.8}
  for(let q=1;q<=3;q++){const p=T.place(b.d+look*q*.55,u);let mv=0;T.near(p.x,p.z,o=>{if(o.t[0]==='s')return;const t=T.toTrack(o.x,o.z),e=u-t.u;if(Math.abs(t.d-(b.d+look*q*.55))<9&&Math.abs(e)<o.r+1.7&&t.d>b.d)mv=(e>=0?1:-1)*(o.r+1.9)+t.u-u});if(mv)u=clamp(u+mv,-W+1,W-1)}
  const p=T.place(d,u);let e=Math.atan2(-(p.x-b.x),-(p.z-b.z))-b.yaw;e=Math.atan2(Math.sin(e),Math.cos(e));I.steer=clamp(-e*3.1-b.yawR*-.22,-1,1);
  const c=Math.abs(T.curv(b.d+v*1.1));const vmax=Math.sqrt(9.2/Math.max(c,.004))*(.92+this.skill*.12);const cap=this.cap||99;I.brake=b.grounded&&(v>vmax+2||(Math.abs(e)>.6&&v>12));if(v>cap&&b.grounded)I.brake=true;I.pedal=!I.brake;I.sprint=band>1.02&&(this.t%9)<3.4;
  b.power=(.80+this.skill*.35)*band;b.dragK=lerp(1.15,.90,this.skill)/(band*band*.5+.5);
  if(!b.grounded){if(b.air<.2)this.plan=b.airLeft();const left=b.airLeft();if(this.plan>1.0&&left>.55&&!b.flipV)I.trick=this.plan>2.0&&this.skill>.6&&(this.seed+(b.d/50|0))%3==0&&b.air<.5?'backflip':['superman','cancan','tabletop','nohander'][(this.seed+(b.d/40|0))%4];else I.trick=null}else I.trick=null;I.hop=false;return I}}
