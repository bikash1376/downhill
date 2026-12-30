// The home menu as a real sign post on the start deck. Each board is a lit mesh; matrix() lines up the page's buttons with it.
import * as THREE from 'three';import {canvasTex} from './props.js';import {C,LEVELS,RIDER,SIGN_W,layout} from './boards.js';
const K=1.4,S=.0024;// texture pixels per unit, metres per unit
const clock=s=>{const t=Math.floor(s*100);return Math.floor(t/6000)+':'+String(Math.floor(t/100)%60).padStart(2,'0')+'.'+String(t%100).padStart(2,'0')};
const rr=(p,x,y,w,h,r)=>{p.moveTo(x+r,y);p.lineTo(x+w-r,y);p.quadraticCurveTo(x+w,y,x+w,y+r);p.lineTo(x+w,y+h-r);p.quadraticCurveTo(x+w,y+h,x+w-r,y+h);p.lineTo(x+r,y+h);p.quadraticCurveTo(x,y+h,x,y+h-r);p.lineTo(x,y+r);p.quadraticCurveTo(x,y,x+r,y);return p};
// text by capital height; long words are squeezed to fit
function text(g,s,x,y,cap,max,align='center',width=''){g.font=`800 ${width} ${cap/.7}px Saira,Arial,sans-serif`;g.textAlign=align;g.textBaseline='alphabetic';const w=g.measureText(s).width,k=Math.min(1,max/w);g.save();g.translate(x,y+cap/2);g.scale(k,1);g.fillText(s,0,0);g.restore();return w*k}
const fill=(g,f)=>{g.beginPath();f();g.fill()};
const gem=(g,x,y,h)=>{const k=h/26;g.save();g.translate(x,y-h/2);g.scale(k,k);for(const[d,c]of[['M10 0 16 7 19 13 10 26 1 13 4 7Z','#d8730f'],['M10 0 16 7 10 9 4 7Z','#fff1cf'],['M16 7 19 13 10 26 10 9Z','#ffd98c']]){g.fillStyle=c;g.fill(new Path2D(d))}g.strokeStyle=C.ink;g.lineWidth=1.6;g.lineJoin='round';g.stroke(new Path2D('M10 0 16 7 19 13 10 26 1 13 4 7Z'));g.restore()};
const LOOK={golden:[C.yellow,C.ink],descent:[C.red,C.paper],start:[C.green,C.paper],garage:[C.yellow,C.ink],controls:[C.white,C.ink],settings:[C.white,C.ink],best:[C.blue,C.paper]};
function paint(g,b,st){const{id,w,h}=b,lv=LEVELS[id],on=st.level===id,[bg,fg]=lv?on?[C.white,C.ink]:[C.slate,C.paper]:LOOK[id],m=h/2;
 g.setTransform(K,0,0,K,0,0);g.fillStyle=bg;g.fillRect(0,0,w,h);
 // rain streaks and a little grime along the edges
 let r=w*7+h+id.length*31;const rnd=()=>(r=(r*16807)%2147483647)/2147483647;for(let i=0;i<w/16;i++){g.fillStyle=`rgba(${rnd()<.6?'20,16,12':'255,255,255'},${rnd()*.05})`;g.fillRect(rnd()*w,rnd()*h*.4,1+rnd()*5,h*(.3+rnd()*.7))}
 const e=g.createLinearGradient(0,0,0,h);e.addColorStop(0,'rgba(255,255,255,.07)');e.addColorStop(.7,'rgba(0,0,0,0)');e.addColorStop(1,'rgba(0,0,0,.14)');g.fillStyle=e;g.fillRect(0,0,w,h);
 g.strokeStyle=fg;g.lineWidth=on?9:6;g.beginPath();rr(g,12,12,w-24,h-24,16);g.stroke();
 g.fillStyle='#8d9196';for(const x of lv||w<600?[]:[34,w-34])fill(g,()=>g.arc(x,m,7,0,7));g.fillStyle=g.strokeStyle=fg;
 if(id==='golden')text(g,'GOLDEN',w/2,m,152,860);
 else if(id==='descent'){g.save();g.translate(62,m-72);g.scale(.96,.96);g.lineCap=g.lineJoin='round';for(const[d,lw,f]of RIDER){const p=new Path2D(d);g.lineWidth=lw;g.stroke(p);if(f)g.fill(p)}g.restore();text(g,'DESCENT',610,m,108,640)}
 else if(id==='start'){const tw=text(g,'PLAY NOW',w/2-55,m,112,720),x=w/2+tw/2+35;g.lineWidth=21;g.lineCap=g.lineJoin='round';g.beginPath();g.moveTo(x,m-50);g.lineTo(x,m+48);g.moveTo(x-40,m+8);g.lineTo(x,m+48);g.lineTo(x+40,m+8);g.stroke()}
 else if(lv){// the piste marks every skier and rider knows
  const x=56,s=21;g.lineWidth=4;g.strokeStyle=on?C.ink:C.paper;g.beginPath();if(id==='rookie'){g.fillStyle='#16a05a';g.arc(x,m,s,0,7)}else if(id==='pro'){g.fillStyle='#2272dd';g.rect(x-s*.9,m-s*.9,s*1.8,s*1.8)}else{g.fillStyle=C.ink;g.moveTo(x,m-s*1.3);g.lineTo(x+s*1.1,m);g.lineTo(x,m+s*1.3);g.lineTo(x-s*1.1,m);g.closePath()}g.fill();g.stroke();g.fillStyle=fg;text(g,lv[0].toUpperCase(),(x+s+w-22)/2+3,m,56,w-x-s-44,'center','condensed')}
 else if(id==='garage'){const n=Math.round(st.bank).toLocaleString('en-US');text(g,'GARAGE',72,m,72,440,'left');const tw=text(g,n,w-72,m,66,300,'right');gem(g,w-72-tw-66,m,68)}
 else if(id==='best'){text(g,'BEST TIME',72,m,50,400,'left');text(g,clock(st.best),w-72,m,58,380,'right')}
 else text(g,id.toUpperCase(),w/2,m,64,w-80)}
