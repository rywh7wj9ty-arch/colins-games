// Puffland v1.0 — boot, input, UI, loop, PWA.
import { buildLevel } from './level.js';
import { buildLevel as buildLevelV10 } from './level_v10.js';
import { createSim, STEP } from './sim.js';
import { createRenderer } from './render.js';
import * as A from './audio.js';

const VERSION = 'v1.1';
const $ = id => document.getElementById(id);
const SKEY = 'puffland.save.v1';

const save = Object.assign({
  music: 0.7, sfx: 0.85, bright: 1,
  juice: true, shake: true, powerup: true, timer: true, touch: null, a2hsX: false,
  feel: true, level2: true, gfx: true, painted: true, touch2: true, camera2: true, juice2: true, autorun: false, stick: false,
  st: { playTime: 0, jumps: 0, coins: 0, stomps: 0, deaths: 0, bestTime: 0, clears: 0, plays: 0 },
}, (() => { try { return JSON.parse(localStorage.getItem(SKEY)) || {}; } catch (e) { return {}; } })());
save.st = Object.assign({ playTime: 0, jumps: 0, coins: 0, stomps: 0, deaths: 0, bestTime: 0, clears: 0, plays: 0 }, save.st);
function persist() { try { localStorage.setItem(SKEY, JSON.stringify(save)); } catch (e) {} }

const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (save.touch === null) save.touch = isTouch;
document.body.classList.toggle('touchui', !!save.touch);

let level = buildLevel();
let sim = createSim(level, { feat: save });
const R = createRenderer($('game'));
R.setBright(save.bright);
R.ready.then(() => {
  R.setPainted(save.painted !== false);
  R.buildWorld(level);
});

const keys = new Set();
const touch = { x: 0, jump: false, run: false, down: false, jumpPressed: false, downPressed: false };
let prevJump = false, prevDown = false;
let mode = 'title';
let overlayFrom = 'title';
let botOn = false;
let fpsAvg = 60, frames = 0, fpsT = 0, last = performance.now(), acc = 0, rtime = 0;
let bannerTO = 0;

function show(id) { $(id).classList.add('on'); }
function hide(id) { $(id).classList.remove('on'); }
function banner(msg, t = 1.6) {
  const b = $('banner'); b.textContent = msg; b.style.display = 'block';
  clearTimeout(bannerTO); bannerTO = setTimeout(() => { b.style.display = 'none'; }, t * 1000);
}

function feat() {
  return {
    juice: save.juice, shake: save.shake, powerup: save.powerup, timer: save.timer,
    feel: save.feel, level2: save.level2, gfx: save.gfx, painted: save.painted, touch2: save.touch2,
    camera2: save.camera2, juice2: save.juice2, autorun: save.autorun,
  };
}

function resetRun() {
  level = save.level2 ? buildLevel() : buildLevelV10();
  sim = createSim(level, { feat: feat() });
  R.setPainted(save.painted !== false);
  R.buildWorld(level);
}

function startGame() {
  A.unlock(); A.startMusic();
  resetRun();
  mode = 'play';
  hide('title'); hide('pause'); hide('settings'); hide('stats'); hide('results'); hide('over');
  $('hud').classList.add('on');
  document.body.classList.add('playing');
  save.st.plays++; persist();
  banner('Dewdrop Meadow', 1.4);
}

function toTitle() {
  mode = 'title';
  hide('pause'); hide('settings'); hide('stats'); hide('results'); hide('over');
  show('title'); $('hud').classList.remove('on');
  document.body.classList.remove('playing');
  A.stopMusic();
}

function pauseGame() {
  if (mode !== 'play') return;
  mode = 'pause'; sim.G.mode = 'pause';
  show('pause'); A.sfx('pause');
}
function resume() {
  if (mode !== 'pause') return;
  hide('pause'); hide('settings');
  mode = 'play'; sim.G.mode = 'play';
}

function readPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const p = pads && pads[0];
  if (!p) return null;
  const ax = p.axes[0] || 0;
  const x = Math.abs(ax) > 0.22 ? ax : (p.buttons[14]?.pressed ? -1 : 0) + (p.buttons[15]?.pressed ? 1 : 0);
  const jump = !!(p.buttons[0]?.pressed || p.buttons[1]?.pressed);
  const run = !!(p.buttons[2]?.pressed || p.buttons[5]?.pressed || p.buttons[7]?.pressed);
  const down = !!(p.buttons[13]?.pressed || (p.axes[1] || 0) > 0.55);
  const pause = !!(p.buttons[9]?.pressed);
  return { x, jump, run, down, pause };
}

