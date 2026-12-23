'use strict';
// Turns the SDK's chest trace into puffs. The trace has no units and differs per person, so everything is measured
// against that person's own quiet breathing, learned while the candles are being lit.

const SMOOTH_S = 0.12;
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

class Breath {
  constructor() { this.y = null; this.t = null; this.swings = []; this.dir = 0; this.lo = this.hi = 0; this.recent = []; this.puff = null; }

  /** Size of one quiet breath, or null until at least three half-breaths have been seen. */
  get normal() { return this.swings.length >= 3 ? median(this.swings.slice(-9)) : null; }

  /** Feed one sample. Returns puff progress while armed, otherwise null. */
  add(t, value) {
    if (!Number.isFinite(value) || (this.t !== null && t <= this.t)) return null;
    // After a gap the old position means nothing, so start again from here.
    if (this.t === null || t - this.t > 1) { this.y = value; this.lo = this.hi = value; this.dir = 0; this.recent = []; if (this.puff) this.arm(); }
    else this.y += (value - this.y) * (1 - Math.exp(-(t - this.t) / SMOOTH_S));
    this.t = t;
    if (this.puff) return this.stepPuff();
    this.learn();
    return null;
  }

  learn() {
    this.recent.push([this.t, this.y]);
    while (this.recent[0][0] < this.t - 12) this.recent.shift();
    const ys = this.recent.map((r) => r[1]);
    const turn = (Math.max(...ys) - Math.min(...ys)) * 0.3; // ignore wobbles smaller than this
    this.lo = Math.min(this.lo, this.y); this.hi = Math.max(this.hi, this.y);
    if (turn <= 0) return;
    if (this.dir >= 0 && this.hi - this.y > turn) { if (this.dir) this.swings.push(this.hi - this.lo); this.dir = -1; this.lo = this.y; }
    else if (this.dir <= 0 && this.y - this.lo > turn) { if (this.dir) this.swings.push(this.hi - this.lo); this.dir = 1; this.hi = this.y; }
  }

  /** Start listening for a big breath in, then out. */
  arm() { this.puff = { stage: 'in', sign: this.puff?.sign || 0, lo: this.y, hi: this.y, best: 0 }; }
  disarm() { this.puff = null; this.dir = 0; this.lo = this.hi = this.y ?? 0; this.recent = []; }

  stepPuff() {
    const p = this.puff, n = this.normal || 1;
    p.lo = Math.min(p.lo, this.y); p.hi = Math.max(p.hi, this.y);
    if (p.stage === 'in') {
      // Which way "in" points is learned from the first big swing, so an upside-down trace works too.
      const up = this.y - p.lo, down = p.hi - this.y;
      const sign = p.sign || (up >= down ? 1 : -1);
      const depth = p.hi - p.lo, back = sign > 0 ? down : up;
      if (!p.peak || depth > p.peak) { if ((sign > 0 ? up : down) >= depth * 0.98) { p.peak = depth; p.peakSign = sign; } }
      if (p.peak && p.peak >= n * 1.3 && p.peakSign && (p.peakSign > 0 ? down : up) > p.peak * 0.12) {
        p.stage = 'out'; p.sign = p.peakSign; p.depth = p.peak; p.from = p.sign > 0 ? p.hi : p.lo; p.best = 0; p.bestAt = this.t;
      } else if (!p.sign && back > n * 0.5 && depth < n * 1.3) { /* an ordinary breath: keep waiting */ }
      // Forget old extremes slowly, so an ordinary breath is not added to the big one.
      const fade = 0.004; p.lo += (this.y - p.lo) * fade; p.hi += (this.y - p.hi) * fade;
      return { stage: p.stage, fill: Math.min(1, depth / (n * 2.2)), depth: depth / n, out: 0, done: false };
    }
    const out = Math.max(0, (p.from - this.y) * p.sign / p.depth);
    if (out > p.best + 0.01) { p.best = out; p.bestAt = this.t; }
    const done = p.best >= 0.95 || (p.best > 0.3 && (this.t - p.bestAt > 0.7 || p.best - out > 0.2)) || this.t - p.bestAt > 3;
    const r = { stage: 'out', fill: 1 - Math.min(1, p.best), depth: p.depth / n, out: Math.min(1, p.best), done };
    if (done) this.arm();
    return r;
  }
}
module.exports = { Breath };
