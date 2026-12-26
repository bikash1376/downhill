import {url} from './assets.js';
import * as THREE from 'three';import {U,HAZE,sunDir,OPT} from './env.js';
export async function makeSky(renderer,scene){const tex=await new THREE.TextureLoader().loadAsync(url('sky/kloppenheim_06_puresky.jpg'));tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=THREE.RepeatWrapping;tex.anisotropy=4;tex.minFilter=THREE.LinearMipmapLinearFilter;U.uSkyTex.value=tex;
 // find the sun column in the photo so its glow lines up with our light
 const c=document.createElement('canvas');c.width=256;c.height=69;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(tex.image,0,0,256,69);const px=g.getImageData(0,0,256,69).data;let sx=0,sw=0;
 for(let y=30;y<69;y++)for(let x=0;x<256;x++){const o=(y*256+x)*4,l=px[o]*1.2-px[o+2]*.7+px[o+1]*.3;if(l>150){const w=(l-150)**2;sx+=x*w;sw+=w}}
 const az=Math.atan2(sunDir.x,-sunDir.z)/6.28318,off=(sw?sx/sw/256:.5)-az;U.uSkyOff={value:off};
 const mat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:U,vertexShader:`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.);gl_Position=p.xyww;}`,
  fragmentShader:`varying vec3 vD;uniform float uTime;${HAZE}${SKYFN}
  void main(){vec3 d=normalize(vD);vec3 c=skyCol(d);float s=max(dot(d,uSunDir),0.);
   c+=vec3(1.,.72,.42)*(pow(s,6.)*.16+pow(s,60.)*.5+pow(s,900.)*5.)+${OPT.clean?'vec3(7.,5.6,3.6)':'vec3(60.,46.,28.)'}*smoothstep(.99955,.99985,s);
   gl_FragColor=vec4(c,1.);}`});
 const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,48,32),mat);mesh.frustumCulled=false;mesh.renderOrder=1000;scene.add(mesh);
 const es=new THREE.Scene(),m2=mesh.clone();m2.material=mat.clone();m2.material.uniforms=U;m2.material.vertexShader=`varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*viewMatrix*vec4(position*50.,1.);}`;m2.material.fragmentShader=mat.fragmentShader.replace(/vec3\((60\.,46\.,28\.|7\.,5\.6,3\.6)\)/,'vec3(9.,7.,4.5)');es.add(m2);
 const pm=new THREE.PMREMGenerator(renderer),rt=pm.fromScene(es,0,.1,100);return{mesh,env:rt.texture}}
export const SKYFN=/*glsl*/`uniform sampler2D uSkyTex;uniform float uSkyOff;
vec3 skyCol(vec3 d){float az=atan(d.x,-d.z)/6.2831853;float el=asin(clamp(d.y,-1.,1.))/3.14159265;float e2=max(el,0.);e2=e2*mix(.62,1.,smoothstep(0.,.45,e2));
 vec2 uv=vec2(az+uSkyOff,clamp((e2-(-.04))/.54,.0,.995));vec3 c=textureLod(uSkyTex,uv,0.).rgb;float l=dot(c,vec3(.3,.6,.1));c*=.62+1.9*smoothstep(.45,1.,l);c=max(mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.55),0.);
 vec3 h=hazeCol(d);c=mix(c,h,smoothstep(.04,-.004,el)*.85);if(el<0.)c=mix(c,h*vec3(.55,.5,.45),smoothstep(0.,-.12,el));return c;}`;
