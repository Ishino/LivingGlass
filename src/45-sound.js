/* =====================================================================
   SOUND — procedural tank soundscape (Web Audio, no sound files)
   Layers: room tone, filter motor hum, water flow, surface trickle, wave
   surges, air-stone bubbles (Minnaert-resonance "plinks"), feeding plops
   and fish snaps. Each habitat can tune the mix with habitat.sound.
   ===================================================================== */
const SOUND_DEFAULT = { hum: .45, flow: .5, trickle: .5, waves: 0, surge: 0, bubbles: 1, room: 1 };
const SOUND_BY_HAB = {
  reef:     { hum: .7, flow: .95, trickle: .55, surge: .7 },          // return pump and wavemakers
  rockpool: { hum: .15, flow: .3, trickle: .25, waves: 1 },            // tidal wash
  iwagumi:  { hum: .3, flow: .45, trickle: .8 },                       // lily-pipe outflow at the surface
  goldfish: { hum: .55, flow: .65, trickle: .6 },
  betta:    { hum: .12, flow: .12, trickle: .06, bubbles: .6 },       // still blackwater
  shrimp:   { hum: .2, flow: .25, trickle: .2, bubbles: 1.2 }          // sponge filter
};

const Sound = {
  ctx: null, on: true, started: false, nodes: null, mix: SOUND_DEFAULT, bubblers: [], W: 100, next: 0,

  /** Called once by the app; audio itself only starts on the first user gesture, as browsers require. */
  init(app) {
    this.app = app;
    try { const s = JSON.parse(localStorage.getItem('living-glass.sound')); if (s === false) this.on = false; } catch (e) { /* optional */ }
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext); if (!AC) return;
    this.AC = AC;
    const start = () => { this.start(); };
    ['pointerdown', 'keydown', 'touchstart'].forEach(n => window.addEventListener(n, start, { once: false, passive: true }));
    document.addEventListener('visibilitychange', () => { if (!this.ctx) return; document.hidden ? this.ctx.suspend() : this.on && this.ctx.resume(); });
  },

  start() {
    if (!this.AC || !this.on) return;
    if (!this.ctx) { this.ctx = new this.AC(); this.build(); this.apply(); this.timer = setInterval(() => this.tick(), 50); }
    if (this.ctx.state !== 'running') this.ctx.resume();
    this.started = true;
  },

  toggle() {
    this.on = !this.on; try { localStorage.setItem('living-glass.sound', JSON.stringify(this.on)); } catch (e) { /* optional */ }
    if (this.on) this.start(); else if (this.ctx) this.ctx.suspend();
    return this.on;
  },

  noise(seconds, kind) {          // looped noise buffers: white, or brown (integrated) for deep rumble
    const c = this.ctx, n = Math.floor(c.sampleRate * seconds), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch); let last = 0;
      for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (kind === 'brown') { last = (last + .02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
      // crossfade the ends so the loop has no click
      const f = 2048; for (let i = 0; i < f; i++) { const a = i / f; d[i] = d[i] * a + d[n - f + i] * (1 - a); }
    }
    return b;
  },
  loop(buf) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = Math.random(); s.start(0, Math.random() * buf.duration); return s; },
  filt(type, f, q = .7) { const x = this.ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; },
  gain(v = 0) { const g = this.ctx.createGain(); g.gain.value = v; return g; },

  /** Pre-computed water: a dense shower of damped, rising bubble resonances (how running water actually sounds),
   *  over a little deep rumble. Built once into a looping stereo buffer. */
  water(sec, o) {
    const c = this.ctx, sr = c.sampleRate, n = Math.floor(sr * sec), b = c.createBuffer(2, n, sr), L = b.getChannelData(0), R = b.getChannelData(1);
    const lf0 = Math.log(o.f0), lf1 = Math.log(o.f1), count = Math.floor(o.rate * sec);
    for (let k = 0; k < count; k++) {
      const t0 = Math.random() * sec, f = Math.exp(lf0 + (lf1 - lf0) * Math.pow(Math.random(), o.skew || 1));
      const amp = Math.pow(Math.random(), 2.2) * (o.gainF ? Math.pow(o.f0 / f, o.gainF) : 1);
      const tau = (o.tau || .9) * (.004 + 9 / f) * (.6 + Math.random() * .8);       // small bubbles ring briefly
      const rise = (o.rise || .9) * f * (.3 + Math.random());                         // pitch rises as the bubble nears the surface
      const len = Math.min(Math.floor(tau * 6 * sr), sr), p = Math.random(), gl = Math.cos(p * Math.PI / 2), gr = Math.sin(p * Math.PI / 2);
      const SIN = Sound.SIN || (Sound.SIN = Float32Array.from({ length: 4096 }, (_, i) => Math.sin(i / 4096 * 2 * Math.PI)));
      const dec = Math.exp(-1 / (tau * sr)), df = rise / sr / sr, i0 = Math.floor(t0 * sr);
      let ph = 0, inc = f / sr, e = amp;
      for (let i = 0; i < len; i++) {                // fast path: table sine, multiplicative decay, linear chirp
        ph += inc; inc += df; e *= dec;
        const v = SIN[(ph * 4096) & 4095] * e * (i < 24 ? i / 24 : 1), j = i0 + i < n ? i0 + i : i0 + i - n;
        L[j] += v * gl; R[j] += v * gr;
      }
    }
    if (o.rumble) {                                  // soft low body under the bubbles: smoothed noise, no hiss
      let a = 0, bb = 0, l = 0, r = 0; const k1 = Math.exp(-2 * Math.PI * o.rumbleF / sr);
      for (let i = 0; i < n; i++) { a = a * k1 + (Math.random() * 2 - 1) * (1 - k1); bb = bb * k1 + a * (1 - k1); l = l * .999 + (Math.random() - .5) * .002; L[i] += bb * o.rumble * 30; R[i] += (bb * .8 + l) * o.rumble * 30; }
    }
    let ss = 0; for (let i = 0; i < n; i++) ss += L[i] * L[i] + R[i] * R[i];
    const g = .25 / Math.sqrt(ss / (2 * n) + 1e-12); for (let i = 0; i < n; i++) { L[i] *= g; R[i] *= g; }   // every bed at the same loudness
    return b;
  },

  build() {
    const c = this.ctx, N = this.nodes = {};
    // master: gentle glass-box reverb, top rolled off (we hear the tank through glass), soft limiter
    N.master = this.gain(this.on ? 1.05 : 0);
    N.tone = this.filt('lowpass', 7000, .5);
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3; comp.attack.value = .01; comp.release.value = .25;
    N.master.connect(N.tone).connect(comp).connect(c.destination);
    N.dry = this.gain(1); N.dry.connect(N.master);
    N.verb = c.createConvolver(); N.verb.buffer = this.impulse(1.1, 2.6); N.wet = this.gain(.22); N.verb.connect(N.wet).connect(N.master);
    N.send = this.gain(1); N.send.connect(N.verb);
    const brown = this.noise(6, 'brown');
    const jobs = [], later = f => jobs.push(f);
    const bed = (make, out, send = true) => { out.connect(N.dry); if (send) out.connect(N.send); later(() => this.loop(make()).connect(out)); };

    // room: the quiet room the tank sits in, very low and soft
    N.room = this.gain(); this.loop(brown).connect(this.filt('lowpass', 120, .5)).connect(N.room).connect(N.dry);
    // pump: a felt rather than heard rumble, smoothed low noise with a gentle body around 90 Hz, no tones
    N.hum = this.gain(); this.loop(brown).connect(this.filt('lowpass', 220, .5)).connect(this.filt('peaking', 90, 1.2)).connect(N.hum).connect(N.dry);
    N.hum.gain.value = 0;
    // water through the filter and pipes: low, slow glugs over a soft rumble
    N.flow = this.gain(); bed(() => this.water(9, { rate: 38, f0: 110, f1: 520, tau: 1.6, rise: .25, rumble: 1, rumbleF: 260, gainF: -.2 }), N.flow);
    // outflow trickle at the surface: a dense, bright-ish shower of small bubbles; level flickers from tick
    N.trickle = this.gain(); N.trickleMod = this.gain(1); N.trickleMod.connect(N.trickle); N.trickle.connect(N.dry); N.trickle.connect(N.send);
    later(() => this.loop(this.water(8, { rate: 260, f0: 380, f1: 3200, skew: 1.3, tau: .8, rise: 1, rumble: .25, rumbleF: 500 })).connect(N.trickleMod));
    // surges (reef wavemakers, rock-pool wash): low water body plus foam that rises with each swell
    N.wave = this.gain(); N.waveMod = this.gain(0); N.waveF = this.filt('lowpass', 900, .5);
    N.waveF.connect(N.waveMod).connect(N.wave); N.foamMod = this.gain(0); N.foamMod.connect(N.wave);
    const surges = () => { const m = this.mix; return m.waves || m.surge; };
    this.buildSurges = () => { if (N.surgeBuilt) return; N.surgeBuilt = true; setTimeout(() => { this.loop(this.water(10, { rate: 70, f0: 90, f1: 600, tau: 1.8, rise: .2, rumble: 1.4, rumbleF: 180 })).connect(N.waveF);
      setTimeout(() => this.loop(this.water(7, { rate: 420, f0: 900, f1: 5000, skew: 1.2, tau: .6, rise: 1.2 })).connect(N.foamMod), 30); }, 60); };
    later(() => surges() && this.buildSurges());
    N.wave.connect(N.dry); N.wave.connect(N.send);
    // air stones: each gets its own panned bubble stream (a bed, plus the occasional big glug from tick)
    N.air = [];
    later(() => { N.airBuf = this.water(8, { rate: 34, f0: 420, f1: 1700, skew: .9, tau: 1.1, rise: 1.1, gainF: .3 }); });
    later(() => { N.fizzBuf = this.water(6, { rate: 160, f0: 1800, f1: 5200, tau: .6, rise: 1.3 }); this.makeAir(); this.apply(); });
    // one-shots
    N.fx = this.gain(1); N.fxF = this.filt('lowpass', 5200, .4); N.fx.connect(N.fxF); N.fxF.connect(N.dry); N.fxF.connect(N.send);
    const run = () => { const f = jobs.shift(); if (!f) return; f(); setTimeout(run, 30); }; setTimeout(run, 0);
  },

  makeAir() {
    if (!this.ctx || !this.nodes || !this.nodes.fizzBuf) return;
    const N = this.nodes; N.air.forEach(a => { try { a.src.stop(); a.fz.stop(); } catch (e) { /* already stopped */ } a.out.disconnect(); }); N.air = [];
    for (const b of this.bubblers) {
      const out = this.gain(0), p = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null, src = this.loop(N.airBuf), fz = this.loop(N.fizzBuf), fg = this.gain(.35);
      src.playbackRate.value = .9 + Math.random() * .2; src.connect(out); fz.connect(fg).connect(out);
      if (p) { p.pan.value = b.pan; out.connect(p).connect(N.fx); } else out.connect(N.fx);
      N.air.push({ out, src, fz });
    }
  },

  /** Synthetic impulse: a short, bright glass-and-water box. */
  impulse(sec, decay) {
    const c = this.ctx, n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) { const t = i / n; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * (i < 90 ? i / 90 : 1); } }
    return b;
  },

  /** New habitat: read its sound profile and where its air stones are. */
  setHabitat(hab, enc) {
    this.mix = Object.assign({}, SOUND_DEFAULT, SOUND_BY_HAB[hab.id] || {}, hab.sound || {});
    this.W = enc ? enc.W : 100; this.bubblers = enc ? enc.bubblers.map(b => ({ pan: clamp(b.x / (this.W / 2), -1, 1) * .8, next: 0 })) : [];
    // bigger tanks sound bigger: more reverb
    this.size = clamp((this.W || 100) / 120, .5, 1.6);
    this.makeAir(); this.apply();
    if (this.nodes && (this.mix.waves || this.mix.surge) && !this.nodes.surgeBuilt) this.buildSurges();
  },

  apply() {
    if (!this.ctx || !this.nodes) return;
    const N = this.nodes, m = this.mix, t = this.ctx.currentTime, set = (p, v) => p.setTargetAtTime(v, t, .6);
    set(N.room.gain, .03 * m.room); set(N.hum.gain, .05 * m.hum); set(N.flow.gain, .05 * m.flow);
    set(N.trickle.gain, .07 * m.trickle); set(N.wave.gain, .1 * Math.max(m.waves, m.surge));
    for (const a of N.air) set(a.out.gain, .07 * m.bubbles);
    set(N.wet.gain, .14 + .1 * (this.size || 1));
  },

  /** Scheduler (50 ms): flicker the trickle, shape surges, and lay down bubble grains a little ahead of time. */
  tick() {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    const N = this.nodes, m = this.mix, t = c.currentTime, ahead = t + .12;
    N.trickleMod.gain.setTargetAtTime(.75 + Math.random() * .5, t, .25);          // slow, natural unevenness
    if (m.waves || m.surge) {
      const per = m.waves ? 8.5 : 5.5, ph = (t % per) / per, swell = Math.pow(Math.sin(Math.PI * ph), m.waves ? 3 : 1.6);
      N.waveMod.gain.setTargetAtTime(.2 + swell, t, .35); N.waveF.frequency.setTargetAtTime(350 + 900 * swell, t, .35); N.foamMod.gain.setTargetAtTime(Math.pow(swell, 2) * .8, t, .25);
    }
    // the occasional large bubble breaking the surface above an air stone
    for (const b of this.bubblers) if (Math.random() < .05 * m.bubbles) this.bubble(t + Math.random() * .05, b.pan, 1.2, 260, 700);
  },

  /** One bubble: a damped sine rising in pitch (Minnaert resonance, f ≈ 3.26 / radius). */
  bubble(when, pan, level = 1, f0 = 420, f1 = 1900) {
    const c = this.ctx, r = Math.random(), f = f0 * Math.pow(f1 / f0, r), tau = .004 + 9 / f, dur = tau * 6;
    const o = c.createOscillator(), g = this.gain(0), p = c.createStereoPanner ? c.createStereoPanner() : null;
    o.frequency.setValueAtTime(f, when); o.frequency.linearRampToValueAtTime(f * (1.2 + Math.random() * .5), when + dur);
    const a = (.02 + Math.random() * .03) * level;
    g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(a, when + .0015); g.gain.setTargetAtTime(0, when + .0015, tau);
    o.connect(g); if (p) { p.pan.value = clamp(pan + (Math.random() - .5) * .1, -1, 1); g.connect(p).connect(this.nodes.fx); } else g.connect(this.nodes.fx);
    o.start(when); o.stop(when + dur + .02);
  },

  /** Short filtered noise burst: ticks, splashes, slurps. */
  burst(when, pan, level, freq, q, dur) {
    const c = this.ctx, s = c.createBufferSource(), f = this.filt('bandpass', freq, q), g = this.gain(0), p = c.createStereoPanner ? c.createStereoPanner() : null;
    s.buffer = this.white; g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(level, when + .004); g.gain.exponentialRampToValueAtTime(.0001, when + dur);
    s.connect(f).connect(g); if (p) { p.pan.value = clamp(pan, -1, 1); g.connect(p).connect(this.nodes.fx); } else g.connect(this.nodes.fx);
    s.start(when, Math.random() * 3); s.stop(when + dur + .02);
  },

  /** Food hits the water: flakes tick and patter, pellets plop and trail a few bubbles. */
  feed(type, x) {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime, pan = clamp(x / (this.W / 2), -1, 1) * .8, n = type === 'flakes' ? 9 : 6;
    for (let i = 0; i < n; i++) {
      const w = t + .02 + Math.random() * (type === 'flakes' ? .5 : .28), pp = pan + (Math.random() - .5) * .25;
      if (type === 'flakes') this.bubble(w, pp, .4, 1500, 4200);
      else {
        // plop: a falling pitch as the pellet punches through the surface, then its cavity rings
        const o = this.ctx.createOscillator(), g = this.gain(0), p = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null, f = 700 + Math.random() * 700;
        o.frequency.setValueAtTime(f, w); o.frequency.exponentialRampToValueAtTime(f * .35, w + .05);
        g.gain.setValueAtTime(0, w); g.gain.linearRampToValueAtTime(.07, w + .004); g.gain.exponentialRampToValueAtTime(.0001, w + .08);
        o.connect(g); if (p) { p.pan.value = clamp(pp, -1, 1); g.connect(p).connect(this.nodes.fx); } else g.connect(this.nodes.fx); o.start(w); o.stop(w + .1);
        this.bubble(w + .03, pp, .9, 700, 1600); this.bubble(w + .07, pp, .6, 1200, 2600);
      }
    }
  },

  /** A fish takes a bite: a slurp at the surface, a tiny snap below it. */
  eat(f, top) {
    if (!this.ctx || !this.on || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + Math.random() * .03, pan = clamp(f.x / (this.W / 2), -1, 1) * .8, surf = f.y > top - 1.5;
    if (surf) { this.bubble(t, pan, .9, 500, 1100); this.bubble(t + .035, pan, .7, 900, 1900); this.bubble(t + .06, pan, .4, 1400, 2800); }
    else this.bubble(t, pan, .35, 2200, 3600);
  }
};
