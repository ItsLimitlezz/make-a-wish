'use strict';
// Draws the cake. All sizes are in a 1000 x 700 space that is scaled to fit.
const W = 1000, H = 700, COLORS = ['#f7b6c8', '#a8dcd9', '#ffd98a', '#c9b8f2', '#b9e0a5'];
const rnd = (a, b) => a + Math.random() * (b - a);
class Scene {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.smoke = []; this.confetti = []; this.flames = []; this.time = 0; this.beat = 0; this.glow = 0; this.dim = 0; }
  size() { const r = this.c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), w = Math.round(r.width * d), h = Math.round(r.height * d); if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; } }
  spot(i, n) { const span = Math.min(330, 70 * (n - 1)), x = W / 2 + (n > 1 ? (i / (n - 1) - .5) * span : 0); return { x, y: 352 + ((x - W / 2) / 215) ** 2 * -14 + (i % 2 ? 12 : -4) }; }
  puffSmoke(i, n) { const p = this.spot(i, n); for (let k = 0; k < 9; k++) this.smoke.push({ x: p.x, y: p.y - 84, vx: rnd(-6, 6), vy: rnd(-42, -22), r: rnd(3, 6), a: rnd(.25, .45), w: rnd(0, 6), wait: k * .09 }); }
  party() { for (let i = 0; i < 170; i++) this.confetti.push({ x: W / 2 + rnd(-330, 330), y: rnd(-260, -10), vx: rnd(-25, 25), vy: rnd(70, 170), r: rnd(0, 6), vr: rnd(-6, 6), c: COLORS[i % 5], s: rnd(6, 12) }); }
  /** v: { candles, pulse, lean -1..1, closed 0..1 } */
  step(dt, v) {
    this.time += dt; this.beat += dt * (v.pulse || 66) / 60; this.dim += ((v.closed || 0) - this.dim) * Math.min(1, dt * 5);
    v.candles.forEach((c, i) => { const f = this.flames[i] ||= { s: 0 }; f.s += ((c.lit ? 1 : 0) - f.s) * Math.min(1, dt * (c.lit ? 5 : 12)); });
    this.flames.length = v.candles.length;
    const lit = v.candles.length ? this.flames.reduce((a, f) => a + f.s, 0) / v.candles.length : 0; this.glow += (lit - this.glow) * Math.min(1, dt * 4); this.lean = v.lean || 0;
    for (const p of this.smoke) { if ((p.wait -= dt) > 0) continue; p.x += (p.vx + Math.sin(this.time * 2 + p.w) * 12) * dt; p.y += p.vy * dt; p.r += 9 * dt; p.a -= .16 * dt; }
    this.smoke = this.smoke.filter((p) => p.a > 0);
    for (const p of this.confetti) { p.x += (p.vx + Math.sin(this.time * 3 + p.r) * 25) * dt; p.y += p.vy * dt; p.r += p.vr * dt; }
    this.confetti = this.confetti.filter((p) => p.y < H + 260);
  }
  draw(candles) {
    this.size(); const { g, c } = this, left = (this.inset || 0) * c.width / c.clientWidth, k = Math.min((c.width - left) / W, c.height / H); g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#1d1024'; g.fillRect(0, 0, c.width, c.height); g.setTransform(k, 0, 0, k, left + (c.width - left - W * k) / 2, (c.height - H * k) / 2);
    this.paint(g, candles);
    if (this.dim > .01) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgba(10,4,14,${this.dim * .72})`; g.fillRect(0, 0, c.width, c.height); }
  }
  paint(g, candles) {
    const thump = Math.exp(-((this.beat % 1) * 5)), light = this.glow * (.88 + thump * .12), n = candles.length;
    let r = g.createRadialGradient(W / 2, 290, 20, W / 2, 330, 640); r.addColorStop(0, `rgba(255,176,92,${.1 + .46 * light})`); r.addColorStop(.45, `rgba(190,84,80,${.05 + .2 * light})`); r.addColorStop(1, 'rgba(29,16,36,0)'); g.fillStyle = r; g.fillRect(-900, -500, W + 1800, H + 1000);
    // table and plate
    g.fillStyle = '#2b1631'; g.beginPath(); g.ellipse(W / 2, 640, 720, 96, 0, 0, 7); g.fill();
    r = g.createRadialGradient(W / 2, 600, 40, W / 2, 610, 520); r.addColorStop(0, `rgba(255,170,100,${.08 + .3 * light})`); r.addColorStop(1, 'rgba(255,170,100,0)'); g.fillStyle = r; g.beginPath(); g.ellipse(W / 2, 640, 720, 96, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(W / 2, 622, 330, 40, 0, 0, 7); g.fill();
    g.fillStyle = '#e9e1ee'; g.beginPath(); g.ellipse(W / 2, 606, 318, 40, 0, 0, 7); g.fill(); g.fillStyle = '#cbbdd3'; g.beginPath(); g.ellipse(W / 2, 602, 276, 31, 0, 0, 7); g.fill();
    this.tier(g, 246, 470, 130, '#f8dfe6', '#e79bb2', 40); this.tier(g, 215, 366, 112, '#fdf3e7', '#f0c4a0', 34);
    // sprinkles stay put because they come from their index
    for (let i = 0; i < 46; i++) { const a = i * 2.399, d = Math.sqrt((i + .5) / 46), x = W / 2 + Math.cos(a) * d * 192, y = 366 + Math.sin(a) * d * 26; g.save(); g.translate(x, y); g.rotate(a * 3); g.fillStyle = COLORS[i % 5]; g.fillRect(-4.5, -1.4, 9, 2.8); g.restore(); }
    const order = candles.map((_, i) => i).sort((a, b) => this.spot(a, n).y - this.spot(b, n).y);
    for (const i of order) this.candle(g, i, n, thump);
    // darken what the flames no longer light
    g.fillStyle = `rgba(24,11,32,${.5 * (1 - light)})`; g.fillRect(-900, -500, W + 1800, H + 1000);
    g.globalCompositeOperation = 'lighter'; for (const i of order) this.flame(g, i, n, thump); g.globalCompositeOperation = 'source-over';
    for (const p of this.smoke) if (p.wait <= 0) { g.fillStyle = `rgba(226,214,232,${p.a * .5})`; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); }
    for (const p of this.confetti) { g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.cos(p.r * 2)); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); }
  }
  tier(g, rx, y, h, icing, drip, ry) {
    const l = g.createLinearGradient(W / 2 - rx, 0, W / 2 + rx, 0); l.addColorStop(0, '#8d4a50'); l.addColorStop(.3, '#d98d72'); l.addColorStop(.6, '#e4a07f'); l.addColorStop(1, '#8a4652'); g.fillStyle = l;
    g.beginPath(); g.moveTo(W / 2 - rx, y); g.lineTo(W / 2 - rx, y + h); g.ellipse(W / 2, y + h, rx, ry, 0, Math.PI, 0, true); g.lineTo(W / 2 + rx, y); g.fill();
    g.strokeStyle = 'rgba(255,240,228,.75)'; g.lineWidth = 9; g.beginPath(); g.ellipse(W / 2, y + h * .56, rx - 3, ry, 0, Math.PI * .985, Math.PI * .015, true); g.stroke();
    // icing with drips
    g.fillStyle = drip; g.beginPath(); g.moveTo(W / 2 - rx - 3, y); const m = 13; for (let i = 0; i < m; i++) { const a0 = Math.PI - i * Math.PI / m, a1 = Math.PI - (i + 1) * Math.PI / m, am = (a0 + a1) / 2, d = 20 + ((i * 37) % 27), X = (a) => W / 2 + Math.cos(a) * (rx + 3), Y = (a) => y + Math.sin(a) * ry; g.bezierCurveTo(X(a0), Y(a0) + d * 1.5, X(am) - 4, Y(am) + d * 1.4, X(am), Y(am) + d * .8); g.bezierCurveTo(X(am) + 4, Y(am) + d * .3, X(a1), Y(a1) + d * .2, X(a1), Y(a1)); } g.closePath(); g.fill();
    g.fillStyle = icing; g.beginPath(); g.ellipse(W / 2, y, rx + 3, ry, 0, 0, 7); g.fill();
  }
  candle(g, i, n) {
    const p = this.spot(i, n), h = 70; g.save(); g.beginPath(); g.roundRect(p.x - 7, p.y - h, 14, h + 6, 5); g.clip(); g.fillStyle = COLORS[i % 5]; g.fillRect(p.x - 8, p.y - h, 16, h + 8); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 4.5; for (let y = -h - 10; y < 20; y += 15) { g.beginPath(); g.moveTo(p.x - 11, p.y + y + 12); g.lineTo(p.x + 11, p.y + y); g.stroke(); } g.fillStyle = 'rgba(70,20,60,.18)'; g.fillRect(p.x + 2, p.y - h, 6, h + 8); g.restore();
    g.strokeStyle = '#4b3038'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(p.x, p.y - h); g.lineTo(p.x + 1, p.y - h - 9); g.stroke();
  }
  flame(g, i, n, thump) {
    const s = this.flames[i]?.s || 0; if (s < .02) return; const p = this.spot(i, n), y = p.y - 76, w = Math.sin(this.time * 9 + i * 2) * 1.6 + Math.sin(this.time * 5.3 + i) * 1.4, h = s * (34 + thump * 9 + Math.sin(this.time * 13 + i * 5) * 1.5), tip = p.x + w + this.lean * 26;
    const r = g.createRadialGradient(p.x, y - h * .4, 2, p.x, y - h * .4, 78 + thump * 12); r.addColorStop(0, `rgba(255,170,70,${.5 * s})`); r.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = r; g.beginPath(); g.arc(p.x, y - h * .4, 92, 0, 7); g.fill();
    for (const [k, col] of [[1, '#ff9a3c'], [.68, '#ffd36b'], [.36, '#fff6da']]) { const hh = h * k, ww = 10 * s * k; g.fillStyle = col; g.beginPath(); g.moveTo(p.x, y + 4); g.bezierCurveTo(p.x - ww * 1.5, y - hh * .25, p.x - ww * .4 + (tip - p.x) * .5, y - hh * .65, p.x + (tip - p.x) * k, y - hh); g.bezierCurveTo(p.x + ww * .7 + (tip - p.x) * .5, y - hh * .6, p.x + ww * 1.5, y - hh * .25, p.x, y + 4); g.fill(); }
  }
  /** A picture to keep. The camera is never part of it. */
  card(name, line) {
    const c = document.createElement('canvas'); c.width = 1200; c.height = 1200; const g = c.getContext('2d'); g.fillStyle = '#1d1024'; g.fillRect(0, 0, 1200, 1200);
    const old = [this.glow, this.flames, this.smoke, this.confetti]; this.glow = 1; this.flames = Array.from({ length: this.n || 5 }, () => ({ s: 1 })); this.smoke = []; this.confetti = [];
    g.setTransform(1.2, 0, 0, 1.2, 0, 330); this.paint(g, this.flames); g.setTransform(1, 0, 0, 1, 0, 0); [this.glow, this.flames, this.smoke, this.confetti] = old;
    g.textAlign = 'center'; g.fillStyle = '#fff3e3'; let px = 92; const t = name ? `Happy birthday, ${name}` : 'Happy birthday'; do g.font = `600 ${px}px Georgia, serif`; while (g.measureText(t).width > 1060 && --px > 30); g.fillText(t, 600, 200); g.font = '36px Georgia, serif'; g.fillStyle = '#eec7b4'; g.fillText(line, 600, 272); return c.toDataURL('image/png');
  }
}
module.exports = { Scene };
