import './ui.css'

const clamp = n => Math.max(0, Math.min(1, Number(n) || 0))
const num = n => Math.round(Number(n) || 0).toLocaleString('en-US')
const clock = seconds => {
  const t = Math.floor(Math.max(0, Number(seconds) || 0) * 100)
  return Math.floor(t / 6000) + ':' + String(Math.floor(t / 100) % 60).padStart(2, '0') + '.' + String(t % 100).padStart(2, '0')
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';')
const title = '<h1 class="gd-title" aria-label="Golden Descent"><span><i>Golden</i></span><span><i>Descent</i></span></h1>'
const ord = n => n+(n%10===1&&n!==11?'st':n%10===2&&n!==12?'nd':n%10===3&&n!==13?'rd':'th')
const coin = '<svg class="gd-gem" viewBox="0 0 20 26" aria-hidden="true"><path d="M10 0 16 7 19 13 10 26 1 13 4 7Z" fill="#f29a22"/><path d="M10 0 16 7 10 9 4 7Z" fill="#ffe0a0"/><path d="M4 7 10 9 10 26 1 13Z" fill="#d8730f"/><path d="M16 7 19 13 10 26 10 9Z" fill="#ffb84a"/></svg>'
const controls = [
  ['W','Pedal'],['A D','Steer'],['S','Brake'],['Shift','Nitro'],['Space','Hold, then let go to jump'],['Space in the air','Backflip. Keep holding for doubles and triples'],
  ['F','Hit a rider beside you, or throw a bottle'],['J K L I','Superman, can-can, tabletop, no-hander'],['C','Change camera'],['R','Back to the trail'],['Esc','Pause']
]
const touchControls = [
  ['Left side','Drag to steer. The bike pedals itself'],['Arrow','Hold, then let go to jump. In the air it flips'],['Bolt','Nitro'],['Disc','Brake'],['Hit','Appears beside a rival'],['Bottle','Tap to throw it']
]
const levels = {rookie:['Rookie','Rivals wait for you'],pro:['Pro','A close race to the line'],legend:['Legend','They will not slow down']}
const button = (id,label,primary=false) => `<button type="button" data-action="${id}" class="${primary?'gd-primary':''}">${label}</button>`
const options = (list,value) => list.map(v => `<option value="${v}" ${v===value?'selected':''}>${v}</option>`).join('')
const meter = (id,label) => `<label>${label}<span><i data-id="${id}"></i></span></label>`
const hidden = (el,h) => { if (el.hidden !== h) el.hidden = h }

