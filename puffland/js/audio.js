// Original Puffland WebAudio: bouncy jazz meadow theme + crisp SFX.
let ctx = null, master, musicBus, sfxBus, comp, noiseBuf;
let musicVol = 0.7, sfxVol = 0.85;
let playing = false, nextT = 0, step = 0, timer = null, cave = false;
const tempo = 126;

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 3.4;
    master = ctx.createGain(); master.gain.value = 0.92;
    master.connect(comp); comp.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.connect(master);
    setVolumes(musicVol, sfxVol);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}

export function setVolumes(m, s) {
  musicVol = m; sfxVol = s;
  if (!ctx) return;
  musicBus.gain.setTargetAtTime(m * m * 0.52, ctx.currentTime, 0.04);
  sfxBus.gain.setTargetAtTime(s * s * 0.88, ctx.currentTime, 0.02);
}

const N = n => 440 * Math.pow(2, (n - 69) / 12);

function tone(t, freq, dur, type, vol, bus, opt = {}) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (opt.slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, opt.slide), t + dur);
  if (opt.detune) o.detune.value = opt.detune;
  let node = o;
  if (opt.lp) {
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = opt.lp; f.Q.value = opt.q || 0.8;
    o.connect(f); node = f;
  }
  node.connect(g); g.connect(bus);
  const a = opt.a || 0.006;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.start(t); o.stop(t + dur + 0.04);
}

function noise(t, dur, vol, bus, hp = 900, lp = 9000) {
  if (!ctx) return;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
  const f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = lp;
  const g = ctx.createGain();
  s.connect(f); f.connect(f2); f2.connect(g); g.connect(bus);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.start(t); s.stop(t + dur + 0.02);
}

function kick(t, v = 0.7) { tone(t, 148, 0.2, 'sine', v, musicBus, { slide: 46 }); }

// Original loop "Puff Parade" in G mixolydian / C, 8 bars.
const CH = [[55, 59, 62], [60, 64, 67], [57, 60, 64], [62, 66, 69], [53, 57, 60], [55, 59, 62], [52, 55, 59], [55, 59, 62]];
const BASS = [43, 48, 45, 50, 41, 43, 40, 43];
const MEL = [
  [74, 0, 76, 0, 79, 0, 76, 0, 74, 0, 71, 0, 74, 0, 0, 0],
  [76, 0, 79, 0, 83, 0, 0, 79, 76, 0, 74, 0, 72, 0, 0, 0],
  [72, 0, 76, 0, 79, 0, 81, 0, 79, 0, 76, 0, 72, 0, 0, 0],
  [74, 0, 78, 0, 81, 0, 0, 78, 81, 0, 83, 0, 81, 0, 78, 0],
  [72, 0, 69, 0, 72, 0, 76, 0, 77, 0, 76, 0, 72, 0, 0, 0],
  [71, 0, 74, 0, 79, 0, 0, 74, 76, 0, 79, 0, 81, 0, 0, 0],
  [79, 0, 76, 0, 74, 0, 71, 0, 74, 0, 76, 0, 79, 0, 83, 0],
  [86, 0, 0, 83, 79, 0, 76, 0, 74, 0, 79, 0, 86, 0, 0, 0],
];
const CMEL = [
  [67, 0, 70, 0, 74, 0, 0, 70, 67, 0, 65, 0, 67, 0, 0, 0],
  [70, 0, 74, 0, 77, 0, 74, 0, 70, 0, 67, 0, 65, 0, 0, 0],
];

function schedule() {
  if (!playing || !ctx) return;
  const spb = 60 / tempo, s16 = spb / 4;
  while (nextT < ctx.currentTime + 0.16) {
    const bar = Math.floor(step / 16) % 8, i = step % 16;
    let t = nextT;
    if (i % 2 === 1) t += s16 * 0.16;
    const ch = CH[bar];
    if (i % 4 === 0) kick(t, i % 8 === 0 ? 0.72 : 0.42);
    if (i % 8 === 4) noise(t, 0.11, 0.22, musicBus, 1600, 7000);
    if (i % 2 === 0) noise(t, 0.025, 0.06, musicBus, 7500, 12000);
    if (i % 4 === 2 || i === 0) tone(t, N(BASS[bar]), s16 * 1.7, 'triangle', 0.38, musicBus);
    if (i === 0 || i === 7 || i === 10) ch.forEach(n => tone(t, N(n), s16 * 2.1, 'sine', 0.05, musicBus, { lp: 2600 }));
    const mel = cave ? CMEL[bar % 2][i] : MEL[bar][i];
    if (mel) {
      tone(t, N(mel), s16 * 1.7, cave ? 'triangle' : 'square', cave ? 0.08 : 0.07, musicBus, { lp: cave ? 2200 : 3400, detune: 5 });
      tone(t, N(mel + 12), s16 * 1.0, 'sine', 0.035, musicBus);
    }
    if (i % 4 === 3) tone(t, N(ch[(i >> 2) % 3] + 24), 0.07, 'sine', 0.04, musicBus);
    nextT += s16; step++;
  }
}

