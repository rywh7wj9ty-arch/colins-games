// Puffland simulation. v1.1 feel is optional so the course can play like v1.0.
import { TILE, W, surfaceTop, sectionAt } from './level.js';

export const STEP = 1 / 120;
const SOLID = new Set([TILE.GROUND, TILE.BRICK, TILE.GIFT, TILE.USED, TILE.BLOOM, TILE.CAVE, TILE.CLOUD, TILE.SLOPE_R, TILE.SLOPE_L]);

export function createSim(level, opts = {}) {
  const L = level;
  const feat = Object.assign({
    juice: true, shake: true, powerup: true, timer: true,
    feel: true, camera2: true, juice2: true, level2: true,
  }, opts.feat || {});

  const P = {
    x: L.start.x, y: L.start.y, px: L.start.x, py: L.start.y,
    vx: 0, vy: 0, w: 0.68, h: 0.94,
    face: 1, onG: false, coyote: 0, buf: 0, jumpHeld: false, cut: false,
    wall: 0, wallLock: 0, pound: 0, skid: 0, squash: 0, stretch: 0,
    inv: 0, balloon: false, floatT: 0, blink: 2.2, look: 0, hurtFace: 0, flip: 0,
    run: 0, dead: false, riding: null, pose: 'idle',
  };

  const G = {
    mode: 'play', t: 0, playT: 0, timer: 400, lives: 5, gems: 0, score: 0,
    stomps: 0, jumps: 0, deaths: 0, pearls: [false, false, false],
    cp: { x: L.start.x, y: L.start.y, id: -1 },
    shake: 0, stop: 0, won: false, goalT: 0, bellH: 0, bonus: 0,
    section: L.sections[0].id, combo: 0, comboT: 0, deadT: 0,
  };

  const enemies = L.enemies.map((e, i) => ({
    id: i, type: e.type, x: e.x, y: e.y,
    vx: e.type === 'wobblin' ? -1.45 : e.type === 'shellbug' ? -1.1 : 0,
    vy: 0, face: -1, alive: true, st: 'walk', t: 0, amp: e.amp || 0, spd: e.spd || 1,
    oy: e.y, shell: false, kick: 0, dead: 0, squash: 0,
    w: e.type === 'snapblossom' ? 0.72 : 0.74,
    h: e.type === 'petalmoth' ? 0.58 : e.type === 'snapblossom' ? 0.92 : 0.66,
  }));

  const gems = L.gems.map(g => ({ ...g }));
  const pearls = L.pearls.map(p => ({ ...p }));
  const gifts = L.gifts.map(g => ({ ...g }));
  const blooms = L.blooms.map(b => ({ ...b }));
  const movers = L.movers.map(m => ({ ...m, px: m.x, py: m.y }));
  const spins = (L.spins || []).map(s => ({ ...s }));
  const pickups = [];
  if (feat.powerup) {
    const spot = feat.level2 ? { x: 146.2, y: 3.7 } : { x: 100.4, y: 3.85 };
    pickups.push({ kind: 'balloon', x: spot.x, y: spot.y, vx: 0, vy: 0, t: 0, hover: true });
  }
  const events = [];

  const tile = (x, y) => L.get(x, y);
  const setTile = (x, y, v) => L.set(x, y, v);
  const solid = v => SOLID.has(v);
  const emit = (type, extra) => events.push(Object.assign({ type }, extra || {}));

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
    for (let tx = Math.floor(x0); tx <= Math.floor(x1); tx++) {
      for (let ty = Math.floor(y + 0.55); ty >= Math.floor(y - 1.15); ty--) {
        const v = tile(tx, ty);
        if (!solid(v)) continue;
        const top = (v === TILE.SLOPE_R || v === TILE.SLOPE_L) ? slopeY(tx, ty, x) : ty + 1;
        if (top > best && top <= y + 0.34 && top >= y - 0.9) best = top;
      }
    }
    return best;
  }

  function hitWall(x, y, w, h, dir) {
    const tx = Math.floor(dir > 0 ? x + w / 2 + 0.02 : x - w / 2 - 0.02);
    for (let ty = Math.floor(y + 0.08); ty <= Math.floor(y + h - 0.08); ty++) {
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
      if (!solid(tile(tx, ty))) continue;
      const d = Math.abs(tx + 0.5 - x);
      if (d < bd) { bd = d; best = tx; }
    }
    return best >= 0 ? { tx: best, ty } : null;
  }

  function cornerCorrect(dir) {
    if (!feat.feel || P.vy <= 0) return false;
    const head = P.y + P.h;
    const ty = Math.floor(head);
    const side = dir > 0 ? P.x + P.w / 2 : P.x - P.w / 2;
    const tx = Math.floor(side);
    if (!solid(tile(tx, ty))) return false;
    const edge = dir > 0 ? tx : tx + 1;
    const overlap = dir > 0 ? side - tx : (tx + 1) - side;
    if (overlap > 0 && overlap < 0.28 && !solid(tile(tx + dir, ty)) && P.y + P.h - ty < 0.45) {
      P.x += dir > 0 ? -overlap - 0.01 : overlap + 0.01;
      return true;
    }
    return false;
  }

  function resetPlayer() {
    Object.assign(P, {
      x: G.cp.x, y: G.cp.y, px: G.cp.x, py: G.cp.y, vx: 0, vy: 0,
      onG: false, coyote: 0, buf: 0, pound: 0, wall: 0, wallLock: 0,
      inv: 1.4, balloon: false, dead: false, squash: 0, stretch: 0, hurtFace: 0,
    });
    G.mode = 'play';
  }

  function die(fell) {
    if (G.mode !== 'play') return;
    G.mode = 'dead'; G.deadT = 0; G.deaths++; G.lives--;
    P.vy = fell ? 0 : 10; P.vx = 0; P.hurtFace = 1; P.balloon = false;
    emit(fell ? 'fall' : 'hurt');
    if (feat.shake) G.shake = 0.26;
  }

  function hurt() {
    if (P.inv > 0 || G.mode !== 'play') return;
    if (P.balloon) {
      P.balloon = false; P.floatT = 0; P.inv = 1.3; P.hurtFace = 0.55;
      emit('pop'); return;
    }
    die(false);
  }

  function collectGem(x, y) {
    G.gems++; G.combo = G.comboT > 0 ? G.combo + 1 : 1; G.comboT = 1.15;
    G.score += 100;
    emit('gem', { x, y, combo: G.combo });
  }

  function breakBrick(tx, ty) {
    if (tile(tx, ty) !== TILE.BRICK) return;
    setTile(tx, ty, TILE.EMPTY);
    G.score += 50;
    emit('break', { x: tx + 0.5, y: ty + 0.5 });
    if (feat.shake) G.shake = Math.max(G.shake, 0.2);
  }

  function bumpBlock(tx, ty) {
    const gift = gifts.find(g => g.x === tx && g.y === ty);
    if (gift && !gift.used) {
      gift.used = true; gift.bump = 0.2; setTile(tx, ty, TILE.USED);
      emit('bump', { x: tx + 0.5, y: ty + 1 });
      if (gift.content === 'balloon' && feat.powerup) {
        pickups.push({ kind: 'balloon', x: tx + 0.5, y: ty + 1.1, vx: 1.2, vy: 2.6, t: 0 });
      } else collectGem(tx + 0.5, ty + 1.2);
    } else emit('bump', { x: tx + 0.5, y: ty + 1 });
    for (const e of enemies) {
      if (e.alive && Math.abs(e.x - (tx + 0.5)) < 0.85 && Math.abs(e.y - (ty + 1)) < 0.28) {
        e.vy = 7; e.y += 0.05;
      }
    }
  }

  function killEnemy(e) {
    if (!e.alive) return;
    e.alive = false; e.dead = 0.001; e.vy = 5; e.squash = 1;
    G.stomps++; G.score += 200;
    if (feat.juice2) G.stop = 3 / 60;
    emit('stomp', { x: e.x, y: e.y, type: e.type });
  }

  function updateMovers(dt) {
    for (const m of movers) {
      m.px = m.x; m.py = m.y;
      const w = G.t * m.spd + m.phase;
      if (m.axis === 'x') m.x = m.ox + Math.sin(w) * m.amp;
      else m.y = m.oy + Math.sin(w) * m.amp;
    }
    for (const b of blooms) if (b.bounce > 0) b.bounce -= dt;
    for (const g of gifts) if (g.bump > 0) g.bump -= dt;
  }

  function standMovers() {
    P.riding = null;
    if (P.vy > 0.5) return;
    for (let i = 0; i < movers.length; i++) {
      const m = movers[i];
      if (P.x + P.w / 2 < m.x || P.x - P.w / 2 > m.x + m.w) continue;
      if (P.y >= m.y - 0.08 && P.y <= m.y + 0.4) {
        P.y = m.y + 0.42; P.vy = 0; P.onG = true; P.riding = i; return;
      }
    }
  }

  function stepPlayer(dt, input) {
    P.px = P.x; P.py = P.y;
    if (G.mode === 'dead') {
      G.deadT += dt; P.vy -= 28 * dt; P.y += P.vy * dt;
      if (G.deadT > 1.05) {
        if (G.lives <= 0) { G.mode = 'over'; emit('over'); }
        else resetPlayer();
      }
      return;
    }
    if (G.mode === 'goal') {
      G.goalT += dt;
      P.x += (L.goal.x - P.x) * Math.min(1, dt * 3);
      P.pose = 'cheer';
      if (G.goalT > 2.2) { G.mode = 'results'; G.won = true; emit('results'); }
      return;
    }
    if (G.mode !== 'play') return;

    const feel = !!feat.feel;
    const run = !!input.run;
    let ax = Math.max(-1, Math.min(1, input.x || 0));
    if (P.wallLock > 0) { P.wallLock -= dt; ax = 0; }

    const maxSp = run ? (feel ? 7.8 : 7.4) : (feel ? 4.4 : 4.6);
    const accel = P.onG ? (feel ? 52 : 42) : (feel ? 22 : 24);
    const decel = P.onG ? (feel ? 38 : 30) : 8;

    if (P.pound > 0) {
      P.pound -= dt;
      P.vx *= 0.8;
      P.vy = P.pound > 0.1 ? 1.5 : -26;
      P.pose = 'pound';
    } else {
      if (ax !== 0) {
        const target = ax * maxSp;
        if (P.onG && Math.sign(P.vx) !== 0 && Math.sign(ax) !== Math.sign(P.vx) && Math.abs(P.vx) > 2.4) {
          P.skid = 0.16; emit('skid');
        }
        const rate = (Math.sign(target) !== Math.sign(P.vx) && P.vx !== 0) ? accel * 1.35 : accel;
        P.vx += Math.sign(target - P.vx) * Math.min(Math.abs(target - P.vx), rate * dt);
        P.face = ax > 0 ? 1 : -1;
      } else {
        P.vx -= Math.sign(P.vx) * Math.min(Math.abs(P.vx), decel * dt);
      }
    }
    if (P.skid > 0) P.skid -= dt;

    if (input.jumpPressed) P.buf = feel ? 0.12 : 0.12;
    else P.buf -= dt;
    if (P.onG) P.coyote = feel ? 0.10 : 0.10;
    else P.coyote -= dt;
    const jumpWasHeld = P.jumpHeld;
    P.jumpHeld = !!input.jump;

    if (P.buf > 0 && P.coyote > 0 && P.pound <= 0) {
      const runBoost = feel ? Math.min(2.4, Math.abs(P.vx) * 0.28) : Math.abs(P.vx) * 0.18;
      P.vy = (feel ? 15.2 : 15.6) + runBoost;
      P.buf = 0; P.coyote = 0; P.onG = false; P.cut = false; P.stretch = 0.26;
      G.jumps++; emit('jump');
    } else if (P.buf > 0 && P.wall !== 0 && !P.onG) {
      P.vy = feel ? 14.8 : 14.4;
      P.vx = -P.wall * (feel ? 8.6 : 8.2);
      P.face = -P.wall; P.buf = 0; P.wallLock = feel ? 0.12 : 0;
      P.wall = 0; P.flip = 0.4; G.jumps++; emit('wall');
    }

    if (feel && jumpWasHeld && !P.jumpHeld && P.vy > 3.2 && !P.cut && P.pound <= 0) {
      P.vy *= 0.45; P.cut = true;
    } else if (!feel && !P.jumpHeld && P.vy > 4 && !P.cut) {
      P.vy *= 0.52; P.cut = true;
    }

    if (P.balloon && !P.onG && P.jumpHeld && P.floatT > 0 && P.pound <= 0) {
      P.floatT -= dt;
      P.vy += 36 * dt;
      if (P.vy > 2.6) P.vy = 2.6;
    }

    if ((input.actionPressed || input.downPressed) && !P.onG && P.pound <= 0 && (input.down || input.actionPressed && input.down)) {
      P.pound = feel ? 0.22 : 0.02;
      P.vy = feel ? 2.2 : -8;
      emit('poundStart');
    } else if (input.downPressed && !P.onG && P.pound <= 0) {
      P.pound = feel ? 0.22 : 0.02;
      P.vy = feel ? 2.2 : -8;
      emit('poundStart');
    }

    let grav = P.vy > 0 ? (P.jumpHeld ? 34 : 52) : (feel ? 62 : 46);
    if (P.balloon && P.jumpHeld && P.floatT > 0) grav = 11;
    if (P.pound > 0 && P.pound <= 0.1) grav = 80;
    if (P.pound <= 0) P.vy -= grav * dt;
    const fallCap = feel ? -22 : -24;
    const riseCap = feel ? 18 : 24;
    if (P.vy < fallCap) P.vy = fallCap;
    if (P.vy > riseCap) P.vy = riseCap;

    P.wall = 0;
    if (!P.onG && P.vy < 0.2 && ax !== 0 && P.pound <= 0) {
      const limit = feel ? -3.4 : -3.1;
      if (ax > 0 && hitWall(P.x, P.y, P.w, P.h, 1)) { P.wall = 1; if (P.vy < limit) P.vy = limit; P.pose = 'slide'; }
      if (ax < 0 && hitWall(P.x, P.y, P.w, P.h, -1)) { P.wall = -1; if (P.vy < limit) P.vy = limit; P.pose = 'slide'; }
    }

    if (P.riding != null) {
      const m = movers[P.riding];
      P.x += m.x - m.px; P.y += m.y - m.py;
    }

    P.x += P.vx * dt;
    if (P.vx > 0 && hitWall(P.x, P.y, P.w, P.h, 1)) { P.x = Math.floor(P.x + P.w / 2) - P.w / 2 - 0.001; P.vx = 0; }
    if (P.vx < 0 && hitWall(P.x, P.y, P.w, P.h, -1)) { P.x = Math.floor(P.x - P.w / 2) + 1 + P.w / 2 + 0.001; P.vx = 0; }
    if (P.x < 0.6) { P.x = 0.6; P.vx = 0; }
    if (P.x > W - 1.2) P.x = W - 1.2;

    const wasG = P.onG;
    P.onG = false;
    P.y += P.vy * dt;
    if (P.vy > 0) {
      let hit = bumpHead(P.x, P.y, P.h, P.w);
      if (hit && cornerCorrect(P.face)) hit = bumpHead(P.x, P.y, P.h, P.w);
      if (hit) { P.y = hit.ty - P.h; P.vy = 0; bumpBlock(hit.tx, hit.ty); }
    } else {
      const gnd = groundAt(P.x, P.y, P.w);
      if (gnd > -100 && P.y <= gnd + 0.03) {
        const landV = P.vy;
        P.y = gnd; P.vy = 0; P.onG = true;
        if (!wasG) {
          P.squash = Math.min(0.42, 0.14 + Math.abs(landV) * 0.012);
          emit('land', { v: Math.abs(landV), x: P.x, y: P.y });
          if (P.pound > 0 || landV < -8) {
            const tx0 = Math.floor(P.x - 0.6), tx1 = Math.floor(P.x + 0.6);
            for (let tx = tx0; tx <= tx1; tx++) {
              const ty = Math.floor(P.y - 0.05);
              if (tile(tx, ty) === TILE.BRICK) breakBrick(tx, ty);
            }
            if (P.pound > 0) {
              emit('pound', { x: P.x, y: P.y });
              if (feat.shake) G.shake = 0.3;
            }
          }
          P.pound = 0;
          const bx = Math.floor(P.x);
          if (blooms.some(b => Math.abs(P.x - (b.x + 0.5)) < 0.62 && Math.abs(P.y - (b.y + 1)) < 0.2)) {
            P.vy = P.jumpHeld ? 19.2 : 16.4; P.onG = false;
            const bl = blooms.find(b => b.x === bx); if (bl) bl.bounce = 0.22;
            emit('bloom');
          }
        }
      }
    }
    standMovers();

    if (P.y < -0.4) die(true);
    const sty = Math.floor(P.y + 0.04);
    if (tile(Math.floor(P.x), sty) === TILE.SPIKE) hurt();

    for (const g of gems) if (!g.got && Math.hypot(P.x - g.x, P.y + 0.45 - g.y) < 0.72) { g.got = true; collectGem(g.x, g.y); }
    for (const p of pearls) if (!p.got && Math.hypot(P.x - p.x, P.y + 0.5 - p.y) < 0.9) {
      p.got = true; G.pearls[p.id] = true; G.score += 2000; emit('pearl', { x: p.x, y: p.y });
    }
    for (const u of pickups) {
      if (u.got) continue;
      u.t += dt;
      if (u.hover) u.y = (feat.level2 ? 3.7 : 3.85) + Math.sin(u.t * 3) * 0.1;
      else {
        u.vy -= 26 * dt; u.x += u.vx * dt; u.y += u.vy * dt;
        const gnd = groundAt(u.x, u.y, 0.45);
        if (gnd > -100 && u.y < gnd) { u.y = gnd; u.vy = 0; }
      }
      if (Math.hypot(P.x - u.x, P.y + 0.4 - u.y) < 0.8) {
        u.got = true; P.balloon = true; P.floatT = 2.8; G.score += 1000; emit('balloon');
      }
    }

    for (const c of L.checkpoints) {
      if (P.x > c.x && G.cp.id < c.id) { G.cp = { x: c.x, y: c.y, id: c.id }; emit('check'); }
    }

    if (P.x > L.goal.x - 0.8 && P.x < L.goal.x + 1 && P.y + P.h > L.goal.y + 1.1) {
      const h = Math.max(0, Math.min(1, (P.y + P.h - (L.goal.y + 1.1)) / L.goal.h));
      G.bellH = h; G.bonus = Math.round(1000 + h * 4000); G.score += G.bonus;
      G.mode = 'goal'; G.goalT = 0; emit('bell', { h });
    }

    if (P.hurtFace > 0) P.hurtFace -= dt;
    if (P.inv > 0) P.inv -= dt;
    if (P.flip > 0) P.flip -= dt;
    if (G.comboT > 0) G.comboT -= dt;
    P.squash += (0 - P.squash) * Math.min(1, dt * 10);
    P.stretch += (0 - P.stretch) * Math.min(1, dt * 8);
    P.run = Math.abs(P.vx);
    if (P.balloon && P.onG) P.floatT = Math.min(2.8, P.floatT + dt * 0.7);
    P.look += ((P.face * 0.07) - P.look) * Math.min(1, dt * 8);
    P.blink -= dt; if (P.blink < -0.1) P.blink = 2 + Math.random();

    if (P.pound > 0) P.pose = 'pound';
    else if (P.wall) P.pose = 'slide';
    else if (!P.onG && P.vy > 1) P.pose = 'jump';
    else if (!P.onG) P.pose = 'fall';
    else if (Math.abs(P.vx) > 1.1) P.pose = 'run';
    else P.pose = 'idle';

    G.section = sectionAt(L, P.x).id;
  }

  function stepEnemies(dt) {
    for (const e of enemies) {
      if (!e.alive) { e.dead += dt; e.y += e.vy * dt; e.vy -= 16 * dt; continue; }
      e.t += dt;
      if (e.squash > 0) e.squash -= dt * 3;
      if (e.type === 'wobblin' || (e.type === 'shellbug' && !e.shell)) {
        e.x += e.vx * dt;
        const ahead = e.x + Math.sign(e.vx) * 0.42;
        if (hitWall(e.x, e.y, e.w, e.h, Math.sign(e.vx)) || groundAt(ahead, e.y, 0.28) < e.y - 0.45) {
          e.vx *= -1; e.face = Math.sign(e.vx) || e.face;
        }
        const gnd = groundAt(e.x, e.y, e.w);
        if (gnd > -100) e.y = gnd;
      } else if (e.type === 'shellbug' && e.shell && e.kick) {
        e.x += e.vx * dt;
        if (hitWall(e.x, e.y, 0.6, 0.42, Math.sign(e.vx))) e.vx *= -1;
        const gnd = groundAt(e.x, e.y, 0.55);
        if (gnd > -100) e.y = gnd;
        for (const o of enemies) if (o !== e && o.alive && Math.hypot(o.x - e.x, o.y - e.y) < 0.7) killEnemy(o);
      } else if (e.type === 'petalmoth') {
        e.x += Math.sin(e.t * e.spd) * 1.6 * dt;
        e.y = e.oy + Math.sin(e.t * e.spd * 1.5) * e.amp;
      } else if (e.type === 'snapblossom') {
        const cycle = e.t % 2.3;
        e.h = cycle > 1.45 && cycle < 2.05 ? 1.5 : 0.86;
      }
      if (G.mode !== 'play' || P.inv > 0) continue;
      if (Math.abs(P.x - e.x) < 0.62 && P.y < e.y + e.h && P.y + P.h > e.y) {
        const stomping = P.vy < -1 && P.y > e.y + e.h * 0.32;
        if (e.type === 'snapblossom') { if (e.h > 1.05) hurt(); continue; }
        if (stomping) {
          if (e.type === 'shellbug' && !e.shell) { e.shell = true; e.vx = 0; e.h = 0.42; }
          else if (!(e.type === 'shellbug' && e.shell)) killEnemy(e);
          const bounce = (feat.feel && P.jumpHeld) ? 16.5 : 11.6;
          P.vy = bounce; P.onG = false;
          if (e.type === 'shellbug') { G.stomps++; emit('stomp', { x: e.x, y: e.y }); if (feat.juice2) G.stop = 3 / 60; }
        } else if (e.type === 'shellbug' && e.shell && !e.kick) {
          e.kick = 1; e.vx = (P.x < e.x ? 1 : -1) * 9; emit('kick');
        } else hurt();
      }
    }
  }

  function step(dt, input) {
    events.length = 0;
    if (G.mode === 'pause' || G.mode === 'results' || G.mode === 'over' || G.mode === 'title') return events;
    if (G.stop > 0) { G.stop -= dt; return events; }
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
      balloon: P.balloon, pound: P.pound > 0, wall: P.wall, lives: G.lives, gems: G.gems,
      score: G.score, stomps: G.stomps, jumps: G.jumps, deaths: G.deaths, timer: G.timer,
      playT: G.playT, pearls: G.pearls.slice(), won: G.won, section: G.section,
      bellH: G.bellH, bonus: G.bonus, cp: G.cp.id, shake: G.shake, pose: P.pose,
    };
  }

  let stuck = 0, lastX = 0, shaftDir = 1;
  function botInput() {
    const input = { x: 1, run: true, jump: false, jumpPressed: false, down: false, downPressed: false, actionPressed: false };
    if (G.mode !== 'play') return input;
    if (Math.abs(P.x - lastX) < 0.015) stuck += STEP; else stuck = 0;
    lastX = P.x;

    // wall shaft
    if (feat.level2 && P.x > 74 && P.x < 82.2 && P.y < 4.2) {
      input.x = 1; input.jump = false; input.jumpPressed = false;
      return input;
    }
    if (feat.level2 && P.x > 81.2 && P.x < 86.2 && P.y >= 10.1 && P.y < 12.2) {
      input.x = 1; input.jump = true;
      if (P.onG) input.jumpPressed = true;
      return input;
    }
    if (feat.level2 && P.x > 81.2 && P.x < 85.4 && P.y < 10.4) {
      if (P.wall) shaftDir = -P.wall;
      input.x = P.onG ? 1 : (P.wall || shaftDir);
      if (P.onG || P.wall || P.coyote > 0) { input.jump = true; input.jumpPressed = true; }
      if (!P.onG && P.vy > 0) input.jump = true;
      return input;
    }

    if (feat.level2 && P.y < 2.3 && P.x > 110 && P.x < 122) {
      input.x = 1; input.jump = true;
      if (P.onG || P.coyote > 0) input.jumpPressed = true;
      return input;
    }

    const look = P.x + 1.2;
    const gap = P.onG && groundAt(look, P.y + 0.05, 0.28) < P.y - 0.45;
    const wall = hitWall(P.x + 0.05, P.y, P.w, P.h, 1);
    let enemyNear = false;
    for (const e of enemies) {
      if (!e.alive) continue;
      if (e.x > P.x - 0.1 && e.x < P.x + 1.9 && Math.abs(e.y - P.y) < 1.4) enemyNear = true;
    }
    const pit = !P.onG && P.y < 2.2;
    const spike = tile(Math.floor(P.x + 1.1), Math.floor(P.y + 0.05)) === TILE.SPIKE;
    if (stuck > 1.2) { input.x = 1; input.jump = true; input.jumpPressed = !!P.onG; return input; }
    if ((gap || wall || enemyNear || pit || spike || stuck > 0.4) && (P.onG || P.coyote > 0 || P.wall || pit)) {
      input.jump = true; input.jumpPressed = true;
    }
    if (!P.onG && P.vy > 1) input.jump = true;
    if (P.balloon && !P.onG && P.y < 2.4) input.jump = true;
    if (feat.level2 && P.x > 418 && P.x < 428 && P.y < 5.6 && P.onG) {
      input.jump = true; input.jumpPressed = true;
    }
    if (P.x > L.goal.x - 2.4 && P.onG) { input.jump = true; input.jumpPressed = true; }
    if (P.x > L.goal.x - 1.2) input.jump = true;
    return input;
  }

  return {
    P, G, enemies, gems, pearls, gifts, blooms, movers, spins, pickups, events, feat,
    step, snapshot, botInput, resetPlayer, tile, level: L,
  };
}