export class UI {
  constructor(root,{profile,length}) {
    this.difficulty = 'pro'
    this.queue = []
    this.cache = new Map()
    const points = profile?.length > 1 ? profile : [1,0]
    const path = points.map((h,i) => (i?'L':'M') + (6+34*clamp(h)) + ' ' + (200*i/(points.length-1))).join(' ')
    this.courseX = p => {
      const index = clamp(p)*(points.length-1), i = Math.floor(index)
      return 6+34*(clamp(points[i])*(1-index+i)+clamp(points[i+1])*(index-i))
    }
    this.length = length
    this.pts = points.map((h,i)=>[100*i/(points.length-1),14+(1-clamp(h))*72])
    const ln=this.pts.map((q,i)=>(i?'L':'M')+q[0].toFixed(2)+' '+q[1].toFixed(2)).join('')
    this.hill = `<div class="gd-hill" aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path class="gd-ground" d="${ln}L100 101L0 101Z"/><path class="gd-line" d="${ln}" vector-effect="non-scaling-stroke"/><path class="gd-done" d="${ln}" vector-effect="non-scaling-stroke"/></svg><b class="gd-dot"></b></div>`
    this.el = document.createElement('div')
    this.el.className = 'gd'
    root.append(this.el)
    this.el.innerHTML = `
      <div data-id="race" hidden>
        <div class="gd-rank"><strong data-id="rank"></strong><div><span data-id="ahead"></span><b>of <i data-id="total"></i></b><span data-id="behind"></span></div></div>
        <div class="gd-route"><small>Start</small>
          <svg viewBox="0 -6 48 212" preserveAspectRatio="none" aria-label="Course progress">
            <path d="${path}" stroke="#181511" stroke-width="5" fill="none"/>
            <path d="${path}" stroke="#ffd375" stroke-width="2" fill="none"/>
            <g data-id="dots"></g><circle data-id="me" r="4.5" fill="#ffc043" stroke="white" stroke-width="2"/>
          </svg><small data-id="remaining"></small></div>
        <div class="gd-wallet">${coin}<b data-id="coins"></b></div>
        <div class="gd-computer" data-id="computer">
          <div><strong data-id="mph"></strong> mph</div>
          <time data-id="time"></time> <b data-id="score"></b> pts
          ${meter('energy','Energy')}${meter('adrenaline','Rush')}${meter('health','Health')}
        </div>
        <div class="gd-attack"><b data-id="attack" hidden></b><svg viewBox="0 0 12 26" aria-label="Bottles"><path d="M4 0h4v4l3 3v5l-1 2 1 2v8l-2 2H3l-2-2v-8l1-2-1-2V7l3-3Z" fill="#ffca59"/></svg><span data-id="bottles"></span></div>
        <div class="gd-trick" data-id="trick" hidden></div><div class="gd-air" data-id="air"></div>
        <div class="gd-splits" data-id="splits" hidden></div>
        <div class="gd-pop" data-id="pop" role="status" hidden></div>
        <div class="gd-big" data-id="count" hidden></div>
        <div class="gd-big" data-id="finish" hidden></div>
        <div data-id="pulse"></div><div class="gd-touch" data-id="touch" hidden></div>
      </div>
      <section data-id="menu" class="gd-menu" hidden></section>
      <section data-id="results" class="gd-screen" hidden></section>
      <section data-id="pause" class="gd-screen" hidden></section>
      <section data-id="load" class="gd-load" hidden>${title}${this.hill}<p data-id="label" role="status"></p></section>`
    this.d = Object.fromEntries([...this.el.querySelectorAll('[data-id]')].map(e=>[e.dataset.id,e]))
    this.el.addEventListener('keydown', e => {
      if (e.key==='Escape' && !this.d.pause.hidden) {
        e.stopPropagation()
        this.d.pause.querySelector('button').click()
      } else if (['ArrowDown','ArrowUp'].includes(e.key) && e.target.matches('button,summary')) {
        e.preventDefault()
        this.move(e.target.closest('section'), e.key==='ArrowDown'?1:-1)
      }
    })
  }

  move(panel,step) {
    if (!panel) return
    const items = [...panel.querySelectorAll('button:enabled,summary,select,input')].filter(e=>e.getClientRects().length)
    const i = items.indexOf(document.activeElement)
    items[i<0?0:(i+step+items.length)%items.length]?.focus()
  }

