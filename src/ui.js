'use strict';
const { Breath } = require('./breath'); const { Game, WISH_S } = require('./game'); const { Scene } = require('./scene'); const { Sound } = require('./sound'); const { CameraSensor, KeyboardSensor } = require('./sensor');
const $ = (id) => document.getElementById(id), scene = new Scene($('cake')), sound = new Sound();
const SETTLE_S = 30, HELP_S = 14; // the SDK needs about 30 s of breathing before its trace settles
let game = new Game({ candles: 5 }), sensor = null, breath = null, good = 0, puff = null, stageTime = 0, lean = 0, reported = 0, name = '', busy = false;
const show = (id) => { for (const s of document.querySelectorAll('.panel')) s.hidden = s.id !== id; document.body.dataset.screen = id || 'play'; };
const say = (big, small = '') => { if ($('big').textContent !== big) $('big').textContent = big; if ($('small').textContent !== small) $('small').textContent = small; };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

async function begin(practice) {
  if (busy) return; busy = true; $('problem').textContent = '';
  try {
    name = $('name').value.trim().slice(0, 30);
    if (!practice) { const key = $('key').value.trim(); if (!key) { $('keybox').open = true; $('key').focus(); $('problem').textContent = 'Add your SmartSpectra API key first, or try practice mode.'; return; } await window.wish?.setKey(key); }
    await halt(); sound.wake(); sound.resetTune();
    sensor = practice ? new KeyboardSensor() : new CameraSensor($('key').value.trim());
    breath = new Breath(); good = 0; puff = null; game = new Game({ candles: +$('candles').value, tricks: $('tricks').checked ? 1 : 0 }); scene.n = game.candles.length; scene.confetti = [];
    let lastT = null; const mine = sensor;
    sensor.onBreath = (t, v) => { const dt = lastT === null ? 0 : t - lastT; lastT = t; if (sensor !== mine) return; if (sensor.state.ok && dt > 0 && dt < 1) good += dt; const p = breath.add(t, v); if (p) { puff = p; game.blow(p); } };
    sensor.onStream = (s) => { $('me').srcObject = s; $('me').play().catch(() => {}); };
    sensor.onError = (m) => { halt(); show('start'); $('problem').textContent = /auth/i.test(m) ? "That API key didn't work. Check it and try again." : `The camera reading stopped: ${m}`; $('keybox').open ||= /auth/i.test(m); };
    $('mebox').hidden = practice; $('keys').hidden = !practice;
    show(''); game.start(); await sensor.start();
  } catch (e) { await halt(); show('start'); $('problem').textContent = `Couldn't start: ${e.message}`; } finally { busy = false; }
}
async function halt() { const s = sensor; sensor = null; $('me').srcObject = null; $('mebox').hidden = true; if (s) await s.stop().catch(() => {}); }
function skip() { if (game.stage === 'lighting') game.light(1); else if (game.stage === 'wish') game.closeEyes(true, WISH_S); else if (game.stage === 'blow') { game.blow({ stage: 'out', depth: 3, out: 1, done: true }); } }