function gatherInput() {
  if (botOn && mode === 'play') return sim.botInput();
  const pad = readPad();
  let x = 0, jump = false, run = false, down = false;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
  if (keys.has('Space') || keys.has('KeyZ') || keys.has('KeyK')) jump = true;
  if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyX') || keys.has('KeyJ')) run = true;
  if (save.autorun && x !== 0) run = true;
  if (keys.has('ArrowDown') || keys.has('KeyS')) down = true;
  x += touch.x; jump = jump || touch.jump; run = run || touch.run; down = down || touch.down;
  if (pad) {
    if (Math.abs(pad.x) > Math.abs(x)) x = pad.x;
    jump = jump || pad.jump; run = run || pad.run; down = down || pad.down;
    if (pad.pause && !gatherInput._p) { if (mode === 'play') pauseGame(); else if (mode === 'pause') resume(); }
    gatherInput._p = pad.pause;
  }
  x = Math.max(-1, Math.min(1, x));
  const jumpPressed = jump && !prevJump;
  const downPressed = down && !prevDown;
  prevJump = jump; prevDown = down;
  touch.jumpPressed = false; touch.downPressed = false;
  return { x, jump, run, down, jumpPressed, downPressed };
}

function hud() {
  const G = sim.G;
  $('hLives').textContent = '♥ ' + Math.max(0, G.lives);
  $('hGems').textContent = '◆ ' + G.gems;
  $('hScore').textContent = String(G.score);
  const t = save.timer ? Math.max(0, Math.ceil(G.timer)) : Math.floor(G.playT);
  $('hTime').textContent = save.timer ? String(t) : (Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'));
}

function fillStats() {
  const s = save.st;
  const best = s.bestTime ? s.bestTime.toFixed(2) + 's' : '—';
  $('stTab').innerHTML = [
    ['Play time', Math.floor(s.playTime) + 's'],
    ['Jumps', s.jumps],
    ['Coins', s.coins],
    ['Stomps', s.stomps],
    ['Deaths', s.deaths],
    ['Best time', best],
    ['Clears', s.clears],
  ].map(([a, b]) => '<tr><td>' + a + '</td><td>' + b + '</td></tr>').join('');
}

function fillResults() {
  const G = sim.G;
  const pearls = G.pearls.filter(Boolean).length;
  $('resTab').innerHTML = [
    ['Time', G.playT.toFixed(2) + 's'],
    ['Score', G.score],
    ['Coins', G.gems],
    ['Sun Pearls', pearls + ' / 3'],
    ['Bell bonus', G.bonus],
    ['Stomps', G.stomps],
  ].map(([a, b]) => '<tr><td>' + a + '</td><td>' + b + '</td></tr>').join('');
}

function applySettingsUI() {
  $('sMus').value = Math.round(save.music * 100);
  $('sSfx').value = Math.round(save.sfx * 100);
  $('sBri').value = Math.round(save.bright * 100);
  document.querySelectorAll('.tg').forEach(btn => {
    const k = btn.dataset.k;
    btn.classList.toggle('on', !!save[k]);
    btn.querySelector('.s').textContent = save[k] ? 'On' : 'Off';
  });
}

function wire() {
  $('bPlay').onclick = () => { A.unlock(); startGame(); };
  $('bSettings').onclick = () => { overlayFrom = mode; hide('title'); hide('pause'); show('settings'); applySettingsUI(); };
  $('bStats').onclick = () => { overlayFrom = mode; hide('title'); hide('pause'); show('stats'); fillStats(); };
  $('bResume').onclick = resume;
  $('bRestart').onclick = () => startGame();
  $('bQuit').onclick = toTitle;
  $('pauseBtn').onclick = pauseGame;
  $('pSettings').onclick = () => { overlayFrom = 'pause'; hide('pause'); show('settings'); applySettingsUI(); };
  $('pStats').onclick = () => { overlayFrom = 'pause'; hide('pause'); show('stats'); fillStats(); };
  $('sBack').onclick = () => {
    hide('settings');
    if (overlayFrom === 'pause') show('pause');
    else if (overlayFrom === 'title') show('title');
  };
  $('stBack').onclick = () => {
    hide('stats');
    if (overlayFrom === 'pause') show('pause');
    else if (overlayFrom === 'title' || mode === 'title') show('title');
    else if (mode === 'results') show('results');
  };
  $('rAgain').onclick = startGame;
  $('rTitle').onclick = toTitle;
  $('oAgain').onclick = () => { sim.G.lives = 5; sim.resetPlayer(false); mode = 'play'; hide('over'); };
  $('oTitle').onclick = toTitle;

  $('sMus').oninput = e => { save.music = e.target.value / 100; A.setVolumes(save.music, save.sfx); persist(); };
  $('sSfx').oninput = e => { save.sfx = e.target.value / 100; A.setVolumes(save.music, save.sfx); persist(); };
  $('sBri').oninput = e => { save.bright = e.target.value / 100; R.setBright(save.bright); persist(); };
  document.querySelectorAll('.tg').forEach(btn => {
    btn.onclick = () => {
      const k = btn.dataset.k; save[k] = !save[k]; persist(); applySettingsUI();
      if (k === 'touch') document.body.classList.toggle('touchui', !!save.touch);
      if (k === 'stick') document.body.classList.toggle('stick', !!save.stick);
      if (sim) Object.assign(sim.feat, feat());
      if (k === 'painted') R.setPainted(!!save.painted);
    };
  });

  addEventListener('keydown', e => {
    keys.add(e.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.code === 'Escape' || e.code === 'Enter') {
      if (mode === 'play') pauseGame();
      else if (mode === 'pause') resume();
    }
    A.unlock();
  });
  addEventListener('keyup', e => keys.delete(e.code));

  // touch stick + buttons
  const stick = $('stick'), knob = $('knob');
  let sid = null;
  function stickAt(e) {
    const r = stick.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = (e.clientX - cx) / (r.width * 0.42);
    dx = Math.max(-1, Math.min(1, dx));
    touch.x = dx;
    knob.style.transform = 'translate(' + (dx * 28) + 'px,0)';
  }
  stick.addEventListener('pointerdown', e => { sid = e.pointerId; stick.setPointerCapture(e.pointerId); stickAt(e); A.unlock(); });
  stick.addEventListener('pointermove', e => { if (e.pointerId === sid) stickAt(e); });
  const endStick = e => { if (e.pointerId === sid) { sid = null; touch.x = 0; knob.style.transform = ''; } };
  stick.addEventListener('pointerup', endStick); stick.addEventListener('pointercancel', endStick);
  const hold = (id, key) => {
    const el = $(id);
    el.addEventListener('pointerdown', e => { e.preventDefault(); el.classList.add('dn'); touch[key] = true; A.unlock(); });
    const up = () => { el.classList.remove('dn'); touch[key] = false; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up);
  };
  hold('bJump', 'jump'); hold('bRun', 'run'); hold('bDown', 'down');
  document.body.classList.toggle('stick', !!save.stick);
  const zones = { L: 0, R: 0 };
  function bindZone(id, dir) {
    const el = $(id);
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); zones[dir] = 1; touch.x = zones.R - zones.L; if (e.offsetY > el.clientHeight * 0.72) touch.down = true; A.unlock(); });
    el.addEventListener('pointerup', () => { zones[dir] = 0; touch.x = zones.R - zones.L; touch.down = false; });
    el.addEventListener('pointercancel', () => { zones[dir] = 0; touch.x = zones.R - zones.L; touch.down = false; });
  }
  bindZone('zoneL', 'L'); bindZone('zoneR', 'R');

  const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches;
  if (iOS && !standalone && !save.a2hsX) $('a2hs').style.display = 'block';
  $('a2hs').onclick = () => { $('a2hs').style.display = 'none'; save.a2hsX = true; persist(); };

  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pauseGame(); });
  A.setVolumes(save.music, save.sfx);
}

