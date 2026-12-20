// LANTERNLINGS v1.0 — loop, input, UI, save.
(function () {
  'use strict';
  var VERSION = 'v1.0';
  var SKEY = 'lanternlings_settings_v1';
  var TKEY = 'lanternlings_stats_v1';
  var SIM = LL_SIM, R = LL_RENDER, AU = LL_AUDIO, L = LL_LEVEL;
  var cv = document.getElementById('cv');
  var g = cv.getContext('2d');
  var $ = function (id) { return document.getElementById(id); };

  var set = Object.assign({ music: 0.7, sfx: 0.85, bright: 1 }, JSON.parse(localStorage.getItem(SKEY) || '{}'));
  var stats = Object.assign({
    playTime: 0, swings: 0, longest: 0, swaps: 0, motes: 0, deaths: 0, best: null, finishes: 0
  }, JSON.parse(localStorage.getItem(TKEY) || '{}'));

  function saveSet() {
    localStorage.setItem(SKEY, JSON.stringify(set));
    AU.setVol(set.music, set.sfx);
    cv.style.filter = set.bright !== 1 ? 'brightness(' + set.bright + ')' : '';
  }
  function saveStats() { localStorage.setItem(TKEY, JSON.stringify(stats)); }

  var W = 844, H = 390, DPR = 1;
  var mode = 'title', paused = false, fromPause = false;
  var state = SIM.create();
  var last = performance.now();
  var acc = 0;
  var fpsEma = 60, lowT = 0;
  var quality = 2;
  var keys = {};
  var touch = { x: 0, jump: false, grab: false, swap: false };
  var prev = { jump: false, grab: false, swap: false, start: false };
  var botInput = null;
  var fast = false;
  var holdSim = false;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, quality === 0 ? 1.25 : 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.floor(W * DPR); cv.height = Math.floor(H * DPR);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener('resize', resize);

  function show(id) {
    ['title', 'how', 'stats', 'settings', 'pause', 'finish'].forEach(function (k) {
      $(k).classList.toggle('hidden', k !== id);
    });
    var playing = mode === 'play';
    var touchy = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches);
    $('hud').classList.toggle('hidden', !playing);
    $('touch').classList.toggle('hidden', !playing || !touchy);
    $('verTag').style.display = (id === 'title' || mode === 'title') && !playing ? '' : 'none';
  }

  function fmt(t) {
    t = Math.max(0, t | 0);
    var m = (t / 60) | 0, s = t % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function fillStats() {
    $('stTab').innerHTML =
      row('Play time', fmt(stats.playTime)) +
      row('Swings', stats.swings) +
      row('Longest fling', Math.round(stats.longest) + ' px') +
      row('Swaps', stats.swaps) +
      row('Motes', stats.motes) +
      row('Deaths', stats.deaths) +
      row('Best time', stats.best == null ? '—' : fmt(stats.best)) +
      row('Finishes', stats.finishes);
  }
  function row(a, b) { return '<tr><td>' + a + '</td><td>' + b + '</td></tr>'; }

  function fillFinish() {
    var st = SIM.stars(state);
    var star = st === 3 ? '★★★' : st === 2 ? '★★☆' : '★☆☆';
    if (stats.best == null || state.playT < stats.best) stats.best = state.playT;
    stats.finishes++;
    stats.motes = Math.max(stats.motes, state.stats.motes);
    saveStats();
    $('finTab').innerHTML =
      row('Time', fmt(state.playT)) +
      row('Motes', state.stats.motes + ' / 30') +
      row('Moth Charms', state.stats.charms + ' / 3') +
      row('Stars', star) +
      row('Best time', fmt(stats.best));
  }

  function startGame() {
    AU.start();
    state = SIM.create();
    state.started = true;
    mode = 'play'; paused = false;
    show(null);
    $('hud').classList.remove('hidden');
    $('touch').classList.remove('hidden');
    $('verTag').style.display = 'none';
    stats.playTime += 0;
    saveStats();
  }

  function toTitle() {
    mode = 'title'; paused = false;
    show('title');
    AU.moodSet('title');
  }

  function pauseGame() {
    if (mode !== 'play') return;
    paused = true; mode = 'pause'; show('pause');
  }
  function resumeGame() {
    paused = false; mode = 'play'; show(null);
    $('hud').classList.remove('hidden');
    $('touch').classList.remove('hidden');
  }

  function readPad() {
    var x = 0, jump = false, grab = false, swap = false, start = false;
    var pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (var i = 0; i < pads.length; i++) {
      var p = pads[i]; if (!p) continue;
      if (Math.abs(p.axes[0]) > 0.25) x = p.axes[0];
      if (p.buttons[14] && p.buttons[14].pressed) x = -1;
      if (p.buttons[15] && p.buttons[15].pressed) x = 1;
      if (p.buttons[0] && p.buttons[0].pressed) jump = true; // A / Cross
      if (p.buttons[2] && p.buttons[2].pressed) grab = true; // X / Square
      if ((p.buttons[1] && p.buttons[1].pressed) || (p.buttons[3] && p.buttons[3].pressed)) swap = true; // B/Y Circle/Triangle
      if (p.buttons[9] && p.buttons[9].pressed) start = true;
    }
    return { x: x, jump: jump, grab: grab, swap: swap, start: start };
  }

  function readInput() {
    if (botInput) {
      var b = botInput;
      var out = {
        x: b.x || 0,
        jump: !!b.jump,
        grab: !!b.grab,
        jumpPressed: !!b.jump && !prev.jump,
        grabPressed: !!b.grab && !prev.grab,
        swapPressed: !!b.swap && !prev.swap
      };
      prev.jump = !!b.jump; prev.grab = !!b.grab; prev.swap = !!b.swap;
      return out;
    }
    var x = 0;
    if (keys.ArrowLeft || keys.KeyA) x -= 1;
    if (keys.ArrowRight || keys.KeyD) x += 1;
    if (Math.abs(touch.x) > 0.15) x = touch.x;
    var pad = readPad();
    if (Math.abs(pad.x) > 0.2) x = pad.x;
    if (pad.start && !prev.start) {
      if (mode === 'play') pauseGame();
      else if (mode === 'pause') resumeGame();
    }
    prev.start = pad.start;
    var jump = !!(keys.Space || keys.ArrowUp || keys.KeyW || touch.jump || pad.jump);
    var grab = !!(keys.ShiftLeft || keys.ShiftRight || keys.KeyX || touch.grab || pad.grab);
    var swap = !!(keys.KeyE || keys.ShiftLeft || keys.ShiftRight || touch.swap || pad.swap);
    // Shift is listed for both grab and swap in the brief; prefer Swap on tap, Grab on hold via X / Grab button.
    // Keyboard: Shift or E = swap (as specified). Grab also on X.
    swap = !!(keys.KeyE || keys.ShiftLeft || keys.ShiftRight || touch.swap || pad.swap);
    grab = !!(keys.KeyX || keys.KeyK || touch.grab || pad.grab);
    var inp = {
      x: Math.max(-1, Math.min(1, x)),
      jump: jump, grab: grab,
      jumpPressed: jump && !prev.jump,
      grabPressed: grab && !prev.grab,
      swapPressed: swap && !prev.swap
    };
    prev.jump = jump; prev.grab = grab; prev.swap = swap;
    return inp;
  }

  function handleEvents(ev) {
    if (!ev) return;
    ev.forEach(function (e) {
      AU.sfx(e.n);
      if (e.n === 'swing') stats.swings++;
      if (e.n === 'swap') stats.swaps++;
      if (e.n === 'die') stats.deaths++;
      if (e.n === 'mote') stats.motes++;
    });
    if (ev.length) saveStats();
  }

  function hud() {
    $('hMotes').textContent = '✦ ' + state.stats.motes + '/30';
    $('hCharms').textContent = '◈ ' + state.stats.charms + '/3';
    $('hTime').textContent = fmt(state.playT);
    $('hWho').textContent = state.active === 0 ? 'Wick' : 'Ember';
    if (state.hintT > 0) { $('toast').textContent = state.hint; $('toast').classList.add('on'); }
    else $('toast').classList.remove('on');
  }

  function qualityTick(dt) {
    var fps = 1 / Math.max(0.001, dt);
    fpsEma = fpsEma * 0.9 + fps * 0.1;
    if (fpsEma < 48) lowT += dt; else lowT = Math.max(0, lowT - dt * 0.5);
    if (lowT > 1.6 && quality > 0) {
      quality--; lowT = 0; R.setQuality(quality); resize();
    }
  }

  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    qualityTick(dt);
    g.setTransform(DPR, 0, 0, DPR, 0, 0);

    if (mode === 'title' || mode === 'how' || mode === 'stats' || mode === 'settings') {
      R.drawTitle(g, W, H, now / 1000);
    } else if (mode === 'play' || mode === 'pause' || mode === 'finish') {
      if (mode === 'play' && !paused && !holdSim) {
        var inp = readInput();
        acc += dt;
        var steps = 0;
        var maxSteps = fast ? 24 : 8;
        while (acc >= SIM.STEP && steps < maxSteps) {
          SIM.step(state, inp, 1);
          handleEvents(state.events);
          acc -= SIM.STEP;
          steps++;
          inp.jumpPressed = inp.swapPressed = inp.grabPressed = false;
        }
        AU.moodSet(state.section === 'finale' ? 'finale' : state.section);
        AU.setSwing(state.swinging);
        stats.playTime += dt;
        if (state.stats.longest > stats.longest) stats.longest = state.stats.longest;
        hud();
        if (state.finished) {
          mode = 'finish';
          fillFinish();
          show('finish');
        }
      }
      R.draw(g, state, W, H, now / 1000, set.bright);
    }
    requestAnimationFrame(frame);
  }

  // keyboard
  window.addEventListener('keydown', function (e) {
    keys[e.code] = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) e.preventDefault();
    AU.start();
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (mode === 'play') pauseGame();
      else if (mode === 'pause') resumeGame();
    }
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });
  window.addEventListener('blur', function () { keys = {}; if (mode === 'play') pauseGame(); });

  // touch stick + buttons
  var stickId = null, sc = { x: 0, y: 0 };
  function setupTouch() {
    var zone = $('stickzone'), knob = $('knob'), base = $('stickbase');
    zone.addEventListener('pointerdown', function (e) {
      e.preventDefault(); stickId = e.pointerId; zone.setPointerCapture(e.pointerId);
      sc = { x: e.clientX, y: e.clientY };
      base.style.left = e.clientX + 'px'; base.style.top = e.clientY + 'px';
      base.classList.add('on'); AU.start();
    });
    zone.addEventListener('pointermove', function (e) {
      if (e.pointerId !== stickId) return;
      var dx = e.clientX - sc.x, dy = e.clientY - sc.y, r = 52, l = Math.hypot(dx, dy);
      var k = Math.min(1, l / r);
      touch.x = l ? (dx / l) * k : 0;
      if (Math.abs(touch.x) < 0.18) touch.x = 0;
      knob.style.transform = 'translate(' + (touch.x * r) + 'px,' + ((l ? dy / l * k : 0) * r) + 'px)';
    });
    function up(e) {
      if (e.pointerId !== stickId) return;
      stickId = null; touch.x = 0; knob.style.transform = ''; base.classList.remove('on');
    }
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);

    function bind(id, key) {
      var el = $(id);
      el.addEventListener('pointerdown', function (e) {
        e.preventDefault(); el.setPointerCapture(e.pointerId); touch[key] = true; el.classList.add('on'); AU.start();
      });
      function end() { touch[key] = false; el.classList.remove('on'); }
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    }
    bind('tJump', 'jump'); bind('tGrab', 'grab'); bind('tSwap', 'swap');
  }

  // UI
  $('bPlay').onclick = startGame;
  $('bHow').onclick = function () { show('how'); };
  $('bStats').onclick = function () { fillStats(); show('stats'); };
  $('bSet').onclick = function () { fromPause = false; show('settings'); };
  $('bPSet').onclick = function () { fromPause = true; show('settings'); };
  $('bPStats').onclick = function () { fillStats(); show('stats'); fromPause = true; };
  $('bResume').onclick = resumeGame;
  $('bQuit').onclick = toTitle;
  $('bRetry').onclick = function () {
    var n = state.lanterns[state.checkpoint];
    state.sprites[0].x = n.x - 16; state.sprites[0].y = n.y - 18;
    state.sprites[1].x = n.x + 16; state.sprites[1].y = n.y - 18;
    state.sprites.forEach(function (sp) { sp.vx = sp.vy = 0; });
    resumeGame();
  };
  $('pauseBtn').onclick = pauseGame;
  $('bAgain').onclick = startGame;
  $('bFinTitle').onclick = toTitle;
  document.querySelectorAll('.back').forEach(function (b) {
    b.onclick = function () {
      if (fromPause && mode === 'pause') show('pause');
      else if (mode === 'play') resumeGame();
      else if (mode === 'finish') show('finish');
      else toTitle();
    };
  });
  $('sMus').value = set.music; $('sSfx').value = set.sfx; $('sBri').value = set.bright;
  $('sMus').oninput = function () { set.music = +this.value; saveSet(); };
  $('sSfx').oninput = function () { set.sfx = +this.value; saveSet(); };
  $('sBri').oninput = function () { set.bright = +this.value; saveSet(); };
  saveSet();

  // A2HS hint for Safari
  (function () {
    var standalone = window.navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
    var safari = /Safari/.test(navigator.userAgent) && !/Chrome|CriOS|Android/.test(navigator.userAgent);
    if (!standalone && safari && !localStorage.getItem('lanternlings_a2hs')) {
      $('a2hs').classList.remove('hidden');
    }
    $('a2x').onclick = function () { $('a2hs').classList.add('hidden'); localStorage.setItem('lanternlings_a2hs', '1'); };
  })();

  setupTouch();
  resize();
  R.setQuality(quality);
  AU.moodSet('title');
  show('title');
  requestAnimationFrame(frame);

  // Test / bot API
  window.__lantern = {
    ready: true,
    version: VERSION,
    get state() { return state; },
    get mode() { return mode; },
    start: startGame,
    pause: pauseGame,
    resume: resumeGame,
    title: toTitle,
    show: show,
    setInput: function (i) { botInput = i || { x: 0 }; },
    clearInput: function () { botInput = null; },
    setFast: function (v) { fast = !!v; },
    hold: function (v) { holdSim = v !== false; },
    tick: function (n) {
      n = n || 1;
      var inp = botInput || { x: 0 };
      for (var i = 0; i < n; i++) {
        var stepIn = {
          x: inp.x || 0,
          jump: !!inp.jump, grab: !!inp.grab,
          jumpPressed: !!inp.jumpPressed || (!!inp.jump && !prev.jump),
          grabPressed: !!inp.grabPressed || (!!inp.grab && !prev.grab),
          swapPressed: !!inp.swapPressed || (!!inp.swap && !prev.swap)
        };
        prev.jump = !!inp.jump; prev.grab = !!inp.grab; prev.swap = !!inp.swap;
        SIM.step(state, stepIn, 1);
        handleEvents(state.events);
        inp.jumpPressed = inp.swapPressed = inp.grabPressed = false;
      }
      hud();
      if (state.finished && mode === 'play') {
        mode = 'finish';
        fillFinish();
        show('finish');
      }
      return state;
    },
    snapshot: function () {
      var a = state.sprites[state.active], b = state.sprites[1 - state.active];
      return {
        mode: mode, finished: state.finished, section: state.section,
        x: a.x, y: a.y, vx: a.vx, vy: a.vy, grounded: a.grounded, swing: a.swing,
        ox: b.x, oy: b.y, active: state.active,
        motes: state.stats.motes, charms: state.stats.charms,
        flowers: state.flowers.filter(function (f) { return f.lit; }).length,
        gateOpen: state.gateOpen, lever: state.lever,
        checkpoint: state.checkpoint, deaths: state.stats.deaths,
        playT: state.playT, moth: state.moth, wrap: state.wrap,
        camX: state.camX, camY: state.camY
      };
    },
    lookAt: function (x, y) { state.camX = x; state.camY = y; },
    forceSectionCam: function (id) {
      var sec = L.sections.filter(function (s) { return s.id === id; })[0];
      if (sec) { state.camX = sec.camX; state.camY = sec.camY; }
    },
    quality: function () { return quality; },
    fps: function () { return fpsEma; }
  };
})();
