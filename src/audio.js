const finite = (x, fallback = 0) => Number.isFinite(x) ? x : fallback
const clamp = (x, hi = 1) => Math.min(hi, Math.max(0, finite(x)))
const amount = x => x === true ? 1 : clamp(x)
const step = 60 / 140 / 4
const surfaces = {
  dirt: [420, .34, .11], snow: [760, .23, .07], grass: [1100, .21, .14],
  rock: [1550, .35, .19], wood: [245, .43, .05], water: [1950, .19, .27]
}
const roots = [38, 34, 41, 36]
const scale = [0, 3, 5, 7, 10, 12, 15, 19]
const hz = n => 440 * 2 ** ((n - 69) / 12)

function smooth(param, value, time, tau = .035) {
  param.setTargetAtTime(value, time, tau)
}

function gainNode(c, destination, level = 1) {
  const node = c.createGain()
  node.gain.value = level
  node.connect(destination)
  return node
}

function filter(c, dest, type, frequency, q = .7) {
  const node = c.createBiquadFilter()
  node.type = type
  node.frequency.value = frequency
  node.Q.value = q
  node.connect(dest)
  return node
}

// One second of slightly uneven pawl or chain strikes, with a short metallic ring.
function texture(c, ticks = 0, pitch = 0) {
  const buffer = c.createBuffer(1, c.sampleRate, c.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) {
    const noise = Math.random() * 2 - 1
    if (!ticks) data[i] = noise
    else {
      const phase = i * ticks / data.length
      const t = (phase % 1) / ticks
      data[i] = (.8 + .2 * Math.cos(Math.floor(phase) * 4)) *
        (.55 * noise + .45 * Math.sin(2 * Math.PI * pitch * t)) * Math.exp(-t * 510)
    }
  }
  return buffer
}

function loop(c, dest, buffer, type, freq, q) {
  const level = gainNode(c, dest, 0)
  const band = filter(c, level, type, freq, q)
  const source = buffer ? c.createBufferSource() : c.createOscillator()
  if (buffer) {
    source.buffer = buffer
    source.loop = true
    source.start(0, Math.random())
  } else source.start()
  source.connect(band)
  return { source, level: level.gain, freq: band.frequency, rate: source.playbackRate || source.frequency }
}

export class GameAudio {
  constructor() {
    this.ctx = null
    this.scene = 'menu'
    this.musicOn = false
    this.paused = false
    this.voices = new Set()
  }

  async resume() {
    if (!this.ctx) {
      const Context = globalThis.AudioContext || globalThis.webkitAudioContext
      if (!Context) return
      const c = this.ctx = new Context()
      const compressor = c.createDynamicsCompressor()
      compressor.threshold.value = -12
      compressor.knee.value = 8
      compressor.ratio.value = 16
      compressor.attack.value = .003
      compressor.release.value = .17
      compressor.connect(c.destination)
      this.master = gainNode(c, compressor, .8)
      this.gate = gainNode(c, this.master)
      this.sfx = gainNode(c, this.gate, .85)
      this.music = gainNode(c, this.gate, .52)
      this.duck = gainNode(c, this.music)
      this.score = gainNode(c, this.duck, 0)
      this.noise = texture(c)
      // A damped feedback path gives short tunnel reflections at constant cost.
      const delay = c.createDelay(.2)
      delay.delayTime.value = .083
      const echo = filter(c, this.gate, 'lowpass', 2750)
      delay.connect(echo)

      this.send = gainNode(c, delay, 0)
      this.sfx.connect(this.send)
      echo.connect(gainNode(c, delay, .39))

      this.wind = loop(c, this.sfx, this.noise, 'lowpass', 600)
      this.roll = loop(c, this.sfx, this.noise, 'lowpass', 350)
      this.grit = loop(c, this.sfx, this.noise, 'bandpass', 1500, .85)
      this.scrub = loop(c, this.sfx, this.noise, 'bandpass', 1050, 1.5)
      this.brake = loop(c, this.sfx, null, 'lowpass', 2100)
      this.hub = loop(c, this.sfx, texture(c, 48, 1370), 'lowpass', 3900)
      this.chain = loop(c, this.sfx, texture(c, 32, 720), 'lowpass', 2700)
      this.loops = [this.wind, this.roll, this.grit, this.scrub, this.brake, this.hub, this.chain]
      this.bar = this.tick = 0
      this.next = 0
    }
    const c = this.ctx
    if (c.state !== 'running') await c.resume()
  }

  setVolume(v) {
    if (!this.ctx || !v) return
    const t = this.ctx.currentTime
    if (Number.isFinite(v.master)) smooth(this.master.gain, clamp(v.master), t)
    if (Number.isFinite(v.music)) smooth(this.music.gain, clamp(v.music), t)
    if (Number.isFinite(v.sfx)) smooth(this.sfx.gain, clamp(v.sfx), t)
  }

  setScene(scene) {
    if (this.ctx && (scene === 'menu' || scene === 'race' || scene === 'finish')) this.scene = scene
  }

