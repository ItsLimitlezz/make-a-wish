'use strict';
const test = require('node:test'); const assert = require('node:assert');
const { Breath } = require('../src/breath'); const { Game } = require('../src/game');

function noise(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; }; }
/** Quiet breathing for 30 s, then the given shape, at 30 samples a second. Returns the finished puffs. */
function run({ scale = 1, flip = 1, after, jitter = 0.05, period = 4 }) {
  const b = new Breath(), r = noise(7), puffs = []; let t = 0;
  const quiet = (x) => (1 - Math.cos((2 * Math.PI * x) / period)) / 2;
  for (; t < 30; t += 1 / 30) b.add(t, flip * scale * (quiet(t) + r() * jitter) + 5);
  const normal = b.normal; b.arm(); const t0 = t;
  for (; t < t0 + 9; t += 1 / 30) { const p = b.add(t, flip * scale * (after(t - t0, quiet, t) + r() * jitter) + 5); if (p?.done) puffs.push(p); }
  return { normal, puffs };
}
const big = (size) => (x, quiet, t) => (x < 1 ? quiet(30) : x < 3 ? quiet(30) + size * (x - 1) / 2 : x < 4 ? quiet(30) + size * (4 - x) : quiet(30));

for (const scale of [0.01, 1, 400]) for (const flip of [1, -1]) test(`one deep breath is one puff (scale ${scale}, direction ${flip})`, () => {
  const { normal, puffs } = run({ scale, flip, after: big(2.5) });
  assert.ok(normal > 0.7 * scale && normal < 1.2 * scale, `normal ${normal}`);
  assert.equal(puffs.length, 1); assert.ok(puffs[0].depth > 1.8 && puffs[0].depth < 3.2, `depth ${puffs[0].depth}`); assert.ok(puffs[0].out > 0.7);
});
for (const period of [3, 4, 6]) test(`quiet breathing never blows a candle out (${period} s breaths)`, () => {
  assert.equal(run({ period, after: (x, quiet, t) => quiet(t) }).puffs.length, 0);
});
test('a gap in the signal does not count as a puff', () => {
  const b = new Breath(); let t = 0; for (; t < 30; t += 1 / 30) b.add(t, Math.sin(t * 1.5)); b.arm();
  const p = b.add(t + 5, 40); assert.ok(!p.done && p.stage === 'in');
});

const ready = (o) => { const g = new Game(o); g.start(); g.light(1); for (let i = 0; i < 30; i++) g.closeEyes(true, 0.1); return g; };
test('candles light one at a time, then it asks for a wish', () => { const g = new Game({ candles: 4 }); g.start(); g.light(0.5); assert.equal(g.lit, 2); assert.equal(g.stage, 'lighting'); g.light(1); assert.equal(g.stage, 'wish'); });
test('blinking is not wishing', () => { const g = new Game(); g.start(); g.light(1); for (let i = 0; i < 200; i++) g.closeEyes(i % 10 < 3, 0.1); assert.equal(g.stage, 'wish'); });
test('a deep breath clears the cake, a small one does not', () => {
  const g = ready({ candles: 5, tricks: 0 }); g.blow({ stage: 'out', depth: 2.4, out: 1, done: true }); assert.equal(g.lit, 0); assert.equal(g.puffs, 1);
  const h = ready({ candles: 5, tricks: 0 }); h.blow({ stage: 'out', depth: 1.3, out: 1, done: true }); assert.ok(h.lit > 0 && h.lit < 5);
});
test('laughing brings a trick candle back once, then it ends', () => {
  const g = ready({ candles: 3, tricks: 1 }); g.blow({ stage: 'out', depth: 3, out: 1, done: true });
  for (let i = 0; i < 20; i++) g.tick(0.1, true); assert.equal(g.lit, 1); assert.equal(g.relights, 1); assert.equal(g.stage, 'blow');
  g.blow({ stage: 'out', depth: 3, out: 1, done: true }); for (let i = 0; i < 60; i++) g.tick(0.1, true); assert.equal(g.stage, 'done'); assert.equal(g.puffs, 2);
});
test('one breath counts once, however many readings it takes', () => {
  const g = ready({ candles: 5, tricks: 0 });
  for (let o = 0.05; o <= 1.001; o += 0.05) g.blow({ stage: 'out', depth: 3, out: o, done: o > 0.94 });
  for (let i = 0; i < 20; i++) g.blow({ stage: 'in', depth: 1, out: 0, done: false });
  assert.equal(g.lit, 0); assert.equal(g.puffs, 1);
  const h = ready({ candles: 5, tricks: 0 });
  for (let k = 0; k < 2; k++) { for (let o = 0.05; o <= 1.001; o += 0.05) h.blow({ stage: 'out', depth: 1.4, out: o, done: o > 0.98 }); h.blow({ stage: 'in', depth: 1, out: 0, done: false }); }
  assert.equal(h.puffs, 2);
});

const { Eyes } = require('../src/eyes');
/** A face with the eyes this far open. Real numbers are about 0.28 open and 0.08 closed. */
const face = (open, size = 100) => { const p = Array.from({ length: 478 }, () => ({ x: 0, y: 0 })); for (const [a, b, lids] of [[33, 133, [[159, 145], [158, 153], [160, 144]]], [362, 263, [[386, 374], [385, 380], [387, 373]]]]) { p[a] = { x: 0, y: 0 }; p[b] = { x: size, y: 0 }; for (const [u, d] of lids) { p[u] = { x: size / 2, y: -open * size / 2 }; p[d] = { x: size / 2, y: open * size / 2 }; } } return p; };
for (const usual of [0.18, 0.28, 0.36]) test(`eyes held shut stay closed (open eyes ${usual})`, () => {
  const e = new Eyes(), r = noise(3); for (let i = 0; i < 300; i++) e.add(face(i % 90 < 4 ? 0.06 : usual + r() * 0.03, 60 + i % 40));
  assert.equal(e.closed, false); for (let i = 0; i < 300; i++) assert.equal(e.add(face(usual * 0.35 + r() * 0.02)), true, `sample ${i}`); assert.equal(e.add(face(usual)), false);
});
test('missing face points never count as closed eyes', () => { const e = new Eyes(); for (let i = 0; i < 40; i++) e.add(face(0.3)); assert.equal(e.add([]), false); assert.equal(e.add(null), false); });
