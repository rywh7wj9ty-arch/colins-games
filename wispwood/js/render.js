// WISPWOOD — painterly 2.5D canvas renderer. Characters stay crisp; fog stays light.
(function (root) {
  'use strict';
  var R = { q: 2, bright: 1 };
  var cv, c, W, H, dpr = 1, TS = 28;
  var cam = { x: 0, y: 0, z: 1 };
  var layers = null, t = 0, parts = [], flies = [], wisps = [];
  var nox = { x: 0, y: 0 };

  function rng(seed) { var s = seed | 0 || 1; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

  R.init = function (canvas) { cv = canvas; c = cv.getContext('2d'); };
  R.resize = function () {
    var cap = [1, 1.25, Math.min(2, root.devicePixelRatio || 1)][R.q] || 1.25;
    dpr = cap;
    W = cv.width = Math.round(innerWidth * dpr);
    H = cv.height = Math.round(innerHeight * dpr);
    TS = H / 13.2;
    if (W / TS < 18) TS = W / 18;
    layers = null;
  };
  R.cam = cam;

  function mk(w, h) { var k = document.createElement('canvas'); k.width = w; k.height = h; return k; }

  function paintTree(g, x, base, h, glow) {
    g.save();
    g.fillStyle = '#1a1438';
    g.beginPath();
    g.moveTo(x - h * 0.045, base);
    g.bezierCurveTo(x - h * 0.08, base - h * 0.35, x - h * 0.02, base - h * 0.62, x - h * 0.03, base - h * 0.92);
    g.lineTo(x + h * 0.035, base - h * 0.92);
    g.bezierCurveTo(x + h * 0.03, base - h * 0.6, x + h * 0.1, base - h * 0.32, x + h * 0.05, base);
    g.fill();
    // roots
    g.strokeStyle = '#16122e'; g.lineWidth = h * 0.018; g.lineCap = 'round';
    for (var i = -3; i <= 3; i++) {
      g.beginPath(); g.moveTo(x, base - h * 0.08);
      g.quadraticCurveTo(x + i * h * 0.08, base - h * 0.02, x + i * h * 0.16, base + h * 0.02);
      g.stroke();
    }
    // branches
    g.lineWidth = h * 0.012;
    [[-1, 0.55], [1, 0.5], [-1, 0.72], [1, 0.68], [-0.4, 0.84], [0.5, 0.8]].forEach(function (b) {
      g.beginPath(); g.moveTo(x, base - h * b[1]);
      g.quadraticCurveTo(x + b[0] * h * 0.18, base - h * (b[1] + 0.04), x + b[0] * h * 0.32, base - h * (b[1] - 0.02));
      g.stroke();
    });
    if (glow) {
      var hx = x, hy = base - h * 0.42;
      var rg = g.createRadialGradient(hx, hy, 2, hx, hy, h * 0.22);
      rg.addColorStop(0, 'rgba(210,245,255,0.95)');
      rg.addColorStop(0.25, 'rgba(170,190,255,0.55)');
      rg.addColorStop(0.6, 'rgba(140,110,220,0.18)');
      rg.addColorStop(1, 'rgba(80,60,140,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(hx, hy, h * 0.22, 0, 7); g.fill();
      g.fillStyle = 'rgba(230,250,255,0.9)';
      g.beginPath(); g.ellipse(hx, hy, h * 0.035, h * 0.05, 0, 0, 7); g.fill();
    }
    g.restore();
  }

  function buildLayers() {
    var lw = Math.round(W * 1.8), lh = H;
    var L = {};
    var sky = mk(lw, lh), g = sky.getContext('2d');
    var gr = g.createLinearGradient(0, 0, 0, lh);
    gr.addColorStop(0, '#1b1650'); gr.addColorStop(0.45, '#3a2d78'); gr.addColorStop(1, '#5a4a96');
    g.fillStyle = gr; g.fillRect(0, 0, lw, lh);
    var r = rng(7);
    for (var i = 0; i < 80; i++) {
      g.fillStyle = 'rgba(220,230,255,' + (0.25 + r() * 0.5) + ')';
      g.fillRect(r() * lw, r() * lh * 0.55, 1.4, 1.4);
    }
    L.sky = sky;

    var far = mk(lw, lh); g = far.getContext('2d');
    g.fillStyle = 'rgba(36,30,78,0.85)';
    g.beginPath(); g.moveTo(0, lh);
    for (var x = 0; x <= lw; x += 28) g.lineTo(x, lh * (0.58 + Math.sin(x * 0.01) * 0.04));
    g.lineTo(lw, lh); g.fill();
    L.far = far;

    var tree = mk(lw, lh); g = tree.getContext('2d');
    paintTree(g, lw * 0.62, lh * 0.92, lh * 0.86, true);
    L.tree = tree;

    var mid = mk(lw, lh); g = mid.getContext('2d');
    var rr = rng(21);
    for (var k = 0; k < 14; k++) {
      var tx = rr() * lw, th = lh * (0.28 + rr() * 0.22);
      g.fillStyle = 'rgba(28,24,64,0.9)';
      g.fillRect(tx, lh - th, 10 + rr() * 8, th);
      g.beginPath(); g.arc(tx + 6, lh - th, 22 + rr() * 16, 0, 7); g.fill();
    }
    L.mid = mid;

    var near = mk(lw, lh); g = near.getContext('2d');
    g.fillStyle = 'rgba(18,14,42,0.55)';
    g.beginPath(); g.moveTo(0, lh); g.lineTo(0, lh * 0.72);
    g.quadraticCurveTo(lw * 0.08, lh * 0.62, lw * 0.16, lh * 0.78);
    g.lineTo(lw * 0.16, lh); g.fill();
    g.beginPath(); g.moveTo(lw, lh); g.lineTo(lw, lh * 0.7);
    g.quadraticCurveTo(lw * 0.9, lh * 0.58, lw * 0.82, lh * 0.8);
    g.lineTo(lw * 0.82, lh); g.fill();
    L.near = near;
    layers = L;
  }

  function drawLayer(img, px, py, alpha) {
    if (!img) return;
    var x = -((cam.x * px) % img.width);
    c.globalAlpha = alpha == null ? 1 : alpha;
    c.drawImage(img, x, py || 0);
    c.drawImage(img, x + img.width, py || 0);
    c.globalAlpha = 1;
  }

  function worldToScreen(x, y) {
    return { x: (x - cam.x) * TS * cam.z + W * 0.5, y: (y - cam.y) * TS * cam.z + H * 0.58 };
  }

  function drawTerrain(L, s) {
    var x0 = Math.max(0, Math.floor(cam.x - W / TS)), x1 = Math.min(L.W - 1, Math.ceil(cam.x + W / TS));
    var y0 = Math.max(0, Math.floor(cam.y - H / TS)), y1 = Math.min(L.H - 1, Math.ceil(cam.y + H / TS));
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      var t0 = L.grid[y * L.W + x];
      if (!t0) continue;
      var p = worldToScreen(x, y);
      var sz = TS * cam.z + 0.6;
      if (t0 === 1 || t0 === 2) {
        var top = L.grid[(y - 1) * L.W + x] === 0 || y === 0;
        var left = x === 0 || L.grid[y * L.W + x - 1] === 0;
        var right = x === L.W - 1 || L.grid[y * L.W + x + 1] === 0;
        c.fillStyle = top ? '#3d3474' : '#322a64';
        c.fillRect(p.x, p.y, sz, sz);
        if (top) {
          c.fillStyle = '#7ee0d2';
          c.fillRect(p.x, p.y, sz, Math.max(3, sz * 0.2));
          c.fillStyle = 'rgba(230,220,255,0.7)';
          c.fillRect(p.x, p.y, sz, 2);
        }
        if (left || right) {
          c.fillStyle = 'rgba(170,210,255,0.35)';
          if (left) c.fillRect(p.x, p.y, 2, sz);
          if (right) c.fillRect(p.x + sz - 2, p.y, 2, sz);
        }
      } else if (t0 === 3) {
        c.fillStyle = '#8d7ad4';
        c.beginPath();
        c.moveTo(p.x, p.y + sz); c.lineTo(p.x + sz * 0.5, p.y + sz * 0.25); c.lineTo(p.x + sz, p.y + sz);
        c.fill();
      }
    }
    // mushrooms and flowers near camera
    var rr = rng(99);
    for (var mx = x0; mx <= x1; mx += 3) {
      var gy = -1;
      for (var yy = y0; yy <= y1; yy++) if (L.grid[yy * L.W + mx] === 1 && (yy === 0 || L.grid[(yy - 1) * L.W + mx] === 0)) { gy = yy; break; }
      if (gy < 0) continue;
      var mp = worldToScreen(mx + 0.4, gy);
      var sway = Math.sin(t * 1.4 + mx) * 2;
      c.fillStyle = mx % 2 ? '#7af0e4' : '#d7b6ff';
      c.beginPath(); c.ellipse(mp.x + sway, mp.y - 6, 5, 3.5, 0, 0, 7); c.fill();
      c.fillStyle = '#efeaff'; c.fillRect(mp.x + sway - 1, mp.y - 6, 2, 6);
    }
  }

  function drawSen(p, title) {
    var sc = worldToScreen(p.x, p.y);
    var sq = p.sq || 0;
    var sx = 1 - sq * 0.35, sy = 1 + sq * 0.45;
    c.save();
    c.translate(sc.x, sc.y);
    c.scale((p.face || 1) * sx, sy);
    // soft local light, not a white blob
    var glow = c.createRadialGradient(0, 0, 4, 0, 0, TS * 1.3);
    glow.addColorStop(0, 'rgba(190,230,255,0.28)');
    glow.addColorStop(1, 'rgba(190,230,255,0)');
    c.fillStyle = glow; c.beginPath(); c.arc(0, 0, TS * 1.3, 0, 7); c.fill();
    // tail
    c.strokeStyle = '#f4fbff'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-6, 4); c.quadraticCurveTo(-16, 2 + Math.sin(t * 6) * 2, -14, -6); c.stroke();
    c.fillStyle = '#9af0ea'; c.beginPath(); c.arc(-14, -6, 2.4, 0, 7); c.fill();
    // body
    c.fillStyle = '#f7fbff';
    c.beginPath(); c.ellipse(0, 2, 9, 10, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(150,190,255,0.9)'; c.lineWidth = 1.5; c.stroke();
    // head
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(1, -8, 8.2, 0, 7); c.fill();
    c.strokeStyle = 'rgba(160,200,255,0.95)'; c.stroke();
    // curled fern ears, original silhouette
    c.fillStyle = '#e7f6ff';
    c.beginPath(); c.ellipse(-6.2, -13.5, 4.4, 3.1, -0.9, 0, 7); c.fill();
    c.beginPath(); c.ellipse(7.2, -13.8, 4.6, 3.2, 0.8, 0, 7); c.fill();
    c.fillStyle = '#b7a6ff';
    c.beginPath(); c.ellipse(-6.4, -13.6, 2.1, 1.4, -0.9, 0, 7); c.fill();
    c.beginPath(); c.ellipse(7.4, -13.9, 2.2, 1.5, 0.8, 0, 7); c.fill();
    // face
    c.fillStyle = '#243056';
    c.beginPath(); c.ellipse(-1.5, -8, 1.5, 2.1, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(3.4, -8, 1.5, 2.1, 0, 0, 7); c.fill();
    c.fillStyle = '#fff';
    c.fillRect(-1.2, -9, 0.7, 0.7); c.fillRect(3.7, -9, 0.7, 0.7);
    // feet
    var run = p.run || 0;
    c.fillStyle = '#eaf6ff';
    c.beginPath(); c.ellipse(-3, 11, 3, 2, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(4, 11 + Math.sin(t * 14) * Math.min(2, run * 0.2), 3, 2, 0, 0, 7); c.fill();
    if (p.atk > 0) {
      c.strokeStyle = 'rgba(180,240,255,0.9)'; c.lineWidth = 3;
      c.beginPath(); c.arc(10, -2, 12, -0.8, 0.8); c.stroke();
    }
    if (p.glide) {
      c.fillStyle = 'rgba(40,36,70,0.9)';
      c.beginPath(); c.ellipse(0, -20, 16, 5, 0, 0, 7); c.fill();
    }
    c.restore();
  }

  function drawNox(p) {
    var tx = p.x - (p.face || 1) * 0.7, ty = p.y - 0.85;
    nox.x += (tx - nox.x) * 0.08; nox.y += (ty - nox.y) * 0.08;
    var sc = worldToScreen(nox.x, nox.y + Math.sin(t * 3) * 0.05);
    c.save(); c.translate(sc.x, sc.y);
    c.fillStyle = '#1a1830';
    c.beginPath(); c.ellipse(0, 0, 8, 7, 0, 0, 7); c.fill();
    c.beginPath(); c.moveTo(-5, -5); c.lineTo(-7, -11); c.lineTo(-2, -6); c.fill();
    c.beginPath(); c.moveTo(5, -5); c.lineTo(7, -11); c.lineTo(2, -6); c.fill();
    c.fillStyle = '#7ef0ea';
    c.beginPath(); c.arc(-2.4, -1, 1.7, 0, 7); c.fill();
    c.beginPath(); c.arc(2.6, -1, 1.7, 0, 7); c.fill();
    c.fillStyle = '#12101f';
    c.beginPath(); c.arc(-2.2, -1, 0.7, 0, 7); c.fill();
    c.beginPath(); c.arc(2.8, -1, 0.7, 0, 7); c.fill();
    c.restore();
  }

  function drawEnts(s) {
    s.ents.forEach(function (e) {
      if (e.got || e.dead) return;
      var p = worldToScreen(e.x, e.y);
      if (e.t === 'orb') {
        c.fillStyle = 'rgba(190,245,255,0.95)';
        c.beginPath(); c.arc(p.x, p.y, 5, 0, 7); c.fill();
        c.fillStyle = 'rgba(190,245,255,0.25)';
        c.beginPath(); c.arc(p.x, p.y, 10, 0, 7); c.fill();
      } else if (e.t === 'well') {
        c.strokeStyle = '#c9b6ff'; c.lineWidth = 2;
        c.beginPath(); c.arc(p.x, p.y, 10, 0, 7); c.stroke();
        c.fillStyle = 'rgba(180,230,255,0.35)'; c.beginPath(); c.arc(p.x, p.y, 7, 0, 7); c.fill();
      } else if (e.t === 'shrine') {
        c.fillStyle = '#d9ccff';
        c.fillRect(p.x - 6, p.y - 16, 12, 18);
        c.fillStyle = '#9af0ea'; c.beginPath(); c.arc(p.x, p.y - 18, 5, 0, 7); c.fill();
      } else if (e.t === 'lantern') {
        c.fillStyle = '#efe6ff';
        c.beginPath(); c.arc(p.x, p.y, 7, 0, 7); c.fill();
        c.strokeStyle = '#9ad8ff'; c.stroke();
        c.fillStyle = 'rgba(160,230,255,0.35)'; c.beginPath(); c.arc(p.x, p.y, 14, 0, 7); c.fill();
      } else if (e.t === 'puff') {
        c.fillStyle = '#8fd9c8';
        c.beginPath(); c.ellipse(p.x, p.y, 9, 8, 0, 0, 7); c.fill();
        c.fillStyle = '#243056'; c.beginPath(); c.arc(p.x - 2, p.y - 1, 1.3, 0, 7); c.arc(p.x + 3, p.y - 1, 1.3, 0, 7); c.fill();
      } else if (e.t === 'mite') {
        c.fillStyle = '#cbb6ff';
        c.beginPath(); c.arc(p.x, p.y, 8, 0, 7); c.fill();
        c.fillStyle = '#243056'; c.beginPath(); c.arc(p.x - 2, p.y, 1.2, 0, 7); c.arc(p.x + 3, p.y, 1.2, 0, 7); c.fill();
      } else if (e.t === 'life' || e.t === 'energy') {
        c.fillStyle = e.t === 'life' ? '#b8fff4' : '#e0d0ff';
        c.beginPath(); c.arc(p.x, p.y, 8, 0, 7); c.fill();
      } else if (e.t === 'heart') {
        var bloom = s.bloom || 0;
        var rad = 16 + bloom * 40;
        var g = c.createRadialGradient(p.x, p.y, 2, p.x, p.y, rad);
        g.addColorStop(0, 'rgba(230,250,255,0.95)');
        g.addColorStop(0.4, 'rgba(170,190,255,0.45)');
        g.addColorStop(1, 'rgba(140,120,220,0)');
        c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, rad, 0, 7); c.fill();
      } else if (e.t === 'updraft') {
        c.strokeStyle = 'rgba(180,230,255,0.25)';
        for (var i = 0; i < 4; i++) {
          var yy = p.y - ((t * 40 + i * 30) % (e.h * TS));
          c.beginPath(); c.moveTo(p.x - 8, yy); c.lineTo(p.x + 8, yy - 10); c.stroke();
        }
      }
    });
    s.shots.forEach(function (q) {
      var p = worldToScreen(q.x, q.y);
      c.fillStyle = '#d7c8ff'; c.beginPath(); c.arc(p.x, p.y, 4, 0, 7); c.fill();
    });
  }

  function particles(dt) {
    if (parts.length < (R.q === 0 ? 20 : 70)) {
      parts.push({ x: Math.random() * W, y: Math.random() * H, v: 8 + Math.random() * 16, a: Math.random() });
    }
    parts.forEach(function (p) {
      p.y -= p.v * dt; p.x += Math.sin(t + p.a * 8) * 8 * dt;
      if (p.y < -4) { p.y = H + 4; p.x = Math.random() * W; }
      c.fillStyle = 'rgba(210,230,255,' + (0.25 + p.a * 0.4) + ')';
      c.fillRect(p.x, p.y, 2, 2);
    });
    if (flies.length < (R.q === 0 ? 6 : 16)) flies.push({ x: Math.random(), y: Math.random(), p: Math.random() * 6 });
    flies.forEach(function (f) {
      var x = f.x * W + Math.sin(t * 0.7 + f.p) * 20, y = f.y * H + Math.cos(t * 0.5 + f.p) * 12;
      c.fillStyle = 'rgba(190,255,240,' + (0.4 + Math.sin(t * 3 + f.p) * 0.3) + ')';
      c.beginPath(); c.arc(x, y, 1.6, 0, 7); c.fill();
    });
  }

  function shafts() {
    if (R.q === 0) return;
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 4; i++) {
      var x = W * (0.2 + i * 0.18) + Math.sin(t * 0.2 + i) * 12;
      var g = c.createLinearGradient(x, 0, x + 40, H);
      g.addColorStop(0, 'rgba(190,180,255,0.10)');
      g.addColorStop(1, 'rgba(190,180,255,0)');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 26, 0); c.lineTo(x + 70, H); c.lineTo(x + 10, H); c.fill();
    }
    c.restore();
  }

  R.snap = function (s) {
    cam.x = s.p.x; cam.y = s.p.y; cam.z = 1;
    nox.x = s.p.x - 0.7; nox.y = s.p.y - 0.8;
  };

  R.draw = function (s, dt, titleMode) {
    t += dt || 0.016;
    if (!layers) buildLayers();
    var p = s.p;
    var pull = s.camPull || 0;
    var tz = 1 - pull * 0.22;
    cam.z += (tz - cam.z) * 0.04;
    cam.x += (p.x - cam.x) * 0.08;
    cam.y += (p.y - 0.4 - cam.y) * 0.08;

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, W, H);
    drawLayer(layers.sky, 0.02, 0, 1);
    drawLayer(layers.far, 0.08, 0, 1);
    drawLayer(layers.tree, 0.12, 0, 1);
    // A nearer colossal trunk so the Heartwood reads at play scale.
    c.save();
    var tx = W * 0.78 - cam.x * 1.4;
    paintTree(c, tx, H * 1.02, H * 1.15, true);
    c.restore();
    drawLayer(layers.mid, 0.22, 0, 0.95);
    shafts();

    if (!titleMode) {
      drawTerrain(s.L, s);
      drawEnts(s);
      // escape flood
      if (s.escape && s.escape.on) {
        var fy = worldToScreen(0, s.escape.y).y;
        var fg = c.createLinearGradient(0, fy, 0, H);
        fg.addColorStop(0, 'rgba(150,210,255,0.55)');
        fg.addColorStop(1, 'rgba(90,80,180,0.75)');
        c.fillStyle = fg; c.fillRect(0, fy, W, H - fy);
        if (s.escape.phase === 2) {
          var fx = worldToScreen(s.escape.x, 0).x;
          c.fillStyle = 'rgba(150,200,255,0.35)';
          c.fillRect(0, 0, Math.max(0, fx), H);
        }
      }
      // aim line
      if (p.aim) {
        var a = worldToScreen(p.x, p.y);
        c.strokeStyle = 'rgba(220,240,255,0.9)'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(a.x + p.ax * 46, a.y + p.ay * 46); c.stroke();
        c.fillStyle = 'rgba(180,160,255,0.18)'; c.fillRect(0, 0, W, H);
      }
      drawNox(p);
      drawSen(p);
    } else {
      // title composition: root ledge, Sen and Nox small before the tree
      var ledgeY = H * 0.78;
      c.fillStyle = '#241e4a';
      c.beginPath(); c.moveTo(0, H); c.lineTo(0, ledgeY + 20);
      c.quadraticCurveTo(W * 0.3, ledgeY - 10, W * 0.55, ledgeY + 8);
      c.quadraticCurveTo(W * 0.8, ledgeY + 24, W, ledgeY);
      c.lineTo(W, H); c.fill();
      c.fillStyle = '#6ecfc4'; c.fillRect(0, ledgeY + 6, W, 3);
      var fake = { x: cam.x, y: cam.y, face: 1, sq: 0, run: 0, atk: 0, glide: false };
      // draw characters in screen space
      c.save();
      var ox = W * 0.28, oy = ledgeY - 8;
      c.translate(ox, oy);
      // reuse by temporarily faking camera? draw directly
      c.restore();
      drawTitleChars(W * 0.62, ledgeY - 6, W * 0.70, ledgeY - 16);
    }

    particles(dt || 0.016);
    // light fog, kept thin so characters stay crisp
    c.fillStyle = 'rgba(120,110,190,0.06)';
    c.fillRect(0, H * 0.55, W, H * 0.45);
    drawLayer(layers.near, 0.45, 0, 0.7);

    // finale bloom, not a white-out
    if (s.bloom > 0) {
      c.fillStyle = 'rgba(170,200,255,' + Math.min(0.28, s.bloom * 0.28) + ')';
      c.fillRect(0, 0, W, H);
    }
    if (R.bright !== 1) {
      c.fillStyle = R.bright > 1 ? 'rgba(255,255,255,' + ((R.bright - 1) * 0.35) + ')' : 'rgba(10,8,30,' + ((1 - R.bright) * 0.45) + ')';
      c.fillRect(0, 0, W, H);
    }
  };

  function drawTitleChars(sx, sy, nx, ny) {
    c.save(); c.translate(sx, sy);
    c.fillStyle = '#f7fbff';
    c.beginPath(); c.ellipse(0, 0, 11, 12, 0, 0, 7); c.fill();
    c.beginPath(); c.arc(1, -12, 9, 0, 7); c.fill();
    c.fillStyle = '#e7f6ff';
    c.beginPath(); c.ellipse(-8, -18, 5, 3.4, -0.9, 0, 7); c.fill();
    c.beginPath(); c.ellipse(9, -18, 5, 3.4, 0.8, 0, 7); c.fill();
    c.fillStyle = '#243056';
    c.beginPath(); c.ellipse(-2, -12, 1.6, 2.2, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(4, -12, 1.6, 2.2, 0, 0, 7); c.fill();
    c.restore();
    c.save(); c.translate(nx, ny);
    c.fillStyle = '#1a1830';
    c.beginPath(); c.ellipse(0, 0, 9, 8, 0, 0, 7); c.fill();
    c.fillStyle = '#7ef0ea';
    c.beginPath(); c.arc(-2.5, -1, 1.8, 0, 7); c.arc(2.8, -1, 1.8, 0, 7); c.fill();
    c.restore();
  }

  R.nox = nox;
  root.WW_RENDER = R;
})(typeof window !== 'undefined' ? window : globalThis);