function onEvents(evs) {
  R.handleEvents(evs.map(e => {
    if (e.x == null) { e.x = sim.P.x; e.y = sim.P.y; }
    return e;
  }), save.juice);
  for (const e of evs) {
    if (e.type === 'jump') { A.sfx('jump'); save.st.jumps++; }
    if (e.type === 'wall') A.sfx('wall');
    if (e.type === 'land') A.sfx('land', e.v || 1);
    if (e.type === 'skid') A.sfx('skid');
    if (e.type === 'gem') { A.sfx('gem', e.combo || 0); save.st.coins++; }
    if (e.type === 'pearl') { A.sfx('pearl'); banner('Sun Pearl!', 1.2); }
    if (e.type === 'stomp') { A.sfx('stomp'); save.st.stomps++; }
    if (e.type === 'kick') A.sfx('kick');
    if (e.type === 'bump') A.sfx('bump');
    if (e.type === 'break') A.sfx('break');
    if (e.type === 'bloom') A.sfx('bloom');
    if (e.type === 'balloon') { A.sfx('balloon'); banner('Balloon Puff!', 1.3); }
    if (e.type === 'hurt' || e.type === 'pop') { A.sfx('hurt'); save.st.deaths++; }
    if (e.type === 'fall') { A.sfx('fall'); save.st.deaths++; }
    if (e.type === 'check') { A.sfx('check'); banner('Checkpoint', 1.1); }
    if (e.type === 'bell') { A.sfx('bell', e.h || 0); A.sfx('goal'); banner(e.h > 0.72 ? 'Sky-high ring!' : 'Sun Bell!', 1.6); }
    if (e.type === 'pound') A.sfx('pound');
    if (e.type === 'results') {
      mode = 'results';
      save.st.clears++;
      if (!save.st.bestTime || sim.G.playT < save.st.bestTime) save.st.bestTime = sim.G.playT;
      persist(); fillResults(); show('results');
    }
    if (e.type === 'over') { mode = 'over'; show('over'); persist(); }
  }
  persist();
}

