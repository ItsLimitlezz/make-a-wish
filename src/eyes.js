'use strict';
// The SDK's blink flag marks the moment of a blink, not how long the eyes stay shut. So closed eyes are measured from
// the SDK's face landmarks instead: eye height divided by eye width, compared with this person's own open eyes.
const EYES = [{ sides: [33, 133], lids: [[159, 145], [158, 153], [160, 144]] }, { sides: [362, 263], lids: [[386, 374], [385, 380], [387, 373]] }];
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Average openness of both eyes, or null if the points aren't there. */
function openness(points) {
  if (!points || points.length < 468) return null;
  let sum = 0;
  for (const { sides, lids } of EYES) { const w = gap(points[sides[0]], points[sides[1]]); if (!(w > 0)) return null; sum += lids.reduce((s, [a, b]) => s + gap(points[a], points[b]), 0) / lids.length / w; }
  return sum / 2;
}

class Eyes {
  constructor() { this.seen = []; this.closed = false; this.level = null; }
  /** Usual openness with the eyes open: high enough in the recent range to ignore blinks. */
  get open() { if (this.seen.length < 15) return null; const s = [...this.seen].sort((a, b) => a - b); return s[Math.floor(s.length * 0.7)]; }
  add(points) {
    const v = openness(points); if (v === null) return this.closed;
    this.level = v; const usual = this.open;
    this.closed = usual ? v < usual * (this.closed ? 0.72 : 0.6) : false;
    // Closed eyes are left out, or a long wish would slowly become the new normal.
    if (!this.closed) { this.seen.push(v); if (this.seen.length > 300) this.seen.shift(); }
    return this.closed;
  }
}
module.exports = { Eyes, openness };
