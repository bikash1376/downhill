// Race director: keeps rivals around the player without ever moving one in view. Riders near the player race on merit;
// strays ease off or press on, and every few seconds someone behind launches a real challenge.
import {clamp} from './util.js';import {hAt,place} from './track.js';
// first spot ahead that the terrain hides from the player, otherwise far enough out to be a speck in the haze
function hidden(pd,pu){const a=place(pd-5,pu),ay=hAt(a.x,a.z)+3;for(let g=70;g<150;g+=8){const b=place(pd+g,0),by=hAt(b.x,b.z)+1.9;for(let i=1;i<20;i++){const t=i/20;if(hAt(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t)>ay+(by-ay)*t)return g}}return 150}
const D={rookie:{lo:.76,hi:1.13,fade:.88,every:9,up:1.10},pro:{lo:.82,hi:1.19,fade:.72,every:7.5,up:1.16},legend:{lo:.87,hi:1.26,fade:.52,every:6,up:1.22}};
export class Pack{constructor(diff='pro',rnd=Math.random){this.o=D[diff];this.r=rnd;this.next=8;this.t=0;this.alone=0;this.side=0}
 // bots:[{b,band,tgt,tt,chal}]
 update(dt,pd,FIN,bots,pv=18,pu=0){this.t+=dt;const o=this.o,r=this.r,left=FIN-pd;let ahead=0,close=0;for(const x of bots){const g=x.b.d-pd;if(g>2&&g<55)ahead++;if(Math.abs(g)<40)close++}
  // never alone for more than 15 s: rivals turn up ahead to chase down, or charge from behind the camera
  this.alone=bots.some(x=>{const g=x.b.d-pd;return g>-22&&g<60})?0:this.alone+dt;
  if(this.alone>12&&left>240){this.alone=0;const front=(this.side^=1)===1&&left>420,free=bots.filter(x=>x.b.crash<=0&&(x.b.d-pd<-30||x.b.d-pd>150)).sort((a,b)=>Math.abs(a.b.d-pd)-Math.abs(b.b.d-pd)).slice(0,front?3:2),g0=front?hidden(pd,pu):-30;
   free.forEach((x,i)=>{x.b.d=pd+g0+(front?i*7:-i*6)+2;x.b.u=(i-1)*3.2;x.b.respawn(front?clamp(pv*.8,9,20):clamp(pv+4,12,30));x.b.inv=0;x.chal=front?0:12;x.tgt=front?4+i*9:9+i*7;x.tt=16;x.ease=front?9:0})}
  this.next-=dt;if(this.t>8&&left>260&&(this.next<0||(close<2&&this.next<o.every-2.5))){this.next=o.every*(.7+r()*.7);let n=close<2?2:1+(r()<.45);const c=bots.filter(x=>!x.chal&&x.b.crash<=0&&x.b.d-pd<0).sort((a,b)=>b.b.d-a.b.d).slice(0,5);while(n--&&c.length){const x=c.splice(r()*c.length|0,1)[0];x.chal=9+r()*7;x.tgt=8+r()*16}}
  bots.forEach((x,i)=>{const g=x.b.d-pd;if(x.tgt===undefined){x.tgt=(i/bots.length-.35)*70;x.tt=6+r()*8}
   if(x.chal){x.chal-=dt;if(x.chal<=0){x.chal=0;if(r()<o.fade)x.tgt=-(6+r()*22);x.tt=9+r()*9}}else if((x.tt-=dt)<0){x.tt=9+r()*11;const lead=g>0;x.tgt=lead?(r()<o.fade*.55?-(4+r()*14):12+r()*34):(-8-r()*46);}
   let e=x.tgt-g;const free=Math.abs(g)<22&&!x.chal;let band=1+clamp(e*(free?.0022:.0065),o.lo-1,(x.chal?o.up+.06:o.hi)-1);
   if(left<330)band=1+clamp((band-1)*.35,-.07,.07);if(this.t<5)band=.97+(i%7)*.015;x.band=band;
   // hopelessly dropped riders rejoin well behind the player, out of sight
   if(g<-190&&x.b.crash<=0&&left>300){x.b.d=pd-95-r()*45;x.b.respawn(clamp(16+r()*4,8,22));x.b.inv=0;x.tgt=-6-r()*20;x.tt=12;x.moved=true}
   x.ease=Math.max(0,(x.ease||0)-dt);x.bot.cap=x.ease>0&&g>14?Math.max(8.5,pv*.72):g>45&&left>330?Math.max(8.5,20-(g-45)*.075):99})}}