function frame(now) {
  requestAnimationFrame(frame);
  const raw = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now; rtime += raw;
  frames++; fpsT += raw;
  if (fpsT >= 0.5) {
    fpsAvg = frames / fpsT; frames = 0; fpsT = 0;
    if (R.setQuality) R.setQuality(fpsAvg < 12);
  }

  if (mode === 'play' && !(window.PUFF && window.PUFF.frozen)) {
    acc += raw; let n = 0;
    const input = gatherInput();
    while (acc >= STEP && n < 28) {
      acc -= STEP; n++;
      const evs = sim.step(STEP, n === 1 ? input : Object.assign({}, input, { jumpPressed: false, downPressed: false, actionPressed: false }));
      if (evs.length) onEvents(evs);
      save.st.playTime += STEP;
      if (sim.G.mode !== 'play' && sim.G.mode !== 'dead' && sim.G.mode !== 'goal') break;
    }
    if (n >= 28) acc = 0;
    A.setCave(sim.G.section === 'grotto');
    hud();
  } else if (mode === 'play') {
    hud();
  } else if (mode === 'title') {
    // idle camera drift
    sim.P.x = 6 + Math.sin(rtime * 0.25) * 1.2;
  }

  R.sync(sim, raw, rtime, mode);
  R.render();
}

wire();
applySettingsUI();
show('title');
$('ver').textContent = VERSION;
let artReady = false;
R.ready.then(() => {
  artReady = true;
  $('load').style.display = 'none';
});
window.__booted = true;
requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });
if ('serviceWorker' in navigator && !/nosw/.test(location.search)) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

window.PUFF = {
  version: VERSION,
  start: startGame,
  state: () => sim.snapshot(),
  mode: () => mode,
  fps: () => fpsAvg,
  enableBot: (on = true) => { botOn = !!on; },
  showSettings: () => { overlayFrom = mode; show('settings'); applySettingsUI(); },
  showStats: () => { overlayFrom = mode; fillStats(); show('stats'); },
  frozen: false,
  simOnce: (n = 1) => {
    for (let i = 0; i < n; i++) {
      const evs = sim.step(STEP, sim.botInput());
      if (evs.length) onEvents(evs);
    }
    hud();
  },
  closeup: (on = true) => { if (R.setCloseup) R.setCloseup(on); },
  get artReady() { return artReady; },
  ensureCave: () => { if (R.ensureCaveArt) R.ensureCaveArt(); },
};