  // Poll only while a menu is open. A activates, B resumes, D-pad edits fields.
  focus(panel,actions) {
    panel.hidden = false
    panel.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>actions[b.dataset.action]?.())
    ;(panel.querySelector('.gd-primary')||panel.querySelector('button:enabled'))?.focus({preventScroll:true})
    this.sync()
    if (this.padFrame || !navigator.getGamepads) return
    let last = []
    const poll = () => {
      this.padFrame = 0
      const current = [this.d.pause,this.d.results,this.d.menu].find(e=>!e.hidden)
      if (!current || !this.el.isConnected) return
      let pad
      try { pad = Array.from(navigator.getGamepads()).find(Boolean) } catch { return }
      this.padFrame = requestAnimationFrame(poll)
      if (!pad || !this.d.load.hidden) return
      const keys = pad.buttons.map(b=>b.pressed)
      const press = i => keys[i] && !last[i]
      const field = document.activeElement
      if (press(12)||press(13)) this.move(current,press(12)?-1:1)
      else if (press(1) && current===this.d.pause) current.querySelector('button').click()
      else if (current.contains(field)) {
        if (press(0)) field.click()
        if (press(14)||press(15)) {
          const step = press(14)?-1:1
          if (field.matches('select')) {
            field.selectedIndex = Math.max(0,Math.min(field.length-1,field.selectedIndex+step))
            field.dispatchEvent(new Event('change'))
          } else if (field.matches('input')) {
            field.stepUp(step*5)
            field.dispatchEvent(new Event('input'))
          }
        }
      }
      last = keys
    }
    this.padFrame = requestAnimationFrame(poll)
  }

  sync() {
    let blocked = false
    for (const panel of [this.d.load,this.d.pause,this.d.results,this.d.menu,this.d.race]) {
      panel.inert = blocked
      blocked ||= !panel.hidden
    }
    if (this.d.race.inert || this.d.race.hidden) this.release?.()
  }

  at(p){const x=clamp(p)*(this.pts.length-1),i=Math.min(this.pts.length-2,Math.floor(x)),a=this.pts[i],b=this.pts[i+1],k=x-i;return[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]}
  loading(p,label) {
    this.d.load.hidden=false
    const [x,y]=this.at(p),el=this.d.load
    el.style.setProperty('--x',x+'%');el.style.setProperty('--y',y+'%');el.style.setProperty('--w',50+75*clamp(p)+'%')
    this.d.label.textContent=label||'Loading'
    this.sync()
  }
  hideLoading() {
    this.d.load.hidden=true
    this.sync()
    this.el.querySelector('section:not([hidden]):not([inert]) .gd-primary')?.focus({preventScroll:true})
  }

  menu({bank,best,upgrades=[],quality,volume,onStart,onBuy,fps='auto',onFps,res='auto',onRes,fx,effects,autoName,onGraphics,onVolume,onView}) {
    const panel=this.d.menu,fresh=panel.hidden
    const previous=fresh?null:document.activeElement?.dataset.action
    if(fresh) this.sheet=null
    this.d.results.hidden=this.d.pause.hidden=true
    this.hud(false)
    const open=v=>{this.sheet=this.sheet===v?null:v;panel.dataset.sheet=this.sheet||'';for(const e of panel.querySelectorAll('.gd-sheet')){e.hidden=e.dataset.sheet!==this.sheet}for(const e of panel.querySelectorAll('.gd-nav button'))e.setAttribute('aria-expanded',e.dataset.action===this.sheet);onView?.(this.sheet);if(this.sheet)panel.querySelector('.gd-sheet:not([hidden]) :is(button:enabled,select,input)')?.focus({preventScroll:true});else panel.querySelector('.gd-primary').focus({preventScroll:true})}
    const actions={start:()=>onStart({difficulty:this.difficulty}),close:()=>open(this.sheet),garage:()=>open('garage'),controls:()=>open('controls'),settings:()=>open('settings')}
    const pick=(label,attr,list,value)=>`<label>${label}<select ${attr}>${list.map(([v,t])=>`<option value="${v}" ${v===value?'selected':''}>${t}</option>`).join('')}</select></label>`
    const sheet=(id,name,body)=>`<div class="gd-sheet" data-sheet="${id}" ${this.sheet===id?'':'hidden'}><header><h2>${name}</h2>${button('close','Close')}</header>${body}</div>`
    panel.dataset.sheet=this.sheet||''
    panel.classList.toggle('gd-fresh',fresh)
    panel.innerHTML=`${this.hill}
      <div class="gd-home">${title}
        <nav class="gd-nav">${['garage','controls','settings'].map(k=>`<button type="button" data-action="${k}" aria-expanded="${this.sheet===k}">${k[0].toUpperCase()+k.slice(1)}</button>`).join('')}</nav>
        <div class="gd-go"><fieldset class="gd-levels"><legend>Difficulty</legend>${Object.entries(levels).map(([k,[n]])=>`<label><input type="radio" name="gd-level" value="${k}" ${k===this.difficulty?'checked':''}><span>${n}</span></label>`).join('')}</fieldset>
          <p class="gd-about">${levels[this.difficulty][1]}</p>${button('start','Race',true)}</div>
        <dl class="gd-facts"><div><dt>Best time</dt><dd>${best?(typeof best==='number'?clock(best):esc(best)):'None yet'}</dd></div><div><dt>Sunstones</dt><dd>${coin}${num(bank)}</dd></div></dl>
      </div>
      ${sheet('garage','Garage',`<ul class="gd-parts">${upgrades.map((u,i)=>{actions['buy'+i]=()=>onBuy(u.id);const max=u.level>=u.max,short=u.cost-bank
        return `<li><div><b>${esc(u.name)}</b><small>${esc(u.desc)}</small><span class="gd-pips" role="img" aria-label="Level ${u.level} of ${u.max}">${Array.from({length:u.max},(_,k)=>`<i class="${k<u.level?'on':''}"></i>`).join('')}</span></div><button type="button" data-action="buy${i}" ${max||short>0?'disabled':''}>${max?'Maxed':coin+num(u.cost)}</button></li>`}).join('')}</ul><p>${bank<250?'Win races and pick up sunstones to pay for parts.':'You have '+num(bank)+' sunstones.'}</p>`)}
      ${sheet('controls','Controls',`<dl class="gd-keys">${(this.isTouch?touchControls:controls).map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`)}
      ${sheet('settings','Settings',`<div class="gd-form">${pick('Graphics','data-q',[['auto','Auto'],['clean','Clean, best for laptops'],['low','Low, all effects'],['medium','Medium'],['high','High, graphics card'],['ultra','Ultra, gaming PC']],quality)}
        <fieldset class="gd-fx"><legend>Effects</legend>${[['shadows','Moving shadows'],['reflections','Reflections'],['glow','Sun glow and rays'],['detail','Fine ground detail']].map(([k,t])=>`<label><input type="checkbox" data-fx="${k}" ${fx?.[k]?'checked':''}><span>${t}</span></label>`).join('')}</fieldset>
        <button type="button" class="gd-apply" data-action="apply" hidden>Apply and reload</button>
        ${pick('Resolution','data-res',[['auto','Match this screen'],['1080','Full HD'],['1440','2K, strong graphics card'],['2160','4K, gaming PC']],res)}
        ${pick('Frame rate','data-fps',[['auto','Auto'],['60','Smoother, softer picture'],['30','Sharper, steady 30']],fps)}
        <label>Volume<input data-vol type="range" min="0" max="1" step=".01" value="${clamp(volume)}"></label></div>`)}`
    const on=(q,f)=>{const e=panel.querySelector(q);if(e.type==='range') e.oninput=()=>f(+e.value);else e.onchange=()=>f(e.value)}
    const qs=panel.querySelector('[data-q]'),boxes=[...panel.querySelectorAll('[data-fx]')],apply=panel.querySelector('.gd-apply');
    const touched=()=>{apply.hidden=false};qs.onchange=()=>{const base=effects(qs.value==='auto'?autoName:qs.value);boxes.forEach(b=>b.checked=!!base[b.dataset.fx]);touched()};boxes.forEach(b=>b.onchange=touched)
on('[data-res]',onRes);on('[data-fps]',onFps);on('[data-vol]',onVolume)
    panel.querySelectorAll('[name=gd-level]').forEach(e=>e.onchange=()=>{this.difficulty=e.value;panel.querySelector('.gd-about').textContent=levels[e.value][1]})
    panel.onkeydown=e=>{if(e.key==='Escape'&&this.sheet){e.stopPropagation();open(this.sheet)}}
    // a rider runs the real profile, slower on the climbs of the line and faster down the steeps
    const dot=panel.querySelector('.gd-dot'),pos=this.pts,off=[0];for(let i=1;i<pos.length;i++) off.push(off[i-1]+1/(.55+Math.max(0,pos[i][1]-pos[i-1][1])))
    if(!matchMedia('(prefers-reduced-motion:reduce)').matches) dot.animate(pos.map((q,i)=>({left:q[0]+'%',top:q[1]+'%',offset:off[i]/off.at(-1)})),{duration:16000,iterations:Infinity})
    actions.apply=()=>onGraphics(qs.value,Object.fromEntries(boxes.map(b=>[b.dataset.fx,b.checked])))
    this.focus(panel,actions)
    if(previous) panel.querySelector(`[data-action="${previous}"]:enabled`)?.focus({preventScroll:true})
  }
  hideMenu(){this.d.menu.hidden=true; this.sync()}
  hud(show) {
    if (show) this.d.results.hidden=this.d.menu.hidden=this.d.pause.hidden=true
    this.d.race.hidden=!show
    if (!show) {
      this.queue.length=0
      clearTimeout(this.popTimer)
      for(const id of ['count','finish','pop','trick','splits']) this.d[id].hidden=true
    }
    this.sync()
  }
  pulse(el,cls) {
    el.classList.remove(cls)
    void el.offsetWidth
    el.classList.add(cls)
  }
  countdown(v) {
    clearTimeout(this.countTimer)
    const el=this.d.count
    el.hidden=!v
    if (!v) return
    el.textContent=v
    this.pulse(el,'gd-zoom')
    this.countTimer=setTimeout(()=>el.hidden=true,950)
  }

  changed(key,value) {
    if (this.cache.get(key)===value) return false
    this.cache.set(key,value)
    return true
  }
  write(key,value) {
    if(this.changed(key,value)) this.d[key].textContent=value
  }
  dot(el,key,p) {
    const y=Math.round(clamp(p)*200)
    if(!this.changed(key,y)) return
    el.setAttribute('cx',this.courseX(y/200).toFixed(1))
    el.setAttribute('cy',y)
  }
  update({place,total,mph,time,score,energy,adrenaline,bottles,attack,health,progress,rivals=[],coins,boosting,airTime,ahead='',behind=''}) {
    this.write('ahead',ahead);this.write('behind',behind)
    const w=Math.round((62+clamp(mph/62)*63)/4)*4
    if(this.changed('stretch',w)) this.d.mph.style.fontStretch=w+'%'
    this.write('rank',place)
    this.write('total',total)
    this.write('mph',Math.round(mph))
    this.write('time',clock(time))
    this.write('score',num(score))
    this.write('coins',num(coins))
    this.write('attack',attack || 'Punch')
    this.write('bottles',bottles)
    this.write('air',airTime>.15 ? airTime.toFixed(1)+' s' : '')
    this.write('remaining',Math.round((1-clamp(progress))*this.length)+' m')
    for(const [id,n] of [['energy',energy],['health',health],['adrenaline',adrenaline]]) {
      const pct=Math.round(clamp(n)*100)
      if(this.changed(id,pct)) this.d[id].style.transform='scaleX('+pct/100+')'
    }
    if(this.changed('boost',!!boosting)) this.d.computer.classList.toggle('gd-hot',!!boosting)
    this.dot(this.d.me,'player',progress)
    if(this.changed('size',rivals.length)) {
      this.d.dots.innerHTML='<circle r="2.7" fill="white" stroke="#282116"/>'.repeat(rivals.length)
      this.dots=Array.from(this.d.dots.children)
      rivals.forEach((_,i)=>this.cache.delete('r'+i))
    }
    rivals.forEach((p,i)=>this.dot(this.dots[i],'r'+i,p))
  }

  trick(data) {
    const el=this.d.trick
    clearTimeout(this.trickTimer)
    if(!data) {el.hidden=true; return}
    const {name,base,hold,combo,total,state}=data
    const html=`<b>${esc(name)}</b><small>Base ${num(base)} · Hold ${num(hold)} · ×${esc(combo)}</small>
      <strong>${state==='failed'?'Failed':num(total)+' pts'}</strong>`
    if(this.changed('trickHTML',html)) el.innerHTML=html
    if(this.changed('state',state)) el.dataset.kind=state==='failed'?'bad':state==='landed'?'good':'info'
    hidden(el,false)
    if(state!=='live') this.trickTimer=setTimeout(()=>el.hidden=true,1500)
  }
  hint(key,text) {
    const k=key?key+text:''
    if(k===this.hk) return
    this.hk=k
    if(!this.he){this.he=document.createElement('div');this.he.className='gd-hint';this.he.onpointerdown=e=>{if(this.isTouch&&this.hkey){e.preventDefault();this.onHint?.(this.hkey,e)}};this.he.onpointerup=this.he.onpointercancel=e=>this.offHint?.(e);this.el.append(this.he)}
    this.hkey=key||''
    if(key) this.he.innerHTML=`<kbd>${esc(key)}</kbd><span>${esc(text)}</span>`
    this.he.classList.toggle('on',!!key)
  }

  popup(text,sub='',kind='info') {
    if(this.queue.length>=3) this.queue.shift()
    this.queue.push({text,sub,kind})
    if(this.d.pop.hidden) this.nextPopup()
  }
  nextPopup() {
    const el=this.d.pop,item=this.queue.shift()
    el.hidden=!item
    if(!item) return
    el.dataset.kind=item.kind
    el.innerHTML=`${esc(item.text)}<small>${esc(item.sub)}</small>`
    this.pulse(el,'gd-fade')
    this.popTimer=setTimeout(()=>this.nextPopup(),1700)
  }
  splits(rows) {
    const el=this.d.splits
    el.hidden=false
    el.innerHTML=rows.slice(0,4).map((r,i)=>`<div class="${r.you?'gd-you':''}" style="--i:${i}"><b>${esc(r.place)}</b>${esc(r.name)}<time>${i&&r.place>1?'+'+Number(r.gap).toFixed(2):'Leader'}</time></div>`).join('')
    clearTimeout(this.splitTimer)
    this.splitTimer=setTimeout(()=>el.hidden=true,4000)
  }
  place(text) {
    this.d.finish.hidden=!text
    this.d.finish.textContent=text
    this.pulse(this.d.finish,'gd-zoom')
  }
  results({rows,awards,total,bank,record,previousBest,onRetry,onMenu}) {
    this.hud(false)
    this.d.pause.hidden=this.d.menu.hidden=true
    const panel=this.d.results,me=rows.find(r=>r.you),first=rows[0].time,ahead=rows[me.place-2],next=rows[me.place]
    const line=ahead?`${(me.time-ahead.time).toFixed(2)} seconds behind ${esc(ahead.name)}`:next?`${(next.time-me.time).toFixed(2)} seconds clear of ${esc(next.name)}`:''
    const span=Math.max(.5,rows.at(-1).time-first)
    panel.innerHTML=`<div class="gd-finish"><div class="gd-verdict"><h2>${ord(me.place)}</h2><p class="gd-clock">${clock(me.time)}</p><p>${line}</p>
        ${record?`<p class="gd-record">${previousBest?'Your best yet, by '+(previousBest-me.time).toFixed(2)+' seconds':'Your first time on the board'}</p>`:previousBest?`<p>Your best is ${clock(previousBest)}</p>`:''}</div>
      <ol class="gd-board" aria-label="Leaderboard">${rows.map((r,i)=>`<li class="${r.you?'gd-you':''}" style="--i:${i};--g:${((r.time-first)/span).toFixed(3)};--c:${r.color||'#fff'}"><b>${r.place}</b><i></i><span>${esc(r.name)}</span><time>${i?'+'+(r.time-first).toFixed(2):clock(r.time)}</time><u></u></li>`).join('')}</ol>
      <div class="gd-earned"><dl>${awards.filter(a=>a.cash>0).map(a=>`<div><dt>${esc(a.label)}</dt><dd>${num(a.cash)}</dd></div>`).join('')}</dl><p>${coin}<strong data-count="${total}">0</strong> earned, ${num(bank)} in the bank</p></div>
      <footer>${button('retry','Race again',true)}${button('menu','Home')}</footer></div>`
    this.focus(panel,{retry:onRetry,menu:onMenu})
    panel.scrollTop=0
    const c=panel.querySelector('[data-count]'),t0=performance.now()+700,step=n=>{const k=clamp((n-t0)/900);c.textContent=num(total*(1-(1-k)**3));if(k<1&&c.isConnected) requestAnimationFrame(step)};requestAnimationFrame(step)
  }
  pause(show,{onResume,onRestart,onMenu}={}) {
    if(!show){this.d.pause.hidden=true;this.sync();return}
    this.d.pause.innerHTML=`<div class="gd-pause"><h2>Paused</h2>${button('resume','Resume',true)}${button('restart','Restart race')}${button('menu','Leave race')}</div>`
    this.focus(this.d.pause,{resume:onResume,restart:onRestart,menu:onMenu})
  }
  flash(kind) {
    this.d.pulse.dataset.effect=kind
    this.pulse(this.d.pulse,'gd-flash')
  }

  // Phones: drag anywhere on the left to steer; pedalling is automatic. Flip and Hit only appear when they can be used.
  touch({onChange,onTap}) {
    this.cleanupTouch?.()
    const panel=this.d.touch,on=()=>{if(!this.isTouch){this.isTouch=true;panel.hidden=false;this.el.classList.add('touch');emit()}}
    const I={brake:'<circle cx="12" cy="12" r="5.6"/><circle cx="12" cy="12" r="1"/><path d="M5.2 4.6a10 10 0 0 0 0 14.8M18.8 4.6a10 10 0 0 1 0 14.8"/>',hop:'<path d="M12 20V5M5 12l7-7 7 7"/>',sprint:'<path d="M13 2 5 14h6l-1 8 9-13h-6l1-7Z"/>',pause:'<path d="M9 6v12M15 6v12"/>'}
    const b=(k,l)=>`<button type="button" data-action="${k}" aria-label="${l}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${I[k]}</svg></button>`
    panel.innerHTML=`<div class="gd-steer" data-steer aria-label="Drag to steer"><i><u></u></i></div><div class="gd-thumb">${b('brake','Brake')}${b('hop','Jump')}${b('sprint','Nitro')}</div>${b('pause','Pause')}`
    const zone=panel.querySelector('.gd-steer'),ring=zone.firstElementChild,dot=ring.firstElementChild,active=new Map()
    let sid=null,x0=0,steer=0
    const emit=()=>{
      const held=k=>Array.from(active.values()).includes(k)
      for(const e of panel.querySelectorAll('button')) e.classList.toggle('gd-held',held(e.dataset.action))
      onChange({steer,pedal:!!this.isTouch&&!held('brake'),brake:held('brake'),hop:held('hop'),sprint:held('sprint')})
    }
    const R=()=>Math.max(44,Math.min(78,innerWidth*.09))
    zone.onpointerdown=e=>{
      if(sid!==null) return
      e.preventDefault();sid=e.pointerId;zone.setPointerCapture(sid);x0=e.clientX;steer=0
      const z=zone.getBoundingClientRect();ring.style.left=x0-z.left+'px';ring.style.top=e.clientY-z.top+'px';dot.style.transform='';ring.classList.add('on');emit()
    }
    zone.onpointermove=e=>{
      if(e.pointerId!==sid) return
      const r=R();let d=e.clientX-x0
      if(Math.abs(d)>r){x0+=d-Math.sign(d)*r;d=Math.sign(d)*r}
      const a=Math.max(0,(Math.abs(d)/r-.08)/.92);steer=Math.sign(d)*Math.pow(a,1.25);dot.style.transform=`translateX(${d}px)`;emit()
    }
    const up=e=>{if(e.pointerId===sid){sid=null;steer=0;ring.classList.remove('on');emit()}}
    zone.onpointerup=zone.onpointercancel=zone.onlostpointercapture=up
    for(const e of panel.querySelectorAll('button')){
      e.onpointerdown=v=>{v.preventDefault();const k=e.dataset.action;if(k==='pause') return onTap('Escape');e.setPointerCapture(v.pointerId);active.set(v.pointerId,k);if(k==='hop') onTap('Space');emit()}
      e.onpointerup=e.onpointercancel=e.onlostpointercapture=v=>{if(active.delete(v.pointerId)) emit()}
    }
    panel.oncontextmenu=e=>e.preventDefault()
    // prompts and the bottle counter are the buttons themselves
    this.onHint=(k,e)=>{onTap({Space:'Space',F:'KeyF'}[k]||'');if(k==='Space'){active.set(e.pointerId,'hop');emit()}}
    this.offHint=e=>{if(active.delete(e.pointerId)) emit()}
    const bottles=this.el.querySelector('.gd-attack');if(bottles) bottles.onpointerdown=()=>{if(this.isTouch) onTap('KeyF')}
    this.release=()=>{active.clear();sid=null;steer=0;ring.classList.remove('on');emit()}
    const first=e=>{if(e.pointerType==='touch') on()}
    window.addEventListener('blur',this.release);window.addEventListener('pointerdown',first,true)
    this.cleanupTouch=()=>{this.release();window.removeEventListener('blur',this.release);window.removeEventListener('pointerdown',first,true)}
    if(matchMedia('(pointer: coarse)').matches) on(); else panel.hidden=true
  }
}
