'use strict';
// The rules of the cake, with no camera, drawing or sound in here.
const WISH_S = 2.2;      // how long the eyes stay closed
const RELIGHT_S = 1.6;   // how long a laugh takes to bring a trick candle back
const STAGES = ['idle', 'lighting', 'wish', 'blow', 'done'];

class Game {
  constructor({ candles = 5, tricks = 1 } = {}) {
    this.candles = Array.from({ length: candles }, (_, i) => ({ i, lit: false, out: 0, trick: false }));
    // Spread the trick candles out from the middle.
    const order = this.candles.map((c) => c.i).sort((a, b) => Math.abs(a - candles / 2) - Math.abs(b - candles / 2));
    order.slice(0, Math.min(tricks, candles)).forEach((i) => { this.candles[i].trick = true; });
    this.stage = 'idle'; this.eyes = 0; this.puffs = 0; this.relights = 0; this.laugh = 0; this.events = []; this.killed = 0;
  }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  take() { return this.events.splice(0); }
  get lit() { return this.candles.filter((c) => c.lit).length; }
  go(stage) { if (!STAGES.includes(stage)) throw new Error(stage); this.stage = stage; this.emit('stage', { stage }); }

  start() { this.go('lighting'); }

  /** progress 0..1 lights the candles one at a time. */
  light(progress) {
    if (this.stage !== 'lighting') return;
    const want = Math.floor(Math.min(1, progress) * this.candles.length + 1e-9);
    for (const c of this.candles) if (!c.lit && c.i < want) { c.lit = true; this.emit('light', { i: c.i }); }
    if (this.lit === this.candles.length) this.go('wish');
  }

  /** A blink is ignored: the eyes have to stay closed. */
  closeEyes(closed, dt) {
    if (this.stage !== 'wish') return;
    this.eyes = closed ? this.eyes + dt : Math.max(0, this.eyes - dt * 3);
    if (this.eyes >= WISH_S) { this.emit('wished'); this.go('blow'); }
  }

  /** depth: the breath in, compared with a quiet one. out: how much of it has been blown out, 0..1. */
  blow({ stage, depth, out, done }) {
    if (this.stage !== 'blow') return;
    if (stage !== 'out') { this.puffing = 0; this.spent = false; return; }
    if (!this.puffing) {
      if (this.spent || !this.lit) return; // the rest of a breath that already cleared the cake
      this.puffing = this.lit; this.spent = true; this.puffs++; this.emit('puff');
    }
    const power = Math.min(1, Math.max(0.2, (depth - 0.7) / 1.4));
    const want = Math.min(this.puffing, Math.max(1, Math.round(this.puffing * power * Math.min(1, out / 0.8))));
    while (this.puffing - this.lit < want && this.lit) {
      const c = this.candles.find((x) => x.lit);
      c.lit = false; this.emit('out', { i: c.i });
    }
    if (!this.lit) this.finishAt = 2.5;
    if (done || !this.lit) this.puffing = 0;
    if (done) this.spent = false;
  }

  /** Laughing or talking brings each trick candle back once. */
  tick(dt, laughing) {
    if (this.stage !== 'blow') return;
    const c = this.candles.find((x) => x.trick && !x.lit);
    this.laugh = c && !this.puffing && laughing ? this.laugh + dt : 0;
    if (c && this.laugh >= RELIGHT_S) { c.lit = true; c.trick = false; this.laugh = 0; this.relights++; this.finishAt = null; this.emit('relight', { i: c.i }); }
    if (this.finishAt != null && !this.lit) { this.finishAt -= dt; if (this.finishAt <= 0 && this.laugh === 0) this.go('done'); }
  }
}
module.exports = { Game, WISH_S, RELIGHT_S };
