// Painterly 2.5D canvas renderer. Characters stay crisp; fog stays light.
(function (root) {
  'use strict';
  var L = root.LL_LEVEL;
  var quality = 2;
  var fireflies = [];
  var leaves = [];
  var t0 = 0;

  function setQuality(q) { quality = q | 0; }
  function getQuality() { return quality; }

  function seed() {
    fireflies = [];
    leaves = [];
    for (var i = 0; i < 48; i++) {
      fireflies.push({ x: Math.random() * L.w, y: 200 + Math.random() * 900, p: Math.random() * 6.28, s: 0.4 + Math.random() * 0.8 });
    }
    for (var j = 0; j < 28; j++) {
      leaves.push({ x: Math.random() * L.w, y: 180 + Math.random() * 700, p: Math.random() * 6.28, k: Math.random() });
    }
  }
  seed();

  function sky(g, W, H, camX) {
    var grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#3a4f8c');
    grd.addColorStop(0.28, '#6a7eb8');
    grd.addColorStop(0.55, '#f0c98a');
    grd.addColorStop(0.78, '#f6e2b0');
    grd.addColorStop(1, '#c8e0c4');
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    // sun glow, gold not red
    var sx = W * 0.72 - (camX * 0.02) % 40;
    var rg = g.createRadialGradient(sx, H * 0.38, 10, sx, H * 0.38, H * 0.55);
    rg.addColorStop(0, 'rgba(255,236,170,0.55)');
    rg.addColorStop(0.4, 'rgba(255,214,140,0.16)');
    rg.addColorStop(1, 'rgba(255,214,140,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, W, H);
  }

  function hills(g, W, H, camX, camY, par, col, yb, amp) {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(0, H);
    for (var x = 0; x <= W; x += 8) {
      var wx = x + camX * par;
      var y = yb - camY * par * 0.15 + Math.sin(wx * 0.004) * amp + Math.sin(wx * 0.011) * amp * 0.35;
      g.lineTo(x, y);
    }
    g.lineTo(W, H); g.closePath(); g.fill();
  }

  function treeBlob(g, x, y, s, col, sway) {
    g.save();
    g.translate(x, y);
    g.rotate(sway);
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(0, 0, 28 * s, 46 * s, 0, 0, 6.283);
    g.fill();
    g.beginPath();
    g.ellipse(-16 * s, 10 * s, 20 * s, 28 * s, -0.4, 0, 6.283);
    g.ellipse(18 * s, 8 * s, 18 * s, 26 * s, 0.3, 0, 6.283);
    g.fill();
    g.restore();
  }

  function forestLayer(g, W, H, camX, camY, par, col, scale, t) {
    var spacing = 90 / scale;
    var start = Math.floor((camX * par - 80) / spacing) * spacing;
    for (var wx = start; wx < camX * par + W / scale + 120; wx += spacing) {
      var x = (wx - camX * par);
      var y = H * 0.62 - camY * par * 0.2 + Math.sin(wx * 0.02) * 18;
      var sway = Math.sin(t * 0.7 + wx * 0.01) * 0.04;
      treeBlob(g, x, y, scale * (0.8 + (Math.sin(wx) * 0.5 + 0.5) * 0.5), col, sway);
    }
  }

  function shafts(g, W, H, t) {
    if (quality < 1) return;
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (var i = 0; i < (quality > 1 ? 5 : 3); i++) {
      var x = ((i * 180 + t * 8) % (W + 160)) - 80;
      g.fillStyle = 'rgba(255,236,180,' + (0.045 + i * 0.008) + ')';
      g.beginPath();
      g.moveTo(x, 0); g.lineTo(x + 50, 0); g.lineTo(x + 140, H); g.lineTo(x + 40, H);
      g.closePath(); g.fill();
    }
    g.restore();
  }

  function worldToScreen(x, y, camX, camY, W, H, zoom) {
    return { x: (x - camX) * zoom + W * 0.5, y: (y - camY) * zoom + H * 0.52 };
  }

  function drawPlatform(g, p, camX, camY, W, H, zoom, t) {
    var a = worldToScreen(p.x, p.y, camX, camY, W, H, zoom);
    var w = p.w * zoom;
    var tall = p.h > 60;
    var h = (tall ? Math.min(p.h, 92) : p.h) * zoom;
    if (a.x + w < -40 || a.x > W + 40 || a.y > H + 40 || a.y + h < -40) return;
    var top = p.kind === 'bark' ? '#c49258' : p.kind === 'wet' ? '#6cbc9a' : p.kind === 'canopy' ? '#86c878' : '#78b85e';
    var body = p.kind === 'bark' ? '#6a4528' : p.kind === 'meadow' ? '#4a7a3c' : '#3f6840';
    if (p.gate) { top = '#e0c078'; body = '#a07838'; }
    var dirt = g.createLinearGradient(0, a.y, 0, a.y + h);
    dirt.addColorStop(0, body);
    dirt.addColorStop(1, p.kind === 'bark' ? '#3e2818' : '#2c4a30');
    g.fillStyle = dirt;
    roundRect(g, a.x, a.y, w, Math.max(h, 10), tall ? 10 : 8);
    g.fill();
    g.fillStyle = top;
    roundRect(g, a.x, a.y - 2 * zoom, w, Math.min(18 * zoom, h), 9);
    g.fill();
    g.fillStyle = 'rgba(214,240,150,0.7)';
    g.fillRect(a.x + 6, a.y - 1 * zoom, Math.max(0, w - 12), 3.2 * zoom);
    if (tall && quality > 0) {
      g.fillStyle = 'rgba(30,50,28,0.28)';
      for (var r = 18; r < p.w - 10; r += 38) {
        g.beginPath();
        g.moveTo(a.x + r * zoom, a.y + 16 * zoom);
        g.quadraticCurveTo(a.x + (r + 8) * zoom, a.y + 48 * zoom, a.x + (r - 4) * zoom, a.y + h - 4);
        g.lineWidth = 2;
        g.strokeStyle = 'rgba(40,28,16,0.28)';
        g.stroke();
      }
    }
    if (quality > 0 && p.w > 80) {
      g.fillStyle = 'rgba(40,80,40,0.25)';
      for (var i = 0; i < p.w; i += 46) {
        var gx = a.x + i * zoom + Math.sin(t + i) * 2;
        g.beginPath(); g.ellipse(gx, a.y + 2, 10 * zoom, 4 * zoom, 0, 0, 6.28); g.fill();
      }
    }
  }

  function roundRect(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function drawWater(g, wtr, camX, camY, W, H, zoom, t, sprites) {
    var a = worldToScreen(wtr.x, wtr.y, camX, camY, W, H, zoom);
    var w = wtr.w * zoom, h = wtr.h * zoom;
    if (a.x + w < 0 || a.x > W) return;
    var grd = g.createLinearGradient(0, a.y, 0, a.y + h);
    grd.addColorStop(0, 'rgba(90,190,200,0.85)');
    grd.addColorStop(1, 'rgba(40,110,140,0.9)');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(a.x, a.y + 6);
    for (var x = 0; x <= w; x += 8) {
      g.lineTo(a.x + x, a.y + Math.sin(t * 2.2 + (wtr.x + x) * 0.04) * 3.2);
    }
    g.lineTo(a.x + w, a.y + h); g.lineTo(a.x, a.y + h); g.closePath(); g.fill();
    // reflections
    if (quality > 0) {
      g.save();
      g.globalAlpha = 0.28;
      sprites.forEach(function (sp) {
        if (sp.x < wtr.x - 20 || sp.x > wtr.x + wtr.w + 20) return;
        var p = worldToScreen(sp.x, wtr.y + (wtr.y - sp.y) * 0.35, camX, camY, W, H, zoom);
        g.fillStyle = sp.id === 0 ? '#ffd36a' : '#5ee0d0';
        g.beginPath(); g.ellipse(p.x, a.y + 10, 12 * zoom, 5 * zoom, 0, 0, 6.28); g.fill();
      });
      g.restore();
    }
    g.strokeStyle = 'rgba(230,255,250,0.45)';
    g.lineWidth = 1.5;
    g.beginPath();
    for (var x2 = 0; x2 <= w; x2 += 10) {
      var yy = a.y + 4 + Math.sin(t * 2.4 + x2 * 0.05) * 2;
      if (x2 === 0) g.moveTo(a.x + x2, yy); else g.lineTo(a.x + x2, yy);
    }
    g.stroke();
  }

  function drawThread(g, s, camX, camY, W, H, zoom) {
    var a = s.sprites[0], b = s.sprites[1];
    var pa = worldToScreen(a.x, a.y, camX, camY, W, H, zoom);
    var pb = worldToScreen(b.x, b.y, camX, camY, W, H, zoom);
    g.save();
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(255, 230, 160, 0.35)';
    g.lineWidth = 7 * zoom;
    g.beginPath();
    if (s.wrap >= 0) {
      var peg = L.pegs[s.wrap];
      var pp = worldToScreen(peg.x, peg.y, camX, camY, W, H, zoom);
      g.moveTo(pa.x, pa.y); g.quadraticCurveTo(pp.x, pp.y + 8, pb.x, pb.y);
    } else {
      var mx = (pa.x + pb.x) / 2, my = (pa.y + pb.y) / 2 + 10 * zoom;
      g.moveTo(pa.x, pa.y); g.quadraticCurveTo(mx, my, pb.x, pb.y);
    }
    g.stroke();
    g.strokeStyle = '#ffe9a8';
    g.lineWidth = 2.4 * zoom;
    g.stroke();
    g.restore();
  }

  function drawSprite(g, sp, camX, camY, W, H, zoom, active) {
    var p = worldToScreen(sp.x, sp.y, camX, camY, W, H, zoom);
    var gold = sp.id === 0;
    var body = gold ? '#ffd36a' : '#5ee0d0';
    var body2 = gold ? '#f0b43a' : '#2fb8ae';
    var ink = gold ? '#6a4310' : '#0d4a48';
    var r = 20 * zoom * (active ? 1.05 : 0.97);
    g.save();
    g.translate(p.x, p.y);
    g.scale(sp.stretch, sp.squash);
    // halo — kept soft so the body never becomes a white blob
    var halo = g.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 2.4);
    halo.addColorStop(0, gold ? 'rgba(255,210,90,0.28)' : 'rgba(90,230,214,0.26)');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = halo;
    g.beginPath(); g.arc(0, 0, r * 2.4, 0, 6.28); g.fill();
    // feet
    g.fillStyle = body2;
    g.beginPath(); g.ellipse(-6 * zoom, 13 * zoom, 5 * zoom, 3.2 * zoom, 0, 0, 6.28); g.fill();
    g.beginPath(); g.ellipse(6 * zoom, 13 * zoom, 5 * zoom, 3.2 * zoom, 0, 0, 6.28); g.fill();
    // body
    var grd = g.createRadialGradient(-4 * zoom, -5 * zoom, 2, 0, 0, r);
    grd.addColorStop(0, gold ? '#fff1b8' : '#d8fffa');
    grd.addColorStop(0.55, body);
    grd.addColorStop(1, body2);
    g.fillStyle = grd;
    g.beginPath(); g.ellipse(0, 0, r, r * 1.05, 0, 0, 6.28); g.fill();
    g.lineWidth = 2.2 * zoom;
    g.strokeStyle = ink;
    g.stroke();
    // lantern cap
    g.fillStyle = gold ? '#e8a020' : '#1f8f88';
    roundRect(g, -6 * zoom, -r - 5 * zoom, 12 * zoom, 6 * zoom, 2);
    g.fill();
    g.stroke();
    // face
    var blink = sp.blink < 0;
    var lx = sp.lookX * 2.2 * zoom, ly = sp.lookY * 1.6 * zoom;
    g.fillStyle = '#1a2030';
    if (blink) {
      g.strokeStyle = '#1a2030'; g.lineWidth = 1.6 * zoom;
      g.beginPath(); g.moveTo(-6 * zoom, -2 * zoom); g.lineTo(-2 * zoom, -2 * zoom); g.stroke();
      g.beginPath(); g.moveTo(2 * zoom, -2 * zoom); g.lineTo(6 * zoom, -2 * zoom); g.stroke();
    } else {
      g.beginPath(); g.ellipse(-4.2 * zoom + lx, -2 * zoom + ly, 2.1 * zoom, 2.6 * zoom, 0, 0, 6.28); g.fill();
      g.beginPath(); g.ellipse(4.2 * zoom + lx, -2 * zoom + ly, 2.1 * zoom, 2.6 * zoom, 0, 0, 6.28); g.fill();
      g.fillStyle = '#fff';
      g.beginPath(); g.arc(-3.5 * zoom + lx, -2.8 * zoom + ly, 0.7 * zoom, 0, 6.28); g.fill();
      g.beginPath(); g.arc(4.9 * zoom + lx, -2.8 * zoom + ly, 0.7 * zoom, 0, 6.28); g.fill();
    }
    g.strokeStyle = ink;
    g.lineWidth = 1.5 * zoom;
    g.beginPath();
    if (sp.cheer > 0) g.arc(0, 3.2 * zoom, 4.2 * zoom, 0.15, 3.0);
    else g.arc(0, 3.6 * zoom, 3.2 * zoom, 0.2, 2.9);
    g.stroke();
    if (active) {
      g.strokeStyle = 'rgba(255,255,255,0.7)';
      g.lineWidth = 1.4 * zoom;
      g.beginPath(); g.arc(0, 0, r + 4 * zoom, 0, 6.28); g.stroke();
    }
    g.restore();
  }

  function drawMoth(g, s, camX, camY, W, H, zoom, t) {
    if (s.moth <= 0) return;
    var m = L.moth;
    var p = worldToScreen(m.x, m.y, camX, camY, W, H, zoom);
    var u = s.moth;
    var wing = 70 + u * 210;
    g.save();
    g.translate(p.x, p.y);
    g.globalAlpha = Math.min(1, u * 1.4);
    // glow
    var halo = g.createRadialGradient(0, 0, 10, 0, 0, wing * 1.6);
    halo.addColorStop(0, 'rgba(255,230,150,0.45)');
    halo.addColorStop(0.5, 'rgba(120,230,210,0.18)');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = halo;
    g.beginPath(); g.arc(0, 0, wing * 1.6, 0, 6.28); g.fill();
    var flap = Math.sin(t * 3) * 0.12 * u;
    function wingPath(side) {
      g.save(); g.scale(side, 1); g.rotate(flap);
      g.fillStyle = '#f3d27a';
      g.beginPath();
      g.moveTo(8, 0);
      g.quadraticCurveTo(wing * 0.7, -wing * 0.55, wing, -10);
      g.quadraticCurveTo(wing * 0.7, wing * 0.35, 10, 16);
      g.closePath(); g.fill();
      g.fillStyle = '#7ee0d0';
      g.beginPath();
      g.ellipse(wing * 0.45, -8, wing * 0.22, wing * 0.16, -0.4, 0, 6.28);
      g.fill();
      g.restore();
    }
    wingPath(-1); wingPath(1);
    g.fillStyle = '#ffe9a8';
    g.beginPath(); g.ellipse(0, 4, 16 + u * 10, 22 + u * 14, 0, 0, 6.28); g.fill();
    g.strokeStyle = '#6a4310'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#1a2030';
    g.beginPath(); g.arc(-6, 0, 2.4, 0, 6.28); g.arc(6, 0, 2.4, 0, 6.28); g.fill();
    g.restore();
  }

  function inkOverlay(g, s, camX, camY, W, H, zoom) {
    // Dark-but-not-scary ink that blooms around the sprites. Never dim the whole frame.
    L.inks.forEach(function (ink) {
      var a = worldToScreen(ink.x, ink.y, camX, camY, W, H, zoom);
      var w = ink.w * zoom, h = ink.h * zoom;
      if (a.x + w < 0 || a.x > W || a.y + h < 0 || a.y > H) return;
      g.save();
      g.beginPath(); g.rect(a.x, a.y, w, h); g.clip();
      g.fillStyle = 'rgba(48, 72, 118, 0.12)';
      g.fillRect(a.x, a.y, w, h);
      g.globalCompositeOperation = 'destination-out';
      s.sprites.forEach(function (sp) {
        var p = worldToScreen(sp.x, sp.y, camX, camY, W, H, zoom);
        var rad = 150 * zoom;
        var rg = g.createRadialGradient(p.x, p.y, 10, p.x, p.y, rad);
        rg.addColorStop(0, 'rgba(0,0,0,0.85)');
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rg;
        g.beginPath(); g.arc(p.x, p.y, rad, 0, 6.28); g.fill();
      });
      g.restore();
    });
  }

  function draw(g, s, W, H, t, bright) {
    t0 = t;
    var zoom = Math.min(W / 780, H / 420);
    zoom = Math.max(0.72, Math.min(1.15, zoom));
    var camX = s.camX, camY = s.camY;
    if (s.shake > 0) { camX += (Math.random() - 0.5) * 6; camY += (Math.random() - 0.5) * 4; }

    sky(g, W, H, camX);
    hills(g, W, H, camX, camY, 0.12, '#7a8fbe', H * 0.58, 28);
    hills(g, W, H, camX, camY, 0.22, '#5d8a78', H * 0.66, 22);
    forestLayer(g, W, H, camX, camY, 0.28, 'rgba(70,110,120,0.55)', 1.1, t);
    forestLayer(g, W, H, camX, camY, 0.48, 'rgba(46,92,70,0.7)', 1.35, t);
    shafts(g, W, H, t);

    // world
    L.waters.forEach(function (w) { drawWater(g, w, camX, camY, W, H, zoom, t, s.sprites); });
    s.plats.forEach(function (p) {
      if (p.gate && s.gateOpen) return;
      drawPlatform(g, p, camX, camY, W, H, zoom, t);
    });

    // pegs
    L.pegs.forEach(function (peg) {
      var p = worldToScreen(peg.x, peg.y, camX, camY, W, H, zoom);
      g.fillStyle = '#d8b06a';
      g.beginPath(); g.arc(p.x, p.y, peg.r * zoom, 0, 6.28); g.fill();
      g.strokeStyle = '#6a4310'; g.lineWidth = 2; g.stroke();
      g.fillStyle = 'rgba(255,230,160,0.35)';
      g.beginPath(); g.arc(p.x, p.y, peg.r * zoom * 2.1, 0, 6.28); g.fill();
    });

    // lanterns
    s.lanterns.forEach(function (n) {
      var p = worldToScreen(n.x, n.y - 28, camX, camY, W, H, zoom);
      g.fillStyle = n.lit ? '#ffe08a' : '#8aa0a8';
      roundRect(g, p.x - 7 * zoom, p.y - 10 * zoom, 14 * zoom, 18 * zoom, 4);
      g.fill();
      g.strokeStyle = '#5a4318'; g.lineWidth = 1.6; g.stroke();
      if (n.lit) {
        var halo = g.createRadialGradient(p.x, p.y, 2, p.x, p.y, 36 * zoom);
        halo.addColorStop(0, 'rgba(255,220,120,0.35)');
        halo.addColorStop(1, 'rgba(255,220,120,0)');
        g.fillStyle = halo; g.beginPath(); g.arc(p.x, p.y, 36 * zoom, 0, 6.28); g.fill();
      }
      g.fillStyle = '#6a4a22';
      g.fillRect(p.x - 2, p.y + 8 * zoom, 4, 22 * zoom);
    });

    // lever
    var lv = L.levers[0];
    var lp = worldToScreen(lv.x, lv.y, camX, camY, W, H, zoom);
    g.strokeStyle = '#6a4310'; g.lineWidth = 3 * zoom;
    g.beginPath(); g.moveTo(lp.x + 10, lp.y + 30 * zoom);
    g.lineTo(lp.x + (s.lever ? 22 : 4) * zoom, lp.y + (s.lever ? 8 : 4) * zoom); g.stroke();
    g.fillStyle = '#f0c36a';
    g.beginPath(); g.arc(lp.x + (s.lever ? 22 : 4) * zoom, lp.y + (s.lever ? 8 : 4) * zoom, 5 * zoom, 0, 6.28); g.fill();

    // flowers
    s.flowers.forEach(function (f) {
      var p = worldToScreen(f.x, f.y, camX, camY, W, H, zoom);
      g.save();
      g.translate(p.x, p.y);
      for (var i = 0; i < 6; i++) {
        g.rotate(1.047);
        g.fillStyle = f.lit ? '#ffe08a' : '#c9d7a8';
        g.beginPath(); g.ellipse(0, -10 * zoom, 5 * zoom, 10 * zoom, 0, 0, 6.28); g.fill();
      }
      g.fillStyle = f.lit ? '#fff4c4' : '#f0e2a0';
      g.beginPath(); g.arc(0, 0, 5 * zoom, 0, 6.28); g.fill();
      if (f.lit) {
        g.fillStyle = 'rgba(255,230,140,0.28)';
        g.beginPath(); g.arc(0, 0, 22 * zoom, 0, 6.28); g.fill();
      }
      g.restore();
    });

    // motes / charms
    s.motes.forEach(function (m) {
      if (m.got) return;
      var bob = Math.sin(t * 2.4 + m.bob) * 4;
      var p = worldToScreen(m.x, m.y + bob, camX, camY, W, H, zoom);
      g.fillStyle = '#fff4b0';
      g.beginPath(); g.arc(p.x, p.y, 4.2 * zoom, 0, 6.28); g.fill();
      g.fillStyle = 'rgba(255,230,140,0.3)';
      g.beginPath(); g.arc(p.x, p.y, 10 * zoom, 0, 6.28); g.fill();
    });
    s.charms.forEach(function (c) {
      if (c.got) return;
      var p = worldToScreen(c.x, c.y + Math.sin(t * 2) * 3, camX, camY, W, H, zoom);
      g.fillStyle = '#9ef0e0';
      g.beginPath();
      g.moveTo(p.x, p.y - 9 * zoom); g.lineTo(p.x + 7 * zoom, p.y); g.lineTo(p.x, p.y + 9 * zoom); g.lineTo(p.x - 7 * zoom, p.y);
      g.closePath(); g.fill();
      g.strokeStyle = '#1a5a54'; g.lineWidth = 1.5; g.stroke();
    });

    inkOverlay(g, s, camX, camY, W, H, zoom);
    drawThread(g, s, camX, camY, W, H, zoom);
    drawSprite(g, s.sprites[1 - s.active], camX, camY, W, H, zoom, false);
    drawSprite(g, s.sprites[s.active], camX, camY, W, H, zoom, true);
    drawMoth(g, s, camX, camY, W, H, zoom, t);

    // fireflies
    if (quality > 0) {
      var n = quality > 1 ? fireflies.length : 18;
      for (var i = 0; i < n; i++) {
        var f = fireflies[i];
        var fx = f.x + Math.sin(t * f.s + f.p) * 18;
        var fy = f.y + Math.cos(t * 0.8 + f.p) * 10;
        var p = worldToScreen(fx, fy, camX, camY, W, H, zoom * 0.92);
        if (p.x < -10 || p.x > W + 10) continue;
        g.fillStyle = 'rgba(255,236,160,' + (0.35 + 0.35 * Math.sin(t * 3 + f.p)) + ')';
        g.beginPath(); g.arc(p.x, p.y, 1.8, 0, 6.28); g.fill();
      }
    }

    // foreground leaves
    forestLayer(g, W, H, camX, camY, 1.12, 'rgba(30,70,48,0.28)', 1.7, t);

    if (s.perfect > 0) {
      g.fillStyle = 'rgba(255,244,200,' + (s.perfect * 0.18) + ')';
      g.fillRect(0, 0, W, H);
    }
    if (bright && bright !== 1) {
      // brightness applied outside via CSS
    }
  }

  function drawTitle(g, W, H, t) {
    sky(g, W, H, t * 12);
    hills(g, W, H, t * 12, 400, 0.2, '#5d8a78', H * 0.7, 24);
    forestLayer(g, W, H, t * 10, 400, 0.4, 'rgba(46,92,70,0.65)', 1.4, t);
    shafts(g, W, H, t);
    // decorative sprites
    var fake = {
      sprites: [
        { id: 0, x: 0, y: 0, stretch: 1, squash: 1, lookX: 0.6, lookY: 0, blink: 1, cheer: 1 },
        { id: 1, x: 0, y: 0, stretch: 1, squash: 1, lookX: -0.6, lookY: 0, blink: 1.2, cheer: 0.5 }
      ]
    };
    // draw in screen space
    g.save();
    var cx = W * 0.5, cy = H * 0.62;
    // thread
    g.strokeStyle = '#ffe9a8'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(cx - 54, cy); g.quadraticCurveTo(cx, cy + 16, cx + 54, cy); g.stroke();
    function mini(x, gold, look) {
      g.save(); g.translate(x, cy + Math.sin(t * 2 + x) * 4);
      var halo = g.createRadialGradient(0, 0, 6, 0, 0, 36);
      halo.addColorStop(0, gold ? 'rgba(255,210,90,0.3)' : 'rgba(90,230,214,0.28)');
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = halo; g.beginPath(); g.arc(0, 0, 36, 0, 6.28); g.fill();
      g.fillStyle = gold ? '#ffd36a' : '#5ee0d0';
      g.beginPath(); g.ellipse(0, 0, 18, 19, 0, 0, 6.28); g.fill();
      g.strokeStyle = gold ? '#6a4310' : '#0d4a48'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#1a2030';
      g.beginPath(); g.ellipse(-4 + look, -2, 2.2, 2.6, 0, 0, 6.28); g.ellipse(4 + look, -2, 2.2, 2.6, 0, 0, 6.28); g.fill();
      g.restore();
    }
    mini(cx - 54, true, 2); mini(cx + 54, false, -2);
    g.restore();
  }

  root.LL_RENDER = { draw: draw, drawTitle: drawTitle, setQuality: setQuality, getQuality: getQuality, seed: seed };
})(typeof window !== 'undefined' ? window : globalThis);
