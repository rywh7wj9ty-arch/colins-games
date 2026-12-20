// WISPWOOD — painterly area renderer. Collision stays on the tile map; drawing is organic.
(function (root) {
  'use strict';
  var R = { q: 2, bright: 1 };
  var cv, c, W, H, dpr = 1, TS = 28;
  var cam = { x: 0, y: 0, z: 1 };
  var t = 0, areaKey = '', bg = null;
  var trail = [], dust = [], leaves = [], flies = [];
  var nox = { x: 0, y: 0 };
  var lastLand = 0, introT = 0;

  var AREAS = {
    1: { sky: ['#3d3480', '#6a5cb0', '#8a78c4'], far: '#4a4088', mid: '#3a3274', accent: '#9af0e0', gold: false, cave: false, tree: true, name: 'root' },
    2: { sky: ['#2c4a78', '#3d6a88', '#6a78b0'], far: '#2f5a72', mid: '#2a4e68', accent: '#7dffd4', gold: false, cave: false, tree: false, name: 'grove' },
    3: { sky: ['#1e3c6e', '#2c5488', '#3d6898'], far: '#244870', mid: '#1c3c62', accent: '#8ad4ff', gold: false, cave: true, tree: false, name: 'cave' },
    4: { sky: ['#3a3278', '#5a4a98', '#7a68b4'], far: '#463c84', mid: '#3a3270', accent: '#d4c4ff', gold: false, cave: false, tree: false, name: 'shrine' },
    5: { sky: ['#2a3c78', '#4a5ca0', '#7a88c4'], far: '#3a4a88', mid: '#334478', accent: '#b8f0ff', gold: false, cave: false, tree: true, name: 'chasm' },
    6: { sky: ['#3a3060', '#5a4878', '#8a7048'], far: '#4a3c68', mid: '#3c3258', accent: '#ffe2a0', gold: true, cave: true, tree: false, name: 'rise' },
    7: { sky: ['#3a3478', '#6a58a8', '#c8b878'], far: '#524888', mid: '#463c78', accent: '#fff1c4', gold: true, cave: true, tree: false, name: 'heart' }
  };

  function rng(seed) { var s = seed | 0 || 1; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function areaOf(s) {
    if (!s || !s.L) return AREAS[1];
    var x = (s.p && s.p.x) || 8;
    var id = 1;
    s.L.sections.forEach(function (q) { if (x >= q.x0 && x < q.x1) id = q.id; });
    return AREAS[id] || AREAS[1];
  }

  R.init = function (canvas) { cv = canvas; c = cv.getContext('2d'); };
  R.resize = function () {
    var cap = [1, 1.25, Math.min(2, root.devicePixelRatio || 1)][R.q] || 1.25;
    dpr = cap;
    W = cv.width = Math.round(innerWidth * dpr);
    H = cv.height = Math.round(innerHeight * dpr);
    TS = H / 12.6;
    if (W / TS < 18) TS = W / 18;
    bg = null; areaKey = '';
  };
  R.beginIntro = function () { introT = 2.6; };

  function mk(w, h) { var k = document.createElement('canvas'); k.width = w; k.height = h; return k; }

  function paintTree(g, x, base, h, glow, gold) {
    g.save();
    g.fillStyle = gold ? '#3a2c58' : '#2a2458';
    g.beginPath();
    g.moveTo(x - h * 0.05, base);
    g.bezierCurveTo(x - h * 0.09, base - h * 0.38, x - h * 0.02, base - h * 0.64, x - h * 0.028, base - h * 0.94);
    g.lineTo(x + h * 0.034, base - h * 0.94);
    g.bezierCurveTo(x + h * 0.03, base - h * 0.62, x + h * 0.11, base - h * 0.34, x + h * 0.055, base);
    g.fill();
    g.strokeStyle = gold ? '#4a3868' : '#322a62';
    g.lineWidth = Math.max(2, h * 0.016); g.lineCap = 'round';
    for (var i = -3; i <= 3; i++) {
      g.beginPath(); g.moveTo(x, base - h * 0.06);
      g.quadraticCurveTo(x + i * h * 0.09, base + h * 0.01, x + i * h * 0.18, base + h * 0.03);
      g.stroke();
    }
    g.lineWidth = Math.max(1.5, h * 0.01);
    [[-1, 0.52], [1, 0.48], [-1, 0.7], [1, 0.66], [-0.35, 0.84], [0.45, 0.8]].forEach(function (b) {
      g.beginPath(); g.moveTo(x, base - h * b[1]);
      g.quadraticCurveTo(x + b[0] * h * 0.2, base - h * (b[1] + 0.05), x + b[0] * h * 0.34, base - h * (b[1] - 0.01));
      g.stroke();
    });
    if (glow) {
      var hx = x, hy = base - h * 0.42;
      var rg = g.createRadialGradient(hx, hy, 2, hx, hy, h * 0.28);
      rg.addColorStop(0, gold ? 'rgba(255,236,180,0.95)' : 'rgba(220,248,255,0.95)');
      rg.addColorStop(0.28, gold ? 'rgba(255,214,140,0.45)' : 'rgba(170,200,255,0.5)');
      rg.addColorStop(1, 'rgba(120,100,200,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(hx, hy, h * 0.28, 0, 7); g.fill();
      g.fillStyle = gold ? '#fff6d8' : '#f4fdff';
      g.beginPath(); g.ellipse(hx, hy, h * 0.03, h * 0.046, 0, 0, 7); g.fill();
    }
    g.restore();
  }

  function buildBg(A) {
    var lw = Math.round(W * 1.7), lh = H, Lyr = {};
    var sky = mk(lw, lh), g = sky.getContext('2d');
    var gr = g.createLinearGradient(0, 0, 0, lh);
    gr.addColorStop(0, A.sky[0]); gr.addColorStop(0.5, A.sky[1]); gr.addColorStop(1, A.sky[2]);
    g.fillStyle = gr; g.fillRect(0, 0, lw, lh);
    var r = rng(A.name.length * 17 + 3);
    for (var i = 0; i < 70; i++) {
      g.fillStyle = 'rgba(255,255,255,' + (0.2 + r() * 0.45) + ')';
      g.beginPath(); g.arc(r() * lw, r() * lh * 0.5, 0.8 + r(), 0, 7); g.fill();
    }
    if (A.gold) {
      var sun = g.createRadialGradient(lw * 0.55, lh * 0.08, 4, lw * 0.55, 0, lh * 0.7);
      sun.addColorStop(0, 'rgba(255,226,160,0.55)');
      sun.addColorStop(1, 'rgba(255,226,160,0)');
      g.fillStyle = sun; g.fillRect(0, 0, lw, lh);
    }
    Lyr.sky = sky;

    var far = mk(lw, lh); g = far.getContext('2d');
    g.fillStyle = A.far;
    g.globalAlpha = 0.72;
    g.beginPath(); g.moveTo(0, lh);
    for (var x = 0; x <= lw; x += 22) g.lineTo(x, lh * (0.52 + Math.sin(x * 0.012) * 0.05 + Math.sin(x * 0.03) * 0.02));
    g.lineTo(lw, lh); g.fill();
    Lyr.far = far;

    var mid = mk(lw, lh); g = mid.getContext('2d');
    var rr = rng(40 + A.name.length);
    if (A.cave) {
      g.fillStyle = A.mid;
      g.fillRect(0, 0, lw, lh * 0.22);
      for (var k = 0; k < 16; k++) {
        var cx = rr() * lw;
        g.beginPath(); g.moveTo(cx, 0);
        g.quadraticCurveTo(cx + 18, lh * (0.16 + rr() * 0.12), cx + 8, lh * (0.28 + rr() * 0.1));
        g.quadraticCurveTo(cx - 10, lh * 0.16, cx - 16, 0); g.fill();
      }
    } else {
      for (var n = 0; n < 12; n++) {
        var tx = rr() * lw, th = lh * (0.26 + rr() * 0.2);
        g.fillStyle = A.mid;
        g.beginPath(); g.moveTo(tx, lh);
        g.quadraticCurveTo(tx - 8, lh - th * 0.5, tx + 6, lh - th);
        g.quadraticCurveTo(tx + 22, lh - th * 0.45, tx + 16, lh);
        g.fill();
        g.beginPath(); g.ellipse(tx + 8, lh - th, 26 + rr() * 18, 16 + rr() * 10, 0, 0, 7); g.fill();
      }
    }
    if (A.name === 'grove') {
      g.strokeStyle = 'rgba(120,255,220,0.55)'; g.lineWidth = 2;
      for (var v = 0; v < 10; v++) {
        var vx = rr() * lw;
        g.beginPath(); g.moveTo(vx, lh * 0.2);
        g.quadraticCurveTo(vx + 12, lh * 0.4, vx - 6, lh * 0.62); g.stroke();
        g.fillStyle = 'rgba(180,255,230,0.8)';
        g.beginPath(); g.arc(vx - 6, lh * 0.62, 3, 0, 7); g.fill();
      }
    }
    if (A.name === 'cave') {
      for (var cr = 0; cr < 14; cr++) {
        var qx = rr() * lw, qy = lh * (0.35 + rr() * 0.3);
        g.fillStyle = 'rgba(140,210,255,0.55)';
        g.beginPath(); g.moveTo(qx, qy - 16); g.lineTo(qx + 7, qy); g.lineTo(qx, qy + 10); g.lineTo(qx - 7, qy); g.fill();
      }
    }
    Lyr.mid = mid;

    var tree = mk(lw, lh); g = tree.getContext('2d');
    if (A.tree) paintTree(g, lw * 0.64, lh * 0.94, lh * 0.9, true, false);
    Lyr.tree = tree;
    bg = Lyr;
  }

  function drawLayer(img, px, alpha) {
    if (!img) return;
    var x = -((cam.x * px) % img.width);
    c.globalAlpha = alpha == null ? 1 : alpha;
    c.drawImage(img, x, 0);
    c.drawImage(img, x + img.width, 0);
    c.globalAlpha = 1;
  }

  function worldToScreen(x, y) {
    return { x: (x - cam.x) * TS * cam.z + W * 0.5, y: (y - cam.y) * TS * cam.z + H * 0.56 };
  }
  function tile(L, x, y) {
    if (x < 0 || y < 0 || x >= L.W || y >= L.H) return 1;
    return L.grid[y * L.W + x];
  }

  function drawTerrain(L, A) {
    var x0 = Math.max(0, Math.floor(cam.x - W / TS) - 1), x1 = Math.min(L.W - 1, Math.ceil(cam.x + W / TS) + 1);
    var y0 = Math.max(0, Math.floor(cam.y - H / TS) - 1), y1 = Math.min(L.H - 1, Math.ceil(cam.y + H / TS) + 2);
    var body = A.cave ? '#4a6a92' : '#5c548c';
    var deep = A.cave ? '#314868' : '#3e3868';
    var moss = A.gold ? '#f0d898' : (A.name === 'grove' ? '#86efd0' : '#9aeadc');
    // Ground masses: wavy moss ridge, then a soft fill. No tile grid.
    var x = x0;
    while (x <= x1) {
      var surf = -1;
      for (var y = y0; y <= y1; y++) if (tile(L, x, y) === 1 && tile(L, x, y + 2) === 1 && (y === 0 || tile(L, x, y - 1) !== 1)) { surf = y; break; }
      if (surf < 0) { x++; continue; }
      var x2 = x;
      while (x2 + 1 <= x1) {
        var s2 = -1;
        for (var yy = y0; yy <= y1; yy++) if (tile(L, x2 + 1, yy) === 1 && tile(L, x2 + 1, yy + 2) === 1 && (yy === 0 || tile(L, x2 + 1, yy - 1) !== 1)) { s2 = yy; break; }
        if (s2 !== surf) break;
        x2++;
      }
      var p = worldToScreen(x, surf);
      var w = (x2 - x + 1) * TS * cam.z;
      var bottom = worldToScreen(0, Math.min(L.H, surf + 8)).y;
      var grad = c.createLinearGradient(0, p.y, 0, bottom);
      grad.addColorStop(0, body); grad.addColorStop(1, deep);
      c.fillStyle = grad;
      c.beginPath();
      c.moveTo(p.x - 4, bottom);
      c.lineTo(p.x - 4, p.y + 8);
      for (var gx = x; gx <= x2; gx++) {
        var gp = worldToScreen(gx + 0.5, surf);
        c.quadraticCurveTo(gp.x, p.y - 3 + Math.sin(gx * 0.7) * 2.2, gp.x + TS * cam.z * 0.5, p.y + 2);
      }
      c.lineTo(p.x + w + 4, bottom);
      c.closePath(); c.fill();
      c.strokeStyle = moss; c.lineWidth = Math.max(7, TS * 0.28); c.lineCap = 'round';
      c.save();
      c.strokeStyle = 'rgba(70,58,110,0.45)'; c.lineWidth = 2;
      for (var rx = x + 1; rx < x2; rx += 2) {
        var rp = worldToScreen(rx, surf);
        c.beginPath(); c.moveTo(rp.x, rp.y + 10);
        c.quadraticCurveTo(rp.x + 8, rp.y + 28, rp.x - 4, rp.y + 46); c.stroke();
      }
      c.restore();
      c.strokeStyle = moss; c.lineWidth = Math.max(7, TS * 0.28); c.lineCap = 'round';
      c.beginPath();
      for (var mx = x; mx <= x2; mx++) {
        var mp = worldToScreen(mx + 0.15, surf);
        if (mx === x) c.moveTo(mp.x, mp.y + 1); else c.lineTo(mp.x, mp.y + 1 + Math.sin(mx) * 1.2);
      }
      c.stroke();
      for (var tx = x; tx <= x2; tx++) {
        var tp = worldToScreen(tx + 0.5, surf);
        var sway = Math.sin(t * 1.6 + tx) * 2.4;
        c.strokeStyle = A.name === 'grove' ? '#b8ffe4' : '#c8fff4';
        c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(tp.x, tp.y + 2); c.quadraticCurveTo(tp.x + sway, tp.y - 8, tp.x + sway * 1.3, tp.y - 13); c.stroke();
        if (tx % 3 === 0) {
          c.fillStyle = tx % 2 ? '#e0d0ff' : '#b8fff4';
          c.beginPath(); c.arc(tp.x + sway, tp.y - 14, 2.6, 0, 7); c.fill();
        }
      }
      x = x2 + 1;
    }
    // Ceilings and hanging roots, so a roof is not drawn as a floor slab
    for (var cy = y0; cy <= y1; cy++) {
      var cx = x0;
      while (cx <= x1) {
        if (!(tile(L, cx, cy) === 1 && tile(L, cx, cy + 1) !== 1)) { cx++; continue; }
        var cx2 = cx;
        while (cx2 + 1 <= x1 && tile(L, cx2 + 1, cy) === 1 && tile(L, cx2 + 1, cy + 1) !== 1) cx2++;
        var cp = worldToScreen(cx, cy + 1);
        var cw = (cx2 - cx + 1) * TS * cam.z;
        c.fillStyle = A.cave ? '#2c4a6e' : '#3a3460';
        c.beginPath();
        c.moveTo(cp.x, cp.y - TS * cam.z);
        c.lineTo(cp.x + cw, cp.y - TS * cam.z);
        c.lineTo(cp.x + cw, cp.y);
        for (var hx = cx2; hx >= cx; hx--) {
          var hp = worldToScreen(hx + 0.5, cy + 1);
          c.quadraticCurveTo(hp.x, cp.y + 8 + (hx % 3) * 4, hp.x - TS * cam.z * 0.4, cp.y);
        }
        c.closePath(); c.fill();
        cx = cx2 + 1;
      }
    }
    // Floating ledges as rounded mossy pills
    for (var ly = y0; ly <= y1; ly++) {
      var lx = x0;
      while (lx <= x1) {
        if (tile(L, lx, ly) !== 2) { lx++; continue; }
        var lx2 = lx;
        while (lx2 + 1 <= x1 && tile(L, lx2 + 1, ly) === 2) lx2++;
        var lp = worldToScreen(lx, ly);
        var lw = (lx2 - lx + 1) * TS * cam.z;
        var lh = TS * cam.z * 0.72;
        c.fillStyle = body;
        roundRect(lp.x, lp.y + 3, lw, lh, lh * 0.48); c.fill();
        c.fillStyle = moss;
        roundRect(lp.x + 2, lp.y, lw - 4, lh * 0.42, lh * 0.3); c.fill();
        c.strokeStyle = 'rgba(90,74,130,0.85)'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(lp.x + lw * 0.35, lp.y + lh);
        c.quadraticCurveTo(lp.x + lw * 0.35 + 8, lp.y + lh + 12, lp.x + lw * 0.28, lp.y + lh + 18); c.stroke();
        lx = lx2 + 1;
      }
    }
    // hazards: rounded thorn blooms, lilac not red
    for (var hy = y0; hy <= y1; hy++) for (var hx = x0; hx <= x1; hx++) {
      if (tile(L, hx, hy) !== 3) continue;
      var hp = worldToScreen(hx + 0.5, hy + 0.7);
      c.fillStyle = '#c9b6ff';
      for (var k = 0; k < 5; k++) {
        var a = -Math.PI / 2 + (k - 2) * 0.38;
        c.beginPath();
        c.ellipse(hp.x + Math.cos(a) * 6, hp.y + Math.sin(a) * 7, 3.2, 8, a, 0, 7);
        c.fill();
      }
      c.fillStyle = '#f4eeff';
      c.beginPath(); c.arc(hp.x, hp.y, 3, 0, 7); c.fill();
    }
  }

  function roundRect(x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function drawSen(p) {
    var sc = worldToScreen(p.x, p.y);
    var sq = p.sq || 0;
    c.save();
    c.translate(sc.x, sc.y);
    c.scale((p.face || 1) * (1 - sq * 0.28), 1 + sq * 0.38);
    var glow = c.createRadialGradient(0, 0, 3, 0, 0, TS * 1.15);
    glow.addColorStop(0, 'rgba(190,230,255,0.32)');
    glow.addColorStop(1, 'rgba(190,230,255,0)');
    c.fillStyle = glow; c.beginPath(); c.arc(0, 0, TS * 1.15, 0, 7); c.fill();
    c.strokeStyle = '#f7fcff'; c.lineWidth = 4.2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-5, 5); c.quadraticCurveTo(-15, 1 + Math.sin(t * 7) * 2.4, -13, -7); c.stroke();
    c.fillStyle = '#9af0ea'; c.beginPath(); c.arc(-13, -7, 2.6, 0, 7); c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath(); c.ellipse(0, 3, 9.2, 10.2, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(150,200,255,0.95)'; c.lineWidth = 1.6; c.stroke();
    c.beginPath(); c.arc(1, -8, 8.4, 0, 7); c.fill(); c.stroke();
    c.fillStyle = '#e7f7ff';
    c.beginPath(); c.ellipse(-6.4, -13.6, 4.6, 3.2, -0.85, 0, 7); c.fill();
    c.beginPath(); c.ellipse(7.4, -14, 4.8, 3.3, 0.75, 0, 7); c.fill();
    c.fillStyle = '#c4b4ff';
    c.beginPath(); c.ellipse(-6.5, -13.7, 2.2, 1.5, -0.85, 0, 7); c.fill();
    c.beginPath(); c.ellipse(7.5, -14.1, 2.3, 1.5, 0.75, 0, 7); c.fill();
    c.fillStyle = '#243056';
    c.beginPath(); c.ellipse(-1.4, -8.1, 1.6, 2.2, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(3.6, -8.1, 1.6, 2.2, 0, 0, 7); c.fill();
    c.fillStyle = '#fff';
    c.fillRect(-1.1, -9.1, 0.8, 0.8); c.fillRect(3.9, -9.1, 0.8, 0.8);
    var bob = Math.sin(t * 12) * Math.min(2.2, (p.run || 0) * 0.22);
    c.fillStyle = '#eef8ff';
    c.beginPath(); c.ellipse(-3.2, 11.2, 3.1, 2.1, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(4.1, 11.2 + bob, 3.1, 2.1, 0, 0, 7); c.fill();
    if (p.atk > 0) {
      c.strokeStyle = 'rgba(190,245,255,0.95)'; c.lineWidth = 3;
      c.beginPath(); c.arc(11, -1, 13, -0.9, 0.85); c.stroke();
    }
    if (p.glide) {
      c.fillStyle = '#3a3458';
      c.beginPath(); c.ellipse(0, -22, 18, 5.5, Math.sin(t * 8) * 0.08, 0, 7); c.fill();
      c.strokeStyle = '#ffe7b0'; c.lineWidth = 1.5; c.stroke();
    }
    c.restore();
  }

  function drawNox(p) {
    var tx = p.x - (p.face || 1) * 0.85, ty = p.y - 0.95;
    nox.x += (tx - nox.x) * 0.1; nox.y += (ty - nox.y) * 0.1;
    var sc = worldToScreen(nox.x, nox.y + Math.sin(t * 3.2) * 0.06);
    var s = Math.max(1, TS / 28);
    c.save(); c.translate(sc.x, sc.y); c.scale(s, s);
    var rim = c.createRadialGradient(0, 0, 4, 0, 0, 16);
    rim.addColorStop(0, 'rgba(180,230,255,0.0)');
    rim.addColorStop(1, 'rgba(160,220,255,0.0)');
    c.fillStyle = '#3a345c';
    c.beginPath(); c.ellipse(0, 1, 12, 11, 0, 0, 7); c.fill();
    c.fillStyle = '#5a5278';
    c.beginPath(); c.ellipse(0, 4, 7, 5, 0, 0, 7); c.fill();
    c.strokeStyle = '#e7f4ff'; c.lineWidth = 1.8; 
    c.beginPath(); c.ellipse(0, 1, 12, 11, 0, 0, 7); c.stroke();
    c.fillStyle = '#3a3458';
    c.beginPath(); c.moveTo(-6, -6); c.quadraticCurveTo(-10, -16, -2, -8); c.fill();
    c.beginPath(); c.moveTo(6, -6); c.quadraticCurveTo(10, -16, 2, -8); c.fill();
    c.fillStyle = '#f4fbff';
    c.beginPath(); c.ellipse(-3.4, -1.2, 3.3, 3.6, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(3.8, -1.2, 3.3, 3.6, 0, 0, 7); c.fill();
    c.fillStyle = '#1a1830';
    c.beginPath(); c.arc(-3.1, -0.8, 1.7, 0, 7); c.fill();
    c.beginPath(); c.arc(4.1, -0.8, 1.7, 0, 7); c.fill();
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(-2.5, -1.5, 0.6, 0, 7); c.fill();
    c.beginPath(); c.arc(4.7, -1.5, 0.6, 0, 7); c.fill();
    c.fillStyle = '#ffe2a0';
    c.beginPath(); c.moveTo(0.2, 1.4); c.lineTo(2.2, 3.2); c.lineTo(-1.4, 3.2); c.fill();
    c.fillStyle = '#4a4468';
    c.beginPath(); c.ellipse(-8, 3, 4, 2.2, -0.4, 0, 7); c.fill();
    c.beginPath(); c.ellipse(8, 3, 4, 2.2, 0.4, 0, 7); c.fill();
    c.restore();
  }

  function drawEnts(s) {
    s.ents.forEach(function (e) {
      if (e.got || e.dead) return;
      var p = worldToScreen(e.x, e.y);
      if (e.t === 'orb') {
        var og = c.createRadialGradient(p.x, p.y, 1, p.x, p.y, 12);
        og.addColorStop(0, 'rgba(230,255,255,0.95)');
        og.addColorStop(1, 'rgba(150,220,255,0)');
        c.fillStyle = og; c.beginPath(); c.arc(p.x, p.y, 12, 0, 7); c.fill();
        c.fillStyle = '#f4ffff'; c.beginPath(); c.arc(p.x, p.y, 4, 0, 7); c.fill();
      } else if (e.t === 'well') {
        c.strokeStyle = '#e0d4ff'; c.lineWidth = 2.5;
        c.beginPath(); c.ellipse(p.x, p.y + 4, 12, 5, 0, 0, 7); c.stroke();
        c.fillStyle = 'rgba(170,230,255,0.45)';
        c.beginPath(); c.ellipse(p.x, p.y + 2, 8, 4, 0, 0, 7); c.fill();
        c.fillStyle = '#f4ffff'; c.beginPath(); c.arc(p.x, p.y - 6, 3, 0, 7); c.fill();
      } else if (e.t === 'shrine') {
        c.fillStyle = '#efe6ff';
        roundRect(p.x - 7, p.y - 16, 14, 20, 5); c.fill();
        c.fillStyle = '#9af0ea'; c.beginPath(); c.arc(p.x, p.y - 18, 6, 0, 7); c.fill();
      } else if (e.t === 'lantern') {
        var lg = c.createRadialGradient(p.x, p.y, 2, p.x, p.y, 18);
        lg.addColorStop(0, 'rgba(230,245,255,0.9)');
        lg.addColorStop(1, 'rgba(160,200,255,0)');
        c.fillStyle = lg; c.beginPath(); c.arc(p.x, p.y, 18, 0, 7); c.fill();
        c.fillStyle = '#fff8ee';
        c.beginPath(); c.ellipse(p.x, p.y, 7, 8, 0, 0, 7); c.fill();
        c.strokeStyle = '#9ad8ff'; c.stroke();
      } else if (e.t === 'puff') {
        c.fillStyle = '#8fe0cc';
        c.beginPath(); c.ellipse(p.x, p.y + 1, 11, 9, 0, 0, 7); c.fill();
        c.fillStyle = '#d8fff4';
        c.beginPath(); c.ellipse(p.x - 4, p.y - 4, 5, 4, 0, 0, 7); c.fill();
        c.fillStyle = '#243056';
        c.beginPath(); c.arc(p.x - 3, p.y, 1.6, 0, 7); c.arc(p.x + 3.5, p.y, 1.6, 0, 7); c.fill();
        c.fillStyle = '#6ec8b4';
        c.beginPath(); c.ellipse(p.x - 5, p.y + 8, 3, 2, 0, 0, 7); c.fill();
        c.beginPath(); c.ellipse(p.x + 5, p.y + 8, 3, 2, 0, 0, 7); c.fill();
      } else if (e.t === 'mite') {
        c.fillStyle = 'rgba(210,190,255,0.45)';
        c.beginPath(); c.ellipse(p.x - 8, p.y, 6, 3, -0.4, 0, 7); c.fill();
        c.beginPath(); c.ellipse(p.x + 8, p.y, 6, 3, 0.4, 0, 7); c.fill();
        c.fillStyle = '#d4c4ff';
        c.beginPath(); c.arc(p.x, p.y, 8, 0, 7); c.fill();
        c.fillStyle = '#fff6d0'; c.beginPath(); c.arc(p.x, p.y + 1, 3, 0, 7); c.fill();
        c.fillStyle = '#243056';
        c.beginPath(); c.arc(p.x - 2.4, p.y - 1, 1.3, 0, 7); c.arc(p.x + 2.6, p.y - 1, 1.3, 0, 7); c.fill();
      } else if (e.t === 'life' || e.t === 'energy') {
        c.fillStyle = e.t === 'life' ? '#b8fff4' : '#efe0ff';
        c.beginPath(); c.arc(p.x, p.y, 8, 0, 7); c.fill();
        c.strokeStyle = '#fff'; c.stroke();
      } else if (e.t === 'heart') {
        var bloom = Math.max(s.bloom || 0, 0.15);
        var rad = 28 + bloom * 120;
        var g = c.createRadialGradient(p.x, p.y, 2, p.x, p.y, rad);
        g.addColorStop(0, 'rgba(255,248,220,0.95)');
        g.addColorStop(0.35, 'rgba(180,220,255,0.45)');
        g.addColorStop(1, 'rgba(160,140,220,0)');
        c.fillStyle = g; c.beginPath(); c.arc(p.x, p.y, rad, 0, 7); c.fill();
        if (bloom > 0) {
          for (var i = 0; i < 8; i++) {
            var ang = t * 0.4 + i * 0.78;
            c.fillStyle = i % 2 ? '#ffe7b0' : '#c8f4ff';
            c.beginPath();
            c.ellipse(p.x + Math.cos(ang) * (16 + bloom * 28), p.y + Math.sin(ang) * (12 + bloom * 18), 7, 3.5, ang, 0, 7);
            c.fill();
          }
        }
      } else if (e.t === 'updraft') {
        c.strokeStyle = 'rgba(200,240,255,0.4)';
        for (var u = 0; u < 5; u++) {
          var yy = p.y - ((t * 46 + u * 28) % (e.h * TS));
          c.beginPath(); c.moveTo(p.x - 10, yy); c.quadraticCurveTo(p.x, yy - 12, p.x + 10, yy); c.stroke();
        }
      }
    });
    s.shots.forEach(function (q) {
      var p = worldToScreen(q.x, q.y);
      c.fillStyle = '#efe6ff'; c.beginPath(); c.arc(p.x, p.y, 4.5, 0, 7); c.fill();
    });
  }

  function fx(s, dt) {
    var p = s.p;
    if (trail.length > 18) trail.shift();
    if (Math.abs(p.vx) + Math.abs(p.vy) > 2) trail.push({ x: p.x, y: p.y, a: 1 });
    trail.forEach(function (q) { q.a -= dt * 1.6; });
    trail = trail.filter(function (q) { return q.a > 0; });
    if (trail.length > 1) {
      c.strokeStyle = 'rgba(190,240,255,0.55)'; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath();
      trail.forEach(function (q, i) {
        var sc = worldToScreen(q.x, q.y);
        if (i === 0) c.moveTo(sc.x, sc.y); else c.lineTo(sc.x, sc.y);
      });
      c.stroke();
    }
    if (p.land > 0 && lastLand <= 0) {
      for (var i = 0; i < 8; i++) dust.push({ x: p.x, y: p.y + 0.4, vx: (Math.random() - 0.5) * 3, vy: -Math.random() * 1.5, a: 1 });
      for (var j = 0; j < 5; j++) leaves.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 2, vy: -1 - Math.random(), a: 1, r: Math.random() });
    }
    lastLand = p.land || 0;
    dust.forEach(function (d) { d.x += d.vx * dt; d.y += d.vy * dt; d.a -= dt * 1.8; });
    leaves.forEach(function (d) { d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 2 * dt; d.a -= dt * 0.8; });
    dust = dust.filter(function (d) { return d.a > 0; });
    leaves = leaves.filter(function (d) { return d.a > 0; });
    dust.forEach(function (d) {
      var sc = worldToScreen(d.x, d.y);
      c.fillStyle = 'rgba(220,240,255,' + d.a + ')';
      c.beginPath(); c.arc(sc.x, sc.y, 2.2, 0, 7); c.fill();
    });
    leaves.forEach(function (d) {
      var sc = worldToScreen(d.x, d.y);
      c.fillStyle = d.r > 0.5 ? 'rgba(160,240,210,' + d.a + ')' : 'rgba(210,190,255,' + d.a + ')';
      c.beginPath(); c.ellipse(sc.x, sc.y, 4, 2, d.r * 3, 0, 7); c.fill();
    });
  }

  function motes(dt) {
    var n = R.q === 0 ? 10 : 28;
    while (flies.length < n) flies.push({ x: Math.random(), y: Math.random(), p: Math.random() * 6, s: 0.6 + Math.random() });
    flies.forEach(function (f) {
      var x = ((f.x * W + t * 12 * f.s) % (W + 20)) - 10;
      var y = f.y * H + Math.sin(t * 0.8 + f.p) * 16;
      c.fillStyle = 'rgba(210,255,240,' + (0.35 + Math.sin(t * 3 + f.p) * 0.3) + ')';
      c.beginPath(); c.arc(x, y, 1.7, 0, 7); c.fill();
    });
  }

  function rays(A) {
    if (R.q === 0) return;
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 5; i++) {
      var x = W * (0.12 + i * 0.18) + Math.sin(t * 0.15 + i) * 10;
      var g = c.createLinearGradient(x, 0, x + 30, H);
      var col = A.gold ? '255,220,150' : '190,220,255';
      g.addColorStop(0, 'rgba(' + col + ',0.16)');
      g.addColorStop(1, 'rgba(' + col + ',0)');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 22, 0); c.lineTo(x + 64, H); c.lineTo(x + 8, H); c.fill();
    }
    c.restore();
  }

  function foreground(A) {
    c.save();
    c.fillStyle = A.cave ? 'rgba(28,40,70,0.55)' : 'rgba(32,40,72,0.5)';
    // bottom corners and side fronds, leaving the play center clear
    c.beginPath(); c.moveTo(0, H); c.lineTo(0, H * 0.78);
    c.quadraticCurveTo(W * 0.08, H * 0.7, W * 0.16, H * 0.86);
    c.lineTo(W * 0.16, H); c.fill();
    c.beginPath(); c.moveTo(W, H); c.lineTo(W, H * 0.8);
    c.quadraticCurveTo(W * 0.93, H * 0.72, W * 0.86, H * 0.88);
    c.lineTo(W * 0.86, H); c.fill();
    c.strokeStyle = A.name === 'grove' ? 'rgba(120,230,200,0.7)' : 'rgba(150,210,220,0.55)';
    c.lineWidth = 2;
    for (var i = 0; i < 6; i++) {
      var x = 8 + i * 16;
      var sway = Math.sin(t * 1.3 + i) * 4;
      c.beginPath(); c.moveTo(x, H); c.quadraticCurveTo(x + sway, H - 28, x + sway * 1.5, H - 46); c.stroke();
    }
    c.restore();
  }

  R.snap = function (s) {
    cam.x = s.p.x; cam.y = s.p.y; cam.z = 1;
    nox.x = s.p.x - 0.8; nox.y = s.p.y - 0.9;
    trail = [];
  };

  R.draw = function (s, dt, titleMode) {
    t += dt || 0.016;
    if (introT > 0) introT -= dt || 0.016;
    var A = titleMode ? AREAS[1] : areaOf(s);
    if (!bg || areaKey !== A.name) { buildBg(A); areaKey = A.name; }
    var p = s.p;
    var pull = s.camPull || 0;
    cam.z += ((1 - pull * 0.18) - cam.z) * 0.04;
    cam.x += (p.x - cam.x) * 0.08;
    cam.y += (p.y - 0.3 - cam.y) * 0.08;

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, W, H);
    drawLayer(bg.sky, 0.02, 1);
    drawLayer(bg.far, 0.08, 1);
    drawLayer(bg.tree, 0.14, 1);
    if (A.tree || titleMode) {
      paintTree(c, W * 0.78 - cam.x * 1.2, H * 1.04, H * 1.2, true, false);
    }
    if (A.name === 'rise' || A.name === 'heart') {
      // interior trunk walls
      c.fillStyle = 'rgba(58,44,88,0.55)';
      c.fillRect(0, 0, W * 0.08, H);
      c.fillRect(W * 0.92, 0, W * 0.08, H);
    }
    drawLayer(bg.mid, 0.24, 0.96);
    rays(A);

    if (!titleMode) {
      drawTerrain(s.L, A);
      drawEnts(s);
      if (s.escape && s.escape.on) {
        var fy = worldToScreen(0, s.escape.y).y;
        var fg = c.createLinearGradient(0, fy - 8, 0, H);
        fg.addColorStop(0, 'rgba(190,230,255,0.15)');
        fg.addColorStop(0.15, 'rgba(150,210,255,0.62)');
        fg.addColorStop(1, 'rgba(110,100,190,0.78)');
        c.fillStyle = fg; c.fillRect(0, fy, W, H - fy + 4);
      }
      if (p.aim) {
        var a = worldToScreen(p.x, p.y);
        c.strokeStyle = 'rgba(230,245,255,0.95)'; c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(a.x + p.ax * 52, a.y + p.ay * 52); c.stroke();
        c.fillStyle = 'rgba(190,180,255,0.12)'; c.fillRect(0, 0, W, H);
      }
      fx(s, dt || 0.016);
      drawNox(p);
      drawSen(p);
    } else {
      var ledgeY = H * 0.76;
      c.fillStyle = '#3a3468';
      c.beginPath(); c.moveTo(0, H); c.lineTo(0, ledgeY + 16);
      c.quadraticCurveTo(W * 0.28, ledgeY - 8, W * 0.55, ledgeY + 6);
      c.quadraticCurveTo(W * 0.8, ledgeY + 18, W, ledgeY - 4);
      c.lineTo(W, H); c.fill();
      c.fillStyle = '#8ee0d2';
      c.beginPath(); c.moveTo(0, ledgeY + 8);
      c.quadraticCurveTo(W * 0.4, ledgeY - 2, W, ledgeY + 4);
      c.lineTo(W, ledgeY + 12); c.quadraticCurveTo(W * 0.4, ledgeY + 6, 0, ledgeY + 16); c.fill();
      // title characters, larger and readable
      c.save(); c.translate(W * 0.62, ledgeY - 8); c.scale(1.35, 1.35);
      drawSenLocal(); c.restore();
      c.save(); c.translate(W * 0.72, ledgeY - 18); c.scale(1.25, 1.25);
      drawNoxLocal(); c.restore();
    }

    motes(dt || 0.016);
    foreground(A);

    if (introT > 0 && !titleMode) {
      var k = Math.min(1, introT / 2.6);
      c.fillStyle = 'rgba(230,245,255,' + (0.18 * k) + ')';
      c.fillRect(0, 0, W, H);
    }
    if (s.bloom > 0) {
      c.fillStyle = 'rgba(200,230,255,' + Math.min(0.22, s.bloom * 0.22) + ')';
      c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(255,230,170,' + Math.min(0.12, s.bloom * 0.12) + ')';
      c.fillRect(0, 0, W, H);
    }
    if (R.bright !== 1) {
      c.fillStyle = R.bright > 1 ? 'rgba(255,255,255,' + ((R.bright - 1) * 0.32) + ')' : 'rgba(20,16,40,' + ((1 - R.bright) * 0.4) + ')';
      c.fillRect(0, 0, W, H);
    }
  };

  function drawSenLocal() {
    c.fillStyle = '#ffffff';
    c.beginPath(); c.ellipse(0, 2, 10, 11, 0, 0, 7); c.fill();
    c.beginPath(); c.arc(1, -9, 9, 0, 7); c.fill();
    c.fillStyle = '#e7f7ff';
    c.beginPath(); c.ellipse(-7, -15, 5, 3.4, -0.85, 0, 7); c.fill();
    c.beginPath(); c.ellipse(8, -15, 5, 3.4, 0.75, 0, 7); c.fill();
    c.fillStyle = '#243056';
    c.beginPath(); c.ellipse(-2, -9, 1.7, 2.3, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(4, -9, 1.7, 2.3, 0, 0, 7); c.fill();
  }
  function drawNoxLocal() {
    c.fillStyle = '#2c2848';
    c.beginPath(); c.ellipse(0, 0, 12, 11, 0, 0, 7); c.fill();
    c.strokeStyle = '#d7ecff'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = '#f4fbff';
    c.beginPath(); c.ellipse(-3.5, -1, 3.4, 3.7, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(4, -1, 3.4, 3.7, 0, 0, 7); c.fill();
    c.fillStyle = '#1a1830';
    c.beginPath(); c.arc(-3.2, -0.6, 1.7, 0, 7); c.arc(4.3, -0.6, 1.7, 0, 7); c.fill();
  }

  R.nox = nox;
  root.WW_RENDER = R;
})(typeof window !== 'undefined' ? window : globalThis);
