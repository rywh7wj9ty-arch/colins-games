// LANTERNLINGS simulation: two sprites, elastic thread, pendulum swing, pulley, flowers.
(function (root) {
  'use strict';

  var L = root.LL_LEVEL;
  var R = 15;
  var GRAV = 2050;
  var RUN = 268;
  var ACCEL = 2100;
  var AIR = 980;
  var JUMP = 760;
  var COYOTE = 0.12;
  var BUFFER = 0.14;
  var THREAD_MAX = 340;
  var THREAD_MIN = 34;
  var PUMP = 640;
  var STEP = 1 / 120;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function hypot(x, y) { return Math.sqrt(x * x + y * y); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function makeSprite(x, y, id) {
    return {
      id: id, x: x, y: y, vx: 0, vy: 0,
      grounded: false, gripping: false, coyote: 0,
      face: 1, squash: 1, stretch: 1, blink: 0, cheer: 0,
      lookX: 0, lookY: 0, swing: false, onPeg: -1,
      landT: 0, glow: 1
    };
  }

  function copyPlat(p) {
    return { x: p.x, y: p.y, w: p.w, h: p.h, kind: p.kind, oneWay: !!p.oneWay, gate: !!p.gate };
  }

  function create() {
    var s = {
      t: 0, playT: 0, started: false, finished: false, finaleT: 0,
      active: 0,
      sprites: [makeSprite(L.spawn.x, L.spawn.y, 0), makeSprite(L.spawn2.x, L.spawn2.y, 1)],
      plats: L.platforms.map(copyPlat),
      motes: L.motes.map(function (m, i) { return { x: m.x, y: m.y, got: false, i: i, bob: i * 0.7 }; }),
      charms: L.charms.map(function (c) { return { x: c.x, y: c.y, got: false, id: c.id, name: c.name }; }),
      flowers: L.flowers.map(function (f) { return { x: f.x, y: f.y, r: f.r, id: f.id, lit: false, glow: 0 }; }),
      rings: (L.rings || []).map(function (r, i) { return { x: r.x, y: r.y, r: r.r, got: false, i: i }; }),
      lanterns: L.lanterns.map(function (n) { return { x: n.x, y: n.y, id: n.id, name: n.name, lit: n.id === 0 }; }),
      lever: false, gateOpen: false,
      checkpoint: 0,
      wrap: -1,
      swinging: false,
      slowmo: 0, perfect: 0,
      camX: 200, camY: 860,
      shake: 0,
      hint: '', hintT: 0, hintSeen: {},
      section: 'meadow',
      stats: { swings: 0, swaps: 0, motes: 0, charms: 0, deaths: 0, longest: 0, jumps: 0 },
      events: [],
      jumpBuf: 0, grabBuf: 0,
      deadT: 0,
      moth: 0, ride: 0, zoom: 1, trail: [],
      flingDist: 0, flingOn: false, flingX: 0, flingY: 0,
      particles: []
    };
    s.sprites[1].gripping = true;
    return s;
  }

  function emit(s, name, a) { s.events.push({ n: name, a: a }); }

  function solidPlats(s) {
    return s.plats.filter(function (p) { return !(p.gate && s.gateOpen); });
  }

  function circleRect(cx, cy, r, p) {
    var nx = clamp(cx, p.x, p.x + p.w);
    var ny = clamp(cy, p.y, p.y + p.h);
    var dx = cx - nx, dy = cy - ny;
    return dx * dx + dy * dy < r * r;
  }

  function resolve(sp, plats, prevY) {
    sp.grounded = false;
    for (var i = 0; i < plats.length; i++) {
      var p = plats[i];
      if (!circleRect(sp.x, sp.y, R, p)) continue;
      var nx = clamp(sp.x, p.x, p.x + p.w);
      var ny = clamp(sp.y, p.y, p.y + p.h);
      var dx = sp.x - nx, dy = sp.y - ny;
      var d = hypot(dx, dy) || 0.0001;
      var pen = R - d;
      if (p.oneWay) {
        var wasAbove = prevY + R <= p.y + 6;
        if (!(sp.vy >= -20 && wasAbove && sp.y < p.y + 10)) continue;
        sp.y = p.y - R;
        if (sp.vy > 0) sp.vy = 0;
        sp.grounded = true;
        continue;
      }
      // Prefer landing on top
      var fromTop = prevY + R <= p.y + 8 && sp.vy >= -40;
      if (fromTop && sp.y < p.y + p.h * 0.45) {
        sp.y = p.y - R;
        if (sp.vy > 0) {
          if (sp.vy > 280) { sp.squash = 0.72; sp.stretch = 1.22; sp.landT = 0.16; }
          sp.vy = 0;
        }
        sp.grounded = true;
      } else {
        sp.x += (dx / d) * pen;
        sp.y += (dy / d) * pen;
        if (Math.abs(dx) > Math.abs(dy)) sp.vx = 0;
        else {
          if (dy > 0 && sp.vy < 0) sp.vy = 0;
          if (dy < 0 && sp.vy > 0) { sp.vy = 0; sp.grounded = true; }
        }
      }
    }
  }

  function inWater(sp) {
    for (var i = 0; i < L.waters.length; i++) {
      var w = L.waters[i];
      if (sp.x > w.x && sp.x < w.x + w.w && sp.y > w.y && sp.y < w.y + w.h) return true;
    }
    return sp.y > L.killY;
  }

  function nearestSurface(sp, plats) {
    var best = null, bestD = 58;
    for (var i = 0; i < plats.length; i++) {
      var p = plats[i];
      var nx = clamp(sp.x, p.x, p.x + p.w);
      var ny = clamp(sp.y - R, p.y, p.y + 8); // prefer tops
      var topX = clamp(sp.x, p.x + 4, p.x + p.w - 4);
      var topY = p.y - R;
      var dTop = hypot(sp.x - topX, sp.y - topY);
      if (sp.y < p.y + 20 && dTop < bestD) { bestD = dTop; best = { x: topX, y: topY, plat: p }; }
      var d = hypot(sp.x - nx, sp.y - ny);
      if (d < bestD) { bestD = d; best = { x: nx, y: clamp(ny - R, p.y - R, p.y + p.h), plat: p }; }
    }
    // pegs
    for (var k = 0; k < L.pegs.length; k++) {
      var g = L.pegs[k];
      var dg = hypot(sp.x - g.x, sp.y - g.y);
      if (dg < 46 && dg < bestD) { bestD = dg; best = { x: g.x, y: g.y + 16, peg: k }; }
    }
    return best;
  }

  function snapGrip(sp, plats) {
    var hit = nearestSurface(sp, plats);
    if (hit) {
      sp.x = hit.x; sp.y = hit.y;
      sp.vx = 0; sp.vy = 0;
      sp.gripping = true;
      sp.grounded = true;
      sp.onPeg = hit.peg != null ? hit.peg : -1;
      return true;
    }
    sp.gripping = true;
    sp.grounded = true;
    sp.vx = 0; sp.vy = 0;
    return false;
  }

  function segDist(ax, ay, bx, by, px, py) {
    var abx = bx - ax, aby = by - ay;
    var t = ((px - ax) * abx + (py - ay) * aby) / (abx * abx + aby * aby || 1);
    t = clamp(t, 0, 1);
    return hypot(px - (ax + abx * t), py - (ay + aby * t));
  }

  function findWrap(s) {
    var a = s.sprites[0], b = s.sprites[1];
    var best = -1, bestD = 26;
    for (var i = 0; i < L.pegs.length; i++) {
      var p = L.pegs[i];
      var d = segDist(a.x, a.y, b.x, b.y, p.x, p.y);
      // also wrap if both are on opposite sides and thread is taut-ish
      var left = (a.x - p.x) * (b.x - p.x) < 0;
      if (d < bestD || (left && d < 70 && Math.abs(a.x - b.x) > 80)) {
        if (d < 70) { bestD = Math.min(bestD, d); best = i; }
      }
    }
    return best;
  }

  function threadLen(s) {
    var a = s.sprites[0], b = s.sprites[1];
    if (s.wrap >= 0) {
      var p = L.pegs[s.wrap];
      return hypot(a.x - p.x, a.y - p.y) + hypot(b.x - p.x, b.y - p.y);
    }
    return hypot(a.x - b.x, a.y - b.y);
  }

  function applyConstraint(s, dt) {
    var A = s.sprites[s.active], B = s.sprites[1 - s.active];
    s.wrap = findWrap(s);
    var ax, ay, lenUsed;
    if (s.wrap >= 0) {
      var peg = L.pegs[s.wrap];
      ax = peg.x; ay = peg.y;
      var other = hypot(B.x - peg.x, B.y - peg.y);
      lenUsed = Math.max(48, THREAD_MAX - other);
    } else {
      ax = B.x; ay = B.y;
      lenUsed = THREAD_MAX;
    }
    var dx = A.x - ax, dy = A.y - ay;
    var dist = hypot(dx, dy) || 0.0001;
    var taut = dist >= lenUsed - 1.5;
    A.swing = taut && !A.grounded;
    s.swinging = A.swing;
    if (dist > lenUsed) {
      var nx = dx / dist, ny = dy / dist;
      A.x = ax + nx * lenUsed;
      A.y = ay + ny * lenUsed;
      var vr = A.vx * nx + A.vy * ny;
      // Keep tangential swing; only kill outward radial speed.
      if (vr > 0) { A.vx -= vr * nx; A.vy -= vr * ny; }
    }
    // Grounded walking should not be yanked backward by a taut thread.
    if (A.grounded && dist > lenUsed - 2 && A.vx * (A.x - B.x) < 0) {
      A.vx *= 0.2;
    }
    // pulley: if wrapped and partner is the lower one, lift them as active walks away
    if (s.wrap >= 0) {
      var pg = L.pegs[s.wrap];
      var dA = hypot(A.x - pg.x, A.y - pg.y);
      var remain = THREAD_MAX - dA;
      if (B.y > pg.y + 10 && remain > 20) {
        var targetY = pg.y + Math.max(28, remain);
        if (B.y > targetY) {
          B.y = lerp(B.y, targetY, 0.42);
          B.vy = Math.min(B.vy, -40);
          B.x = lerp(B.x, pg.x, 0.1);
          B.gripping = false;
        }
      }
    }
    return taut;
  }

  function pump(A, B, input, dt, wrapPeg) {
    var ax = wrapPeg ? wrapPeg.x : B.x;
    var ay = wrapPeg ? wrapPeg.y : B.y;
    var dx = A.x - ax, dy = A.y - ay;
    var dist = hypot(dx, dy) || 1;
    var tx = -dy / dist, ty = dx / dist;
    var tang = A.vx * tx + A.vy * ty;
    var wish = input.x;
    if (wish) {
      // pump in swing direction
      var dir = wish * tx; // if moving right and tangent points right
      if (tang * wish >= -20) {
        A.vx += tx * PUMP * wish * dt * (tx * wish > 0 ? 1 : 0.35);
        A.vy += ty * PUMP * wish * dt * 0.85;
      } else {
        A.vx += wish * 180 * dt;
      }
    }
  }

  function collect(s) {
    var i, p, a = s.sprites[0], b = s.sprites[1];
    for (i = 0; i < s.motes.length; i++) {
      p = s.motes[i];
      if (p.got) continue;
      if (hypot(a.x - p.x, a.y - p.y) < 42 || hypot(b.x - p.x, b.y - p.y) < 42) {
        p.got = true; s.stats.motes++; emit(s, 'mote');
        s.sprites[s.active].cheer = 0.6;
      }
    }
    for (i = 0; i < s.charms.length; i++) {
      p = s.charms[i];
      if (p.got) continue;
      if (hypot(a.x - p.x, a.y - p.y) < 30 || hypot(b.x - p.x, b.y - p.y) < 30) {
        p.got = true; s.stats.charms++; emit(s, 'charm');
        s.sprites[0].cheer = 1; s.sprites[1].cheer = 1;
      }
    }
    for (i = 0; i < s.flowers.length; i++) {
      p = s.flowers[i];
      if (p.lit) { p.glow = Math.min(1, p.glow + 0.02); continue; }
      var d = segDist(a.x, a.y, b.x, b.y, p.x, p.y);
      if (d < p.r + 22 || hypot(a.x - p.x, a.y - p.y) < p.r + 16 || hypot(b.x - p.x, b.y - p.y) < p.r + 16) {
        p.lit = true; p.glow = 0.2; emit(s, 'flower');
      }
    }
    for (i = 0; i < s.lanterns.length; i++) {
      p = s.lanterns[i];
      if (hypot(a.x - p.x, a.y + 10 - p.y) < 46 || hypot(b.x - p.x, b.y + 10 - p.y) < 46) {
        if (!p.lit) { p.lit = true; emit(s, 'lantern'); }
        if (p.id >= s.checkpoint) s.checkpoint = p.id;
      }
    }
    for (i = 0; i < s.rings.length; i++) {
      p = s.rings[i];
      if (p.got) continue;
      if (hypot(a.x - p.x, a.y - p.y) < p.r || hypot(b.x - p.x, b.y - p.y) < p.r) {
        p.got = true; emit(s, 'ring');
        s.sprites[0].cheer = 0.8; s.sprites[1].cheer = 0.8;
      }
    }
    // lever
    var lv = L.levers[0];
    if (!s.lever) {
      if ((Math.abs(a.x - (lv.x + 14)) < 42 && Math.abs(a.y - (lv.y + 18)) < 50) ||
          (Math.abs(b.x - (lv.x + 14)) < 42 && Math.abs(b.y - (lv.y + 18)) < 50)) {
        s.lever = true; s.gateOpen = true; emit(s, 'lever');
      }
    }
  }

  function respawn(s) {
    var n = s.lanterns[s.checkpoint] || s.lanterns[0];
    var y = n.y - 18;
    s.sprites[0].x = n.x - 16; s.sprites[0].y = y;
    s.sprites[1].x = n.x + 16; s.sprites[1].y = y;
    s.sprites.forEach(function (sp) {
      sp.vx = 0; sp.vy = 0; sp.swing = false; sp.gripping = false; sp.onPeg = -1;
    });
    s.sprites[1 - s.active].gripping = true;
    s.swinging = false; s.wrap = -1; s.deadT = 0;
    s.stats.deaths++;
    emit(s, 'die');
  }

  function sectionOf(s) {
    var x = s.sprites[s.active].x, y = s.sprites[s.active].y;
    var secs = L.sections;
    if (x >= L.tree.x0 && x <= L.tree.x1 + 40 && y < L.tree.base - 20) return 'tree';
    for (var i = secs.length - 1; i >= 0; i--) {
      if (x >= secs[i].x0) return secs[i].id;
    }
    return 'meadow';
  }

  function hintTick(s) {
    for (var i = 0; i < L.hints.length; i++) {
      var h = L.hints[i];
      if (s.hintSeen[i]) continue;
      var p = s.sprites[s.active];
      if (Math.abs(p.x - h.x) < 70 && Math.abs(p.y - h.y) < 120) {
        s.hintSeen[i] = 1; s.hint = h.t; s.hintT = 3.4;
      }
    }
    if (s.hintT > 0) s.hintT -= STEP;
  }

  function stepOnce(s, input) {
    var dt = STEP;
    if (s.slowmo > 0) { s.slowmo -= dt; dt *= 0.28; }
    s.t += STEP;
    if (s.started && !s.finished) s.playT += STEP;
    s.events = [];
    if (s.deadT > 0) { s.deadT -= STEP; if (s.deadT <= 0) respawn(s); return; }

    var plats = solidPlats(s);
    var A = s.sprites[s.active], B = s.sprites[1 - s.active];

    if (input.swapPressed) {
      snapGrip(A, plats);
      s.active = 1 - s.active;
      A = s.sprites[s.active]; B = s.sprites[1 - s.active];
      A.gripping = false; A.onPeg = -1;
      s.stats.swaps++;
      emit(s, 'swap');
      A.squash = 1.18; A.stretch = 0.86;
    }

    if (input.jumpPressed) s.jumpBuf = BUFFER;
    else s.jumpBuf = Math.max(0, s.jumpBuf - STEP);
    if (input.grabPressed) s.grabBuf = 0.12;
    else s.grabBuf = Math.max(0, s.grabBuf - STEP);

    // partner grip / idle physics
    if (!B.gripping) {
      B.vy += GRAV * STEP;
      B.x += B.vx * STEP; B.y += B.vy * STEP;
      resolve(B, plats, B.y - B.vy * STEP);
      if (B.grounded) snapGrip(B, plats);
    } else {
      B.vx *= 0.8; B.vy = 0;
    }

    // grounded follow so the pair never softlocks on a long walk
    if (B.gripping && (A.grounded || Math.abs(A.y - B.y) < 28) && s.wrap < 0 && !A.swing) {
      var gap = hypot(A.x - B.x, A.y - B.y);
      if (gap > 78) {
        var dir = A.x >= B.x ? 1 : -1;
        var step = Math.min(480, 180 + gap * 1.6) * STEP;
        var nx = B.x + dir * step;
        var probe = { x: nx, y: B.y + 2, vx: 0, vy: 0, grounded: false };
        resolve(probe, plats, B.y);
        var overWater = false;
        for (var wi = 0; wi < L.waters.length; wi++) {
          var ww = L.waters[wi];
          if (nx > ww.x && nx < ww.x + ww.w) overWater = true;
        }
        if (!overWater && (probe.grounded || Math.abs(probe.y - B.y) < 10 || Math.abs(A.y - B.y) < 36)) {
          B.x = nx;
          if (probe.grounded) B.y = probe.y;
          B.gripping = true;
          B.grounded = true;
        } else if (gap > 110 && Math.abs(A.y - B.y) < 80) {
          // Hop a short gap so the partner is never stranded behind.
          var landX = B.x + dir * 96;
          var land = { x: landX, y: B.y - 8, vx: 0, vy: 40, grounded: false };
          resolve(land, plats, B.y - 20);
          if (land.grounded || land.y < B.y + 6) {
            B.x = landX;
            B.y = land.grounded ? land.y : B.y;
            B.grounded = true;
            B.gripping = true;
          }
        }
      }
    }

    // active movement
    A.gripping = false;
    var prevY = A.y;
    if (A.grounded) A.coyote = COYOTE;
    else A.coyote = Math.max(0, A.coyote - STEP);

    var acc = A.grounded ? ACCEL : AIR;
    if (input.x) {
      A.vx += input.x * acc * STEP;
      A.face = input.x > 0 ? 1 : -1;
    } else if (A.grounded) {
      A.vx *= Math.pow(0.0008, STEP);
    } else {
      A.vx *= Math.pow(0.18, STEP);
    }
    A.vx = clamp(A.vx, -RUN * 1.35, RUN * 1.35);

    // jump / release
    if (s.jumpBuf > 0) {
      if (A.swing || (!A.grounded && threadLen(s) > THREAD_MAX - 8 && !A.grounded)) {
        // release fling
        var spd = hypot(A.vx, A.vy);
        A.swing = false;
        s.swinging = false;
        s.jumpBuf = 0;
        A.vy -= 90;
        A.vx *= 1.08;
        s.stats.swings++;
        s.flingOn = true; s.flingX = A.x; s.flingY = A.y; s.flingDist = 0;
        var peak = Math.abs(A.vy) < 140 && spd > 220;
        if (peak) { s.slowmo = 0.28; s.perfect = 0.55; emit(s, 'perfect'); }
        else emit(s, 'release');
        A.stretch = 1.32; A.squash = 0.76;
        s.trail = [];
      } else if (A.coyote > 0 || A.grounded) {
        A.vy = -JUMP;
        A.grounded = false;
        A.coyote = 0;
        s.jumpBuf = 0;
        s.stats.jumps++;
        emit(s, 'jump');
        A.stretch = 1.26; A.squash = 0.78;
      }
    }
    if (!input.jump && A.vy < -180) A.vy += 1400 * STEP; // variable jump

    // grab peg
    if (s.grabBuf > 0) {
      s.grabBuf = 0;
      var best = -1, bd = 52;
      for (var i = 0; i < L.pegs.length; i++) {
        var d = hypot(A.x - L.pegs[i].x, A.y - L.pegs[i].y);
        if (d < bd) { bd = d; best = i; }
      }
      if (best >= 0) {
        A.onPeg = best;
        emit(s, 'grip');
      }
      // lever grab
      var lv = L.levers[0];
      if (Math.abs(A.x - lv.x) < 36 && Math.abs(A.y - lv.y) < 40) {
        s.lever = true; s.gateOpen = true; emit(s, 'lever');
      }
    }

    A.vy += GRAV * STEP;

    // wind
    for (var w = 0; w < L.winds.length; w++) {
      var z = L.winds[w];
      if (A.x > z.x && A.x < z.x + z.w && A.y > z.y && A.y < z.y + z.h) {
        A.vx += z.fx * STEP;
        A.vy += z.fy * STEP;
      }
    }

    A.x += A.vx * STEP;
    A.y += A.vy * STEP;
    resolve(A, plats, prevY);

    var taut = applyConstraint(s, STEP);
    if (A.swing) {
      var peg = s.wrap >= 0 ? L.pegs[s.wrap] : null;
      pump(A, B, input, STEP, peg);
      if (!s._wasSwing) { emit(s, 'swing'); s.stats.swings++; }
    }
    s._wasSwing = A.swing;

    if (A.grounded && A.landT <= 0 && Math.abs(A.vy) < 1 && s._wasAir) emit(s, 'land');
    s._wasAir = !A.grounded;

    // keep partner from drifting through world
    resolve(B, plats, B.y);

    // Catch-up: if the partner is stranded behind a gap or below a climb, reel them in.
    if ((A.grounded || A.y < B.y - 40) && !A.swing) {
      var lag = hypot(A.x - B.x, A.y - B.y);
      if (lag > 170) {
        var tx = A.x - (A.face || 1) * 56;
        var best = null, bestD = 1e9;
        for (var pi = 0; pi < plats.length; pi++) {
          var pp = plats[pi];
          if (tx >= pp.x + 6 && tx <= pp.x + pp.w - 6) {
            var d = Math.abs((pp.y - R) - A.y);
            if (d < bestD && d < 120) { bestD = d; best = pp; }
          }
        }
        if (best) {
          B.x = tx; B.y = best.y - R; B.vx = 0; B.vy = 0;
          B.gripping = true; B.grounded = true;
        }
      }
    }

    // thread min
    var dx = A.x - B.x, dy = A.y - B.y, dist = hypot(dx, dy);
    if (dist < THREAD_MIN && dist > 0.01) {
      var push = (THREAD_MIN - dist) * 0.5;
      A.x += dx / dist * push; B.x -= dx / dist * push;
    }

    collect(s);

    if (s.flingOn) {
      s.flingDist = hypot(A.x - s.flingX, A.y - s.flingY);
      if (A.grounded) {
        if (s.flingDist > s.stats.longest) s.stats.longest = s.flingDist;
        if (s.flingDist > 220) { s.sprites[0].cheer = 1.1; s.sprites[1].cheer = 1.1; emit(s, 'cheer'); }
        s.flingOn = false;
      }
    }

    if (inWater(A) || inWater(B) || A.y > L.killY || B.y > L.killY) {
      s.deadT = 0.18;
      emit(s, 'splash');
    }

    // visuals
    s.sprites.forEach(function (sp, idx) {
      var o = s.sprites[1 - idx];
      sp.lookX = clamp((o.x - sp.x) / 80, -1, 1);
      sp.lookY = clamp((o.y - sp.y) / 80, -1, 1);
      sp.blink -= STEP;
      if (sp.blink < -0.12) sp.blink = 2.2 + Math.random() * 2.4;
      if (sp.cheer > 0) sp.cheer -= STEP;
      if (sp.landT > 0) sp.landT -= STEP;
      sp.squash = lerp(sp.squash, 1, 0.18);
      sp.stretch = lerp(sp.stretch, 1, 0.18);
    });

    hintTick(s);
    s.section = sectionOf(s);
    if (s.perfect > 0) s.perfect -= STEP;
    if (s.shake > 0) s.shake -= STEP;

    if (s.flingOn || A.swing) {
      s.trail.push({ x: A.x, y: A.y, id: A.id });
      if (s.trail.length > 14) s.trail.shift();
    } else if (s.trail.length) s.trail.shift();

    // finale
    var lit = s.flowers.every(function (f) { return f.lit; });
    if (lit && A.x > L.moth.x - 280) {
      s.moth = Math.min(1, s.moth + STEP * 0.22);
      s.finaleT += STEP;
      if (s.moth > 0.12 && !s._mothSfx) { s._mothSfx = 1; emit(s, 'moth'); }
      if (s.moth >= 1) s.ride = Math.min(1, s.ride + STEP * 0.18);
      if (s.finaleT > 11) s.finished = true;
    }

    // camera, with a pull-out over the falls and the moth
    var wantZoom = 1;
    if (s.section === 'falls') wantZoom = 0.78;
    if (s.moth > 0) wantZoom = 0.62;
    s.zoom = lerp(s.zoom || 1, wantZoom, 0.04);
    var tx = A.x + A.vx * 0.18;
    var ty = A.y - 40;
    if (s.moth > 0.2) { tx = L.moth.x - 40; ty = L.moth.y + 40; }
    s.camX = lerp(s.camX, tx, 0.08);
    s.camY = lerp(s.camY, ty, 0.08);
  }

  function step(s, input, n) {
    n = n || 1;
    var last = null;
    for (var i = 0; i < n; i++) {
      stepOnce(s, input);
      last = s.events.slice();
      input.jumpPressed = false;
      input.swapPressed = false;
      input.grabPressed = false;
    }
    s.events = last || [];
    return s;
  }

  function stars(s) {
    var n = 1;
    if (s.stats.motes >= 18 || s.playT < 720) n = 2;
    if (s.stats.motes >= 26 && s.stats.charms >= 2) n = 3;
    if (s.stats.motes >= 30 && s.stats.charms >= 3) n = 3;
    return n;
  }

  root.LL_SIM = {
    create: create,
    step: step,
    STEP: STEP,
    R: R,
    THREAD_MAX: THREAD_MAX,
    stars: stars,
    hypot: hypot
  };
})(typeof window !== 'undefined' ? window : globalThis);
