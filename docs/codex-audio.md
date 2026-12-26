Create ONE file: src/audio.js (ES module, zero dependencies, no asset files; everything synthesised with WebAudio). Do not edit any other file. Do not install packages or start servers. It is for a browser downhill mountain-bike racing game (Three.js). Goal: realistic, punchy, never harsh, cheap on CPU.
API (exact):
export class GameAudio {
  constructor(); async resume();            // create/resume AudioContext after a user gesture; all other calls must be safe no-ops before that
  setVolume({master,music,sfx});            // 0..1
  setMusic(on);                              // generative driving track ~140bpm: drums, bass, plucks; scheduled with lookahead; ducks slightly on impacts; menu/race/finish via setScene
  setScene('menu'|'race'|'finish');
  update({speed,maxSpeed,grounded,surface,cadence,coasting,braking,skid,airTime,wet,tunnel,tuck,boost}, dt);
     // called every frame. speed m/s; surface 'dirt'|'snow'|'grass'|'rock'|'wood'|'water'; cadence rad/s of cranks; coasting => freehub ratchet clicks whose rate follows wheel speed;
     // wind noise grows with speed^2 and airtime; tyre rumble depends on surface, silent when airborne; brake squeal/skid; chain sound follows cadence; tunnel => short reverb send + lowpassed wind
  play(name,{gain=1,pan=0,rate=1}={});
     // names: countdown, go, hop, land, landHard, crash, punch, kick, swing, throw, bottleHit, pickup, coin, checkpoint, trick, combo, boost, splash, uiMove, uiSelect, cheer, fence, finishWin, finishLose, bell
  pause(bool); dispose();
}
Requirements: smooth all params with setTargetAtTime; master compressor/limiter; pooled noise buffers; no leaked nodes (long race = 5 min); handle NaN/undefined inputs; no per-frame garbage. Verify with `node --check src/audio.js` and a small mocked AudioContext smoke test that you delete after. Finish with a 3-line summary.
