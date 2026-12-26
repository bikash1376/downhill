import * as THREE from 'three';import {url} from './assets.js';import {H,NX,NZ,X0,D0,heightAt,toTrack} from './track.js';import {patch,U,OPT} from './env.js';import {SKYFN} from './sky.js';
const LAYERS=['trail','grass','leaves','rock','snow','mud'];
async function arrays(aniso){const S=1024,C=new Uint8Array(S*S*4*LAYERS.length),N=new Uint8Array(C.length);const cv=document.createElement('canvas');cv.width=cv.height=S;const g=cv.getContext('2d',{willReadFrequently:true});
 const img=u=>new Promise((r,j)=>{const i=new Image;i.onload=()=>r(i);i.onerror=j;i.src=u});
 const im=await Promise.all(LAYERS.flatMap(l=>[img(url(`tex/${l}_c.avif`)),img(url(`tex/${l}_n.webp`))]));
 im.forEach((i,k)=>{g.drawImage(i,0,0,S,S);(k&1?N:C).set(g.getImageData(0,0,S,S).data,(k>>1)*S*S*4)});
 return[C,N].map((d,k)=>{const t=new THREE.DataArrayTexture(d,S,S,LAYERS.length);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=aniso;if(!k)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t})}
const PARS=(far)=>/*glsl*/`precision highp sampler2DArray;uniform sampler2DArray uTC,uTN;uniform float uMip;${SKYFN}
${far?'varying vec3 vFN;':''}vec3 gN;vec3 gSpec;
void acc(float w,float l,vec2 uv,float str,bool det,inout vec4 A,inout vec3 T,inout float R){vec2 a=dFdx(uv)*uMip${far?'*1.6':''},b=dFdy(uv)*uMip${far?'*1.6':''};if(w<${OPT.treeCast?'.015':'.05'})return;vec3 c=textureGrad(uTC,vec3(uv,l),a,b).rgb;${OPT.detail?'':'c=mix(textureLod(uTC,vec3(.5,.5,l),10.).rgb,c,.8);'}
 float hb=w*(.55+dot(c,vec3(.6)));A+=vec4(c,1.)*hb;if(det){vec3 n=textureGrad(uTN,vec3(uv,l),a,b).rgb;T.xy+=(n.xy*2.-1.)*hb*str;R+=n.z*hb;}else R+=.85*hb;}
void terr(inout vec4 dc){vec3 V=vW-cameraPosition;float dist=length(V);vec2 xz=vW.xz;float d=-vW.z;
 ${far?`vec3 N=normalize(vFN);float dirt=0.,pud=0.;float snow=smoothstep(60.,240.,vW.y-uBaseY+40.+N.y*60.)*smoothstep(.5,.72,N.y);`:
 `vec4 bk=texture2D(uBake,bakeUV(vW));vec4 nr=texture2D(uNrm,bakeUV(vW));bSun=bk.r;bAO=bk.g;float dirt=bk.b,snow=bk.a,pud=nr.a;vec3 N;N.xz=nr.xy*2.-1.;N.y=sqrt(max(.02,1.-dot(N.xz,N.xz)));
 bSun*=${OPT.treeCast?'mix(1.,nr.b,smoothstep(26.,46.,length(vW-uFocus)))':'smoothstep(.12,.88,nr.b)'};bAO*=mix(1.,nr.b,.35);`}
 bool det=dist<${far||!OPT.detail?'1.':OPT.treeCast?'230.':'110.'};vec3 mac=textureLod(uTC,vec3(xz*.011,1.),3.).rgb;float mv=dot(mac,vec3(1.6));${far?'vec3 avg=textureLod(uTC,vec3(.5,.5,1.),10.).rgb;float m2=dot(textureLod(uTC,vec3(xz.yx*.0019+.3,1.),3.).rgb,vec3(1.6));mv=mix(dot(avg,vec3(1.6)),m2,.55);':''}
 float rock=smoothstep(.83,.66,N.y+(mv-.5)*.16);rock=max(rock,(1.-smoothstep(480.,640.,d+mv*90.))*.55*(1.-snow)*(1.-dirt));
 dirt*=1.-rock*.75;snow*=1.-rock*.5;float gr=max(0.,1.-rock-dirt-snow);float fo=smoothstep(1950.,2250.,d+mv*160.)*(1.-smoothstep(3080.,3180.,d))*.85;fo=max(fo,.12);
 vec4 A=vec4(0.);vec3 T=vec3(0.);float R=0.;
 acc(dirt*(1.-pud*.7),0.,xz*.40,1.,det,A,T,R);acc(dirt*pud*.9,5.,xz*.34,.8,det,A,T,R);
 acc(gr*(1.-fo),1.,xz*.21,1.,det,A,T,R);acc(gr*fo,2.,xz*.42,1.1,det,A,T,R);acc(snow,4.,xz*.2,.7,det,A,T,R);
 if(A.a>0.){T/=A.a;}vec3 Tn=vec3(T.x,0.,-T.y);vec3 col=A.rgb;float wa=A.a,ro=R;
 {vec3 an=abs(N);vec2 pw=pow(an.xz+vec2(.001),vec2(5.));pw/=pw.x+pw.y;vec4 B=vec4(0.);vec3 TB;float RB=0.;vec3 q=vW*${far?'.0085':'.15'};
  TB=vec3(0.);acc(rock*pw.x,3.,q.zy,1.2,det,B,TB,RB);vec3 t1=vec3(0.,TB.y,TB.x);TB=vec3(0.);acc(rock*pw.y,3.,q.xy,1.2,det,B,TB,RB);vec3 t2=vec3(TB.x,TB.y,0.);
  if(B.a>0.){float g=dot(B.rgb,vec3(.33));B.rgb=mix(vec3(g),B.rgb,.55)*vec3(.98,.97,1.02);col+=B.rgb;Tn=Tn*wa+(t1+t2);wa+=B.a;Tn/=wa;ro+=RB;}}
 col/=max(wa,.001);ro/=max(wa,.001);
 col*=mix(.72,1.28,smoothstep(.15,.8,mv));col=mix(col,col*vec3(1.10,.96,.72),gr*.6);{float g2=dot(col,vec3(.3,.6,.1));col=mix(vec3(g2),col,1.18);}col*=mix(vec3(.62,.63,.66),vec3(.86,.88,.93),snow);col=mix(col,col*vec3(.86,1.02,.70),gr*(1.-fo)*smoothstep(.62,.3,mv));
 ${far?`float tr=gr*smoothstep(.35,.7,dot(textureLod(uTC,vec3(xz*.004,2.),1.).rgb,vec3(1.4)))*smoothstep(330.,120.,vW.y-uBaseY);col=mix(col,vec3(.20,.13,.035)*(.6+mv),tr*.7);`:''}
 ${far?`if(rock>.04){vec3 w=pow(abs(N),vec3(4.));w/=w.x+w.z+.001;vec3 g1=textureLod(uTN,vec3(vW.zy*vec2(.0061,.0042),3.),1.).rgb*2.-1.,g2=textureLod(uTN,vec3(vW.xy*vec2(.0061,.0042),3.),1.).rgb*2.-1.;Tn+=(vec3(0.,g1.y,g1.x)*w.x+vec3(g2.x,g2.y,0.)*w.z)*rock*1.15;}`:''}
 ${far?'':'{float tm=tunM(vW);if(tm>0.)col=mix(col,vec3(dot(col,vec3(.36)))*vec3(1.02,.98,.93),tm*.75);}'}
 float damp=smoothstep(.02,.5,pud);col*=mix(1.,.5,damp);float wet=smoothstep(.42,.72,pud+(ro-.7)*.25);
 gN=normalize(N+Tn*(1.-wet)*1.15);ro=mix(ro,.32,damp);ro=mix(ro,.05,wet);ro=mix(ro,.55,snow*.8);
 vec3 Vn=-V/dist;vec3 Hh=normalize(Vn+uSunDir);float nh=max(dot(gN,Hh),0.),nl=max(dot(gN,uSunDir),0.),nv=max(dot(gN,Vn),.02);float a=max(ro*ro,.012),a2=a*a;float dd=nh*nh*(a2-1.)+1.;
 float sp=a2/(3.1416*dd*dd)*.25/max(.1,mix(nl*nv,1.,.25));float F=.04+.96*pow(1.-max(dot(Vn,Hh),0.),5.);gSpec=vec3(1.,.80,.56)*4.2*min(sp*F,6.)*nl*bSun;
 if(snow>.2&&dist<40.){float g=fract(sin(dot(floor(vW*42.),vec3(12.9,78.2,37.7)))*43758.5);gSpec+=vec3(2.)*step(.9965,g)*bSun*snow*(1.-dist/40.);}
 if(damp>.02){float fr=.03+.97*pow(1.-nv,5.);vec3 rd=reflect(-Vn,normalize(mix(gN,vec3(0.,1.,0.),wet*.75)));rd.y=abs(rd.y);float tm=tunM(vW);vec3 rc=tm<1.?${OPT.reflect?'skyCol(rd)':'hazeCol(rd)*1.25'}*mix(.35,1.,bAO):vec3(0.);if(tm>0.)rc=mix(rc,tunR(vW,rd),tm);gSpec+=rc*fr*mix(.22,.95,wet);}
 dc.rgb=col;}`;
