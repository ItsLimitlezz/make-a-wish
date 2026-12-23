'use strict';
// Everything is synthesized, so there are no audio files. "Happy Birthday" plays one note per half heartbeat.
const TUNE = [[67,.75],[67,.25],[69,1],[67,1],[72,1],[71,2],[67,.75],[67,.25],[69,1],[67,1],[74,1],[72,2],[67,.75],[67,.25],[79,1],[76,1],[72,1],[71,1],[69,2],[77,.75],[77,.25],[76,1],[72,1],[74,1],[72,3]];
class Sound {
  constructor() { this.ctx = null; this.n = 0; this.wait = 0; }
  wake() { this.ctx ||= new AudioContext(); this.ctx.resume(); if (!this.out) { this.out = this.ctx.createGain(); this.out.gain.value = 0.5; this.out.connect(this.ctx.destination); } }
  note(midi, len = 1, vol = 0.22, when = 0) {
    if (!this.ctx) return; const t = this.ctx.currentTime + when, f = 440 * 2 ** ((midi - 69) / 12);
    for (const [k, v] of [[1, 1], [2, .35], [4.01, .16]]) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.value = f * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + .008); g.gain.exponentialRampToValueAtTime(1e-4, t + len * (1.5 / k ** .4)); o.connect(g).connect(this.out); o.start(t); o.stop(t + len * 1.6 + .1); }
  }
  air(len, vol, freq) {
    if (!this.ctx) return; const c = this.ctx, b = c.createBuffer(1, c.sampleRate * len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / d.length);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = .7; g.gain.value = vol; s.connect(f).connect(g).connect(this.out); s.start();
  }
  tune(dt, bpm) { this.wait -= dt; if (this.wait > 0) return; const [m, beats] = TUNE[this.n % TUNE.length]; const len = beats * 60 / Math.min(130, Math.max(50, bpm)); this.note(m, len, .16); this.wait += len; if (this.wait < 0) this.wait = len; this.n++; if (this.n % TUNE.length === 0) this.wait += .8; }
  resetTune() { this.n = 0; this.wait = 0; }
  match() { this.air(.35, .5, 3200); }
  puff() { this.air(.9, .9, 700); }
  pop() { this.air(.12, .5, 1500); }
  wished() { [72, 76, 79, 84].forEach((m, i) => this.note(m, 1.6, .25, i * .12)); }
  relight() { [60, 59, 66].forEach((m, i) => this.note(m, .3, .2, i * .1)); }
  cheer() { [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => this.note(m, 2, .2, i * .09)); }
}
module.exports = { Sound };
