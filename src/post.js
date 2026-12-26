// Cinematic pipeline: HDR scene -> bloom + god rays -> reprojection motion blur (riders masked sharp) -> filmic grade
import * as THREE from 'three';import {sunDir,U} from './env.js';
const VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Post{constructor(r,q){this.r=r;this.q=q;this.scale=1;this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);this.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));this.quad.frustumCulled=false;this.sc=new THREE.Scene();this.sc.add(this.quad);
  const o={type:THREE.HalfFloatType,depthBuffer:false,generateMipmaps:false};this.clean=!!q.clean;this.rt=this.clean?new THREE.WebGLRenderTarget(4,4,{format:THREE.RGBFormat,type:THREE.UnsignedInt101111Type,samples:q.msaa,resolveDepthBuffer:false}):new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:q.msaa,depthTexture:new THREE.DepthTexture(4,4,THREE.UnsignedIntType)});
  this.mips=[...Array(6)].map(()=>new THREE.WebGLRenderTarget(4,4,o));this.ups=[...Array(5)].map(()=>new THREE.WebGLRenderTarget(4,4,o));this.ray=new THREE.WebGLRenderTarget(4,4,o);this.ray0=new THREE.WebGLRenderTarget(4,4,o);
  const M=(f,u)=>new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:'varying vec2 v;'+f,uniforms:u,depthTest:false,depthWrite:false});
  this.down=M(`uniform sampler2D t;uniform vec2 px;uniform float first;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i&1)==0?-1.:1.)*px;vec3 s=min(texture2D(t,v+o).rgb,vec3(40.));if(first>.5){float l=max(s.r,max(s.g,s.b));s*=smoothstep(.9,2.6,l);s/=1.+l*.06;}c+=s;}gl_FragColor=vec4(c*.25,1.);}`,{t:{value:null},px:{value:new THREE.Vector2},first:{value:0}});
  this.up=M(`uniform sampler2D t,b;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=texture2D(t,v+vec2(x,y)*px).rgb*w;}gl_FragColor=vec4(c/16.*.95+texture2D(b,v).rgb,1.);}`,{t:{value:null},b:{value:null},px:{value:new THREE.Vector2}});
  this.rays=M(`uniform sampler2D t,dep;uniform vec2 sun;uniform float on,second;void main(){vec2 dv=(sun-v)*(.75/float(RT));vec3 c=vec3(0.);if(second>.5){dv/=float(RT);for(int i=0;i<RT;i++)c+=texture2D(t,v+dv*float(i)).rgb;gl_FragColor=vec4(c/float(RT),1.);return;}vec2 p=v;float w=1.;for(int i=0;i<RT;i++){float s=step(.99999,texture2D(dep,p).r);c+=min(texture2D(t,p).rgb,vec3(3.))*s*w*(14./float(RT));w*=pow(.93,14./float(RT));p+=dv;}float r=length((sun-v)*vec2(1.6,1.));gl_FragColor=vec4(c/14.*on*exp(-r*1.7),1.);}`,{t:{value:null},dep:{value:null},sun:{value:new THREE.Vector2},on:{value:0},second:{value:0}});
  this.tex=[0,1].map(()=>new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,depthBuffer:false,generateMipmaps:false}));this.ti=0;this.jf=0;
  this.taa=M(`uniform sampler2D t,dep,hist;uniform mat4 inv,prev;uniform vec2 px,jit,opx;uniform float reset;
  vec3 T(vec3 c){c=max(c,0.);return sqrt(c/(1.+max(c.r,max(c.g,c.b))));}
  vec4 H(vec2 u){vec2 s=u/opx,c=floor(s-.5)+.5,f=s-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2;vec2 a=(c-1.)*opx,b=(c+2.)*opx,m=(c+w2/w)*opx;
   vec4 r=texture2D(hist,m)*w.x*w.y;float k=w.x*w.y;r+=texture2D(hist,vec2(m.x,a.y))*w.x*w0.y;k+=w.x*w0.y;r+=texture2D(hist,vec2(a.x,m.y))*w0.x*w.y;k+=w0.x*w.y;r+=texture2D(hist,vec2(b.x,m.y))*w3.x*w.y;k+=w3.x*w.y;r+=texture2D(hist,vec2(m.x,b.y))*w.x*w3.y;k+=w.x*w3.y;return max(r/k,0.);}
  void main(){vec2 u=v+jit*px;vec2 q=u/px,b=floor(q)+.5;vec3 mn=vec3(9.),mx=vec3(-9.),s=vec3(0.),m1=vec3(0.),m2=vec3(0.);float W=0.,z=1.,mk=1.;
   for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
   #if LITE
   if(x!=0&&y!=0)continue;
   #endif
   vec2 p=b+vec2(x,y);vec4 c=texelFetch(t,clamp(ivec2(p),ivec2(0),textureSize(t,0)-1),0);vec3 k=T(min(c.rgb,vec3(60.)));vec2 d=p-q;float w=exp(-dot(d,d)*2.3);s+=k*w;W+=w;m1+=k;m2+=k*k;
   #if LITE
   if(x==0&&y==0)
   #else
   if(x==0||y==0)
   #endif
   {z=min(z,texelFetch(dep,clamp(ivec2(p),ivec2(0),textureSize(t,0)-1),0).r);}if(x==0&&y==0)mk=c.a;}
   s/=W;
   #if LITE
   m1/=5.;m2/=5.;
   #else
   m1/=9.;m2/=9.;
   #endif
   vec3 sd=sqrt(max(m2-m1*m1,0.));mn=m1-sd*1.25;mx=m1+sd*1.25;
   vec4 w=inv*vec4(v*2.-1.,z*2.-1.,1.);vec4 p=prev*vec4(w.xyz/w.w,1.);vec2 pu=mk<.5?v:p.xy/p.w*.5+.5;vec2 off=(b-q);float conf=exp(-dot(off,off)*1.6);
   float a=mk<.5?.34:mix(.045,.13,conf);if(reset>.5||pu.x<0.||pu.y<0.||pu.x>1.||pu.y>1.)a=1.;vec3 h=H(pu).rgb;vec3 cc=.5*(mx+mn),e=.5*(mx-mn)+1e-4,dv=h-cc;vec3 au=abs(dv/e);float mm=max(au.x,max(au.y,au.z));if(mm>1.)h=cc+dv/mm;
   gl_FragColor=vec4(mix(h,s,a),mk);}`,{t:{value:null},dep:{value:null},hist:{value:null},inv:{value:new THREE.Matrix4},prev:{value:new THREE.Matrix4},px:{value:new THREE.Vector2},opx:{value:new THREE.Vector2},jit:{value:new THREE.Vector2},reset:{value:1}});
  this.rays.defines={RT:q.lite?8:14};this.taa.defines={LITE:q.lite?1:0};this.fin=M(`${q.clean?'vec4 F(sampler2D s,vec2 u){vec3 c=texture2D(s,u).rgb;return vec4(sqrt(c/(1.+max(c.r,max(c.g,c.b)))),1.);}':'vec4 F(sampler2D s,vec2 u){return texture2D(s,u);}'}vec4 X(vec4 c){c.rgb*=c.rgb;c.rgb/=max(1.-max(c.r,max(c.g,c.b)),.008);return c;}vec4 D(sampler2D s,vec2 u){return X(texture2D(s,u));}uniform sampler2D t,dep,bl,ry;uniform mat4 inv,prev;uniform float shut,time,boost,flash,wet;uniform vec2 px;uniform vec3 tint;
  vec3 aces(vec3 x){x*=.82;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
  void main(){vec4 c0=F(t,v);
   {vec3 A=F(t,v+vec2(px.x,0.)).rgb,B=F(t,v-vec2(px.x,0.)).rgb,C=F(t,v+vec2(0.,px.y)).rgb,E=F(t,v-vec2(0.,px.y)).rgb;vec3 mn=min(c0.rgb,min(min(A,B),min(C,E))),mx=max(c0.rgb,max(max(A,B),max(C,E)));
   vec3 k=sqrt(clamp(min(mn,1.-mx)/max(mx,1e-3),0.,1.))*-SHARP;c0.rgb=clamp(((A+B+C+E)*k+c0.rgb)/(1.+4.*k),mn*.92,mx*1.04);}
   c0=X(c0);vec3 c=c0.rgb;
   #if TAPS>0
   float z=texture2D(dep,v).r;
   vec4 w=inv*vec4(v*2.-1.,z*2.-1.,1.);vec4 p=prev*vec4(w.xyz/w.w,1.);vec2 vel=(v-(p.xy/p.w*.5+.5))*shut;float ln=length(vel);vel*=min(1.,.03/max(ln,1e-5))*smoothstep(.10,.55,length((v-.5)*vec2(1.5,1.2)));
   if(c0.a>.5&&length(vel/px)>1.2){float j=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*.7;vec3 s=c;float n=1.;for(int i=0;i<TAPS;i++){vec4 q=D(t,v+vel*((float(i)+.5+j)/float(TAPS)-.5));float k=step(.5,q.a);s+=min(q.rgb,vec3(12.))*k;n+=k;}c=s/n;}
   #endif
   vec2 e=v-.5;float r2=dot(e,e);
   ${q.fx?.glow===0?'':'c+=texture2D(bl,v).rgb*.085+texture2D(ry,v).rgb*vec3(1.,.8,.55)*.62;'}
   c*=1.04;c=aces(c);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.16);
   c=mix(c*vec3(.95,.985,1.06),c*vec3(1.045,1.,.94),smoothstep(.1,.7,l));c=mix(c,c*c*(3.-2.*c),.34);
   c*=1.-r2*mix(.75,1.1,boost);c+=tint*flash;c=pow(max(c,0.),vec3(1./2.2));c+=(h(gl_FragCoord.xy+time)-.5)*.004;gl_FragColor=vec4(c,1.);}`,
   {t:{value:null},dep:{value:null},bl:{value:null},ry:{value:null},inv:{value:new THREE.Matrix4},prev:{value:new THREE.Matrix4},shut:{value:.5},time:{value:0},boost:{value:0},flash:{value:0},wet:{value:0},tint:{value:new THREE.Color(1,1,1)},px:{value:new THREE.Vector2}});
  this.fin.defines={TAPS:q.taps,SHARP:q.clean?'.13':q.lite?'.19':'.165'};this.vp=new THREE.Matrix4;this.pv=new THREE.Matrix4;this.has=false;this.v=new THREE.Vector3}
 size(w,h){this.W=w;this.H=h;this.resize()}
 resize(){this.tex.forEach(x=>{if(x.width!==this.W||x.height!==this.H){x.setSize(this.W,this.H);this.has=false}});const w=Math.max(16,this.W*this.scale|0),h=Math.max(16,this.H*this.scale|0);this.rt.setSize(w,h);let a=w>>1,b=h>>1;this.mips.forEach((m,i)=>{m.setSize(Math.max(2,a),Math.max(2,b));if(i<5)this.ups[i].setSize(Math.max(2,a),Math.max(2,b));if(i===1)for(const x of[this.ray,this.ray0])x.setSize(Math.max(2,a),Math.max(2,b));a>>=1;b>>=1})}
 pass(m,t){this.quad.material=m;this.r.setRenderTarget(t);this.r.render(this.sc,this.cam)}
 render(scene,cam,dt,time){this.tick();this.draw(scene,cam,dt,time);if(this.qa){this.gl.endQuery(this.X.TIME_ELAPSED_EXT);this.qp.push(this.qa);this.qa=null}}
 tick(){const g=this.gl||(this.gl=this.r.getContext());if(this.X===undefined){this.X=g.getExtension('EXT_disjoint_timer_query_webgl2');this.qp=[];this.gpu=0;this.gn=0}const X=this.X;if(!X)return;while(this.qp.length&&g.getQueryParameter(this.qp[0],g.QUERY_RESULT_AVAILABLE)){const k=this.qp.shift(),bad=g.getParameter(X.GPU_DISJOINT_EXT),t=g.getQueryParameter(k,g.QUERY_RESULT)/1e6;g.deleteQuery(k);if(!bad&&t>.2&&t<200){this.gpu=this.gpu?this.gpu+(t-this.gpu)*.08:t;this.gn++}}
  if(this.qp.length<4){this.qa=g.createQuery();g.beginQuery(X.TIME_ELAPSED_EXT,this.qa)}}
 glow(cam,rays){const d=this.down.uniforms;let src=this.rt;
  this.mips.forEach((m,i)=>{d.t.value=src.texture;d.px.value.set(.5/src.width,.5/src.height);d.first.value=i?0:1;this.pass(this.down,m);src=m});
  let u=this.mips[5];for(let i=4;i>=0;i--){const q=this.up.uniforms;q.t.value=u.texture;q.b.value=this.mips[i].texture;q.px.value.set(1/u.width,1/u.height);this.pass(this.up,this.ups[i]);u=this.ups[i]}
  this.v.copy(cam.position).addScaledVector(sunDir,1000).project(cam);const f=cam.getWorldDirection(new THREE.Vector3).dot(sunDir);const y=this.rays.uniforms;y.t.value=this.rt.texture;y.dep.value=this.rt.depthTexture;y.sun.value.set(this.v.x*.5+.5,this.v.y*.5+.5);y.on.value=Math.max(0,Math.min(1,f*2.2-.7));if(rays&&(y.on.value>0||this.rayOn)){y.second.value=0;this.pass(this.rays,this.ray0);y.second.value=1;y.t.value=this.ray0.texture;this.pass(this.rays,this.ray)}this.rayOn=y.on.value>0;}
 samples(n){if(this.rt.samples!==n){this.rt.dispose();this.rt.samples=n;this.gn=0}}
 // clean mode: full resolution, hardware edge smoothing, one finishing pass; nothing is carried over between frames
 drawClean(scene,cam,time){const r=this.r;U.uMip.value=1;r.setRenderTarget(this.rt);r.clear();r.render(scene,cam);if(this.q.fx.glow)this.glow(cam,false);const F=this.fin.uniforms;F.t.value=this.rt.texture;F.bl.value=this.ups[0].texture;F.ry.value=this.ray.texture;F.px.value.set(1/this.rt.width,1/this.rt.height);F.time.value=time%10;this.has=true;this.pass(this.fin,null)}
 draw(scene,cam,dt,time){if(this.clean)return this.drawClean(scene,cam,time);const r=this.r;const hal=(i,b)=>{let f=1,x=0;while(i>0){f/=b;x+=f*(i%b);i=i/b|0}return x};this.jf=this.jf%16+1;const jx=hal(this.jf,2)-.5,jy=hal(this.jf,3)-.5,pm=cam.projectionMatrix.elements;U.uFrame.value=this.jf;
  this.vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);const o8=pm[8],o9=pm[9];pm[8]-=jx*2/this.rt.width;pm[9]-=jy*2/this.rt.height;r.setRenderTarget(this.rt);r.clear();r.render(scene,cam);pm[8]=o8;pm[9]=o9;
  const X=this.taa.uniforms;if(!this.has)this.pv.copy(this.vp);X.t.value=this.rt.texture;X.dep.value=this.rt.depthTexture;X.hist.value=this.tex[this.ti].texture;X.inv.value.copy(this.vp).invert();X.prev.value.copy(this.pv);X.px.value.set(1/this.rt.width,1/this.rt.height);X.opx.value.set(1/this.W,1/this.H);X.jit.value.set(jx,jy);X.reset.value=this.has?0:1;U.uMip.value=this.scale*.72;this.ti^=1;this.pass(this.taa,this.tex[this.ti]);if(this.q.fx.glow)this.glow(cam,true);
  const F=this.fin.uniforms;F.inv.value.copy(this.vp).invert();F.prev.value.copy(this.pv);this.has=true;
  F.t.value=this.tex[this.ti].texture;F.dep.value=this.rt.depthTexture;F.bl.value=this.ups[0].texture;F.ry.value=this.ray.texture;F.px.value.set(1/this.W,1/this.H);F.time.value=time%10;F.shut.value=Math.min(.22,.0022/Math.max(dt,.004));
  this.pass(this.fin,null);this.pv.copy(this.vp)}}
