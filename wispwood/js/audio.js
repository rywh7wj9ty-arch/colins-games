// WISPWOOD — original WebAudio score and effects. No samples.
(function (root) {
  'use strict';
  var A = { music: 0.7, sfx: 0.8, mode: 'calm' };
  var ctx, master, musicG, sfxG, started = false, nextT = 0, step = 0, timer = null;
  var chords = [
    [0, 3, 7, 10], [-2, 2, 5, 9], [-4, 0, 3, 7], [-5, -1, 2, 7]
  ];
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function ac() {
    if (ctx) return ctx;
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    musicG = ctx.createGain(); sfxG = ctx.createGain();
    musicG.gain.value = A.music * 0.55; sfxG.gain.value = A.sfx * 0.7;
    musicG.connect(master); sfxG.connect(master);
    return ctx;
  }
  A.setVol = function (m, s) {
    A.music = m; A.sfx = s;
    if (musicG) musicG.gain.value = m * 0.55;
    if (sfxG) sfxG.gain.value = s * 0.7;
  };
  A.start = function () {
    var c = ac(); if (!c) return;
    if (c.state === 'suspended') c.resume().catch(function () {});
    if (started) return;
    started = true; nextT = c.currentTime + 0.05;
    timer = setInterval(sched, 80);
  };
  A.modeSet = function (m) { A.mode = m; };
  function envGain(t, a, d, v) {
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    return g;
  }
  function tone(t, midi, dur, type, vol, dest) {
    var o = ctx.createOscillator(); o.type = type; o.frequency.value = mtof(midi);
    var g = envGain(t, 0.02, dur, vol);
    o.connect(g); g.connect(dest || musicG); o.start(t); o.stop(t + dur + 0.05);
  }
  function piano(t, midi, vol) {
    tone(t, midi, 1.8, 'sine', vol, musicG);
    tone(t, midi + 12, 1.1, 'sine', vol * 0.22, musicG);
  }
  function pad(t, midis, dur, vol) {
    midis.forEach(function (m) {
      var o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = (m % 2) * 6 - 3;
      var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = A.mode === 'escape' ? 1400 : 700;
      var g = envGain(t, dur * 0.3, dur, vol);
      o.connect(f); f.connect(g); g.connect(musicG); o.start(t); o.stop(t + dur + 0.05);
    });
  }
  function sched() {
    if (!ctx) return;
    var escape = A.mode === 'escape', finale = A.mode === 'finale';
    var tempo = escape ? 0.22 : finale ? 0.4 : 0.36;
    while (nextT < ctx.currentTime + 0.5) {
      var bar = Math.floor(step / 8), ch = chords[bar % 4], pos = step % 8, t = nextT;
      var rootN = finale ? 62 : 57;
      if (pos === 0) pad(t, [rootN - 12 + ch[0], rootN + ch[1], rootN + ch[2]], tempo * 8, escape ? 0.05 : 0.035);
      if (pos % 2 === 0) piano(t, rootN + ch[(pos / 2) % 4] + (escape ? 12 : 0), escape ? 0.07 : 0.045);
      if (escape && pos % 2 === 1) tone(t, rootN - 24 + ch[0], 0.18, 'triangle', 0.05, musicG);
      if (!escape && pos === 4) tone(t, rootN + 24 + ch[2], 1.4, 'sine', 0.02, musicG);
      nextT += tempo; step++;
    }
  }
  function blip(freq, dur, type, vol) {
    if (!ctx || A.sfx <= 0) return;
    var t = ctx.currentTime;
    var o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.6), t + dur);
    var g = envGain(t, 0.01, dur, vol || 0.08);
    o.connect(g); g.connect(sfxG); o.start(t); o.stop(t + dur + 0.02);
  }
  A.play = function (k) {
    if (!ctx) return;
    if (k === 'jump') blip(520, 0.12, 'sine', 0.06);
    else if (k === 'djump') blip(680, 0.14, 'triangle', 0.06);
    else if (k === 'dash') blip(240, 0.16, 'sawtooth', 0.04);
    else if (k === 'launch') { blip(180, 0.22, 'sine', 0.08); blip(720, 0.18, 'triangle', 0.05); }
    else if (k === 'land') blip(140, 0.1, 'sine', 0.05);
    else if (k === 'orb') blip(880, 0.16, 'sine', 0.05);
    else if (k === 'atk') blip(640, 0.08, 'triangle', 0.05);
    else if (k === 'well') blip(420, 0.4, 'sine', 0.06);
    else if (k === 'hurt') blip(160, 0.2, 'sawtooth', 0.05);
    else if (k === 'ability') { blip(392, 0.5, 'sine', 0.06); blip(587, 0.6, 'sine', 0.04); }
    else if (k === 'win') { blip(523, 0.8, 'sine', 0.07); blip(784, 1.0, 'sine', 0.05); }
  };
  root.WW_AUDIO = A;
})(typeof window !== 'undefined' ? window : globalThis);
