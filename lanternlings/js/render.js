// Luminous painterly renderer. Solid layered silhouettes, crisp glowing sprites.
(function (root) {
  'use strict';
  var L = root.LL_LEVEL;
  var quality = 2;
  var stars = [], flies = [], shrooms = [];

  function setQuality(q) { quality = q | 0; }
  function getQuality() { return quality; }

  function seed() {
    stars = []; flies = []; shrooms = [];
    for (var i = 0; i < 70; i++) stars.push({ x: Math.random(), y: Math.random() * 0.42, s: 0.6 + Math.random() * 1.4, p: Math.random() * 6.28 });
    for (var j = 0; j < 56; j++) flies.push({ x: Math.random() * L.w, y: 180 + Math.random() * 1200, p: Math.random() * 6.28, s: 0.4 + Math.random() });
    for (var k = 0; k < 80; k++) shrooms.push({ x: 80 + k * 580 + (k % 5) * 40, y: 0, h: 10 + (k % 4) * 3, c: k % 3 });
  }
  seed();

  var MOOD = {
    meadow: { top: '#3d2f72', mid: '#8a6aaa', hor: '#f0c090', ground: '#d8efc4', shaft: 'rgba(255,214,140,0.10)' },
    creek: { top: '#2c3d78', mid: '#6a8ab8', hor: '#f2d2a0', ground: '#c8ead8', shaft: 'rgba(180,230,255,0.10)' },
    pulley: { top: '#3a3470', mid: '#7a78b0', hor: '#f3c888', ground: '#d4efc0', shaft: 'rgba(255,220,150,0.11)' },
    falls: { top: '#243868', mid: '#5a88b0', hor: '#e8d8b0', ground: '#c4e8e4', shaft: 'rgba(200,240,255,0.12)' },
    tree: { top: '#2a2458', mid: '#5a4a78', hor: '#e8b878', ground: '#c8d8a8', shaft: 'rgba(255,200,120,0.12)' },
    finale: { top: '#2a2868', mid: '#6a5aaa', hor: '#f6d8a8', ground: '#e4f0c8', shaft: 'rgba(255,230,160,0.14)' },
    title: { top: '#342868', mid: '#7a68a8', hor: '#f2c898', ground: '#d8efc8', shaft: 'rgba(255,220,150,0.12)' }
  };

  function moodOf(section) { return MOOD[section] || MOOD.meadow; }

  function sky(g, W, H, t, mood) {
    var grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, mood.top);
    grd.addColorStop(0.38, mood.mid);
    grd.addColorStop(0.68, mood.hor);
    grd.addColorStop(1, mood.ground);
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff6d8';
    stars.forEach(function (st) {
      g.globalAlpha = 0.35 + 0.45 * Math.sin(t * 1.4 + st.p);
      g.beginPath(); g.arc(st.x * W, st.y * H, st.s, 0, 6.28); g.fill();
    });
    g.globalAlpha = 1;
    var sx = W * 0.74, sy = H * 0.30;
    var rg = g.createRadialGradient(sx, sy, 8, sx, sy, H * 0.55);
    rg.addColorStop(0, 'rgba(255,236,180,0.55)');
    rg.addColorStop(0.35, 'rgba(255,206,140,0.16)');
    rg.addColorStop(1, 'rgba(255,206,140,0)');
    g.fillStyle = rg; g.fillRect(0, 0, W, H);
  }

  function hill(g, W, H, camX, par, col, yb, amp) {
    g.fillStyle = col;
    g.beginPath(); g.moveTo(0, H);
    for (var x = 0; x <= W; x += 10) {
      var wx = x + camX * par;
      g.lineTo(x, yb + Math.sin(wx * 0.0035) * amp + Math.sin(wx * 0.01) * amp * 0.3);
    }
    g.lineTo(W, H); g.closePath(); g.fill();
  }

  function tree(g, x, y, s, leaf, trunk, sway) {
    g.save(); g.translate(x, y); g.rotate(sway);
    g.fillStyle = trunk;
    g.fillRect(-3.2 * s, -8 * s, 6.4 * s, 54 * s);
    g.fillStyle = leaf;
    g.beginPath();
    g.ellipse(0, -28 * s, 26 * s, 22 * s, 0, 0, 6.28);
    g.ellipse(-16 * s, -16 * s, 16 * s, 13 * s, -0.3, 0, 6.28);
    g.ellipse(17 * s, -18 * s, 15 * s, 12 * s, 0.25, 0, 6.28);
    g.fill();
    g.strokeStyle = 'rgba(255,236,180,0.28)';
    g.lineWidth = 1.4;
    g.beginPath(); g.ellipse(0, -30 * s, 24 * s, 18 * s, 0, 3.4, 5.6); g.stroke();
    g.restore();
  }

  function forest(g, W, H, camX, par, leaf, trunk, scale, t, yb) {
    var spacing = 78 / scale;
    var start = Math.floor((camX * par - 100) / spacing) * spacing;
    for (var wx = start; wx < camX * par + W / Math.max(0.4, 1) + 160; wx += spacing) {
      var x = wx - camX * par;
      var y = yb + Math.sin(wx * 0.02) * 10;
      tree(g, x, y, scale * (0.85 + (Math.sin(wx * 0.7) * 0.5 + 0.5) * 0.35), leaf, trunk, Math.sin(t * 0.6 + wx * 0.01) * 0.03);
    }
  }

  function shafts(g, W, H, t, col) {
    if (quality < 1) return;
    g.save(); g.globalCompositeOperation = 'lighter';
    var n = quality > 1 ? 6 : 3;
    for (var i = 0; i < n; i++) {
      var x = ((i * 170 + t * 10) % (W + 180)) - 90;
      g.fillStyle = col;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 46, 0); g.lineTo(x + 150, H); g.lineTo(x + 36, H); g.closePath(); g.fill();
    }
    g.restore();
  }

  function worldToScreen(x, y, camX, camY, W, H, zoom) {
    return { x: (x - camX) * zoom + W * 0.5, y: (y - camY) * zoom + H * 0.54 };
  }

  function roundRect(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, Math.max(2, h / 2));
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function drawPlatform(g, p, camX, camY, W, H, zoom) {
    var a = worldToScreen(p.x, p.y, camX, camY, W, H, zoom);
    var w = p.w * zoom;
    var tall = p.h > 60;
    var h = (tall ? Math.min(p.h, 78) : Math.max(p.h, 16)) * zoom;
    if (a.x + w < -50 || a.x > W + 50 || a.y > H + 40 || a.y + h < -40) return;
    var bark = p.kind === 'bark';
    var wet = p.kind === 'wet';
    var top = bark ? '#d2a066' : wet ? '#7ec8ae' : '#8dcc6e';
    var body = bark ? '#7a5230' : wet ? '#3e6e62' : '#3f6a38';
    if (p.gate) { top = '#efd08a'; body = '#a07838'; }
    var grd = g.createLinearGradient(0, a.y, 0, a.y + h);
    grd.addColorStop(0, top); grd.addColorStop(0.22, body); grd.addColorStop(1, bark ? '#3c2818' : '#243828');
    g.fillStyle = grd;
    roundRect(g, a.x, a.y, w, h, 8); g.fill();
    g.fillStyle = 'rgba(230,255,180,0.55)';
    g.fillRect(a.x + 5, a.y + 1, Math.max(0, w - 10), 2.4 * zoom);
    if (quality > 0) {
      g.strokeStyle = bark ? 'rgba(60,36,18,0.35)' : 'rgba(30,50,24,0.28)';
      g.lineWidth = 1.2;
      for (var i = 16; i < p.w - 8; i += 34) {
        g.beginPath();
        g.moveTo(a.x + i * zoom, a.y + 8 * zoom);
        g.quadraticCurveTo(a.x + (i + 6) * zoom, a.y + h * 0.55, a.x + (i - 3) * zoom, a.y + h - 3);
        g.stroke();
      }
    }
  }

  function drawWater(g, wtr, camX, camY, W, H, zoom, t, sprites) {
    var a = worldToScreen(wtr.x, wtr.y, camX, camY, W, H, zoom);
    var w = wtr.w * zoom, h = Math.min(wtr.h, 90) * zoom;
    if (a.x + w < 0 || a.x > W) return;
    var grd = g.createLinearGradient(0, a.y, 0, a.y + h);
    grd.addColorStop(0, wtr.kind === 'fall' ? 'rgba(150,220,230,0.92)' : 'rgba(110,200,214,0.9)');
    grd.addColorStop(1, 'rgba(46,110,150,0.92)');
    g.fillStyle = grd;
    g.beginPath(); g.moveTo(a.x, a.y + 5);
    for (var x = 0; x <= w; x += 8) g.lineTo(a.x + x, a.y + Math.sin(t * 2.6 + (wtr.x + x) * 0.035) * 3.4);
    g.lineTo(a.x + w, a.y + h); g.lineTo(a.x, a.y + h); g.closePath(); g.fill();
    if (quality > 0) {
      g.save(); g.globalAlpha = 0.32;
      sprites.forEach(function (sp) {
        if (sp.x < wtr.x - 30 || sp.x > wtr.x + wtr.w + 30) return;
        var p = worldToScreen(sp.x, wtr.y + 16, camX, camY, W, H, zoom);
        g.fillStyle = sp.id === 0 ? '#ffd36a' : '#5ee0d0';
        g.beginPath(); g.ellipse(p.x, p.y, 14 * zoom, 5 * zoom, 0, 0, 6.28); g.fill();
      });
      g.restore();
    }
    g.strokeStyle = 'rgba(240,255,252,0.55)'; g.lineWidth = 1.6;
    g.beginPath();
    for (var x2 = 0; x2 <= w; x2 += 9) {
      var yy = a.y + 3 + Math.sin(t * 3 + x2 * 0.06) * 2.2;
      if (x2 === 0) g.moveTo(a.x + x2, yy); else g.lineTo(a.x + x2, yy);
    }
    g.stroke();
    if (wtr.kind === 'fall' && quality > 0) {
      g.fillStyle = 'rgba(230,250,255,0.18)';
      for (var k = 0; k < w; k += 28) g.fillRect(a.x + k, a.y - 40, 3, 46);
    }
  }

  function drawThread(g, s, camX, camY, W, H, zoom) {
    var a = s.sprites[0], b = s.sprites[1];
    var pa = worldToScreen(a.x, a.y, camX, camY, W, H, zoom);
    var pb = worldToScreen(b.x, b.y, camX, camY, W, H, zoom);
    var dist = Math.hypot(a.x - b.x, a.y - b.y);
    var taut = dist > 250;
    g.save(); g.lineCap = 'round';
    g.strokeStyle = taut ? 'rgba(255,236,170,0.55)' : 'rgba(255,220,150,0.32)';
    g.lineWidth = (taut ? 8 : 6) * zoom;
    g.beginPath();
    if (s.wrap >= 0) {
      var peg = L.pegs[s.wrap];
      var pp = worldToScreen(peg.x, peg.y, camX, camY, W, H, zoom);
      g.moveTo(pa.x, pa.y); g.lineTo(pp.x, pp.y); g.lineTo(pb.x, pb.y);
    } else {
      var sag = taut ? 4 : 16;
      g.moveTo(pa.x, pa.y); g.quadraticCurveTo((pa.x + pb.x) / 2, (pa.y + pb.y) / 2 + sag * zoom, pb.x, pb.y);
    }
    g.stroke();
    g.strokeStyle = '#fff1c2'; g.lineWidth = 2.2 * zoom; g.stroke();
    g.restore();
  }

  function drawSprite(g, sp, camX, camY, W, H, zoom, active) {
    var p = worldToScreen(sp.x, sp.y, camX, camY, W, H, zoom);
    var gold = sp.id === 0;
    var r = 18 * zoom * (active ? 1.04 : 0.96);
    g.save(); g.translate(p.x, p.y); g.scale(sp.stretch, sp.squash);
    var halo = g.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 2.6);
    halo.addColorStop(0, gold ? 'rgba(255,206,90,0.34)' : 'rgba(80,230,214,0.32)');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = halo; g.beginPath(); g.arc(0, 0, r * 2.6, 0, 6.28); g.fill();
    var grd = g.createRadialGradient(-5 * zoom, -6 * zoom, 2, 0, 0, r);
    grd.addColorStop(0, gold ? '#fff4c4' : '#e7fffb');
    grd.addColorStop(0.55, gold ? '#ffd36a' : '#5ee0d0');
    grd.addColorStop(1, gold ? '#e0a030' : '#2aa89e');
    g.fillStyle = grd;
    g.beginPath(); g.ellipse(0, 0, r, r * 1.04, 0, 0, 6.28); g.fill();
    g.lineWidth = 2.3 * zoom; g.strokeStyle = gold ? '#6a4310' : '#0d4a48'; g.stroke();
    g.fillStyle = gold ? '#e8a020' : '#1f8f88';
    roundRect(g, -6 * zoom, -r - 5 * zoom, 12 * zoom, 6 * zoom, 2); g.fill(); g.stroke();
    var blink = sp.blink < 0;
    var lx = sp.lookX * 2.2 * zoom, ly = sp.lookY * 1.5 * zoom;
    g.fillStyle = '#1a2030';
    if (blink) {
      g.strokeStyle = '#1a2030'; g.lineWidth = 1.6 * zoom;
      g.beginPath(); g.moveTo(-6 * zoom, -2 * zoom); g.lineTo(-2 * zoom, -2 * zoom); g.stroke();
      g.beginPath(); g.moveTo(2 * zoom, -2 * zoom); g.lineTo(6 * zoom, -2 * zoom); g.stroke();
    } else {
      g.beginPath(); g.ellipse(-4.2 * zoom + lx, -2 * zoom + ly, 2.2 * zoom, 2.7 * zoom, 0, 0, 6.28); g.fill();
      g.beginPath(); g.ellipse(4.2 * zoom + lx, -2 * zoom + ly, 2.2 * zoom, 2.7 * zoom, 0, 0, 6.28); g.fill();
      g.fillStyle = '#fff';
      g.beginPath(); g.arc(-3.4 * zoom + lx, -2.8 * zoom + ly, 0.7 * zoom, 0, 6.28); g.fill();
      g.beginPath(); g.arc(5 * zoom + lx, -2.8 * zoom + ly, 0.7 * zoom, 0, 6.28); g.fill();
    }
    g.strokeStyle = gold ? '#6a4310' : '#0d4a48'; g.lineWidth = 1.5 * zoom;
    g.beginPath();
    if (sp.cheer > 0) g.arc(0, 3 * zoom, 4.4 * zoom, 0.15, 3.0);
    else g.arc(0, 3.5 * zoom, 3.2 * zoom, 0.2, 2.9);
    g.stroke();
    g.restore();
  }

  function bloom(g, s, camX, camY, W, H, zoom) {
    g.save(); g.globalCompositeOperation = 'lighter';
    s.sprites.forEach(function (sp) {
      var p = worldToScreen(sp.x, sp.y, camX, camY, W, H, zoom);
      var rad = 170 * zoom;
      var rg = g.createRadialGradient(p.x, p.y, 8, p.x, p.y, rad);
      rg.addColorStop(0, sp.id === 0 ? 'rgba(255,210,110,0.20)' : 'rgba(110,240,220,0.18)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(p.x, p.y, rad, 0, 6.28); g.fill();
    });
    g.restore();
  }

  function drawMoth(g, s, camX, camY, W, H, zoom, t) {
    if (s.moth <= 0 && !(s.flowers && s.flowers.every(function (f) { return f.lit; }))) {
      // constellation lines once flowers light
    }
    var litN = s.flowers.filter(function (f) { return f.lit; }).length;
    if (litN > 0) {
      g.save(); g.strokeStyle = 'rgba(255,236,170,' + (0.25 + litN * 0.08) + ')'; g.lineWidth = 1.6;
      g.beginPath();
      s.flowers.forEach(function (f, i) {
        if (!f.lit) return;
        var p = worldToScreen(f.x, f.y - 28, camX, camY, W, H, zoom);
        if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y);
        g.fillStyle = '#fff4c8'; g.beginPath(); g.arc(p.x, p.y, 3.2, 0, 6.28); g.fill();
      });
      g.stroke(); g.restore();
    }
    if (s.moth <= 0) return;
    var m = L.moth;
    var p = worldToScreen(m.x, m.y - s.ride * 30, camX, camY, W, H, zoom);
    var u = s.moth;
    var wing = 80 + u * 240;
    g.save(); g.translate(p.x, p.y); g.globalAlpha = Math.min(1, u * 1.3);
    var halo = g.createRadialGradient(0, 0, 12, 0, 0, wing * 1.5);
    halo.addColorStop(0, 'rgba(255,230,150,0.42)');
    halo.addColorStop(0.55, 'rgba(120,230,210,0.16)');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = halo; g.beginPath(); g.arc(0, 0, wing * 1.5, 0, 6.28); g.fill();
    var flap = Math.sin(t * 2.4) * 0.16 * u;
    function wingPath(side) {
      g.save(); g.scale(side, 1); g.rotate(flap);
      g.fillStyle = '#f6d98a';
      g.beginPath(); g.moveTo(10, 0);
      g.quadraticCurveTo(wing * 0.72, -wing * 0.62, wing, -8);
      g.quadraticCurveTo(wing * 0.66, wing * 0.42, 12, 22);
      g.closePath(); g.fill();
      g.strokeStyle = '#8a6230'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#7ee0d0';
      g.beginPath(); g.ellipse(wing * 0.42, -10, wing * 0.2, wing * 0.14, -0.35, 0, 6.28); g.fill();
      g.fillStyle = '#ffe9a8';
      g.beginPath(); g.ellipse(wing * 0.62, 8, wing * 0.1, wing * 0.08, 0.2, 0, 6.28); g.fill();
      g.restore();
    }
    wingPath(-1); wingPath(1);
    g.fillStyle = '#fff1c4';
    g.beginPath(); g.ellipse(0, 6, 18 + u * 12, 26 + u * 16, 0, 0, 6.28); g.fill();
    g.strokeStyle = '#6a4310'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#1a2030';
    g.beginPath(); g.arc(-7, 0, 2.6, 0, 6.28); g.arc(7, 0, 2.6, 0, 6.28); g.fill();
    if (s.ride > 0.2) {
      drawSprite(g, { id: 0, x: m.x - 16, y: m.y - 36 - s.ride * 8, stretch: 1, squash: 1, lookX: 0.4, lookY: 0, blink: 1, cheer: 1 }, camX, camY, W, H, zoom * 0.9, true);
    }
    g.restore();
    if (quality > 0) {
      g.fillStyle = 'rgba(255,236,170,0.7)';
      for (var i = 0; i < 16; i++) {
        var ang = t * 1.5 + i;
        g.beginPath(); g.arc(p.x + Math.cos(ang) * (40 + i * 8), p.y + Math.sin(ang * 1.3) * 24, 2, 0, 6.28); g.fill();
      }
    }
  }

  function foreground(g, W, H, t) {
    g.fillStyle = '#1e3a2c';
    g.beginPath(); g.moveTo(0, H); g.lineTo(0, H * 0.72);
    g.quadraticCurveTo(W * 0.08, H * 0.62, W * 0.16, H * 0.78);
    g.quadraticCurveTo(W * 0.1, H * 0.9, 0, H); g.fill();
    g.beginPath(); g.moveTo(W, H); g.lineTo(W, H * 0.7);
    g.quadraticCurveTo(W * 0.92, H * 0.6, W * 0.84, H * 0.8);
    g.quadraticCurveTo(W * 0.92, H * 0.92, W, H); g.fill();
    g.fillStyle = 'rgba(40,80,52,0.55)';
    for (var i = 0; i < 5; i++) {
      var x = 20 + i * 28 + Math.sin(t + i) * 4;
      g.beginPath(); g.ellipse(x, H - 8, 16, 28, -0.4, 0, 6.28); g.fill();
      g.beginPath(); g.ellipse(W - x, H - 6, 16, 26, 0.4, 0, 6.28); g.fill();
    }
  }

  function draw(g, s, W, H, t) {
    var zoom = Math.min(W / 820, H / 440);
    zoom = Math.max(0.68, Math.min(1.12, zoom)) * (s.zoom || 1);
    var camX = s.camX, camY = s.camY;
    var mood = moodOf(s.section);
    sky(g, W, H, t, mood);
    hill(g, W, H, camX, 0.12, '#6a5a98', H * 0.52, 26);
    hill(g, W, H, camX, 0.22, '#4e7a68', H * 0.62, 20);
    forest(g, W, H, camX, 0.32, '#3d6a58', '#2a4034', 1.05, t, H * 0.66);
    forest(g, W, H, camX, 0.52, '#2f5a42', '#243828', 1.25, t, H * 0.74);
    shafts(g, W, H, t, mood.shaft);

    L.waters.forEach(function (w) { drawWater(g, w, camX, camY, W, H, zoom, t, s.sprites); });
    s.plats.forEach(function (p) { if (!(p.gate && s.gateOpen)) drawPlatform(g, p, camX, camY, W, H, zoom); });

    L.pegs.forEach(function (peg) {
      var p = worldToScreen(peg.x, peg.y, camX, camY, W, H, zoom);
      g.fillStyle = 'rgba(255,220,140,0.28)'; g.beginPath(); g.arc(p.x, p.y, peg.r * zoom * 2.2, 0, 6.28); g.fill();
      g.fillStyle = '#e0b86a'; g.beginPath(); g.arc(p.x, p.y, peg.r * zoom, 0, 6.28); g.fill();
      g.strokeStyle = '#6a4310'; g.lineWidth = 2; g.stroke();
    });

    s.lanterns.forEach(function (n) {
      var p = worldToScreen(n.x, n.y - 28, camX, camY, W, H, zoom);
      g.fillStyle = n.lit ? '#ffe08a' : '#8aa0a8';
      roundRect(g, p.x - 7 * zoom, p.y - 10 * zoom, 14 * zoom, 18 * zoom, 4); g.fill();
      g.strokeStyle = '#5a4318'; g.lineWidth = 1.5; g.stroke();
      if (n.lit) {
        var halo = g.createRadialGradient(p.x, p.y, 2, p.x, p.y, 34 * zoom);
        halo.addColorStop(0, 'rgba(255,220,120,0.38)'); halo.addColorStop(1, 'rgba(255,220,120,0)');
        g.fillStyle = halo; g.beginPath(); g.arc(p.x, p.y, 34 * zoom, 0, 6.28); g.fill();
      }
    });

    var lv = L.levers[0];
    var lp = worldToScreen(lv.x, lv.y, camX, camY, W, H, zoom);
    g.strokeStyle = '#6a4310'; g.lineWidth = 3 * zoom;
    g.beginPath(); g.moveTo(lp.x + 10, lp.y + 30 * zoom);
    g.lineTo(lp.x + (s.lever ? 22 : 4) * zoom, lp.y + (s.lever ? 8 : 4) * zoom); g.stroke();

    s.flowers.forEach(function (f) {
      var p = worldToScreen(f.x, f.y, camX, camY, W, H, zoom);
      g.save(); g.translate(p.x, p.y);
      for (var i = 0; i < 6; i++) {
        g.rotate(1.047);
        g.fillStyle = f.lit ? '#ffe08a' : '#d5e0b0';
        g.beginPath(); g.ellipse(0, -11 * zoom, 5.5 * zoom, 11 * zoom, 0, 0, 6.28); g.fill();
      }
      g.fillStyle = f.lit ? '#fff6d0' : '#f0e2a0';
      g.beginPath(); g.arc(0, 0, 5.5 * zoom, 0, 6.28); g.fill();
      g.restore();
    });

    (s.rings || []).forEach(function (r) {
      if (r.got) return;
      var p = worldToScreen(r.x, r.y, camX, camY, W, H, zoom);
      g.strokeStyle = '#ffe08a'; g.lineWidth = 3 * zoom;
      g.beginPath(); g.arc(p.x, p.y, r.r * zoom, 0, 6.28); g.stroke();
      g.strokeStyle = 'rgba(255,240,190,0.35)'; g.lineWidth = 8 * zoom; g.stroke();
    });

    s.motes.forEach(function (m) {
      if (m.got) return;
      var p = worldToScreen(m.x, m.y + Math.sin(t * 2.4 + m.i) * 4, camX, camY, W, H, zoom);
      g.fillStyle = '#fff4b0'; g.beginPath(); g.arc(p.x, p.y, 4.4 * zoom, 0, 6.28); g.fill();
    });
    s.charms.forEach(function (c) {
      if (c.got) return;
      var p = worldToScreen(c.x, c.y, camX, camY, W, H, zoom);
      g.fillStyle = '#9ef0e0';
      g.beginPath(); g.moveTo(p.x, p.y - 9 * zoom); g.lineTo(p.x + 7 * zoom, p.y); g.lineTo(p.x, p.y + 9 * zoom); g.lineTo(p.x - 7 * zoom, p.y); g.closePath(); g.fill();
    });

    bloom(g, s, camX, camY, W, H, zoom);
    if (s.trail) {
      s.trail.forEach(function (tr, i) {
        var p = worldToScreen(tr.x, tr.y, camX, camY, W, H, zoom);
        g.fillStyle = tr.id === 0 ? 'rgba(255,210,110,' + (i / 28) + ')' : 'rgba(110,230,214,' + (i / 28) + ')';
        g.beginPath(); g.arc(p.x, p.y, 6, 0, 6.28); g.fill();
      });
    }
    drawThread(g, s, camX, camY, W, H, zoom);
    if (s.ride < 0.25) {
      drawSprite(g, s.sprites[1 - s.active], camX, camY, W, H, zoom, false);
      drawSprite(g, s.sprites[s.active], camX, camY, W, H, zoom, true);
    }
    drawMoth(g, s, camX, camY, W, H, zoom, t);

    if (quality > 0) {
      var n = quality > 1 ? flies.length : 16;
      for (var i = 0; i < n; i++) {
        var f = flies[i];
        var p = worldToScreen(f.x + Math.sin(t * f.s + f.p) * 16, f.y + Math.cos(t + f.p) * 8, camX, camY, W, H, zoom);
        if (p.x < -8 || p.x > W + 8) continue;
        g.fillStyle = 'rgba(255,236,160,' + (0.4 + 0.4 * Math.sin(t * 3 + f.p)) + ')';
        g.beginPath(); g.arc(p.x, p.y, 1.8, 0, 6.28); g.fill();
      }
    }
    foreground(g, W, H, t);
    if (s.perfect > 0) { g.fillStyle = 'rgba(255,244,200,' + (s.perfect * 0.16) + ')'; g.fillRect(0, 0, W, H); }
  }

  function drawTitle(g, W, H, t) {
    sky(g, W, H, t, MOOD.title);
    hill(g, W, H, t * 8, 0.2, '#4e7a68', H * 0.62, 18);
    forest(g, W, H, t * 10, 0.4, '#2f5a42', '#243828', 1.3, t, H * 0.72);
    shafts(g, W, H, t, MOOD.title.shaft);
    var cx = W * 0.5, cy = H * 0.58;
    var swing = Math.sin(t * 1.3) * 46;
    g.strokeStyle = '#fff1c2'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(cx - 70, cy - 10); g.quadraticCurveTo(cx, cy + 28, cx + 70 + swing * 0.2, cy + swing * 0.15); g.stroke();
    function mini(x, y, gold) {
      g.save(); g.translate(x, y);
      var halo = g.createRadialGradient(0, 0, 6, 0, 0, 42);
      halo.addColorStop(0, gold ? 'rgba(255,210,90,0.45)' : 'rgba(90,230,214,0.4)');
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = halo; g.beginPath(); g.arc(0, 0, 42, 0, 6.28); g.fill();
      g.fillStyle = gold ? '#ffd36a' : '#5ee0d0';
      g.beginPath(); g.ellipse(0, 0, 20, 21, 0, 0, 6.28); g.fill();
      g.strokeStyle = gold ? '#6a4310' : '#0d4a48'; g.lineWidth = 2.2; g.stroke();
      g.fillStyle = '#1a2030';
      g.beginPath(); g.ellipse(-5, -2, 2.3, 2.8, 0, 0, 6.28); g.ellipse(5, -2, 2.3, 2.8, 0, 0, 6.28); g.fill();
      g.strokeStyle = gold ? '#6a4310' : '#0d4a48'; g.lineWidth = 1.6;
      g.beginPath(); g.arc(0, 4, 4, 0.2, 2.9); g.stroke();
      g.restore();
    }
    mini(cx - 78, cy - 8, true);
    mini(cx + 78 + swing * 0.15, cy + swing * 0.2, false);
    foreground(g, W, H, t);
  }

  root.LL_RENDER = { draw: draw, drawTitle: drawTitle, setQuality: setQuality, getQuality: getQuality, seed: seed };
})(typeof window !== 'undefined' ? window : globalThis);
