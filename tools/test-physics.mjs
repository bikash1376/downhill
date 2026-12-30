// Headless race: 10 bots, checks finish times, crashes, jumps, energy sanity, drivetrain lock.
import * as T from '../src/track.js';import {Bike,Bot,WR} from '../src/bike.js';
T.buildHeights();T.scatter();T.bake();const names=[];const R=[...Array(10)].map((_,i)=>{const b=new Bike(i);b.soft=true;b.reset(-2-(i%2),-8.1+i*1.8,0);return{b,bot:new Bot(b,.35+i*.065,i+1),fin:0,cr:{},air:0,jumps:[],lost:0,top:0,maxVn:0,ped:0,g:0}});
const dt=1/120;let t=0,cadErr=0,cn=0;const trace=[];for(;t<330&&R.some(r=>!r.fin);t+=dt){for(const r of R){if(r.fin)continue;const b=r.b;b.step(dt,r.bot.think(dt,1));r.top=Math.max(r.top,b.v);if(b.pedalling&&b.v>4){r.ped+=dt}
  if(!b.grounded)r.air+=dt;for(const[e,a]of b.ev){if(e==='crash'){const k=a.why+'@'+(b.d/10|0)*10;r.cr[k]=(r.cr[k]||0)+1}if(e==='lost')r.lost++;if(e==='land'){r.maxVn=Math.max(r.maxVn,a.vn);if(a.air>.35)r.jumps.push([b.d|0,+a.air.toFixed(2),+a.vn.toFixed(1)])}}b.ev.length=0;
  if(b.d>=T.FIN)r.fin=t;if(r===R[5]&&(t*120|0)%600===0)trace.push(`${t|0}s d${b.d|0} v${(b.v*2.237)|0}mph g${b.gear} cad${(b.cad*9.55)|0}rpm ${b.grounded?b.surface:'air'}`)}}
for(const r of R)console.log(r.fin.toFixed(1)+'s','top',(r.top*2.237|0)+'mph','air',(r.air).toFixed(0)+'s','jumps',r.jumps.length,'maxVn',r.maxVn.toFixed(1),'pedal',r.ped.toFixed(0)+'s lost',r.lost,JSON.stringify(r.cr),r.fin?'':'STUCK d='+(r.b.d|0)+' u='+(r.b.u|0));
console.log(trace.join('\n'));console.log('r5 jumps',JSON.stringify(R[5].jumps));
