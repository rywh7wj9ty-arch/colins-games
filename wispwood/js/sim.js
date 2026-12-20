// WISPWOOD — deterministic platform simulation. Original movement model.
(function (root) {
  'use strict';
  var HW = 0.28, HH = 0.40;
  var K = {
    RUN: 8.4, ACC: 78, AIR: 46, BRAKE: 92, GRAV: 46, JUMP: 14.6, DJ: 12.8,
    MAXFALL: 16.5, COYOTE: 0.12, BUFFER: 0.14, CUT: 0.48,
    SLIDE: 2.6, WJX: 8.6, WJY: 13.4, DASH: 22.5, DASHT: 0.22, DASHCD: 0.18,
    GLIDE: 2.35, LAUNCH: 18.6, LAUNCHR: 2.75, ATK: 0.16
  };

  function tile(L, x, y) {
    if (x < 0 || x >= L.W || y < 0) return 1;
    if (y >= L.H) return 0;
    return L.grid[y * L.W + x];
  }
  function solidAt(L, x, y) {
    var t = tile(L, Math.floor(x), Math.floor(y));
    return t === 1;
  }
  function rectSolid(L, x0, y0, x1, y1) {
    var a = Math.floor(x0), b = Math.floor(x1 - 1e-6), c = Math.floor(y0), d = Math.floor(y1 - 1e-6);
    for (var ty = c; ty <= d; ty++) for (var tx = a; tx <= b; tx++) if (tile(L, tx, ty) === 1) return true;
    return false;
  }
  function oneway(L, x0, x1, oldB, newB) {
    var ty = Math.floor(newB);
    if (oldB > ty + 0.02) return -1;
    for (var tx = Math.floor(x0); tx <= Math.floor(x1 - 1e-6); tx++) if (tile(L, tx, ty) === 2) return ty;
    return -1;
  }
  function hazard(L, x0, y0, x1, y1) {
    var a = Math.floor(x0), b = Math.floor(x1 - 1e-6), c = Math.floor(y0), d = Math.floor(y1 - 1e-6);
    for (var ty = c; ty <= d; ty++) for (var tx = a; tx <= b; tx++) if (tile(L, tx, ty) === 3) return true;
    return false;
  }

  function create(L, opt) {
    opt = opt || {};
    var sp = null;
    L.ents.forEach(function (e) { if (e.t === 'spawn') sp = e; });
    var s = {
      t: 0, L: L, ents: [], shots: [], partsHint: [],
      ab: Object.assign({ dj: false, dash: false, flare: false, glide: false, wall: false }, opt.ab || {}),
      got: {}, secrets: {},
      cp: { x: sp.x, y: sp.y },
      deaths: 0, won: false, bloom: 0, cine: null, cineT: 0,
      escape: null, section: 1, camPull: 0,
      stats: opt.stats || { time: 0, jumps: 0, dashes: 0, launches: 0, light: 0, deaths: 0 },
      msg: '', msgT: 0
    };
    L.ents.forEach(function (d, i) {
      if (d.t === 'spawn' || d.t === 'sign' || d.t === 'secret') return;
      var o = { t: d.t, x: d.x, y: d.y, i: i, hp: d.t === 'puff' || d.t === 'mite' ? 3 : 1, cd: 1.2, face: -1, baseY: d.y, h: d.h || 0, ab: d.ab, name: d.name, line: d.line };
      if (opt.got && opt.got[i]) o.got = true;
      s.ents.push(o);
    });
    s.p = {
      x: sp.x, y: sp.y, vx: 0, vy: 0, face: 1,
      gr: true, co: 0, jb: 0, jumps: 0, cut: false,
      cling: 0, wall: 0, nocl: 0, lock: 0, wcd: 0,
      dashT: 0, canDash: true, dcd: 0,
      glide: false, aim: null, ax: 1, ay: 0, aimT: 0,
      inv: 0, hp: opt.hp || 5, maxHp: opt.maxHp || 5,
      sq: 0, land: 0, atk: 0, atkN: 0, atkCd: 0,
      run: 0, dead: 0
    };
    return s;
  }

  function sectionOf(L, x) {
    for (var i = 0; i < L.sections.length; i++) if (x >= L.sections[i].x0 && x < L.sections[i].x1) return L.sections[i].id;
    return 7;
  }

  function hurt(s, fatal) {
    var p = s.p;
    if (p.inv > 0 || p.dead > 0 || s.won) return;
    if (fatal) { kill(s); return; }
    p.hp--;
    p.inv = 1.05;
    p.vx = -p.face * 6;
    p.vy = -6;
    if (p.hp <= 0) kill(s);
  }
  function kill(s) {
    var p = s.p;
    if (p.dead > 0) return;
    p.dead = 0.55;
    p.hp = 0;
    s.deaths++;
    s.stats.deaths = (s.stats.deaths || 0) + 1;
  }
  function respawn(s) {
    var p = s.p;
    p.x = s.cp.x; p.y = s.cp.y; p.vx = 0; p.vy = 0;
    p.hp = p.maxHp; p.dead = 0; p.inv = 1.1;
    p.dashT = 0; p.aim = null; p.glide = false; p.cling = 0;
    p.gr = false; p.jumps = 0; p.canDash = true;
    s.shots = [];
    if (s.escape && s.escape.on) {
      s.escape.y = Math.min(s.L.H - 1.2, s.cp.y + 9.2);
      s.escape.x = Math.min(s.escape.x, s.cp.x - 7);
      s.escape.armed = 1.25;
      if (s.cp.y < 20) s.escape.phase = 2;
    }
    s.ents.forEach(function (e) {
      if (e.t === 'lantern') { e.x = s.L.ents[e.i].x; e.y = s.L.ents[e.i].y; e.vx = 0; e.vy = 0; e.flung = 0; }
      if ((e.t === 'puff' || e.t === 'mite') && e.dead) { e.dead = false; e.hp = 3; e.x = s.L.ents[e.i].x; e.y = s.L.ents[e.i].y; }
    });
  }

  function nearestLaunch(s) {
    var p = s.p, best = null, bd = K.LAUNCHR;
    s.ents.forEach(function (e, i) {
      if (e.got || e.dead) return;
      if (e.t !== 'lantern' && e.t !== 'mite' && e.t !== 'puff') return;
      var d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < bd) { bd = d; best = { k: 'e', i: i }; }
    });
    s.shots.forEach(function (q, i) {
      var d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < bd) { bd = d; best = { k: 's', i: i }; }
    });
    return best;
  }
  function launchObj(s, a) {
    if (!a) return null;
    if (a.k === 'e') return s.ents[a.i];
    return s.shots[a.i];
  }

  function moveAxis(L, p, dx, dy) {
    var hx = 0, hy = 0;
    if (dx) {
      var nx = p.x + dx;
      if (rectSolid(L, nx - HW, p.y - HH, nx + HW, p.y + HH - 0.02) && p.vy >= -0.5) {
        for (var up = 0.1; up <= 0.85; up += 0.1) {
          var free = !rectSolid(L, nx - HW, p.y - up - HH, nx + HW, p.y - up + HH - 0.02);
          var stand = rectSolid(L, nx - HW + 0.04, p.y - up + HH, nx + HW - 0.04, p.y - up + HH + 0.12) ||
            oneway(L, nx - HW, nx + HW, p.y - up + HH - 0.02, p.y - up + HH + 0.08) >= 0;
          if (free && stand && !rectSolid(L, p.x - HW, p.y - up - HH, p.x + HW, p.y - HH + 0.02)) { p.y -= up; break; }
        }
      }
      if (!rectSolid(L, nx - HW, p.y - HH, nx + HW, p.y + HH - 0.02)) p.x = nx;
      else {
        var step = dx > 0 ? 0.04 : -0.04;
        while (Math.abs(dx) > 0.001) {
          if (rectSolid(L, p.x + step - HW, p.y - HH, p.x + step + HW, p.y + HH - 0.02)) { hx = dx > 0 ? 1 : -1; break; }
          p.x += step; dx -= step;
        }
      }
    }
    if (dy) {
      var ny = p.y + dy;
      var hitOne = dy > 0 ? oneway(L, p.x - HW, p.x + HW, p.y + HH, ny + HH) : -1;
      if (!rectSolid(L, p.x - HW, ny - HH, p.x + HW, ny + HH) && hitOne < 0) p.y = ny;
      else {
        var st = dy > 0 ? 0.04 : -0.04;
        while (Math.abs(dy) > 0.001) {
          var nb = p.y + st + HH;
          var ow = dy > 0 ? oneway(L, p.x - HW, p.x + HW, p.y + HH, nb) : -1;
          if (rectSolid(L, p.x - HW, p.y + st - HH, p.x + HW, p.y + st + HH) || ow >= 0) { hy = dy > 0 ? 1 : -1; break; }
          p.y += st; dy -= st;
        }
      }
    }
    return { hx: hx, hy: hy };
  }

  function wallSide(L, p) {
    // Cling only to faces that continue above the head, never to a landing lip.
    if (rectSolid(L, p.x + HW, p.y - HH - 0.7, p.x + HW + 0.08, p.y - 0.05) &&
        rectSolid(L, p.x + HW, p.y - 0.1, p.x + HW + 0.08, p.y + 0.15)) return 1;
    if (rectSolid(L, p.x - HW - 0.08, p.y - HH - 0.7, p.x - HW, p.y - 0.05) &&
        rectSolid(L, p.x - HW - 0.08, p.y - 0.1, p.x - HW, p.y + 0.15)) return -1;
    return 0;
  }

  function inUpdraft(s, x, y) {
    for (var i = 0; i < s.ents.length; i++) {
      var e = s.ents[i];
      if (e.t !== 'updraft') continue;
      if (Math.abs(x - e.x) < 1.7 && y < e.y && y > e.y - e.h) return true;
    }
    return false;
  }

  function step(s, dt, inp) {
    var L = s.L, p = s.p;
    if (s.won) { s.bloom = Math.min(1, s.bloom + dt * 0.35); s.t += dt; return s; }
    if (s.cine) {
      s.cineT -= dt;
      if (s.cineT <= 0 || inp.jumpP || inp.atkP || inp.dashP) { s.cine = null; s.cineT = 0; }
      s.t += dt; return s;
    }
    var scale = p.aim ? 0.16 : 1;
    var sdt = dt * scale;
    s.t += dt;
    s.stats.time = (s.stats.time || 0) + dt;
    if (s.msgT > 0) s.msgT -= dt;

    if (p.dead > 0) {
      p.dead -= dt;
      if (p.dead <= 0) respawn(s);
      return s;
    }

    p.inv = Math.max(0, p.inv - dt);
    p.lock = Math.max(0, p.lock - dt);
    p.dcd = Math.max(0, p.dcd - dt);
    p.atkCd = Math.max(0, p.atkCd - dt);
    p.wcd = Math.max(0, p.wcd - dt);
    p.sq += (0 - p.sq) * Math.min(1, dt * 10);
    if (p.land > 0) p.land -= dt;

    if (inp.x > 0.28) p.face = 1; else if (inp.x < -0.28) p.face = -1;
    p.jb = inp.jumpP ? K.BUFFER : Math.max(0, p.jb - dt);

    // Flare aim
    if (s.ab.flare && inp.launch && !p.aim && p.dashT <= 0) {
      var tgt = nearestLaunch(s);
      if (tgt) {
        p.aim = tgt; p.aimT = 0;
        p.ax = Math.abs(inp.ax) + Math.abs(inp.ay) > 0.2 ? inp.ax : p.face;
        p.ay = Math.abs(inp.ax) + Math.abs(inp.ay) > 0.2 ? inp.ay : -0.15;
        var al = Math.hypot(p.ax, p.ay) || 1; p.ax /= al; p.ay /= al;
      }
    }
    if (p.aim) {
      p.aimT += dt;
      if (Math.abs(inp.ax) + Math.abs(inp.ay) > 0.22) {
        var n = Math.hypot(inp.ax, inp.ay) || 1;
        p.ax = inp.ax / n; p.ay = inp.ay / n;
      } else if (Math.abs(inp.x) + Math.abs(inp.y) > 0.22) {
        var n2 = Math.hypot(inp.x, inp.y) || 1;
        p.ax = inp.x / n2; p.ay = inp.y / n2;
      }
      p.vx *= 0.86; p.vy *= 0.86;
      if (!inp.launch && p.aimT > 0.05) {
        var obj = launchObj(s, p.aim);
        p.vx = p.ax * K.LAUNCH;
        p.vy = p.ay * K.LAUNCH;
        p.dashT = 0; p.cling = 0; p.glide = false; p.gr = false;
        p.jumps = 0; p.canDash = true; p.lock = 0.48; p.hang = 0.2;
        if (obj) {
          obj.vx = -p.ax * 14; obj.vy = -p.ay * 14;
          if (obj.t === 'lantern') obj.flung = 0.8;
          if (obj.t === 'mite' || obj.t === 'puff') { obj.hp -= 2; if (obj.hp <= 0) obj.dead = true; }
          if (p.aim.k === 's') obj.life = 0.2;
        }
        s.stats.launches = (s.stats.launches || 0) + 1;
        p.aim = null;
        s.fx = { k: 'launch', x: p.x, y: p.y };
      }
      // still allow a tiny drift
      moveAxis(L, p, p.vx * sdt, p.vy * sdt);
      afterMove(s, inp, sdt, { hx: 0, hy: 0 });
      world(s, sdt, inp);
      return s;
    }

    // Attack
    if (inp.atkP && p.atkCd <= 0 && p.dashT <= 0) {
      p.atk = K.ATK; p.atkN = (p.atkN + 1) % 3; p.atkCd = 0.22;
      s.fx = { k: 'atk', x: p.x, y: p.y, n: p.atkN };
    }
    if (p.atk > 0) {
      p.atk -= dt;
      var ax0 = p.face > 0 ? p.x : p.x - 1.15;
      s.ents.forEach(function (e) {
        if ((e.t === 'puff' || e.t === 'mite') && !e.dead && e.x > ax0 && e.x < ax0 + 1.15 && Math.abs(e.y - p.y) < 0.85) {
          e.hp--; e.stun = 0.25; e.x += p.face * 0.35;
          if (e.hp <= 0) { e.dead = true; s.fx = { k: 'die', x: e.x, y: e.y }; }
        }
      });
    }

    // Dash
    if (s.ab.dash && inp.dashP && p.canDash && p.dcd <= 0) {
      var dd = Math.abs(inp.x) > 0.3 ? (inp.x > 0 ? 1 : -1) : p.face;
      p.face = dd;
      p.dashT = K.DASHT; p.vx = dd * K.DASH; p.vy = 0;
      p.canDash = false; p.dcd = K.DASHCD; p.cling = 0; p.glide = false; p.hang = 0.12;
      s.stats.dashes = (s.stats.dashes || 0) + 1;
      s.fx = { k: 'dash', x: p.x, y: p.y };
    }

    p.glide = false;
    if (p.dashT > 0) {
      p.dashT -= sdt;
      p.vy = 0;
      if (p.dashT <= 0) { p.vx *= 0.72; p.hang = 0.1; }
    } else {
      var target = Math.abs(inp.x) < 0.18 ? 0 : inp.x * K.RUN;
      if (p.lock <= 0) {
        var acc = p.gr ? (target === 0 ? K.BRAKE : (target * p.vx < 0 ? K.BRAKE : K.ACC)) : K.AIR;
        var dv = target - p.vx, m = acc * sdt;
        p.vx += Math.max(-m, Math.min(m, dv));
      }
      var up = inUpdraft(s, p.x, p.y);
      var gliding = s.ab.glide && inp.jump && !p.gr && !p.cling && p.vy > -0.4;
      if (gliding) {
        p.glide = true;
        if (up) p.vy = Math.max(p.vy - 38 * sdt, -7.2);
        else {
          p.vy = Math.min(p.vy + K.GRAV * 0.22 * sdt, K.GLIDE);
          if (p.vy > K.GLIDE) p.vy += (K.GLIDE - p.vy) * Math.min(1, sdt * 8);
        }
        p.vx += inp.x * 10 * sdt;
        p.vx = Math.max(-7.5, Math.min(7.5, p.vx));
      } else {
        p.hang = Math.max(0, (p.hang || 0) - sdt);
        var hang = p.hang > 0 ? 0.28 : (inp.jump && p.vy < 0 && Math.abs(p.vy) < 3.4) ? 0.52 : (p.vy > 0 ? 1.08 : 1);
        if (up && !p.gr) p.vy = Math.max(p.vy - 28 * sdt, -6.4);
        else p.vy = Math.min(p.vy + K.GRAV * hang * sdt, K.MAXFALL);
      }
      if (p.cling) p.vy = Math.min(p.vy, inp.y > 0.4 ? 6.5 : K.SLIDE);

      if (p.jb > 0) {
        if (p.gr || p.co > 0) {
          p.vy = -K.JUMP; p.cut = true; p.jb = 0; p.co = 0; p.gr = false; p.sq = 0.38;
          s.stats.jumps = (s.stats.jumps || 0) + 1;
          s.fx = { k: 'jump', x: p.x, y: p.y };
        } else if (p.cling || (p.wcd > 0 && p.wall)) {
          var side = p.cling || p.wall;
          var inward = inp.x * side > 0.35;
          var outward = inp.x * side < -0.35;
          p.vx = -side * (outward ? K.WJX + 1.1 : inward ? 3.2 : K.WJX);
          p.vy = -(inward ? K.WJY + 0.8 : K.WJY);
          p.lock = 0.12; p.face = -side; p.nocl = side; p.cling = 0; p.wcd = 0; p.jb = 0; p.cut = false;
          s.stats.jumps = (s.stats.jumps || 0) + 1;
          s.fx = { k: 'walljump', x: p.x, y: p.y };
        } else if (s.ab.dj && p.jumps < 1) {
          p.vy = -K.DJ; p.jumps = 1; p.jb = 0; p.cut = true; p.sq = 0.3;
          s.stats.jumps = (s.stats.jumps || 0) + 1;
          s.fx = { k: 'djump', x: p.x, y: p.y };
        }
      }
      if (p.cut && !inp.jump && p.vy < -3.5) { p.vy *= K.CUT; p.cut = false; }
      if (p.vy >= 0) p.cut = false;
    }

    var r = moveAxis(L, p, p.vx * sdt, 0);
    var r2 = moveAxis(L, p, 0, p.vy * sdt);
    r.hy = r2.hy; if (r2.hx) r.hx = r2.hx;
    if (r.hx) p.vx = 0;
    if (r.hy) {
      if (r.hy > 0 && p.vy > 5) { p.sq = -Math.min(0.42, p.vy / 38); p.land = 0.18; s.fx = { k: 'land', x: p.x, y: p.y }; }
      p.vy = 0;
    }
    afterMove(s, inp, sdt, r);
    world(s, sdt, inp);
    p.run = p.gr ? Math.abs(p.vx) : 0;
    s.section = sectionOf(L, p.x);
    if (s.section >= 6) s.camPull = Math.min(1, s.camPull + dt * 0.4);
    return s;
  }

  function afterMove(s, inp, dt, r) {
    var L = s.L, p = s.p;
    var was = p.gr;
    p.gr = (r.hy > 0) || (p.vy >= 0 && (
      rectSolid(L, p.x - HW, p.y + HH, p.x + HW, p.y + HH + 0.07) ||
      oneway(L, p.x - HW, p.x + HW, p.y + HH - 0.02, p.y + HH + 0.06) >= 0
    ));
    if (p.gr) { p.jumps = 0; p.canDash = true; p.nocl = 0; p.co = K.COYOTE; p.cling = 0; }
    else p.co = Math.max(0, p.co - dt);
    if (!was && p.gr) p.sq = Math.min(p.sq, -0.12);
    p.wall = wallSide(L, p);
    if (s.ab.wall && !p.gr && p.wall && p.dashT <= 0 && !p.aim && p.wall !== p.nocl && (inp.x * p.wall > 0.25 || (p.cling && inp.x * p.wall > -0.2)) && p.vy > -1.5) {
      p.cling = p.wall; p.wcd = 0.12;
      p.jumps = 0; p.canDash = true;
    } else if (!p.wall || p.gr) p.cling = 0;
  }

  function world(s, dt, inp) {
    var L = s.L, p = s.p;
    // shots
    for (var i = s.shots.length - 1; i >= 0; i--) {
      var q = s.shots[i];
      q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt;
      if (q.life <= 0 || solidAt(L, q.x, q.y)) { s.shots.splice(i, 1); continue; }
      if (!p.aim && Math.hypot(q.x - p.x, q.y - p.y) < 0.42) { s.shots.splice(i, 1); hurt(s, false); }
    }
    // ents
    s.ents.forEach(function (e) {
      if (e.got || e.dead) return;
      if (e.t === 'lantern') {
        if (e.flung > 0) {
          e.flung -= dt; e.x += (e.vx || 0) * dt; e.y += (e.vy || 0) * dt; e.vy = (e.vy || 0) + 10 * dt;
          if (e.flung <= 0) { e.x = L.ents[e.i].x; e.y = L.ents[e.i].y; e.vx = 0; e.vy = 0; }
        } else {
          e.y = e.baseY + Math.sin(s.t * 2.1 + e.x) * 0.12;
        }
      }
      if (e.t === 'puff' && !e.dead) {
        e.stun = Math.max(0, (e.stun || 0) - dt);
        if (e.stun <= 0) {
          e.x += e.face * 1.5 * dt;
          if (solidAt(L, e.x + e.face * 0.4, e.y) || !solidAt(L, e.x + e.face * 0.35, e.y + 0.55) || tile(L, Math.floor(e.x), Math.floor(e.y + 0.55)) === 3) e.face *= -1;
        }
        if (Math.hypot(e.x - p.x, e.y - p.y) < 0.62) hurt(s, false);
      }
      if (e.t === 'mite' && !e.dead) {
        e.y = e.baseY + Math.sin(s.t * 1.7 + e.i) * 0.25;
        e.cd -= dt;
        var d = Math.hypot(p.x - e.x, p.y - e.y);
        if (d < 9 && e.cd <= 0) {
          e.cd = 2.3;
          var ux = (p.x - e.x) / (d || 1), uy = (p.y - e.y) / (d || 1);
          s.shots.push({ x: e.x, y: e.y, vx: ux * 4.4, vy: uy * 4.4, life: 3.2 });
        }
        if (d < 0.58) hurt(s, false);
      }
      var reach = e.t === 'heart' ? 1.35 : (e.t === 'well' || e.t === 'shrine' ? 0.95 : 0.55);
      if (Math.hypot(e.x - p.x, e.y - p.y) < reach) {
        if (e.t === 'orb') { e.got = true; s.got[e.i] = 1; s.stats.light = (s.stats.light || 0) + 1; s.fx = { k: 'orb', x: e.x, y: e.y }; }
        if (e.t === 'life') { e.got = true; s.got[e.i] = 1; s.secrets.life = 1; p.maxHp++; p.hp = p.maxHp; s.msg = 'Life cell — a warmer glow.'; s.msgT = 2.4; }
        if (e.t === 'energy') { e.got = true; s.got[e.i] = 1; s.secrets.energy = 1; s.msg = 'Energy cell — launches feel lighter.'; s.msgT = 2.4; }
        if (e.t === 'well') { s.cp = { x: e.x, y: e.y }; s.fx = { k: 'well', x: e.x, y: e.y }; }
        if (e.t === 'shrine' && !s.ab[e.ab]) {
          var def = L.ents[e.i];
          s.ab[e.ab] = true;
          if (e.ab === 'dj') s.ab.wall = true;
          e.got = true;
          s.cine = { name: def.name, line: def.line, ab: e.ab };
          s.cineT = 3.4;
          s.cp = { x: e.x, y: e.y };
        }
        if (e.t === 'heart') {
          s.won = true; s.bloom = 0.02;
          s.msg = 'The Heartwood remembers its light.'; s.msgT = 4;
        }
      }
    });

    if (hazard(L, p.x - HW + 0.06, p.y - HH + 0.1, p.x + HW - 0.06, p.y + HH)) hurt(s, true);
    if (p.y > L.H - 2.2) hurt(s, true);
    if (s.escape && s.escape.on && p.y > 40) hurt(s, true);

    // escape
    if (!s.escape && p.x > L.escape.triggerX) {
      s.escape = { on: true, y: L.escape.startY, x: L.escape.waveX, armed: 1.6, phase: 1 };
      s.msg = 'The rising light is coming. Climb!'; s.msgT = 2.6;
    }
    if (s.escape && s.escape.on && !s.won) {
      if (s.escape.armed > 0) s.escape.armed -= dt;
      else {
        s.escape.y -= L.escape.speed * dt;
        if (p.y < 20) { s.escape.phase = 2; s.escape.x += (L.escape.speed + 0.55) * dt; }
      }
      if (s.escape.armed <= 0 && p.y + HH > s.escape.y + L.escape.killPad) hurt(s, true);
      if (s.escape.phase === 2 && s.escape.armed <= 0 && p.x < s.escape.x) hurt(s, true);
      if (p.x > 331) s.escape.on = false;
    }
  }

  root.WW_SIM = { K: K, HW: HW, HH: HH, create: create, step: step, tile: tile, sectionOf: sectionOf };
})(typeof window !== 'undefined' ? window : globalThis);