  setMusic(on) {
    if (!this.ctx || this.musicOn === !!on) return
    this.musicOn = !!on
    smooth(this.score.gain, on ? 1 : 0, this.ctx.currentTime, .045)
    this.#schedule()
  }

  pause(value) {
    if (!this.ctx || this.paused === !!value) return
    this.paused = !!value
    smooth(this.gate.gain, value ? 0 : 1, this.ctx.currentTime, .012)
    this.#schedule()
  }

  update(state, dt) {
    if (!this.ctx || this.paused || !state) return
    const t = this.ctx.currentTime
    const speed = clamp(state.speed, 120)
    const v = clamp(speed / (state.maxSpeed > 0 && Number.isFinite(state.maxSpeed) ? state.maxSpeed : 30))
    const contact = state.grounded ? Math.min(1, speed * .7) : 0
    const wet = amount(state.wet), tunnel = amount(state.tunnel)
    const air = state.grounded ? 0 : clamp(state.airTime)
    const road = Object.hasOwn(surfaces, state.surface) ? surfaces[state.surface] : surfaces.dirt
    const load = contact * (.18 + .82 * Math.sqrt(v))
    const brake = amount(state.braking), skid = amount(state.skid)
    const pedal = clamp(Math.abs(finite(state.cadence)), 25)
    const tau = Math.max(.015, clamp(dt, .05))
    smooth(this.wind.level, (.85 * v * v + .22 * air * v + .15 * amount(state.boost)) *
      (1 - .32 * amount(state.tuck)), t, .09)
    smooth(this.wind.freq, (290 + 1150 * v + 300 * air) * (1 - .68 * tunnel), t, .08)
    smooth(this.roll.level, load * road[1], t, tau)
    smooth(this.roll.freq, road[0] * (.55 + .65 * v), t)
    smooth(this.roll.rate, .55 + .65 * v, t)
    smooth(this.grit.level, load * (road[2] + .12 * wet), t, tau)
    smooth(this.grit.freq, 800 + road[0] + 500 * wet, t)
    smooth(this.scrub.level, load * (.43 * skid + .08 * brake), t, tau)
    smooth(this.scrub.freq, 620 + 1150 * v + 310 * wet, t)
    smooth(this.brake.level, load * brake * (.021 + .013 * wet), t)
    smooth(this.brake.rate, 670 + 510 * v + 45 * Math.sin(t * 39), t)
    // 18 engagement points per 2.2 m wheel revolution, 32 teeth per crank turn.
    smooth(this.hub.rate, Math.max(.08, speed * 18 / (2.2 * 48)), t)
    smooth(this.hub.level, state.coasting ? .135 * Math.min(1, speed) : 0, t)
    smooth(this.chain.rate, Math.max(.08, pedal / (2 * Math.PI)), t)
    smooth(this.chain.level, state.coasting ? 0 : .16 * Math.min(1, pedal), t)
    smooth(this.send.gain, tunnel * .32, t, .07)
  }

