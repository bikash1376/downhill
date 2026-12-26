// Shared world lighting: baked sun/AO lookup, sky ambient and sun-tinted height haze injected into every material.
import * as THREE from 'three';import {SUN,NX,NZ,X0,D0,BAKE,NRM,TUN,Yd} from './track.js';
// per-tier shader switches, set before any material is built
export const OPT={clip:true,treeCast:true};
export const sunDir=new THREE.Vector3(...SUN);
export const U={uBake:{value:null},uNrm:{value:null},uSky:{value:new THREE.Color(.50,.62,.86)},uGnd:{value:new THREE.Color(.30,.22,.14)},uSunDir:{value:sunDir},uTime:{value:0},uSkyTex:{value:null},uFocus:{value:new THREE.Vector3()},uBaseY:{value:900},uClipY:{value:-1e6},uFrame:{value:0},uMip:{value:1},uPl:{value:new THREE.Vector3},uHt:{value:null},uGrassC:{value:new THREE.Vector3()}};
const dt=(a)=>{const t=new THREE.DataTexture(a,NX,NZ,THREE.RGBAFormat);t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t};
export function initEnv(){U.uBake.value=dt(BAKE);U.uNrm.value=dt(NRM)}
export const HAZE=/*glsl*/`
uniform vec3 uSunDir;uniform float uBaseY;
vec3 hazeCol(vec3 d){float s=max(dot(d,uSunDir),0.);return mix(vec3(.20,.31,.50),vec3(.46,.40,.38),pow(s,2.5)*.8)+vec3(1.05,.64,.30)*pow(s,10.)*.5;}
vec3 haze(vec3 c,vec3 w){vec3 V=w-cameraPosition;float l=length(V);vec3 d=V/l;
 float mid=uBaseY-(w.y+cameraPosition.y)*.5;float den=mix(.00026,.00085,smoothstep(-60.,170.,mid));
 float f=1.-exp(-max(l-14.,0.)*den);return mix(c,hazeCol(d),min(f,.965));}
`;
const PARS=/*glsl*/`varying vec3 vW;uniform sampler2D uBake;uniform sampler2D uNrm;uniform vec3 uSky,uGnd,uFocus;uniform float uTime,uClipY;float bSun=1.,bAO=1.;
vec2 bakeUV(vec3 w){return vec2(w.x-(${X0}.)+.5,-w.z-(${D0}.)+.5)/vec2(${NX}.,${NZ}.);}
${HAZE}
float tunM(vec3 w){float d=-w.z;float t=(d-${TUN.d0}.)/${TUN.d1-TUN.d0}.;return smoothstep(0.,.05,t)*(1.-smoothstep(.95,1.,t))*step(w.y,mix(${Yd(TUN.d0).toFixed(1)},${Yd(TUN.d1).toFixed(1)},t)+10.8);}
vec3 lampL(vec3 w){float d=-w.z;float a=pow(.5+.5*cos((d-${TUN.d0+7}.)*6.28318/14.),4.);return vec3(1.,.66,.34)*(a*2.6+.12)*tunM(w);}`;
let lb;
const lights=()=>lb||(lb=THREE.ShaderChunk.lights_fragment_begin.replaceAll('RE_Direct( directLight,','directLight.color*=bSun;RE_Direct( directLight,'));
export function patch(m,o={}){const prev=m.onBeforeCompile;
 m.onBeforeCompile=(s,r)=>{Object.assign(s.uniforms,U,{uMask:{value:o.mask??1},...(o.uniforms||{})});
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;uniform float uTime;uniform vec3 uPl;'+(o.fade?'varying float vFd;':'')+(o.vpars||'')).replace('#include <begin_vertex>','#include <begin_vertex>\n'+(o.vert||''))
   .replace('#include <project_vertex>',(o.project||'#include <project_vertex>')+`
   ${o.fade?'vFd='+o.fade+';':''}
   {vec4 q=vec4(transformed,1.);
   #ifdef USE_INSTANCING
   q=instanceMatrix*q;
   #endif
   vW=(modelMatrix*q).xyz;}`);
  const std=m.isMeshStandardMaterial;
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uMask;'+(o.fade?'varying float vFd;uniform float uFrame;':'')+PARS+(o.pars||''))
   .replace(/vec4 diffuseColor = vec4\( diffuse, opacity \);/,`vec4 diffuseColor = vec4( diffuse, opacity );${OPT.clip?'if(vW.y<uClipY)discard;':''}${o.fade?'{float ig=fract(52.9829189*fract(dot(gl_FragCoord.xy+uFrame*5.588238,vec2(.06711056,.00583715))));if(vFd<0.?ig<=1.+vFd:ig>=vFd)discard;}':''}
   ${o.noBake?'':`{vec4 bk=texture2D(uBake,bakeUV(vW));bSun=bk.r;bAO=mix(bk.g,1.,.4);${o.treeShade?'bSun*=mix(1.,texture2D(uNrm,bakeUV(vW)).b,.5);':''}}`}`)
   .replace('#include <map_fragment>',THREE.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )','texture2D( map, vMapUv, -.9 )'))
   .replace('#include <color_fragment>','#include <color_fragment>\n'+(o.color||''))
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+(o.normal||''))
   .replace('#include <lights_fragment_begin>',lights())
   .replace('#include <lights_fragment_maps>',std?'#include <lights_fragment_maps>\n{float tm=tunM(vW);radiance*=mix(1.,.12,tm);irradiance+=lampL(vW)*2.;}radiance*=mix(.25,1.,bSun*.6+.4*bAO);':`{vec3 wn=inverseTransformDirection(normal,viewMatrix);irradiance+=mix(uGnd,uSky,wn.y*.5+.5)*3.14159*bAO*mix(1.,.10,tunM(vW))+lampL(vW)*2.4;}\n#include <lights_fragment_maps>`)
   .replace('#include <opaque_fragment>',(o.out||'')+'\n#include <opaque_fragment>')
   .replace('#include <fog_fragment>',`gl_FragColor.rgb=haze(gl_FragColor.rgb,vW);${o.mask!==undefined?'gl_FragColor.a=uMask;':''}`);
  if(prev)prev(s,r)};
 const k=JSON.stringify([o.mask,o.noBake,o.fade,o.treeShade,o.vpars,o.vert,o.project,o.color,o.normal,o.out,o.pars]);m.customProgramCacheKey=()=>k;m.fog=false;return m}
export const instShadow=m=>m;
