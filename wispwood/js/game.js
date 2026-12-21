// WISPWOOD — input, UI, save, loop.
(function () {
  'use strict';
  var VERSION = 'v1.0';
  var L = WW_LEVEL, SIM = WW_SIM, R = WW_RENDER, AU = WW_AUDIO;
  var SKEY = 'wispwood_settings_v1', TKEY = 'wispwood_stats_v1', BKEY = 'wispwood_best_v1';
  var $ = function (id) { return document.getElementById(id); };
  var set = Object.assign({ music: 0.7, sfx: 0.8, bright: 1 }, JSON.parse(localStorage.getItem(SKEY) || '{}'));
  var life = JSON.parse(localStorage.getItem(TKEY) || '{"time":0,"jumps":0,"launches":0,"dashes":0,"light":0,"deaths":0}');
  var best = parseFloat(localStorage.getItem(BKEY) || '0') || 0;
  var cv = $('cv');
  R.init(cv);
  var mode = 'title', paused = false, s = null, last = 0, acc = 0;
  var keys = {}, prev = {}, touch = { x: 0, y: 0, btn: {}, ax: 0, ay: 0, launchDrag: false };
  var mouse = { x: 0, y: 0, down: false };
  var run = { time: 0, jumps: 0, launches: 0, dashes: 0, light0: 0 };
  var fpsT = 0, fpsN = 0, fps = 60;
  var botInp = null;

  function saveSet() {
    localStorage.setItem(SKEY, JSON.stringify(set));
    AU.setVol(set.music, set.sfx);
    R.bright = set.bright;
  }
  function show(id) {
    document.querySelectorAll('.panel').forEach(function (p) { p.classList.toggle('on', p.id === id); });
  }
  function toast(t) { var el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.tid); toast.tid = setTimeout(function () { el.classList.remove('on'); }, 2200); }

  function startGame() {
    AU.start();
    s = SIM.create(L, { stats: { time: 0, jumps: 0, dashes: 0, launches: 0, light: 0, deaths: 0 } });
    R.snap(s);
    if (R.beginIntro) R.beginIntro();
    mode = 'play'; paused = false;
    document.body.classList.add('playing');
    show(null);
    run = { time: 0, jumps: 0, launches: 0, dashes: 0 };
    AU.modeSet('calm');
  }

  function readInput() {
    if (botInp) {
      var b = botInp;
      var out = {
        x: b.x || 0, y: b.y || 0, jump: !!b.jump, jumpP: !!b.jump && (!prev.jump || !!(s && s.p.gr)),
        dashP: !!b.dash && !prev.dash, atkP: !!b.atk && !prev.atk,
        launch: !!b.launch, ax: b.ax || 0, ay: b.ay || 0
      };
      prev.jump = !!b.jump; prev.dash = !!b.dash; prev.atk = !!b.atk;
      return out;
    }
    var x = 0, y = 0, jump = false, dash = false, atk = false, launch = false, ax = 0, ay = 0;
    if (keys.ArrowLeft || keys.KeyA) x -= 1;
    if (keys.ArrowRight || keys.KeyD) x += 1;
    if (keys.ArrowUp || keys.KeyW) y -= 1;
    if (keys.ArrowDown || keys.KeyS) y += 1;
    jump = !!(keys.Space || keys.ArrowUp || keys.KeyW);
    dash = !!(keys.ShiftLeft || keys.ShiftRight);
    atk = !!(keys.KeyJ || keys.KeyX);
    launch = !!(keys.KeyK || keys.KeyC || mouse.down);
    if (launch) {
      if (Math.abs(x) + Math.abs(y) > 0.2) { ax = x; ay = y; }
      else if (s) {
        var rect = cv.getBoundingClientRect();
        ax = (mouse.x - rect.left) / rect.width - 0.5;
        ay = (mouse.y - rect.top) / rect.height - 0.5;
      }
    }
    var pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (var i = 0; i < pads.length; i++) {
      var g = pads[i]; if (!g) continue;
      if (Math.abs(g.axes[0]) > 0.22) x = g.axes[0];
      if (Math.abs(g.axes[1]) > 0.22) y = g.axes[1];
      if (g.buttons[14] && g.buttons[14].pressed) x = -1;
      if (g.buttons[15] && g.buttons[15].pressed) x = 1;
      if (g.buttons[12] && g.buttons[12].pressed) y = -1;
      if (g.buttons[13] && g.buttons[13].pressed) y = 1;
      jump = jump || (g.buttons[0] && g.buttons[0].pressed);
      dash = dash || (g.buttons[2] && g.buttons[2].pressed) || (g.buttons[5] && g.buttons[5].pressed) || (g.buttons[7] && g.buttons[7].pressed);
      atk = atk || (g.buttons[1] && g.buttons[1].pressed) || (g.buttons[4] && g.buttons[4].pressed);
      launch = launch || (g.buttons[3] && g.buttons[3].pressed);
      if (launch && g.axes.length > 3 && Math.abs(g.axes[2]) + Math.abs(g.axes[3]) > 0.25) { ax = g.axes[2]; ay = g.axes[3]; }
      if (g.buttons[9] && g.buttons[9].pressed && !prev.start) togglePause();
      prev.start = g.buttons[9] && g.buttons[9].pressed;
    }
    if (Math.abs(touch.x) + Math.abs(touch.y) > 0.12) { x = touch.x; y = touch.y; }
    jump = jump || !!touch.btn.jump;
    dash = dash || !!touch.btn.dash;
    atk = atk || !!touch.btn.atk;
    launch = launch || !!touch.btn.launch;
    if (touch.btn.launch && (Math.abs(touch.ax) + Math.abs(touch.ay) > 0.15)) { ax = touch.ax; ay = touch.ay; }
    var inp = {
      x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)),
      jump: jump, jumpP: jump && !prev.jump, dashP: dash && !prev.dash, atkP: atk && !prev.atk,
      launch: launch, ax: ax, ay: ay
    };
    prev.jump = jump; prev.dash = dash; prev.atk = atk;
    return inp;
  }

  function togglePause() {
    if (mode !== 'play') return;
    paused = !paused;
    show(paused ? 'pause' : null);
  }

  function finish() {
    mode = 'results';
    document.body.classList.remove('playing');
    var time = s.stats.time;
    if (!best || time < best) { best = time; localStorage.setItem(BKEY, String(best)); }
    life.time = (life.time || 0) + time;
    life.jumps = (life.jumps || 0) + (s.stats.jumps || 0);
    life.dashes = (life.dashes || 0) + (s.stats.dashes || 0);
    life.launches = (life.launches || 0) + (s.stats.launches || 0);
    life.light = (life.light || 0) + (s.stats.light || 0);
    life.deaths = (life.deaths || 0) + (s.stats.deaths || 0);
    localStorage.setItem(TKEY, JSON.stringify(life));
    var secrets = (s.secrets.life ? 1 : 0) + (s.secrets.energy ? 1 : 0);
    var stars = 1 + (time < 240 ? 1 : 0) + (secrets >= 1 ? 1 : 0) + ((s.stats.deaths || 0) <= 3 ? 1 : 0);
    $('resBody').innerHTML = '<table>' +
      row('Time', fmt(time)) + row('Spirit light', (s.stats.light || 0) + ' / ' + L.totalOrbs) +
      row('Secrets found', secrets + ' / ' + L.totalSecrets) + row('Deaths', s.stats.deaths || 0) +
      row('Stars', stars + ' / 4') + row('Best time', fmt(best)) + '</table>';
    show('results');
    AU.play('win'); AU.modeSet('finale');
  }
  function row(a, b) { return '<tr><td>' + a + '</td><td>' + b + '</td></tr>'; }
  function fmt(t) { t = t || 0; var m = Math.floor(t / 60), sec = (t - m * 60).toFixed(1); return m + ':' + (sec < 10 ? '0' : '') + sec; }

  function statsHTML() {
    return '<table>' + row('Play time', fmt(life.time)) + row('Jumps', life.jumps || 0) + row('Launches', life.launches || 0) +
      row('Dashes', life.dashes || 0) + row('Spirit light', life.light || 0) + row('Deaths', life.deaths || 0) +
      row('Best time', best ? fmt(best) : '—') + '</table>';
  }

  function frame(ts) {
    var dt = Math.min(0.05, (ts - last) / 1000 || 0.016); last = ts;
    fpsT += dt; fpsN++;
    if (fpsT > 1) { fps = fpsN / fpsT; fpsT = 0; fpsN = 0; if (fps < 48 && R.q > 0) { R.q--; R.resize(); } else if (fps > 57 && R.q < 2) { R.q++; R.resize(); } }
    if (mode === 'title') {
      var fake = { p: { x: 8, y: 34, face: 1 }, L: L, ents: [], shots: [], bloom: 0, camPull: 0 };
      R.draw(fake, dt, true);
    } else if (s) {
      if (!paused && mode === 'play') {
        acc += dt;
        var inp = readInput();
        while (acc >= 1 / 60) { SIM.step(s, 1 / 60, inp); acc -= 1 / 60; inp.jumpP = false; inp.dashP = false; inp.atkP = false; }
        if (s.fx) { AU.play(s.fx.k === 'djump' ? 'djump' : s.fx.k); s.fx = null; }
        if (s.msgT > 0) toast(s.msg);
        if (s.cine) { $('cine').classList.add('on'); $('cineName').textContent = s.cine.name; $('cineLine').textContent = s.cine.line; AU.modeSet('calm'); }
        else $('cine').classList.remove('on');
        if (s.escape && s.escape.on) AU.modeSet('escape');
        $('light').textContent = s.stats.light || 0;
        $('hp').textContent = 'Glow ' + Math.max(0, s.p.hp);
        var sec = L.sections.filter(function (q) { return q.id === s.section; })[0];
        $('secName').textContent = sec ? sec.name : '';
        if (s.p.dead > 0.5) AU.play('hurt');
        if (s.won && s.bloom > 0.85 && mode === 'play') finish();
      }
      R.draw(s, dt, false);
    }
    requestAnimationFrame(frame);
  }

  // touch
  var stickId = null, sc = { x: 0, y: 0 };
  var zone = $('stickzone'), base = $('stickbase'), knob = $('knob');
  zone.addEventListener('pointerdown', function (e) {
    e.preventDefault(); stickId = e.pointerId; zone.setPointerCapture(e.pointerId);
    sc = { x: e.clientX, y: e.clientY }; base.style.left = e.clientX + 'px'; base.style.top = e.clientY + 'px'; base.classList.add('on');
    AU.start();
  });
  function stickMove(e) {
    if (e.pointerId !== stickId) return;
    var dx = e.clientX - sc.x, dy = e.clientY - sc.y, r = 52, l = Math.hypot(dx, dy) || 1;
    var k = Math.min(1, l / r); touch.x = dx / l * k; touch.y = dy / l * k;
    knob.style.transform = 'translate(' + (touch.x * r) + 'px,' + (touch.y * r) + 'px)';
  }
  zone.addEventListener('pointermove', stickMove);
  function stickUp(e) { if (e.pointerId !== stickId) return; stickId = null; touch.x = touch.y = 0; knob.style.transform = ''; base.classList.remove('on'); }
  zone.addEventListener('pointerup', stickUp); zone.addEventListener('pointercancel', stickUp);
  document.querySelectorAll('.tb').forEach(function (b) {
    var k = b.getAttribute('data-k');
    b.addEventListener('pointerdown', function (e) {
      e.preventDefault(); b.setPointerCapture(e.pointerId); touch.btn[k] = true; b.classList.add('down'); AU.start();
      if (k === 'launch') { touch.launchDrag = true; touch.ax = 0; touch.ay = 0; b._ox = e.clientX; b._oy = e.clientY; }
    });
    b.addEventListener('pointermove', function (e) {
      if (k !== 'launch' || !touch.launchDrag) return;
      touch.ax = (e.clientX - b._ox) / 46; touch.ay = (e.clientY - b._oy) / 46;
    });
    ['pointerup', 'pointercancel'].forEach(function (n) {
      b.addEventListener(n, function () { touch.btn[k] = false; b.classList.remove('down'); if (k === 'launch') touch.launchDrag = false; });
    });
  });

  addEventListener('keydown', function (e) {
    keys[e.code] = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) e.preventDefault();
    if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
    AU.start();
  });
  addEventListener('keyup', function (e) { keys[e.code] = false; });
  addEventListener('mousemove', function (e) { mouse.x = e.clientX; mouse.y = e.clientY; });
  addEventListener('mousedown', function (e) { if (e.button === 0) mouse.down = true; });
  addEventListener('mouseup', function () { mouse.down = false; });
  addEventListener('resize', function () { R.resize(); });

  $('bPlay').onclick = startGame;
  $('bAgain').onclick = startGame;
  $('bResume').onclick = togglePause;
  $('pauseBtn').onclick = togglePause;
  $('bWell').onclick = function () { if (s) { s.p.x = s.cp.x; s.p.y = s.cp.y; s.p.vx = s.p.vy = 0; s.p.dead = 0; s.p.hp = s.p.maxHp; } togglePause(); };
  $('bTitle').onclick = function () { mode = 'title'; paused = false; document.body.classList.remove('playing'); show('title'); };
  $('bResTitle').onclick = $('bTitle').onclick;
  document.querySelectorAll('.bSettings').forEach(function (b) { b.onclick = function () { show('settings'); }; });
  document.querySelectorAll('.bStats').forEach(function (b) { b.onclick = function () { $('statsBody').innerHTML = statsHTML(); show('stats'); }; });
  document.querySelectorAll('.back').forEach(function (b) { b.onclick = function () { show(mode === 'play' ? (paused ? 'pause' : null) : mode === 'results' ? 'results' : 'title'); }; });
  $('sMusic').value = set.music; $('sSfx').value = set.sfx; $('sBright').value = set.bright;
  $('sMusic').oninput = function () { set.music = +this.value; saveSet(); };
  $('sSfx').oninput = function () { set.sfx = +this.value; saveSet(); };
  $('sBright').oninput = function () { set.bright = +this.value; saveSet(); };
  saveSet();

  var standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  var safari = /Safari/.test(navigator.userAgent) && !/Chrome|CriOS|Android/.test(navigator.userAgent);
  if (safari && !standalone && !localStorage.getItem('wispwood_a2hs')) $('a2hs').classList.add('on');
  $('a2hsX').onclick = function () { $('a2hs').classList.remove('on'); localStorage.setItem('wispwood_a2hs', '1'); };
  if ('serviceWorker' in navigator) addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });

  R.resize();
  requestAnimationFrame(frame);

  // Test / bot hooks
  window.WW = {
    version: VERSION,
    start: startGame,
    state: function () {
      if (!s) return { mode: mode };
      return {
        mode: mode, x: s.p.x, y: s.p.y, vx: s.p.vx, vy: s.p.vy, gr: s.p.gr, face: s.p.face,
        section: s.section, won: s.won, dead: s.p.dead, aim: !!s.p.aim, glide: s.p.glide,
        ab: s.ab, deaths: s.deaths, time: s.stats.time, light: s.stats.light, secrets: s.secrets,
        cine: !!s.cine, escape: s.escape, hp: s.p.hp, bloom: s.bloom, cp: s.cp,
        ents: s.ents.map(function (e) { return { t: e.t, x: e.x, y: e.y, dead: !!e.dead, got: !!e.got }; })
      };
    },
    setBot: function (inp) { botInp = inp; },
    clearBot: function () { botInp = null; },
    showSettings: function () { show('settings'); },
    showStats: function () { $('statsBody').innerHTML = statsHTML(); show('stats'); },
    fps: function () { return fps; },
    route: L.route,
    level: L
  };
})();