  // Each voice owns its entire transient path, including its optional panner.
  #voice(bus, start, type, pitch, end, duration, volume, pan = 0, attack = .003) {
    if (!volume || this.voices.size >= 80) return
    const c = this.ctx
    const noise = type === 'noise'
    const src = noise ? c.createBufferSource() : c.createOscillator()
    const stereo = pan && c.createStereoPanner ? c.createStereoPanner() : null
    if (stereo) {
      stereo.pan.value = pan
      stereo.connect(bus)
    }
    const amp = gainNode(c, stereo || bus, 0)
    let band
    if (noise) {
      src.buffer = this.noise
      src.loop = true
      band = filter(c, amp, 'bandpass', pitch, .85)
      src.connect(band)
    } else {
      src.type = type
      src.frequency.value = pitch
      src.connect(amp)
    }
    smooth((band || src).frequency, end, start, duration * .16)
    smooth(amp.gain, volume, start, attack / 3)
    smooth(amp.gain, 0, start + attack, duration / 6)
    this.voices.add(src)
    src.onended = () => {
      src.disconnect()
      band?.disconnect()
      amp.disconnect()
      stereo?.disconnect()
      this.voices.delete(src)
      src.onended = null
    }
    src.start(start, noise ? Math.random() : 0)
    src.stop(start + attack + duration)
  }

  #schedule() {
    clearInterval(this.timer)
    if (!this.musicOn || this.paused) return
    this.next = this.ctx.currentTime + .015
    this.#pump()
    this.timer = setInterval(() => this.#pump(), 35)
  }

  #pump() {
    if (!this.ctx || this.paused || !this.musicOn) return
    const now = this.ctx.currentTime
    if (this.next < now) this.next = now + .01
    while (this.next < now + .14) {
      const t = this.next, i = this.tick, bus = this.score
      const race = this.scene === 'race', finish = this.scene === 'finish'
      const root = finish ? 41 : roots[this.bar % 4]
      if (i % (race ? 4 : 8) === 0) {
        this.#voice(bus, t, 'sine', 152, 46, .31, .55)
        this.#voice(bus, t, 'noise', 2100, 720, .045, .12)
      }
      if (i % 8 === 4) {
        this.#voice(bus, t, 'noise', 2450, 1150, .22, .24)
        this.#voice(bus, t, 'sine', 225, 155, .14, .14)
      }
      if (i % 4 === 2 || (race && i % 2))
        this.#voice(bus, t, 'noise', 5600, 4100, i % 2 ? .055 : .12, i % 2 ? .045 : .085, .22)
      if (i % 8 === 0 || (race && (i % 8 === 3 || i % 8 === 6))) {
        const f = hz(root + (i === 14 ? 7 : 0))
        this.#voice(bus, t + .025, 'triangle', f, f, race ? .36 : .68, .31)
      }
      if (finish ? i % 2 === 0 : i % 8 === 2 || i % 8 === 7 || (race && Math.random() < .16)) {
        const f = hz(50 + scale[finish ? i / 2 : Math.floor(Math.random() * 7)])
        this.#voice(bus, t, 'triangle', f, f, .48, .13, i < 8 ? -.32 : .32)
        this.#voice(bus, t, 'sine', f * 2, f * 2, .19, .047)
      }
      this.next += step
      if (++this.tick === 16) { this.tick = 0; this.bar++ }
    }
  }

  play(name, options) {
    if (!this.ctx || this.paused) return
    const gain = clamp(finite(options?.gain, 1), 2)
    if (!gain) return
    const pan = Math.max(-1, Math.min(1, finite(options?.pan)))
    const rate = Math.max(.5, clamp(finite(options?.rate, 1), 2))
    const t = this.ctx.currentTime
    const sound = (type, f, end, length, level, offset = 0, attack = .003) =>
      this.#voice(this.sfx, t + offset / rate, type, f * rate, end * rate,
        length / rate, gain * level, pan, attack / rate)
    const tone = (f, length, level, offset = 0) => sound('sine', f, f, length, level, offset)
    const notes = (list, gap, length) => list.forEach((n, i) => tone(hz(n), length, .21, gap * i))
    const hit = (strength, pitch, length) => {
      sound('sine', pitch, 46, length, .65 * strength)
      sound('noise', 1850, 240, length * .87, .68 * strength)
      const duck = this.duck.gain
      duck.cancelScheduledValues(t)
      smooth(duck, 1 - .28 * strength * Math.min(gain, 1), t, .008)
      smooth(duck, 1, t + .055, .105)
    }
    switch (name) {
      case 'countdown': tone(660, .32, .24); break
      case 'go': tone(990, .74, .28); tone(1485, .43, .09); break
      case 'hop': sound('noise', 440, 1650, .22, .27); sound('sine', 120, 265, .14, .14); break
      case 'land': hit(.56, 118, .23); break
      case 'landHard': hit(.95, 154, .39); sound('noise', 750, 390, .48, .29, .06); break
      case 'crash': hit(1, 195, .46); sound('noise', 2800, 420, 1.1, .6, .07); tone(531, .32, .1, .15); break
      case 'punch': hit(.82, 245, .18); break
      case 'kick': hit(.94, 176, .28); break
      case 'swing': sound('noise', 510, 2150, .23, .45, 0, .075); break
      case 'throw': sound('noise', 2300, 510, .4, .34, 0, .045); break
      case 'bottleHit': hit(.5, 220, .16); tone(1150, .36, .12); tone(1715, .24, .08); break
      case 'pickup': notes([74, 81], .07, .32); break
      case 'coin': notes([83, 88], .055, .38); break
      case 'checkpoint': notes([69, 74, 78], .085, .5); break
      case 'trick': notes([74, 77, 81], .055, .3); break
      case 'combo': notes([74, 77, 81, 84, 86], .065, .39); break
      case 'boost': sound('noise', 320, 2350, .79, .52, 0, .085); sound('triangle', 75, 298, .55, .17); break
      case 'splash': sound('noise', 900, 3500, .65, .52); sound('noise', 2450, 550, .79, .33, .09); break
      case 'uiMove': tone(540, .085, .11); break
      case 'uiSelect': notes([69, 76], .05, .17); break
      case 'cheer':
        sound('noise', 690, 1380, 1.9, .48, 0, .24)
        sound('noise', 1810, 940, 1.55, .31, .17, .25)
        break
      case 'fence': hit(.48, 176, .17); sound('triangle', 430, 290, .29, .13, .04); break
      case 'finishWin': notes([62, 69, 74, 78, 81, 86], .12, .89); break
      case 'finishLose': notes([69, 65, 62, 57], .2, .83); break
      case 'bell': tone(1190, 1.1, .17); tone(2386, .69, .055); tone(1198, .88, .12, .105); break
    }
  }

  dispose() {
    if (!this.ctx) return
    clearInterval(this.timer)
    for (const loop of this.loops) loop.source.stop()
    for (const src of this.voices) {
      src.stop()
      src.onended?.()
    }
    this.ctx.close().catch(() => {})
    this.ctx = this.loops = this.noise = null
    this.wind = this.roll = this.grit = this.scrub = this.brake = this.hub = this.chain = null
    this.gate = this.master = this.sfx = this.music = this.score = this.duck = this.send = null
    this.musicOn = this.paused = false
  }
}
