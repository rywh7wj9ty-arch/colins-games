// Puffland v1.1 level: Dewdrop Meadow, one taught course.
export const TILE = {
  EMPTY: 0, GROUND: 1, BRICK: 2, GIFT: 3, USED: 4, BLOOM: 5,
  CAVE: 6, CLOUD: 7, SLOPE_R: 8, SLOPE_L: 9, SPIKE: 10,
};

export const W = 448;
export const H = 18;

export function buildLevel() {
  const t = new Uint8Array(W * H);
  const set = (x, y, v) => { if (x >= 0 && x < W && y >= 0 && y < H) t[y * W + x] = v; };
  const get = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : t[y * W + x];
  const fill = (x0, x1, y0, y1, v) => { for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) set(x, y, v); };
  const ground = (x0, x1, top, kind = TILE.GROUND) => fill(x0, x1, 0, top, kind);

  const L = {
    W, H, t, get, set,
    gems: [], enemies: [], gifts: [], pearls: [], blooms: [],
    movers: [], spins: [], checkpoints: [], deco: [],
    start: { x: 3.2, y: 3 },
    goal: { x: 432.2, y: 3, h: 8.2 },
    sections: [
      { id: 'intro', x0: 0, x1: 48, name: 'Dewdrop Meadow' },
      { id: 'stomp', x0: 48, x1: 78, name: 'Bounce Path' },
      { id: 'shaft', x0: 78, x1: 104, name: 'Echo Shaft' },
      { id: 'pound', x0: 104, x1: 138, name: 'Crumb Cellar' },
      { id: 'float', x0: 138, x1: 186, name: 'Balloon Rise' },
      { id: 'grotto', x0: 186, x1: 268, name: 'Gleam Grotto' },
      { id: 'finale', x0: 268, x1: 400, name: 'Skyferry Run' },
      { id: 'goal', x0: 400, x1: 448, name: 'Sun Bell Hill' },
    ],
  };

  const gem = (x, y) => L.gems.push({ x, y, got: false });
  const gemArc = (x0, n, y, h) => {
    for (let i = 0; i < n; i++) {
      const k = n === 1 ? 0.5 : i / (n - 1);
      gem(x0 + i * 0.9, y + Math.sin(k * Math.PI) * h);
    }
  };
  const gift = (x, y, content) => { set(x, y, TILE.GIFT); L.gifts.push({ x, y, content, used: false, bump: 0 }); };
  const brick = (x, y) => set(x, y, TILE.BRICK);
  const bloom = (x, y) => { set(x, y, TILE.BLOOM); L.blooms.push({ x, y, bounce: 0 }); };
  const enemy = (type, x, y, extra = {}) => L.enemies.push({ type, x, y, ...extra });
  const pearl = (x, y, id) => L.pearls.push({ x, y, id, got: false });
  const mover = (x, y, w, axis, amp, spd, phase = 0) => L.movers.push({ x, y, w, h: 0.42, axis, amp, spd, phase, ox: x, oy: y });

  // 1. Safe intro
  ground(0, 40, 3);
  gemArc(6, 5, 4.5, 1.0);
  gift(12, 6, 'gem'); gift(14, 6, 'gem'); gift(16, 6, 'gem');
  decoSafe(L);

  // 2. First enemy, then a stomp chain
  ground(40, 74, 3);
  enemy('wobblin', 46.5, 3);
  gem(50, 4.6);
  enemy('wobblin', 54.2, 3);
  enemy('wobblin', 56.4, 3);
  enemy('wobblin', 58.6, 3);
  gemArc(54, 4, 5.4, 1.1);
  enemy('shellbug', 66.5, 3);
  L.checkpoints.push({ x: 71.5, y: 3, id: 0 });

  // 3. Wall-jump shaft. Floor stays so a miss is recoverable, shaft is the taught route.
  ground(74, 104, 3);
  fill(80, 81, 5, 11, TILE.GROUND);
  fill(85, 86, 3, 10, TILE.GROUND);
  gem(83, 6.2); gem(83, 8.2); gem(83, 9.6);
  fill(86, 96, 10, 11, TILE.GROUND);
  gemArc(88, 5, 11.6, 0.6);
  pearl(91, 12.3, 0);
  // drop back to the path
  fill(96, 100, 8, 9, TILE.GROUND);
  fill(100, 104, 5, 6, TILE.GROUND);

  // 4. Ground-pound secret
  ground(104, 138, 3);
  for (let x = 112; x <= 116; x++) { set(x, 2, TILE.BRICK); set(x, 1, TILE.EMPTY); set(x, 0, TILE.CAVE); }
  fill(111, 118, 0, 1, TILE.CAVE);
  pearl(114.5, 1.7, 1);
  gem(113.2, 1.8); gem(116.2, 1.8);
  fill(117, 121, 1, 3, TILE.GROUND);
  enemy('snapblossom', 128.5, 3);
  L.checkpoints.push({ x: 134.5, y: 3, id: 1 });

  // 5. Power-up and floating route
  ground(138, 186, 3);
  gift(144, 6, 'balloon');
  fill(152, 160, 4, 5, TILE.CLOUD);
  fill(160, 168, 5, 6, TILE.CLOUD);
  fill(168, 176, 4, 5, TILE.CLOUD);
  fill(176, 186, 5, 6, TILE.CLOUD);
  gem(156.5, 6.2); gem(164.5, 8.2); gem(173, 7.2);
  enemy('petalmoth', 165, 9.2, { amp: 0.7, spd: 1.3 });
  bloom(141, 3);

  // 6. Enclosed cave
  ground(186, 268, 3, TILE.CAVE);
  fill(186, 268, 14, 18, TILE.CAVE);
  fill(186, 190, 8, 14, TILE.CAVE);
  fill(196, 200, 3, 6, TILE.CAVE);
  gem(198, 7.1);
  enemy('wobblin', 206.5, 3);
  set(214, 3, TILE.SPIKE);
  fill(218, 223, 5, 6, TILE.CAVE);
  gem(220.5, 7.2);
  mover(228, 4.6, 2.4, 'y', 1.4, 0.85);
  enemy('shellbug', 238.5, 3);
  fill(244, 249, 6, 7, TILE.CAVE);
  pearl(246.5, 8.0, 2);
  bloom(242, 3);
  enemy('petalmoth', 256, 8.0, { amp: 0.8, spd: 1.4 });
  L.checkpoints.push({ x: 262.5, y: 3, id: 2 });
  gemArc(258, 4, 4.6, 0.7);

  // 7. Moving-platform finale, with catch clouds so a miss is not a softlock
  ground(268, 278, 3);
  fill(278, 346, 1, 2, TILE.CLOUD);
  fill(278, 346, 3, 4, TILE.CLOUD);
  mover(292, 5.4, 2.8, 'x', 1.4, 0.55);
  mover(318, 5.6, 2.8, 'y', 0.8, 0.6, 0.6);
  enemy('petalmoth', 308, 8.4, { amp: 0.6, spd: 1.2 });
  gem(283, 5.3); gem(298.5, 6.3); gem(314, 5.3); gem(333, 6.3);
  ground(346, 400, 3);
  L.checkpoints.push({ x: 352.5, y: 3, id: 3 });

  // 8. Goal
  ground(400, 448, 3);
  enemy('shellbug', 408.5, 3);
  enemy('wobblin', 416.2, 3);
  gemArc(404, 6, 4.6, 1.0);
  gift(420, 6, 'gem');
  fill(424, 428, 5, 6, TILE.CLOUD);

  decorate(L);
  return L;
}

