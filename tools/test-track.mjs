import * as T from '../src/track.js';let t=performance.now();const lap=n=>{const x=performance.now();console.log(n,(x-t|0)+'ms');t=x};
T.buildHeights();lap('heights');T.scatter();lap('scatter');T.bake();lap('bake');
let bad=0,mx=0;for(let i=0;i<4000;i++){const d=Math.random()*3300,u=(Math.random()*2-1)*20,p=T.place(d,u),q=T.toTrack(p.x,p.z),e=Math.hypot(q.d-d,q.u-u);mx=Math.max(mx,e);if(e>.05)bad++}
console.log('roundtrip bad',bad,'max',mx.toFixed(3));for(const h of T.H)if(!isFinite(h))throw'nan';
console.log('trees',T.trees.length,'rocks',T.rocks.length,'bushes',T.bushes.length,'fences',T.fences.map(f=>f.s+':'+f.d0+'-'+f.d1).join(' '));
let cm=0,cc=0;for(let d=0;d<3400;d++){cm=Math.max(cm,Math.abs(T.cx(d)));cc=Math.max(cc,Math.abs(T.curv(d)))}console.log('max|cx|',cm.toFixed(0),'max curv',cc.toFixed(4),'drop',(T.Yd(0)-T.Yd(3310)).toFixed(0));