export async function makeTerrain(scene,q){const [tc,tn]=await arrays(q.lite?4:12);const ht=new THREE.DataTexture(H,NX,NZ,THREE.RedFormat,THREE.FloatType);ht.needsUpdate=true;U.uHt.value=ht;
 const uni={uTC:{value:tc},uTN:{value:tn},uHt:{value:ht},uSkyOff:U.uSkyOff,uSkyTex:U.uSkyTex};
 const mk=far=>patch(new THREE.MeshLambertMaterial({color:0xffffff}),{noBake:true,uniforms:uni,mask:1,
  vpars:far?'varying vec3 vFN;':'attribute vec2 iOff;uniform highp sampler2D uHt;',
  vert:far?'vFN=normal;':`transformed.xz=vec2(iOff.x+position.x,-(iOff.y+position.z));{ivec2 c=ivec2(clamp(vec2(transformed.x-(${X0}.),-transformed.z-(${D0}.)),vec2(0.),vec2(${NX-1}.,${NZ-1}.)));transformed.y=texelFetch(uHt,c,0).r+position.y;}`,
  pars:PARS(far),color:'terr(diffuseColor);',normal:'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);',out:'outgoingLight+=gSpec;'});
 const mat=mk(false),lods=[];const CH=64;
 for(const st of [1,2,4,8,16]){const n=CH/st+1,P=[],I=[];const v=(i,j,y)=>{P.push(i*st,y,j*st);return P.length/3-1};
  for(let j=0;j<n;j++)for(let i=0;i<n;i++)v(i,j,0);for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){const a=j*n+i;I.push(a,a+1,a+n+1,a,a+n+1,a+n)}
  const sk=(f)=>{let p=-1,pa;for(let i=0;i<n;i++){const[a,b]=f(i),t=b*n+a,s=v(a,b,-2-st*1.2);if(p>=0)I.push(pa,t,s,pa,s,p, pa,s,t,pa,p,s);p=s;pa=t}};
  sk(i=>[i,0]);sk(i=>[i,n-1]);sk(i=>[0,i]);sk(i=>[n-1,i]);
  const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(new Float32Array(P.length).map((_,i)=>i%3==1?1:0),3));g.setIndex(I);
  const a=new THREE.InstancedBufferAttribute(new Float32Array(2*400),2);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute('iOff',a);g.instanceCount=0;const m=new THREE.Mesh(g,mat);m.frustumCulled=false;m.receiveShadow=true;scene.add(m);lods.push({m,a,g})}
 const chunks=[];for(let j=0;j*CH<NZ-1;j++)for(let i=0;i*CH<NX-1;i++){let a=1e9,b=-1e9;for(let y=0;y<=CH;y+=4)for(let x=0;x<=CH;x+=4){const h=H[Math.min(NZ-1,j*CH+y)*NX+Math.min(NX-1,i*CH+x)];a=Math.min(a,h);b=Math.max(b,h)}
  const x=X0+i*CH,d=D0+j*CH;chunks.push({x,d,s:new THREE.Sphere(new THREE.Vector3(x+32,(a+b)/2,-(d+32)),Math.hypot(32,32,(b-a)/2+6))})}
 // distant mountains
 const st=30,fx=170,fz=250,P=new Float32Array(fx*fz*3),I=[],SK=1;for(let j=0;j<fz;j++)for(let i=0;i<fx;i++){const ox=(i-fx/2+.5),x=Math.sign(ox)*(Math.abs(ox)*st*.35+Math.pow(Math.abs(ox)/(fx/2),2)*2100),z=1300-j*st*1.0,o=(j*fx+i)*3;let y=heightAt(x,z);if(Math.abs(x)<X0*-1-14&&-z>D0+20&&-z<D0+NZ-30)y-=70;P[o]=x;P[o+1]=y;P[o+2]=z;if(i>=SK&&j>=SK&&i%SK===0&&j%SK===0){const a=j*fx+i,f=fx*SK;I.push(a-f-SK,a-SK,a,a-f-SK,a,a-f)}}
 for(let k=0;k<I.length;k+=3){const t=I[k+1];I[k+1]=I[k+2];I[k+2]=t}
 const fg=new THREE.BufferGeometry();fg.setAttribute('position',new THREE.BufferAttribute(P,3));fg.setIndex(I);fg.computeVertexNormals();const fm=new THREE.Mesh(fg,mk(true));fm.material.side=THREE.DoubleSide;const nn=fg.attributes.normal;if(nn.getY(fx*20+20)<0){for(let i=0;i<nn.array.length;i++)nn.array[i]*=-1}
 fm.frustumCulled=false;scene.add(fm);
 const fr=new THREE.Frustum(),pm=new THREE.Matrix4();
 return{mat,far:fm,update(cam){fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));const n=[0,0,0,0,0];let tris=0;
  for(const c of chunks){if(!fr.intersectsSphere(c.s))continue;const dx=Math.max(0,Math.abs(cam.position.x-c.x-32)-32),dz=Math.max(0,Math.abs(-cam.position.z-c.d-32)-32),D=Math.hypot(dx,dz)*(q.name==='low'?1.35:1);const l=D<48?0:D<150?1:D<420?2:D<1100?3:4;lods[l].a.array[n[l]*2]=c.x;lods[l].a.array[n[l]*2+1]=c.d;n[l]++}
  lods.forEach((l,i)=>{l.g.instanceCount=n[i];l.m.visible=n[i]>0;l.a.needsUpdate=true})}}}