export function startMusic() {
  if (!ctx || playing) return;
  playing = true; nextT = ctx.currentTime + 0.06; step = 0;
  timer = setInterval(schedule, 25); schedule();
}
export function stopMusic() { playing = false; if (timer) clearInterval(timer); timer = null; }
export function setCave(on) { cave = !!on; }

export function sfx(name, p = 0) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + 0.004, B = sfxBus;
  switch (name) {
    case 'jump': tone(t, 340, 0.14, 'square', 0.1, B, { slide: 720, lp: 2800 }); break;
    case 'wall': tone(t, 280, 0.12, 'triangle', 0.1, B, { slide: 640 }); break;
    case 'pound': tone(t, 180, 0.16, 'sawtooth', 0.12, B, { slide: 60, lp: 1400 }); noise(t, 0.1, 0.16, B, 200, 1800); break;
    case 'land': noise(t, 0.05, 0.07 * Math.min(1.4, p), B, 180, 1400); break;
    case 'skid': noise(t, 0.08, 0.08, B, 800, 3200); break;
    case 'gem': { const f = 880 * Math.pow(2, Math.min(p, 12) / 12); tone(t, f, 0.07, 'triangle', 0.08, B); tone(t + 0.045, f * 1.5, 0.16, 'sine', 0.07, B); break; }
    case 'pearl': [0, 4, 7, 12, 16, 19].forEach((n, i) => tone(t + i * 0.06, N(76 + n), 0.28, 'sine', 0.09, B)); break;
    case 'stomp': tone(t, 240, 0.11, 'square', 0.14, B, { slide: 90, lp: 1600 }); noise(t, 0.07, 0.16, B, 500, 2800); break;
    case 'kick': tone(t, 520, 0.08, 'square', 0.12, B, { slide: 220 }); break;
    case 'bump': tone(t, 150, 0.09, 'triangle', 0.22, B, { slide: 78 }); break;
    case 'break': noise(t, 0.12, 0.2, B, 400, 4000); tone(t, 210, 0.12, 'triangle', 0.16, B, { slide: 70 }); break;
    case 'bloom': tone(t, 260, 0.18, 'sine', 0.12, B, { slide: 620 }); break;
    case 'balloon': [0, 5, 9, 12, 16].forEach((n, i) => tone(t + i * 0.05, N(69 + n), 0.14, 'triangle', 0.1, B)); break;
    case 'float': tone(t, 480, 0.08, 'sine', 0.04, B, { slide: 520 }); break;
    case 'hurt': tone(t, 420, 0.32, 'sawtooth', 0.09, B, { slide: 110, lp: 1700 }); break;
    case 'fall': tone(t, 820, 0.7, 'triangle', 0.12, B, { slide: 90 }); break;
    case 'check': [0, 7, 12].forEach((n, i) => tone(t + i * 0.07, N(72 + n), 0.18, 'sine', 0.09, B)); break;
    case 'bell': tone(t, 660 + p * 420, 0.7, 'sine', 0.16, B); tone(t, 990 + p * 300, 0.5, 'triangle', 0.08, B); break;
    case 'goal': [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => { tone(t + i * 0.1, N(64 + n), 0.28, 'square', 0.07, B, { lp: 3800 }); if (i % 2 === 0) tone(t + i * 0.1, N(40 + n), 0.28, 'triangle', 0.16, B); }); break;
    case 'blip': tone(t, 860, 0.05, 'square', 0.05, B, { lp: 2800 }); break;
    case 'pause': tone(t, 520, 0.08, 'triangle', 0.08, B, { slide: 320 }); break;
  }
}