function decoSafe(L) {
  L.deco.push({ kind: 'sign', x: 5.2, y: 3, s: 1 });
}

function decorate(L) {
  const deco = (kind, x, y, s = 1) => L.deco.push({ kind, x, y, s });
  for (let x = 2; x < 446; x += 3) {
    const top = surfaceTop(L, x);
    if (top <= 0) continue;
    if (x >= 186 && x < 268) {
      if (x % 4 === 2) deco('crystal', x + 0.3, top, 0.9);
      if (x % 8 === 0) deco('lantern', x + 0.5, top, 1);
      continue;
    }
    if (x >= 268 && x < 346) continue;
    if (x % 8 === 2) deco('bush', x + 0.2, top, 1);
    else if (x % 8 === 4) deco('flower', x + 0.4, top, 0.95);
    else if (x % 8 === 6) deco('tuft', x + 0.15, top, 1);
    if (x % 12 === 0) deco('fence', x + 0.2, top, 1);
    if (x % 16 === 6) deco('butterfly', x + 0.5, top + 1.4, 1);
  }
  [8, 26, 44, 64, 110, 140, 350, 372, 410, 428].forEach((x, i) => {
    const top = surfaceTop(L, x);
    if (top > 0) deco('tree', x, top, 0.95 + (i % 3) * 0.08);
  });
  deco('sign', 42, 3, 1);
  deco('sign', 140, 3, 1);
  deco('sign', 348, 3, 1);
}

export function surfaceTop(L, x) {
  const tx = Math.max(0, Math.min(L.W - 1, Math.floor(x)));
  for (let y = L.H - 1; y >= 0; y--) {
    const v = L.t[y * L.W + tx];
    if (v === TILE.GROUND || v === TILE.CAVE || v === TILE.CLOUD || v === TILE.BLOOM || v === TILE.BRICK || v === TILE.SLOPE_R || v === TILE.SLOPE_L) return y + 1;
  }
  return 0;
}

export function sectionAt(L, x) {
  for (const s of L.sections) if (x >= s.x0 && x < s.x1) return s;
  return L.sections[L.sections.length - 1];
}
