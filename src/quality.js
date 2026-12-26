// Quality tiers. Resolution then adapts continuously to hold frame rate.
const P={low:{msaa:0,lite:1,min:.52,max:1,shadow:1024,trees:33,far:900,grass:1500,grassR:24,reflect:0,taps:4,maxDpr:1.6,bodyHi:5,parts:800,rays:1},
 medium:{msaa:0,lite:0,min:.52,max:1,shadow:1536,trees:65,far:1100,grass:2600,grassR:30,reflect:.35,taps:7,maxDpr:2,bodyHi:12,parts:1200,rays:1},
 high:{msaa:0,min:.52,max:1,shadow:2048,trees:95,far:1500,grass:6500,grassR:44,reflect:.5,taps:10,maxDpr:2.5,bodyHi:25,parts:1200,rays:1},
 ultra:{msaa:0,min:.52,max:1,shadow:4096,trees:150,far:2200,grass:14000,grassR:62,reflect:.75,taps:14,maxDpr:3,bodyHi:60,parts:2000,rays:1}};
export function pickQuality(gl){const q=new URLSearchParams(location.search).get('q')||localStorage.gdQuality;if(P[q])return{name:q,...P[q]};
 const e=gl.getExtension('WEBGL_debug_renderer_info'),s=(e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER))+'';
 const phone=matchMedia('(pointer: coarse)').matches&&!/Intel|NVIDIA|GeForce|Radeon|AMD/i.test(s);
 if(phone){const old=/Mali-[GT][3-6]\d(?!\d)|Adreno.*[3-5]\d\d|PowerVR/i.test(s)||(navigator.deviceMemory||8)<4;return{name:'low',...P.low,mobile:true,maxDpr:old?1.25:2,trees:old?26:33,shadow:old?768:1024,auto:true,gpu:s}}
 const n=/SwiftShader|Basic Render|UHD Graphics 6|HD Graphics [2-6]|Mali-G[35]|Adreno.*[56]\d\d/i.test(s)?'low':/RTX|RX [67]\d|Apple M[1-9]|Arc/i.test(s)?'high':/Intel|Iris|Vega|Radeon\(TM\) Graphics/i.test(s)?'medium':'high';
 return{name:n,...P[n],auto:true,gpu:s}}