function onEvent(e) {
  if (e.type === 'stage') { stageTime = 0; if (e.stage === 'blow') breath.arm(); if (e.stage === 'done') finish(); }
  if (e.type === 'light') sound.match(); if (e.type === 'wished') sound.wished(); if (e.type === 'puff') sound.puff();
  if (e.type === 'out') { sound.pop(); scene.puffSmoke(e.i, game.candles.length); } if (e.type === 'relight') { sound.relight(); stageTime = 0; }
}
function finish() {
  halt(); scene.party(); sound.cheer(); const line = game.puffs === 1 && !game.relights ? 'All in one breath.' : `${plural(game.puffs, 'breath')}${game.relights ? ', and one laugh too many' : ''}.`;
  $('result').textContent = line; $('hello').textContent = name ? `Happy birthday, ${name}` : 'Happy birthday'; $('save').textContent = 'Save a card'; $('save').onclick = async () => { const ok = await window.wish?.saveCard(scene.card(name, line)); if (ok) $('save').textContent = 'Saved'; }; show('end');
}
function words() {
  const s = sensor.state, key = sensor.practice;
  if (!s.ok && game.stage !== 'wish') return say(s.hint || 'Looking for you…', 'The candles will wait.');
  if (game.stage === 'lighting') return say(name ? `Lighting ${name}'s candles` : 'Lighting the candles', s.pulse ? `The flames and the song follow your pulse: ${Math.round(s.pulse)} beats a minute.` : 'Sit back and breathe normally while I get to know your breathing.');
  if (game.stage === 'wish') return say('Close your eyes and make a wish', key ? 'Hold C to close your eyes.' : "Keep them closed until you hear the chime. Don't say it out loud!");
  if (game.stage === 'blow') { if (game.relights && game.lit === 1 && !game.puffing) return say('You laughed! One came back', key ? 'Hold Space, then let go.' : 'Take another deep breath and blow.'); if (!game.lit) return say(game.candles.some((c) => c.trick) ? "Now keep a straight face…" : 'You did it!', ''); if (game.puffs) return say(`${plural(game.lit, 'candle')} to go`, 'A deeper breath puts out more.'); return say('Big breath in… and blow!', key ? 'Hold Space to breathe in. Let go to blow.' : 'The deeper you breathe in, the more candles go out.'); }
}
let then = performance.now();
function frame(now) {
  const dt = Math.min(.1, (now - then) / 1000); then = now;
  if (sensor) {
    sensor.tick(dt); const s = sensor.state; if (s.live) stageTime += dt;
    if (game.stage === 'lighting') { game.light(Math.min(good / (sensor.practice ? 7 : SETTLE_S), breath.normal ? 1 : .99)); if (s.pulse) sound.tune(dt, s.pulse); }
    game.closeEyes(s.eyesClosed, dt); game.tick(dt, s.laughing); for (const e of game.take()) onEvent(e);
    if (sensor?.report && now - reported > 150) { reported = now; const r = { ...sensor.report(), 'Last breath in': puff ? `${puff.depth.toFixed(1)}x normal` : 'waiting' }; $('signals').textContent = Object.entries(r).map(([k, v]) => `${k}: ${v}`).join('\n'); }
    if (sensor) words(); $('skip').hidden = !(stageTime > (game.stage === 'lighting' ? SETTLE_S + HELP_S : HELP_S) && (game.stage !== 'blow' || game.lit));
    const want = game.stage === 'blow' && puff ? (puff.stage === 'in' ? -puff.fill * .6 : 1 - puff.out * .3) : 0; lean += (want - lean) * Math.min(1, dt * 8);
    $('lung').style.transform = `scaleY(${game.stage === 'blow' && puff ? puff.fill.toFixed(3) : 0})`; $('lungbox').hidden = game.stage !== 'blow';
  } else { lean *= .9; $('skip').hidden = true; $('lungbox').hidden = true; }
  const idle = document.body.dataset.screen === 'start', candles = idle ? Array.from({ length: +$('candles').value }, () => ({ lit: true })) : game.candles;
  scene.inset = document.body.dataset.screen === 'play' ? 0 : Math.min(430, Math.max(180, innerWidth * .3)); scene.step(dt, { candles, pulse: sensor?.state.pulse, lean, closed: game.stage === 'wish' && sensor?.state.eyesClosed ? 1 : 0 }); scene.draw(candles); requestAnimationFrame(frame);
}
$('go').onclick = () => begin(false); $('practice').onclick = () => begin(true); $('skip').onclick = skip; $('again').onclick = () => { game = new Game({ candles: +$('candles').value }); show('start'); }; $('stop').onclick = async () => { await halt(); game = new Game(); show('start'); };
$('candles').oninput = () => { $('count').textContent = $('candles').value; }; $('forget').onclick = async () => { $('key').value = ''; await window.wish?.setKey(''); $('problem').textContent = 'Your key was removed from this computer.'; };
window.wish?.getKey().then((k) => { $('key').value = k || ''; $('keybox').open = !k; }); show('start'); requestAnimationFrame(frame);
