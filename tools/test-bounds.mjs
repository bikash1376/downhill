// Steers hard off the course at many places, both sides, on the ground and airborne: the bike must stay inside and slow down.
import {unpackWorld} from '../src/pack-world.js';import fs from 'fs';import zlib from 'zlib';import * as T from '../src/track.js';import {Bike} from '../src/bike.js';
unpackWorld(T,fs.readFileSync('public/world.bin'));T.scatter();T.addBuilt();T.addBuilt();
let worst=0,wd=0,lost=0,runs=0,sp=[],crash=0;for(let d=40;d<3250;d+=35)for(const s of[-1,1])for(const air of[0,1]){const k=new Bike(1);k.reset(d,s*T.halfW(d)*.5,22);k.yaw-=s*.7;const v=22;k.vx=-Math.sin(k.yaw)*v;k.vz=-Math.cos(k.yaw)*v;if(air){k.grounded=false;k.vy=7;k.y+=1}k.inv=99;runs++;
 for(let i=0;i<480;i++){k.step(1/120,{steer:s*.6,pedal:true});const o=Math.abs(k.u)-T.halfW(k.d);if(o>worst){worst=o;wd=k.d}for(const[e]of k.ev){if(e==='lost')lost++;if(e==='crash')crash++}k.ev.length=0}if(Math.abs(k.u)>T.halfW(k.d)+2)sp.push(k.v)}
sp.sort((a,b)=>a-b);console.log('runs',runs,'worst metres outside',worst.toFixed(2),'@d',wd|0,'lost',lost,'crashes',crash,'speed while off-course median',(sp[sp.length>>1]||0).toFixed(1)+' m/s','n',sp.length);
