'use strict';
const { SmartSpectraSDK, ValidationCode, breathingMetrics, cardioMetrics, MetricType } = require('@smartspectra/node-sdk/renderer');
const { decodeMetrics } = require('@smartspectra/node-sdk/messages');
const { Eyes } = require('./eyes');

const HAPPY = 5; // ExpressionType.HAPPY in the SDK's data types
const HINTS = {
  [ValidationCode.kNoFaceFound]: "I can't see you. Sit in front of the camera.",
  [ValidationCode.kMultipleFacesFound]: 'One person at a time, please.',
  [ValidationCode.kFaceNotCentered]: 'Move to the middle of the picture.',
  [ValidationCode.kFaceTooClose]: 'Move back a little.',
  [ValidationCode.kFaceTooFar]: 'Come a little closer.',
  [ValidationCode.kTooDark]: "It's too dark. Turn on a light in front of you.",
  [ValidationCode.kTooBright]: "It's too bright. Turn away from the light.",
  [ValidationCode.kChestNotVisible]: 'Tilt the camera down so it can see your chest.',
  [ValidationCode.kCameraTuning]: 'The camera is adjusting. Hold still.',
  [ValidationCode.kFrameRateTooLow]: 'The camera is running slowly. More light usually helps.',
  [ValidationCode.kExcessiveMotion]: 'Hold still for a moment.',
};
const num = (t) => (typeof t === 'number' ? t : typeof t?.toNumber === 'function' ? t.toNumber() : Number(t || 0));
const last = (a) => (a && a.length ? a[a.length - 1] : null);

/** Live camera signals. `state` always holds the newest reading; old readings expire. */
class CameraSensor {
  constructor(apiKey) {
    this.state = { live: false, ok: false, hint: 'Starting the camera…', eyesClosed: false, laughing: false, pulse: null, breaths: null };
    this.onBreath = () => {}; this.onStream = () => {}; this.onError = () => {}; this.seen = {}; this.eyes = new Eyes(); this.happy = 0;
    const sdk = this.sdk = new SmartSpectraSDK({
      apiKey, enableTelemetry: false,
      requestedMetrics: [...breathingMetrics, ...cardioMetrics.filter((m) => m === MetricType.PULSE_RATE), MetricType.FACE_LANDMARKS, MetricType.TALKING, MetricType.EXPRESSIONS],
    });
    sdk.on('streamAvailable', (s) => this.onStream(s));
    sdk.on('validationStatus', (code) => { this.state.ok = code === ValidationCode.kOk; this.state.hint = this.state.ok ? '' : HINTS[code] || 'Hold still and face the camera.'; });
    sdk.on('error', (code, message) => this.onError(message || `Error ${code}`));
    sdk.on('metrics', (buf) => this.read(decodeMetrics(buf)));
  }
  start() { return this.sdk.start(); }
  async stop() { try { await this.sdk.stop(); } finally { this.sdk.destroy(); } }
  read(m) {
    const now = performance.now(), s = this.state; s.live = true;
    for (const p of m.breathing?.upperTrace || []) this.onBreath(num(p.timestamp) / 1e6, p.value);
    const pulse = last(m.cardio?.pulseRate); if (pulse?.value > 0) { s.pulse = pulse.value; this.seen.pulse = now; }
    const rate = last(m.breathing?.rate); if (rate?.value > 0) { s.breaths = rate.value; this.seen.breaths = now; }
    for (const f of m.face?.landmarks || []) if (f.value?.length) { s.eyesClosed = this.eyes.add(f.value); this.seen.eyesClosed = now; }
    const talk = last(m.face?.talking); if (talk) { this.talking = !!talk.detected; this.seen.laughing = now; }
    const face = last(m.face?.expression); if (face) { this.happy = face.scores?.find((x) => x.type === HAPPY)?.confidence || 0; this.seen.laughing = now; }
    s.laughing = !!this.talking || this.happy > 60;
  }
  /** What the camera is reading right now, for the signals panel. */
  report() {
    const s = this.state, pct = this.eyes.open ? Math.round(this.eyes.level / this.eyes.open * 100) : null;
    return { Pulse: s.pulse ? `${Math.round(s.pulse)} bpm` : 'waiting', Breathing: s.breaths ? `${Math.round(s.breaths)} a minute` : 'waiting', Eyes: pct === null ? 'waiting' : `${s.eyesClosed ? 'closed' : 'open'} (${pct}%)`, Smile: `${Math.round(this.happy)}%`, Talking: this.talking ? 'yes' : 'no' };
  }
  tick() {
    const now = performance.now(), old = (k, ms) => now - (this.seen[k] || 0) > ms;
    if (old('eyesClosed', 600)) this.state.eyesClosed = false;
    if (old('laughing', 1200)) { this.state.laughing = this.talking = false; this.happy = 0; }
    if (old('pulse', 8000)) this.state.pulse = null;
    if (old('breaths', 8000)) this.state.breaths = null;
  }
}

/** The same signals from the keyboard, for trying the cake without a camera. */
class KeyboardSensor {
  constructor() {
    this.state = { live: true, ok: true, hint: '', eyesClosed: false, laughing: false, pulse: 74, breaths: 14 };
    this.onBreath = () => {}; this.onStream = () => {}; this.onError = () => {};
    this.keys = new Set(); this.t = 0; this.lung = 0; this.practice = true;
    this.down = (e) => { if (['Space', 'KeyC', 'KeyL'].includes(e.code) && !e.target.matches('input')) { e.preventDefault(); this.keys.add(e.code); } };
    this.up = (e) => this.keys.delete(e.code);
  }
  async start() { addEventListener('keydown', this.down); addEventListener('keyup', this.up); }
  async stop() { removeEventListener('keydown', this.down); removeEventListener('keyup', this.up); }
  tick(dt) {
    this.state.eyesClosed = this.keys.has('KeyC'); this.state.laughing = this.keys.has('KeyL');
    this.lung = this.keys.has('Space') ? Math.min(3, this.lung + dt * 1.5) : Math.max(0, this.lung - dt * 3);
    for (let left = dt; left > 0; left -= 1 / 30) { this.t += Math.min(left, 1 / 30); this.onBreath(this.t, this.lung + (this.lung ? 0 : (1 - Math.cos(this.t * 2.1)) / 2)); }
  }
}
module.exports = { CameraSensor, KeyboardSensor };
