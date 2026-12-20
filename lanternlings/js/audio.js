// Original procedural score and SFX. No samples.
(function (root) {
  'use strict';
  var A = { ctx: null, music: 0.7, sfxVol: 0.85, mood: 'meadow', on: false };
  var ctx, master, mG, sG, rev, timer, nextT = 0, step = 0, started = false;
  var noiseBuf;

  var SONGS = {
    meadow: { root: 62, tempo: 0.46, ch: [[0, 4, 7, 11], [-3, 0, 4, 7], [-5, -1, 2, 7], [-7, -3, 0, 4]] },
    creek: { root: 60, tempo: 0.42, ch: [[0, 4, 7, 9], [2, 5, 9, 12], [-3, 0, 4, 7], [5, 9, 12, 16]] },
    pulley: { root: 57, tempo: 0.44, ch: [[0, 3, 7, 10], [-2, 2, 5, 9], [-5, -1, 2, 7], [0, 4, 7, 12]] },
    falls: { root: 64, tempo: 0.32, ch: [[0, 4, 7, 11], [5, 9, 12, 16], [2, 5, 9, 14], [-3, 0, 4, 9]] },
    tree: { root: 55, tempo: 0.4, ch: [[0, 4, 7, 12], [-4, 0, 3, 7], [-7, -3, 0, 5], [5, 9, 12, 17]] },
    finale: { root: 65, tempo: 0.38, ch: [[0, 4, 7, 11], [4, 7, 11, 16], [5, 9, 12, 16], [7, 11, 14, 19]] },
    title: { root: 60, tempo: 0.52, ch: [[0, 4, 7, 11], [-5, -1, 2, 7], [-3, 0, 4, 9], [0, 4, 7, 12]] }
  };

  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  function init() {
    if (ctx) return;
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    ctx = A.ctx = new AC();
    master = ctx.createGain(); master.gain.value = 1; master.connect(ctx.destination);
    mG = ctx.createGain(); sG = ctx.createGain();
    mG.gain.value = A.music * 0.42; sG.gain.value = A.sfxVol * 0.7;
    rev = ctx.createConvolver();
    var len = Math.floor(ctx.sampleRate * 2.2), buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (var c = 0; c < 2; c++) {
      var d = buf.getChannelData(c);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    rev.buffer = buf;
    var rg = ctx.createGain(); rg.gain.value = 0.38; rev.connect(rg); rg.connect(master);
    mG.connect(master); mG.connect(rev); sG.connect(master);
    var sr = ctx.createGain(); sr.gain.value = 0.22; sG.connect(sr); sr.connect(rev);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.2, ctx.sampleRate);
    var nd = noiseBuf.getChannelData(0);
    for (var n = 0; n < nd.length; n++) nd[n] = Math.random() * 2 - 1;
  }

  function piano(t, m, v, dur) {
    if (!ctx) return;
    var f = mtof(m), g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.01);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, v * 0.28), t + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    [[1, 1], [2, 0.28], [3.01, 0.08]].forEach(function (h) {
      var o = ctx.createOscillator(), og = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f * h[0]; og.gain.value = h[1];
      o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + 0.05);
    });
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2800;
    g.connect(lp); lp.connect(mG);
  }

  function pad(t, notes, dur, v) {
    if (!ctx) return;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + dur * 0.35);
    g.gain.linearRampToValueAtTime(0, t + dur);
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 980;
    g.connect(lp); lp.connect(mG);
    notes.forEach(function (m) {
      [-7, 6].forEach(function (dtn) {
        var o = ctx.createOscillator();
        o.type = 'triangle'; o.frequency.value = mtof(m); o.detune.value = dtn;
        var og = ctx.createGain(); og.gain.value = 0.11;
        o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + 0.08);
      });
    });
  }

  function sched() {
    if (!ctx || !A.on) return;
    var S = SONGS[A.mood] || SONGS.meadow;
    var swell = A.mood === 'falls' || A.mood === 'finale' ? 1.25 : (A.swing ? 1.18 : 1);
    while (nextT < ctx.currentTime + 0.55) {
      var bar = Math.floor(step / 8), ch = S.ch[bar % 4], pos = step % 8, t = nextT;
      if (pos === 0) {
        pad(t, [S.root - 12 + ch[0], S.root + ch[1], S.root + ch[2]], S.tempo * 8.2, 0.16 * swell);
        piano(t, S.root - 12 + ch[0], 0.16, 3.2);
      }
      var pat = [0, 2, 1, 3, 2, 1, 3, 2];
      var n = S.root + 12 + ch[pat[pos] % ch.length];
      piano(t, n, 0.07 * swell, 1.8);
      if (A.mood === 'falls' && pos % 2 === 0) piano(t + 0.04, n + 12, 0.04, 0.8);
      if (A.swing && pos === 4) piano(t, S.root + 24 + ch[1], 0.05, 1.2);
      nextT += S.tempo * (A.mood === 'falls' ? 0.78 : 1);
      step++;
    }
  }

  A.start = function () {
    init();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    A.on = true;
    if (!timer) { nextT = ctx.currentTime + 0.08; timer = setInterval(sched, 140); }
    started = true;
  };
  A.setVol = function (m, s) {
    A.music = m; A.sfxVol = s;
    if (mG) mG.gain.value = m * 0.42;
    if (sG) sG.gain.value = s * 0.7;
  };
  A.moodSet = function (m) { if (A.mood !== m) { A.mood = m; } };
  A.setSwing = function (v) { A.swing = !!v; };

  function tone(type, f0, f1, dur, v, delay) {
    if (!ctx || A.sfxVol <= 0) return;
    var t = ctx.currentTime + (delay || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(sG); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, f, v) {
    if (!ctx || A.sfxVol <= 0) return;
    var t = ctx.currentTime;
    var src = ctx.createBufferSource(); src.buffer = noiseBuf;
    var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 1.1;
    var g = ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp); bp.connect(g); g.connect(sG); src.start(t); src.stop(t + dur + 0.02);
  }

  var last = {};
  A.sfx = function (n) {
    if (!ctx) return;
    var now = ctx.currentTime;
    if (last[n] && now - last[n] < 0.04) return;
    last[n] = now;
    if (n === 'jump') tone('sine', 380, 720, 0.13, 0.16);
    else if (n === 'land') noise(0.07, 420, 0.12);
    else if (n === 'grip') { noise(0.05, 1800, 0.14); tone('triangle', 520, 380, 0.08, 0.08); }
    else if (n === 'swing') noise(0.22, 900, 0.1);
    else if (n === 'release') { tone('sine', 660, 990, 0.22, 0.14); tone('triangle', 990, 1320, 0.18, 0.08, 0.04); }
    else if (n === 'perfect') { tone('sine', 784, 1174, 0.28, 0.16); tone('sine', 1174, 1568, 0.32, 0.1, 0.06); }
    else if (n === 'swap') { tone('triangle', 520, 780, 0.12, 0.14); tone('sine', 780, 1040, 0.14, 0.1, 0.05); }
    else if (n === 'mote') { tone('sine', 1318, 1760, 0.16, 0.12); tone('sine', 1760, 2093, 0.12, 0.06, 0.04); }
    else if (n === 'charm') { [659, 784, 988, 1318].forEach(function (f, i) { tone('sine', f, f * 1.01, 0.28, 0.1, i * 0.07); }); }
    else if (n === 'flower') { tone('sine', 880, 1320, 0.3, 0.12); }
    else if (n === 'lantern') { tone('triangle', 220, 330, 0.5, 0.08); tone('sine', 440, 660, 0.4, 0.06); }
    else if (n === 'lever') { tone('square', 180, 140, 0.12, 0.06); noise(0.1, 600, 0.1); }
    else if (n === 'die' || n === 'splash') { tone('sine', 420, 90, 0.35, 0.14); noise(0.2, 500, 0.12); }
    else if (n === 'moth') { [392, 494, 587, 784, 988, 1174].forEach(function (f, i) { tone('sine', f, f, 1.1, 0.12, i * 0.14); }); }
    else if (n === 'ring') { tone('sine', 988, 1480, 0.2, 0.12); }
    else if (n === 'cheer') { tone('triangle', 660, 880, 0.16, 0.08); }
  };

  root.LL_AUDIO = A;
})(typeof window !== 'undefined' ? window : globalThis);
