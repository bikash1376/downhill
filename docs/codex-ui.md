Create TWO files: src/ui.js and src/ui.css (ui.js imports './ui.css'). Plain DOM/SVG/canvas, no dependencies. Do not edit any other file, install packages or start servers. It is the HUD + menus of "Golden Descent", a cinematic golden-hour downhill bike race game. Attached images: 1) visual style reference (minimal, premium, white numerals, gold coin accent), 2) gameplay reference (which info exists: place/10, course profile bar with rider dots on the left, trick readout, checkpoint split board, bike computer with MPH/time/score, energy bar, attack slot, race results with cash awards). Combine: the information of 2, the restraint and polish of 1. Large 3D view must stay unobstructed. Not generic: no purple gradients, no glassmorphism card soup, no emoji. Self-contained font stack (condensed heavy italic numerals via system fonts such as "Bahnschrift","Arial Narrow",Impact fallback). Readable at 1280x720 and 1920x1080, and scaled sensibly to 390x844 touch portrait/landscape.
API (exact): export class UI {
  constructor(root,{profile,length});       // profile: array of heights 0..1 sampled evenly from start to finish; draw as a slim vertical SVG course profile
  loading(p,label);                          // 0..1; full-screen title "GOLDEN DESCENT" with progress; hidden by hideLoading()
  hideLoading();
  menu({bank,best,upgrades,quality,volume,onStart,onBuy,onQuality,onVolume}); // upgrades:[{id,name,desc,level,max,cost}]; quality one of 'auto','low','medium','high','ultra'; difficulty select passed as onStart({difficulty:'rookie'|'pro'|'legend'}); includes Controls panel; menu sits on left third, live 3D scene shows behind it. Calling menu() again re-renders with new data. onBuy(id).
  hideMenu();
  hud(show);
  countdown(v);                              // 3,2,1,'GO'
  update({place,total,mph,time,score,energy,adrenaline,bottles,attack,health,progress,rivals,coins,boosting,airTime});
       // every frame (time s, energy/adrenaline/health 0..1, progress 0..1, rivals:[0..1 numbers]); must only touch DOM when displayed values change
  trick({name,base,hold,combo,total,state}); // state 'live'|'landed'|'failed'; null clears
  popup(text,sub='',kind='info');            // kinds info|good|bad|diamond|bonus ; short queue, auto fade, top centre
  splits(rows);                              // [{place,name,gap,you}] gap seconds; shows 4 rows for 4s at the left
  place(text);                               // large animated finish place e.g. '1ST'
  results({rows:[{place,name,time,avg,tricks,you}],awards:[{label,points,cash}],total,bank,onRetry,onMenu});
  pause(show,{onResume,onRestart,onMenu});
  flash(kind);                               // 'hit'|'boost'|'pickup' edge-vignette pulses
  touch({onChange});                         // if touch device: left/right steer, pedal, brake, hop, trick, attack buttons -> onChange({steer,pedal,brake,hop,trick,attack,sprint}); hidden otherwise
}
Controls to document in panel: W/Up pedal, S/Down brake, A D / arrows steer (in the air: steer + pitch with W/S), Shift sprint, Space hold+release = bunny hop, in air: J superman, K can-can, L tabletop, I no-hander, U backflip (combine/hold for combos), Q/E attack left/right, F throw bottle, R reset to trail, C camera, Esc pause. Full keyboard + gamepad-friendly focus states, buttons are real <button>. Respect prefers-reduced-motion. Hidden screens must not intercept pointer events. Verify syntax with node --check; also create nothing else. Finish with a 3-line summary.