export async function makeSign(scene,props){try{await Promise.race([document.fonts.load('800 80px Saira'),new Promise(r=>setTimeout(r,2500))])}catch{}
 const G=new THREE.Group;scene.add(G);const metal=props.std({color:0x7b8187,roughness:.45,metalness:.7},{noBake:1}),rubber=props.std({color:0x101113,roughness:.85},{noBake:1});
 let st={bank:0,best:0,level:'pro',lift:.42},L=null,B=[],key='[false,0.42]';const box=(w,h,d,x,y,z,m)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;G.add(o);return o};
 function build(){for(const o of[...G.children]){G.remove(o);o.geometry.dispose()}B.forEach(b=>{b.mat.map.dispose();b.mat.dispose()});L=layout(st.best);const H=L.h*S,LIFT=st.lift;
  B=L.list.map(b=>{const w=b.w*S,h=b.h*S,sh=rr(new THREE.Shape,0,0,w,h,24*S),geo=new THREE.ShapeGeometry(sh,5),uv=geo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/w,uv.getY(i)/h);
   const tex=canvasTex(Math.round(b.w*K),Math.round(b.h*K),g=>paint(g,b,st)),mat=props.std({map:tex,roughness:.5},{noBake:1,out:'outgoingLight+=diffuseColor.rgb*.6;'});
   const o=new THREE.Mesh(new THREE.ExtrudeGeometry(sh,{depth:.022,bevelEnabled:false,curveSegments:5}).translate(0,0,-.024),metal),f=new THREE.Mesh(geo,mat);o.add(f);f.receiveShadow=o.castShadow=true;o.position.set((b.x-SIGN_W/2)*S,LIFT+H-(b.y+b.h)*S,0);G.add(o);return{...b,o,mat,tex,k:0,hot:false}});
  for(const x of[-.72,.72]){box(.075,H+LIFT-.12,.075,x,(H+LIFT-.12)/2,-.075,metal);box(.34,.13,1.0,x,.065,-.075,rubber)}}
 build();
 return{group:G,get boards(){return L},
  // lift is the clearance under the lowest board
  set(n){Object.assign(st,n);const k=JSON.stringify([!!st.best,st.lift]);if(k!==key){key=k;build();return}for(const b of B){const c=b.tex.image;paint(c.getContext('2d'),b,st);b.tex.needsUpdate=true}},
  hot(id,on){for(const b of B)b.hot=on&&b.id===id},
  update(dt){for(const b of B){b.k+=((b.hot?1:0)-b.k)*(1-Math.exp(-14*dt));b.o.position.z=b.k*.07;b.mat.color.setScalar(1+b.k*.28)}},
  // page pixels -> boards: sign units, through the sign and the camera, to the viewport, as a CSS matrix
  matrix(cam,w,h){G.updateMatrixWorld();const m=new THREE.Matrix4().set(w/2,0,0,w/2,0,-h/2,0,h/2,0,0,1,0,0,0,0,1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse).multiply(G.matrixWorld).multiply(new THREE.Matrix4().set(S,0,0,-SIGN_W/2*S,0,-S,0,st.lift+L.h*S,0,0,1,0,0,0,0,1)),e=m.elements;e[8]=e[9]=e[11]=0;e[10]=1;e[2]=e[6]=e[14]=0;const q=1/e[15];return`matrix3d(${e.map(v=>+(v*q).toPrecision(9)).join()})`}}}
