// The road-sign look shared by the loading screen and the sign that is the home menu: sizes, colours and the rider pictogram.
export const C={yellow:'#f7b50c',red:'#b5151b',green:'#0b7a43',blue:'#1553a6',white:'#eceae3',slate:'#273140',ink:'#14161a',paper:'#fbf8f0'}
export const LEVELS={rookie:['Rookie','Rivals wait for you'],pro:['Pro','A close race to the line'],legend:['Legend','They will not slow down']}
export const SIGN_W=1000
const GAP=12
// Boards from top to bottom, in sign units. Best time only gets a board once there is one.
export function layout(best){
  const rows=[[250,['golden']],[190,['descent']],[190,['start']],[150,Object.keys(LEVELS)],[145,['garage']],[145,['controls','settings']],...(best?[[115,['best']]]:[])]
  const out=[];let y=0
  for(const[h,ids]of rows){const w=(SIGN_W-GAP*(ids.length-1))/ids.length;ids.forEach((id,i)=>out.push({id,x:i*(w+GAP),y,w,h}));y+=h+GAP}
  return{list:out,h:y-GAP}
}
// A rider dropping down a slope, on a 200 x 150 grid: [path, line width, filled]
export const RIDER=[
  ['M8 62 192 142',9],
  ['M76 72a21 21 0 1 1-42 0a21 21 0 1 1 42 0',7],['M156 107a21 21 0 1 1-42 0a21 21 0 1 1 42 0',7],
  ['M55 72 84 87 113 66M84 87 78 62M135 107 113 62 124 57',7],
  ['M84 87 92 64 66 47',12],['M66 47 100 28',16],['M100 28 104 50 121 56',9],
  ['M129 18a13 13 0 1 1-26 0a13 13 0 1 1 26 0',1,1]
]
export const riderSVG=`<svg viewBox="0 0 200 150" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${RIDER.map(([d,w,f])=>`<path d="${d}" stroke-width="${w}"${f?' fill="currentColor"':''}/>`).join('')}</svg>`
