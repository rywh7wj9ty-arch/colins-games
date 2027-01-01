// Puffland simulation: momentum platforming locked to a 2D plane.
import { TILE, W, H, surfaceTop, sectionAt } from './level.js';

export const STEP = 1 / 120;

const SOLID = new Set([TILE.GROUND, TILE.BRICK, TILE.GIFT, TILE.USED, TILE.BLOOM, TILE.CAVE, TILE.CLOUD, TILE.SLOPE_R, TILE.SLOPE_L]);

export function createSim(level, opts = {}) {
  const L = level;
  const feat = Object.assign({ juice: true, shake: true, powerup: true, timer: true }, opts.feat || {});

  const P = {
    x: L.start.x, y: L.start.y, vx: 0, vy: 0, w: 0.7, h: 0.92,
    face: 1, onG: false, coyote: 0, buf: 0, jumpHeld: false, cut: false,
    wall: 0, wallT: 0, pound: false, skid: 0, squash: 0, stretch: 0,
    inv: 0, balloon: false, floatT: 0, blink: 2.2, look: 0, hurtFace: 0, flip: 0,
    run: 0, dead: false, riding: null,
  };

  const G = {
    mode: 'play', t: 0, playT: 0, timer: 400, lives: 5, gems: 0, score: 0,
    stomps: 0, jumps: 0, deaths: 0, pearls: [false, false, false],
    cp: { x: L.start.x, y: L.start.y, id: -1 },
    shake: 0, stop: 0, won: false, goalT: 0, bellH: 0, bonus: 0,
    section: 'meadow', combo: 0, deadT: 0, finishT: 0,
  };

  const enemies = L.enemies.map((e, i) => ({
    id: i, type: e.type, x: e.x, y: e.y, vx: e.type === 'wobblin' ? -1.35 : e.type === 'shellbug' ? -1.05 : 0,
    vy: 0, face: -1, alive: true, st: 'walk', t: 0, amp: e.amp || 0, spd: e.spd || 1,
    oy: e.y, shell: false, kick: 0, dead: 0, w: e.type === 'snapblossom' ? 0.7 : 0.72,
    h: e.type === 'petalmoth' ? 0.55 : e.type === 'snapblossom' ? 0.9 : 0.62,
  }));

  const gems = L.gems.map(g => ({ ...g }));
  const pearls = L.pearls.map(p => ({ ...p }));
  const gifts = L.gifts.map(g => ({ ...g }));
  const blooms = L.blooms.map(b => ({ ...b }));
  const movers = L.movers.map(m => ({ ...m, px: m.x, py: m.y }));
  const spins = L.spins.map(s => ({ ...s }));
  const pickups = [];
  if (feat.powerup) pickups.push({ kind: 'balloon', x: 100.4, y: 3.85, vx: 0, vy: 0, t: 0, hover: true });
  const bits = [];
  const events = [];

  const tile = (x, y) => L.get(x, y);
  const setTile = (x, y, v) => L.set(x, y, v);
  const solid = v => SOLID.has(v);

  function emit(type, extra) { events.push(Object.assign({ type }, extra || {})); }

  function slopeY(tx, ty, x) {
    const v = tile(tx, ty);
    const fx = Math.max(0, Math.min(1, x - tx));
    if (v === TILE.SLOPE_R) return ty + fx;
    if (v === TILE.SLOPE_L) return ty + (1 - fx);
    return ty + 1;
  }

  function groundAt(x, y, w) {
    const x0 = x - w / 2 + 0.04, x1 = x + w / 2 - 0.04;
    let best = -999;
    const yTop = Math.floor(y + 0.55);
    const yBot = Math.floor(y - 1.15);
    for (let tx = Math.floor(x0); tx <= Math.floor(x1); tx++) {
      for (let ty = yTop; ty >= yBot; ty--) {
        const v = tile(tx, ty);
        if (!solid(v) || v === TILE.SPIKE) continue;
        const top = (v === TILE.SLOPE_R || v === TILE.SLOPE_L) ? slopeY(tx, ty, x) : ty + 1;
        if (top > best && top <= y + 0.32 && top >= y - 0.85) best = top;
      }
    }
    return best;
  }

  function hitWall(x, y, w, h, dir) {
    const cx = dir > 0 ? x + w / 2 : x - w / 2;
    const tx = Math.floor(cx);
    for (let ty = Math.floor(y + 0.06); ty <= Math.floor(y + h - 0.08); ty++) {
      const v = tile(tx, ty);
      if (solid(v) && v !== TILE.SLOPE_R && v !== TILE.SLOPE_L) return true;
    }
    return false;
  }

  function bumpHead(x, y, h, w) {
    const ty = Math.floor(y + h);
    const x0 = Math.floor(x - w / 2 + 0.08), x1 = Math.floor(x + w / 2 - 0.08);
    let best = -1, bd = 9;
    for (let tx = x0; tx <= x1; tx++) {
      const v = tile(tx, ty);
      if (solid(v)) { const d = Math.abs(tx + 0.5 - x); if (d < bd) { bd = d; best = tx; } }
    }
    return best >= 0 ? { tx: best, ty } : null;
  }

  function platformTop(px, py, pw, x, y, w) {
    if (x + w / 2 < px || x - w / 2 > px + pw) return null;
    if (y >= py - 0.08 && y <= py + 0.38) return py + 0.42;
    return null;
  }

  function spinTop(s, x, y, w) {
    const c = Math.cos(s.ang), sn = Math.sin(s.ang);
    // treat as a thin bar; stand if near the upper surface
    const dx = x - s.x, dy = (y - s.y);
    const lx = dx * c + dy * sn;
    const ly = -dx * sn + dy * c;
    if (Math.abs(lx) < s.len / 2 && ly > -0.05 && ly < 0.42 && Math.abs(sn) < 0.72) return s.y + 0.18;
    return null;
  }

  function resetPlayer(keepBalloon) {
    P.x = G.cp.x; P.y = G.cp.y; P.vx = 0; P.vy = 0; P.onG = false;
    P.coyote = 0; P.buf = 0; P.pound = false; P.wall = 0; P.inv = 1.5;
    P.dead = false; P.squash = 0; P.stretch = 0; P.hurtFace = 0;
    if (!keepBalloon) { P.balloon = false; P.floatT = 0; }
    G.mode = 'play';
  }

  function die(fell) {
    if (G.mode !== 'play') return;
    G.mode = 'dead'; G.deadT = 0; G.deaths++; G.lives--;
    P.vy = fell ? 0 : 11; P.vx = 0; P.hurtFace = 1; P.balloon = false;
    emit(fell ? 'fall' : 'hurt');
    if (feat.shake) G.shake = 0.28;
  }

  function hurt() {
    if (P.inv > 0 || G.mode !== 'play') return;
    if (P.balloon) {
      P.balloon = false; P.floatT = 0; P.inv = 1.4; P.hurtFace = 0.6;
      emit('pop'); if (feat.shake) G.shake = 0.18; return;
    }
    die(false);
  }

  function addScore(n) { G.score += n; }

  function collectGem(g) {
    if (g.got) return;
    g.got = true; G.gems++; G.combo++; addScore(100);
    emit('gem', { x: g.x, y: g.y, combo: G.combo });
  }

  function collectPearl(p) {
    if (p.got) return;
    p.got = true; G.pearls[p.id] = true; addScore(2000);
    emit('pearl', { x: p.x, y: p.y, id: p.id });
  }

  function breakBrick(tx, ty) {
    if (tile(tx, ty) !== TILE.BRICK) return;
    setTile(tx, ty, TILE.EMPTY);
    addScore(50); emit('break', { x: tx + 0.5, y: ty + 0.5 });
    if (feat.shake) G.shake = Math.max(G.shake, 0.22);
  }

  function bumpBlock(tx, ty) {
    const v = tile(tx, ty);
    const gift = gifts.find(g => g.x === tx && g.y === ty);
    if (gift && !gift.used) {
      gift.used = true; gift.bump = 0.22; setTile(tx, ty, TILE.USED);
      emit('bump', { x: tx + 0.5, y: ty + 1 });
      if (gift.content === 'balloon' && feat.powerup) {
        pickups.push({ kind: 'balloon', x: tx + 0.5, y: ty + 1.05, vx: 1.4, vy: 3.2, t: 0 });
        emit('sprout', { x: tx + 0.5, y: ty + 1 });
      } else {
        collectGem({ x: tx + 0.5, y: ty + 1.3, got: false });
      }
    } else if (v === TILE.BRICK) {
      emit('bump', { x: tx + 0.5, y: ty + 1 });
      const b = { x: tx, y: ty, bump: 0.18 }; bits.push(b);
    } else if (v === TILE.USED || v === TILE.GIFT) {
      emit('bump', { x: tx + 0.5, y: ty + 1 });
    }
    for (const e of enemies) {
      if (e.alive && Math.abs(e.x - (tx + 0.5)) < 0.8 && Math.abs(e.y - (ty + 1)) < 0.25) killEnemy(e, true);
    }
  }

  function killEnemy(e, flip) {
    if (!e.alive) return;
    e.alive = false; e.dead = 0.001; e.flip = flip; e.vy = flip ? 6 : 4;
    G.stomps++; addScore(200); emit('stomp', { x: e.x, y: e.y, type: e.type });
  }

  function spawnDust(x, y, n) { emit('dust', { x, y, n }); }

  function updateMovers(dt) {
    for (const m of movers) {
      m.px = m.x; m.py = m.y;
      const w = G.t * m.spd + m.phase;
      if (m.axis === 'x') m.x = m.ox + Math.sin(w) * m.amp;
      else m.y = m.oy + Math.sin(w) * m.amp;
    }
    for (const s of spins) s.ang += s.spd * dt;
    for (const b of blooms) if (b.bounce > 0) b.bounce -= dt;
    for (const g of gifts) if (g.bump > 0) g.bump -= dt;
  }

  function rideDelta() {
    if (!P.riding) return { dx: 0, dy: 0 };
    if (P.riding.kind === 'mover') {
      const m = movers[P.riding.i];
      return { dx: m.x - m.px, dy: m.y - m.py };
    }
    return { dx: 0, dy: 0 };
  }

  function tryStandPlatforms() {
    P.riding = null;
    if (P.vy > 0.4) return;
    for (let i = 0; i < movers.length; i++) {
      const m = movers[i];
      const top = platformTop(m.x, m.y, m.w, P.x, P.y, P.w);
      if (top != null && P.y <= top + 0.12) {
        P.y = top; P.vy = 0; P.onG = true; P.riding = { kind: 'mover', i }; return;
      }
    }
    for (let i = 0; i < spins.length; i++) {
      const top = spinTop(spins[i], P.x, P.y, P.w);
      if (top != null && P.vy <= 0) {
        P.y = top; P.vy = 0; P.onG = true; P.riding = { kind: 'spin', i }; return;
      }
    }
    for (const b of blooms) {
      if (P.x + P.w / 2 > b.x && P.x - P.w / 2 < b.x + 1 && P.y >= b.y + 0.7 && P.y <= b.y + 1.25 && P.vy <= 0) {
        P.y = b.y + 1; P.onG = true;
        if (P.vy < -2 || true) { /* land handled below */ }
      }
    }
  }

  function stepPlayer(dt, input) {
    if (G.mode === 'dead') {
      G.deadT += dt; P.vy -= 28 * dt; P.y += P.vy * dt;
      if (G.deadT > 1.15) {
        if (G.lives <= 0) { G.mode = 'over'; emit('over'); }
        else resetPlayer(false);
      }
      return;
    }
    if (G.mode === 'goal') {
      G.goalT += dt;
      P.vx *= 0.9; P.x += (L.goal.x - P.x) * Math.min(1, dt * 3);
      if (G.goalT > 2.4) { G.mode = 'results'; G.won = true; emit('results'); }
      return;
    }
    if (G.mode !== 'play') return;

    const run = !!input.run;
    const ax = Math.max(-1, Math.min(1, input.x || 0));
    const maxSp = run ? 7.4 : 4.6;
    const acc = P.onG ? 42 : 24;
    const fric = P.onG ? 30 : 8;

    if (P.pound) {
      P.vx *= 0.86; P.vy = -22;
    } else {
      if (ax !== 0) {
        const target = ax * maxSp;
        if (Math.sign(P.vx) !== 0 && Math.sign(ax) !== Math.sign(P.vx) && P.onG && Math.abs(P.vx) > 2.2) {
          P.skid = 0.18; spawnDust(P.x, P.y, 3); emit('skid');
        }
        P.vx += Math.sign(target - P.vx) * Math.min(Math.abs(target - P.vx), acc * dt);
        P.face = ax > 0 ? 1 : -1;
      } else {
        P.vx -= Math.sign(P.vx) * Math.min(Math.abs(P.vx), fric * dt);
      }
    }
    if (P.skid > 0) P.skid -= dt;

    // jump buffer / coyote / wall jump / variable height
    if (input.jumpPressed) P.buf = 0.12;
    else P.buf -= dt;
    if (P.onG) P.coyote = 0.1; else P.coyote -= dt;
    P.jumpHeld = !!input.jump;

    if (P.buf > 0 && P.coyote > 0 && !P.pound) {
      P.vy = 15.6 + Math.abs(P.vx) * 0.18; P.buf = 0; P.coyote = 0; P.onG = false;
      P.cut = false; P.stretch = 0.28; G.jumps++; emit('jump'); spawnDust(P.x, P.y, 4);
    } else if (P.buf > 0 && P.wall !== 0 && !P.onG) {
      P.vy = 14.4; P.vx = -P.wall * 8.2; P.face = -P.wall; P.buf = 0; P.wall = 0;
      P.stretch = 0.24; P.flip = 0.42; G.jumps++; emit('wall'); spawnDust(P.x, P.y + 0.3, 4);
    }

    if (!P.jumpHeld && P.vy > 4 && !P.cut && !P.pound) { P.vy *= 0.52; P.cut = true; }

    // balloon float
    if (P.balloon && !P.onG && P.jumpHeld && P.floatT > 0 && !P.pound) {
      P.floatT -= dt; P.vy += 38 * dt; if (P.vy > 2.4) P.vy = 2.4;
      if (Math.random() < 0.08) emit('float');
    }

    // ground pound
    if (input.downPressed && !P.onG && !P.pound) {
      P.pound = true; P.vy = -8; emit('poundStart');
    }

    // gravity
    let grav = 46;
    if (P.balloon && P.jumpHeld && P.floatT > 0) grav = 10;
    else if (P.vy > 0 && P.jumpHeld) grav = 32;
    if (P.pound) grav = 70;
    P.vy -= grav * dt;
    if (P.vy < -24) P.vy = -24;

    // wall slide
    P.wall = 0;
    if (!P.onG && P.vy < 0 && ax !== 0) {
      if (ax > 0 && hitWall(P.x, P.y, P.w, P.h, 1)) { P.wall = 1; if (P.vy < -3.1) P.vy = -3.1; P.wallT += dt; }
      if (ax < 0 && hitWall(P.x, P.y, P.w, P.h, -1)) { P.wall = -1; if (P.vy < -3.1) P.vy = -3.1; P.wallT += dt; }
    } else P.wallT = 0;

    const ride = rideDelta();
    P.x += ride.dx; P.y += ride.dy;

    // integrate X
    P.x += P.vx * dt;
    if (P.vx > 0 && hitWall(P.x, P.y, P.w, P.h, 1)) { P.x = Math.floor(P.x + P.w / 2) - P.w / 2 - 0.001; P.vx = 0; }
    if (P.vx < 0 && hitWall(P.x, P.y, P.w, P.h, -1)) { P.x = Math.floor(P.x - P.w / 2) + 1 + P.w / 2 + 0.001; P.vx = 0; }
    if (P.x < 0.5) { P.x = 0.5; P.vx = 0; }
    if (P.x > W - 1.2) P.x = W - 1.2;

    // integrate Y
    const wasG = P.onG;
    P.onG = false;
    P.y += P.vy * dt;
    if (P.vy > 0) {
      const hit = bumpHead(P.x, P.y, P.h, P.w);
      if (hit) {
        P.y = hit.ty - P.h; P.vy = 0;
        bumpBlock(hit.tx, hit.ty);
      }
    } else {
      const gnd = groundAt(P.x, P.y, P.w);
      if (gnd > -100 && P.y <= gnd + 0.02) {
        const landV = P.vy;
        P.y = gnd; P.vy = 0; P.onG = true;
        if (!wasG) {
          P.squash = Math.min(0.38, 0.12 + Math.abs(landV) * 0.012);
          emit('land', { v: Math.abs(landV) }); spawnDust(P.x, P.y, 5);
          if (P.pound) {
            emit('pound', { x: P.x, y: P.y });
            if (feat.shake) G.shake = 0.34;
            const tx0 = Math.floor(P.x - 0.7), tx1 = Math.floor(P.x + 0.7);
            for (let tx = tx0; tx <= tx1; tx++) {
              const ty = Math.floor(P.y - 0.1);
              if (tile(tx, ty) === TILE.BRICK) breakBrick(tx, ty);
              if (tile(tx, ty + 1) === TILE.BRICK) breakBrick(tx, ty + 1);
            }
            for (const e of enemies) if (e.alive && Math.abs(e.x - P.x) < 1.1 && Math.abs(e.y - P.y) < 0.8) {
              if (e.type === 'shellbug' && !e.shell) { e.shell = true; e.st = 'shell'; e.vx = 0; e.h = 0.42; }
              else killEnemy(e, true);
            }
          }
          // bounce bloom
          const bx = Math.floor(P.x);
          if (tile(bx, Math.floor(P.y - 0.05)) === TILE.BLOOM || blooms.some(b => Math.abs(P.x - (b.x + 0.5)) < 0.6 && Math.abs(P.y - (b.y + 1)) < 0.15)) {
            P.vy = input.jump ? 19.5 : 16.8; P.onG = false; P.stretch = 0.34;
            const bl = blooms.find(b => b.x === bx); if (bl) bl.bounce = 0.25;
            emit('bloom');
          }
        }
        P.pound = false;
      }
    }

    tryStandPlatforms();

    // pits
    if (P.y < -0.35) die(true);

    // spikes
    const stx = Math.floor(P.x), sty = Math.floor(P.y + 0.05);
    if (tile(stx, sty) === TILE.SPIKE || tile(Math.floor(P.x + 0.2), sty) === TILE.SPIKE || tile(Math.floor(P.x - 0.2), sty) === TILE.SPIKE) hurt();

    // gems / pearls / pickups
    for (const g of gems) if (!g.got && Math.hypot(P.x - g.x, (P.y + 0.45) - g.y) < 0.7) collectGem(g);
    for (const p of pearls) if (!p.got && Math.hypot(P.x - p.x, (P.y + 0.5) - p.y) < 0.85) collectPearl(p);
    for (const u of pickups) {
      if (u.got) continue;
      u.t += dt;
      if (!u.hover) {
        u.vy -= 28 * dt; u.x += u.vx * dt; u.y += u.vy * dt;
        const gnd = groundAt(u.x, u.y, 0.5);
        if (gnd > -100 && u.y < gnd) { u.y = gnd; u.vy = 0; }
      } else {
        u.y = 3.85 + Math.sin(u.t * 3) * 0.12;
      }
      if (u.x < 1 || hitWall(u.x, u.y, 0.5, 0.5, Math.sign(u.vx) || 1)) u.vx *= -1;
      if (Math.hypot(P.x - u.x, (P.y + 0.4) - u.y) < 0.75) {
        u.got = true;
        if (u.kind === 'balloon') { P.balloon = true; P.floatT = 2.6; addScore(1000); emit('balloon'); }
      }
    }

    // checkpoints
    for (const c of L.checkpoints) {
      if (P.x > c.x && G.cp.id < c.id) { G.cp = { x: c.x, y: c.y, id: c.id }; emit('check', { id: c.id }); }
    }

    // goal bell
    if (P.x > L.goal.x - 0.7 && P.x < L.goal.x + 0.9 && P.y + P.h > L.goal.y + 1.2) {
      const h = Math.max(0, Math.min(1, (P.y + P.h - (L.goal.y + 1.2)) / L.goal.h));
      G.bellH = h; G.bonus = Math.round(1000 + h * 4000);
      addScore(G.bonus); G.mode = 'goal'; G.goalT = 0;
      emit('bell', { h, bonus: G.bonus });
      if (feat.shake) G.shake = 0.2;
    }

    // face / blink
    P.look += ((P.face * 0.08) - P.look) * Math.min(1, dt * 8);
    P.blink -= dt; if (P.blink < -0.12) P.blink = 2.1 + Math.random() * 1.6;
    if (P.hurtFace > 0) P.hurtFace -= dt;
    if (P.flip > 0) P.flip -= dt;
    if (P.inv > 0) P.inv -= dt;
    P.squash += (0 - P.squash) * Math.min(1, dt * 10);
    P.stretch += (0 - P.stretch) * Math.min(1, dt * 8);
    P.run = Math.abs(P.vx);
    if (P.balloon && P.onG) P.floatT = Math.min(2.6, P.floatT + dt * 0.8);

    G.section = sectionAt(L, P.x).id;
  }

  function stepEnemies(dt) {
    for (const e of enemies) {
      if (!e.alive) { e.dead += dt; e.y += e.vy * dt; e.vy -= 18 * dt; e.x += (e.flip ? -e.face : e.face) * 2.2 * dt; continue; }
      e.t += dt;
      if (e.type === 'wobblin' || (e.type === 'shellbug' && !e.shell)) {
        e.x += e.vx * dt;
        const ahead = e.x + Math.sign(e.vx) * 0.42;
        const foot = groundAt(ahead, e.y, 0.3);
        const wall = hitWall(e.x, e.y, e.w, e.h, Math.sign(e.vx));
        if (wall || foot < e.y - 0.4) { e.vx *= -1; e.face = Math.sign(e.vx) || e.face; }
        const gnd = groundAt(e.x, e.y, e.w);
        if (gnd > -100) e.y = gnd;
      } else if (e.type === 'shellbug' && e.shell) {
        if (e.kick) {
          e.x += e.vx * dt;
          if (hitWall(e.x, e.y, 0.6, 0.42, Math.sign(e.vx))) e.vx *= -1;
          const gnd = groundAt(e.x, e.y, 0.55);
          if (gnd > -100) e.y = gnd; else e.y -= 10 * dt;
          for (const o of enemies) if (o !== e && o.alive && Math.hypot(o.x - e.x, o.y - e.y) < 0.7) killEnemy(o, true);
        }
      } else if (e.type === 'petalmoth') {
        e.x += Math.sin(e.t * e.spd) * 1.15 * dt * 2.2;
        e.y = e.oy + Math.sin(e.t * e.spd * 1.6) * e.amp;
      } else if (e.type === 'snapblossom') {
        const cycle = e.t % 2.4;
        e.h = cycle > 1.5 && cycle < 2.15 ? 1.55 : 0.85;
        e.y = surfaceTop(L, e.x) - 0.02;
      }

      if (G.mode !== 'play' || P.inv > 0) continue;
      const dx = Math.abs(P.x - e.x), dy = (P.y + P.h * 0.35) - e.y;
      const hitR = e.type === 'snapblossom' ? 0.55 : 0.58;
      if (dx < hitR + P.w * 0.35 && P.y < e.y + e.h && P.y + P.h > e.y) {
        const stomping = P.vy < -1.2 && P.y > e.y + e.h * 0.35;
        if (e.type === 'snapblossom') { if (e.h > 1.1) hurt(); continue; }
        if (stomping) {
          if (e.type === 'shellbug' && !e.shell) {
            e.shell = true; e.st = 'shell'; e.vx = 0; e.h = 0.42; P.vy = 11.2; G.stomps++; addScore(200);
            emit('stomp', { x: e.x, y: e.y, type: e.type });
          } else if (e.type === 'shellbug' && e.shell) {
            e.kick = 0; e.vx = 0; P.vy = 10.4; emit('stomp', { x: e.x, y: e.y });
          } else {
            killEnemy(e, false); P.vy = 11.4;
          }
        } else if (e.type === 'shellbug' && e.shell && !e.kick) {
          e.kick = 1; e.vx = (P.x < e.x ? 1 : -1) * 9.2; emit('kick'); addScore(400);
        } else if (e.type === 'shellbug' && e.shell && e.kick) {
          hurt();
        } else hurt();
      }
    }
  }

  function step(dt, input) {
    events.length = 0;
    if (G.mode === 'pause' || G.mode === 'results' || G.mode === 'over' || G.mode === 'title') return events;
    G.t += dt;
    if (G.mode === 'play') {
      G.playT += dt;
      if (feat.timer) { G.timer -= dt; if (G.timer <= 0) { G.timer = 0; die(false); } }
    }
    if (G.shake > 0) G.shake -= dt;
    updateMovers(dt);
    stepPlayer(dt, input || {});
    stepEnemies(dt);
    return events;
  }

  function snapshot() {
    return {
      mode: G.mode, x: P.x, y: P.y, vx: P.vx, vy: P.vy, onG: P.onG, face: P.face,
      balloon: P.balloon, pound: P.pound, wall: P.wall, lives: G.lives, gems: G.gems,
      score: G.score, stomps: G.stomps, jumps: G.jumps, deaths: G.deaths, timer: G.timer,
      playT: G.playT, pearls: G.pearls.slice(), won: G.won, section: G.section,
      bellH: G.bellH, bonus: G.bonus, cp: G.cp.id, shake: G.shake,
    };
  }

  let botStuck = 0, botLastX = 0;
  function botInput() {
    const input = { x: 1, run: true, jump: false, jumpPressed: false, down: false, downPressed: false };
    if (G.mode !== 'play') return input;
    if (Math.abs(P.x - botLastX) < 0.02) botStuck += STEP; else botStuck = 0;
    botLastX = P.x;
    const look = P.x + 1.25;
    const gAhead = groundAt(look, P.y + 0.05, 0.28);
    const gap = P.onG && gAhead < P.y - 0.45;
    const wall = hitWall(P.x + 0.08, P.y, P.w, P.h, 1);
    let enemyNear = false;
    for (const e of enemies) {
      if (!e.alive) continue;
      if (e.x > P.x - 0.1 && e.x < P.x + 2.1 && Math.abs((e.y + 0.3) - P.y) < 1.6) enemyNear = true;
      if (e.type === 'snapblossom' && e.x > P.x && e.x < P.x + 1.5) enemyNear = true;
      if (e.type === 'shellbug' && e.shell && e.kick && Math.abs(e.x - P.x) < 1.5) enemyNear = true;
    }
    const spike = tile(Math.floor(P.x + 0.9), Math.floor(P.y + 0.05)) === TILE.SPIKE;
    const pitRescue = !P.onG && P.y < 2.0;
    const needJump = gap || wall || enemyNear || spike || pitRescue || botStuck > 0.45;
    if (needJump && (P.onG || P.coyote > 0 || P.wall || pitRescue)) {
      input.jumpPressed = true; input.jump = true;
    }
    if (!P.onG && P.vy > 1.5) input.jump = true;
    if (P.balloon && !P.onG && P.y < 2.6) input.jump = true;
    if (P.x > L.goal.x - 2.6 && P.x < L.goal.x + 0.15 && (P.onG || P.coyote > 0)) {
      input.jumpPressed = true; input.jump = true;
    }
    if (P.x > L.goal.x - 1.4) input.jump = true;
    return input;
  }

  return {
    P, G, enemies, gems, pearls, gifts, blooms, movers, spins, pickups, bits, events,
    feat, step, snapshot, botInput, resetPlayer, tile, setTile, groundAt,
    level: L,
  };
}
