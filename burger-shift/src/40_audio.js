/* ===== procedural Web Audio: ambience, sizzle, fizz, SFX, light jazz ===== */
const Snd = {
  ready: false, music: .45, sfx: .8, muted: false,
  init() {
    if (this.ready || !window.AudioContext && !window.webkitAudioContext) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = 1; this.master.connect(c.destination);
    this.mg = c.createGain(); this.mg.gain.value = this.music * .5; this.mg.connect(this.master);
    this.sg = c.createGain(); this.sg.gain.value = this.sfx * .9; this.sg.connect(this.master);
    // noise buffer
    const len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = b;
    this.ready = true;
    this.startAmbience();
    this.musicTimer = 0; this.step = 0;
  },
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
  setMusic(v) { this.music = v; if (this.mg) this.mg.gain.value = v * .5; },
  setSfx(v) { this.sfx = v; if (this.sg) this.sg.gain.value = v * .9; },
  noise(dur, o) {
    if (!this.ready) return;
    o = o || {};
    const c = this.ctx, t = c.currentTime + (o.delay || 0);
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.value = o.freq || 1200; f.Q.value = o.q || 1;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(o.gain || .2, t + (o.atk || .01));
    g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    let out = g;
    if (o.pan != null && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = o.pan; g.connect(p); out = p; }
    s.connect(f); f.connect(g);
    out.connect(o.music ? this.mg : this.sg);
    s.start(t); s.stop(t + dur + .05);
  },
  tone(freq, dur, o) {
    if (!this.ready) return;
    o = o || {};
    const c = this.ctx, t = c.currentTime + (o.delay || 0);
    const os = c.createOscillator(); os.type = o.type || 'sine'; os.frequency.setValueAtTime(freq, t);
    if (o.to) os.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(o.gain || .2, t + (o.atk || .006));
    g.gain.exponentialRampToValueAtTime(.0006, t + dur);
    os.connect(g); g.connect(o.music ? this.mg : this.sg);
    os.start(t); os.stop(t + dur + .05);
  },
  startAmbience() {
    const c = this.ctx;
    // room tone
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = c.createGain(); g.gain.value = .045;
    s.connect(f); f.connect(g); g.connect(this.sg); s.start();
    // sizzle bed (grill), gain modulated by game
    const s2 = c.createBufferSource(); s2.buffer = this.noiseBuf; s2.loop = true;
    const f2 = c.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 3200; f2.Q.value = .7;
    const g2 = c.createGain(); g2.gain.value = 0;
    s2.connect(f2); f2.connect(g2); g2.connect(this.sg); s2.start();
    this.sizzleGain = g2;
    // fryer bed
    const s3 = c.createBufferSource(); s3.buffer = this.noiseBuf; s3.loop = true;
    const f3 = c.createBiquadFilter(); f3.type = 'lowpass'; f3.frequency.value = 900;
    const g3 = c.createGain(); g3.gain.value = 0;
    s3.connect(f3); f3.connect(g3); g3.connect(this.sg); s3.start();
    this.fryerGain = g3;
  },
  update(dt, st) {
    if (!this.ready) { this._t = 0; return; }
    this._t = (this._t || 0) + dt;
    // sizzle follows grill activity
    if (this.sizzleGain) {
      const target = Math.min(.16, st.grillSizzle * .05);
      this.sizzleGain.gain.value += (target - this.sizzleGain.gain.value) * Math.min(1, dt * 4);
    }
    if (this.fryerGain) {
      const target = st.frying ? .1 : 0;
      this.fryerGain.gain.value += (target - this.fryerGain.gain.value) * Math.min(1, dt * 3);
    }
    // music sequencer: 4-bar loop, walking bass + brushed chords
    if (st.paused) { this.musicTimer = .2; return; }
    this.musicTimer -= dt;
    if (this.musicTimer <= 0) {
      const bpm = st.tension ? 104 : 92;
      this.musicTimer = 60 / bpm / 2;
      this.musicStep(this.step++, st.menu ? .5 : 1);
    }
  },
  musicStep(s, vol) {
    const c = this.ctx, t = c.currentTime;
    const prog = [[0, 3, 7, 10], [-4, 0, 3, 7], [-2, 2, 5, 9], [-5, -1, 2, 6]];
    const root = 55;
    const bar = Math.floor(s / 8) % 4, sixteenth = s % 8;
    const chord = prog[bar];
    if (s % 8 === 0) {
      chord.forEach((n, i) => {
        this.tone(2 ** ((n + 36) / 12) * root, .55, { type: 'triangle', gain: .035 * vol, music: true, atk: .02 });
      });
    }
    // walking bass
    const bassSeq = [0, 7, 12, 10, 3, 7, 5, 0];
    const bn = chord[0] + bassSeq[sixteenth];
    this.tone(2 ** ((bn) / 12) * root * .5, .3, { type: 'sine', gain: .3 * vol, music: true, atk: .01 });
    // brush
    if (s % 2 === 0) this.noise(.09, { type: 'highpass', freq: 5200, gain: .025 * vol, music: true });
    // occasional piano stab
    if (s % 16 === 6) this.tone(2 ** ((chord[2] + 48) / 12) * root, .4, { type: 'sine', gain: .05 * vol, music: true });
  },
  ui() { this.tone(660, .06, { type: 'square', gain: .05 }); },
  click() { this.tone(420, .05, { type: 'square', gain: .07 }); this.tone(840, .03, { type: 'square', gain: .02, delay: .01 }); },
  bell() { this.tone(1180, .5, { type: 'sine', gain: .16 }); this.tone(1770, .4, { type: 'sine', gain: .07, delay: .02 }); },
  ding() { this.tone(1320, .3, { type: 'triangle', gain: .12 }); this.tone(1980, .2, { type: 'sine', gain: .05 }); },
  buzz() { this.tone(150, .28, { type: 'sawtooth', gain: .13, to: 90 }); },
  thud() { this.noise(.16, { type: 'lowpass', freq: 240, q: .8, gain: .35 }); },
  sizzleSpike() { this.noise(.45, { type: 'bandpass', freq: 4200, q: .6, gain: .3 }); },
  splash() { this.noise(.35, { type: 'lowpass', freq: 700, q: 1.4, gain: .3 }); this.noise(.5, { type: 'highpass', freq: 3000, gain: .12, delay: .05 }); },
  fizz(dur, gain) { this.noise(dur || .7, { type: 'highpass', freq: 4200, q: .5, gain: gain || .12 }); },
  crinkle() { this.noise(.22, { type: 'bandpass', freq: 2600, q: 1.6, gain: .16 }); this.noise(.14, { type: 'bandpass', freq: 4200, q: 1.6, gain: .09, delay: .06 }); },
  cash() {
    this.tone(1568, .5, { type: 'triangle', gain: .12 });
    this.tone(2093, .5, { type: 'sine', gain: .07, delay: .05 });
    this.noise(.5, { type: 'highpass', freq: 4000, gain: .05, delay: .02 });
    this.noise(.3, { type: 'bandpass', freq: 1800, q: 2, gain: .08, delay: .18 });
  },
  step(alt) { this.noise(.1, { type: 'lowpass', freq: 320 + Math.random() * 120, q: .7, gain: .1 + Math.random() * .03 }); },
  chime() { this.tone(880, .9, { type: 'sine', gain: .09 }); this.tone(1318, .8, { type: 'sine', gain: .05, delay: .12 }); },
  angry() { this.buzz(); this.tone(320, .4, { type: 'sawtooth', gain: .06, to: 120, delay: .05 }); },
  coin() { this.tone(1568, .18, { type: 'square', gain: .05 }); this.tone(2093, .3, { type: 'square', gain: .04, delay: .07 }); },
  burn() { this.noise(.9, { type: 'lowpass', freq: 500, q: .6, gain: .2 }); this.tone(90, .8, { type: 'sawtooth', gain: .05, to: 60 }); },
  dayEnd() {
    const seq = [523, 659, 784, 1047];
    seq.forEach((f, i) => this.tone(f, .5, { type: 'triangle', gain: .1, delay: i * .12 }));
  }
};
