// Puffland level: Dewdrop Meadow. Original layout, y-up tile grid.
export const TILE = {
  EMPTY: 0, GROUND: 1, BRICK: 2, GIFT: 3, USED: 4, BLOOM: 5,
  CAVE: 6, CLOUD: 7, SLOPE_R: 8, SLOPE_L: 9, SPIKE: 10,
};

export const W = 328;
export const H = 16;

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
    goal: { x: 316.4, y: 3, h: 8.2 },
    sections: [
      { id: 'meadow', x0: 0, x1: 92, name: 'Dewdrop Meadow' },
      { id: 'grove', x0: 92, x1: 154, name: 'Bounce Grove' },
      { id: 'grotto', x0: 154, x1: 214, name: 'Gleam Grotto' },
      { id: 'sky', x0: 214, x1: 300, name: 'Puffsky Rise' },
      { id: 'goal', x0: 300, x1: 328, name: 'Sun Bell Hill' },
    ],
  };

  const gem = (x, y) => L.gems.push({ x, y, got: false });
  const gemArc = (x0, n, y, h) => {
    for (let i = 0; i < n; i++) {
      const k = n === 1 ? 0.5 : i / (n - 1);
      gem(x0 + i, y + Math.sin(k * Math.PI) * h);
    }
  };
  const gift = (x, y, content) => { set(x, y, TILE.GIFT); L.gifts.push({ x, y, content, used: false, bump: 0 }); };
  const brick = (x, y) => set(x, y, TILE.BRICK);
  const bloom = (x, y) => { set(x, y, TILE.BLOOM); L.blooms.push({ x, y, bounce: 0 }); };
  const enemy = (type, x, y, extra = {}) => L.enemies.push({ type, x, y, ...extra });
  const pearl = (x, y, id) => L.pearls.push({ x, y, id, got: false });
  const mover = (x, y, w, axis, amp, spd, phase = 0) => L.movers.push({ x, y, w, h: 0.42, axis, amp, spd, phase, ox: x, oy: y });
  const spin = (x, y, len, spd) => L.spins.push({ x, y, len, spd, ang: 0 });

  // ----- Opening meadow -----
  ground(0, 30, 3);
  gemArc(6, 5, 4.4, 1.1);
  gift(11, 6, 'gem'); gift(13, 6, 'balloon'); gift(15, 6, 'gem');
  brick(18, 6); brick(19, 6); brick(20, 6);
  enemy('wobblin', 22.5, 3);
  bloom(26, 3);
  gem(26.5, 5.4); gem(27.5, 6.2);

  // gentle hill
  ground(30, 34, 3);
  set(34, 3, TILE.SLOPE_R); fill(34, 35, 0, 3, TILE.GROUND);
  ground(35, 42, 4);
  set(42, 3, TILE.SLOPE_L); fill(42, 43, 0, 3, TILE.GROUND);
  ground(43, 56, 3);
  enemy('wobblin', 36.6, 4);
  enemy('shellbug', 48.4, 3);
  gemArc(44, 4, 5.1, 0.8);
  gift(51, 6, 'gem');
  // hidden pearl 1: bounce bloom up to a high puff
  bloom(53, 3);
  fill(54, 58, 8, 9, TILE.CLOUD);
  pearl(56, 9.6, 0);
  gem(55.2, 10.4); gem(56.8, 10.4);

  // first gap with a helper cloud
  ground(56, 60, 3);
  fill(61, 64, 4, 5, TILE.CLOUD);
  gem(62.5, 6.1);
  ground(65, 92, 3);
  enemy('wobblin', 68.4, 3);
  enemy('snapblossom', 74.5, 3);
  gift(78, 6, 'gem'); brick(79, 6); gift(80, 6, 'gem');
  L.checkpoints.push({ x: 84.5, y: 3, id: 0 });
  enemy('petalmoth', 88.2, 6.4, { amp: 1.1, spd: 1.4 });
  gemArc(86, 5, 4.6, 1.2);

  // ----- Bounce Grove -----
  ground(92, 104, 3);
  bloom(96, 3); bloom(99, 3);
  gem(96.5, 6.2); gem(99.5, 6.4);
  enemy('shellbug', 102.2, 3);

  // brook: floating islands
  fill(105, 110, 3, 4, TILE.CLOUD);
  fill(111, 115, 4, 5, TILE.CLOUD);
  fill(116, 122, 3, 4, TILE.CLOUD);
  gem(107.5, 5.2); gem(112.5, 7.2); gem(118, 5.2);
  enemy('petalmoth', 113, 8.1, { amp: 0.8, spd: 1.7 });
  ground(122, 154, 3);
  mover(124, 4.2, 2.4, 'x', 2.2, 0.7);
  gem(126.2, 5.6);
  enemy('wobblin', 132.4, 3);
  enemy('snapblossom', 138.5, 3);
  brick(141, 6); brick(142, 6); gift(143, 6, 'balloon'); brick(144, 6);
  L.checkpoints.push({ x: 148.5, y: 3, id: 1 });
  gemArc(149, 4, 4.5, 0.9);

  // ----- Gleam Grotto (bright crystal cave) -----
  ground(154, 214, 3, TILE.CAVE);
  fill(154, 214, 13, 16, TILE.CAVE);
  // entrance arch
  fill(154, 157, 8, 13, TILE.CAVE);
  fill(160, 164, 7, 8, TILE.CAVE);
  gem(162, 9.1);
  enemy('wobblin', 166.4, 3);
  set(170, 3, TILE.SPIKE); set(171, 3, TILE.SPIKE);
  fill(173, 177, 5, 6, TILE.CAVE);
  gem(175, 7.1);
  mover(179, 4.4, 2.2, 'y', 1.6, 0.9);
  enemy('shellbug', 186.2, 3);
  set(190, 3, TILE.SPIKE);
  fill(192, 196, 6, 7, TILE.CAVE);
  // hidden pearl 2 in a high grotto nook
  fill(197, 201, 9, 10, TILE.CAVE);
  pearl(199, 10.6, 1);
  bloom(196, 3);
  enemy('petalmoth', 204, 7.2, { amp: 1.0, spd: 1.5 });
  gift(207, 6, 'gem');
  L.checkpoints.push({ x: 210.5, y: 3, id: 2 });
  gemArc(208, 4, 4.6, 0.8);

  // ----- Puffsky Rise -----
  ground(214, 228, 3);
  fill(229, 240, 2, 3, TILE.CLOUD);
  fill(242, 254, 2, 3, TILE.CLOUD);
  fill(256, 268, 3, 4, TILE.CLOUD);
  fill(270, 282, 2, 3, TILE.CLOUD);
  fill(284, 294, 2, 3, TILE.CLOUD);
  gem(233, 4.4); gem(247, 4.4); gem(261, 5.4); gem(276, 4.4);
  enemy('petalmoth', 247, 6.6, { amp: 0.6, spd: 1.3 });
  spin(250, 5.2, 2.8, 0.8);
  mover(273, 4.4, 2.2, 'x', 1.4, 0.7);
  enemy('wobblin', 261.4, 4);
  fill(266, 270, 9, 10, TILE.CLOUD);
  pearl(268, 10.6, 2);
  bloom(264, 3);
  enemy('petalmoth', 278, 6.5, { amp: 0.5, spd: 1.5 });
  spin(288, 5.0, 2.6, -0.85);
  ground(294, 328, 3);
  L.checkpoints.push({ x: 216.5, y: 3, id: 3 });
  L.checkpoints.push({ x: 296.5, y: 3, id: 4 });

  // ----- Goal hill -----
  enemy('shellbug', 302.4, 3);
  enemy('wobblin', 307.2, 3);
  gemArc(300, 6, 4.6, 1.0);
  gift(309, 6, 'gem');
  fill(312, 315, 5, 6, TILE.CLOUD);
  gem(313.5, 7.2);

  // decorations kept off the walking lane
  const deco = (kind, x, y, s = 1) => L.deco.push({ kind, x, y, s });
  for (let x = 2; x < 326; x += 2) {
    const top = surfaceTop(L, x);
    if (top <= 0) continue;
    if (x > 154 && x < 214) {
      if (x % 4 === 2) deco('crystal', x + 0.35, top, 0.85 + (x % 5) * 0.06);
      continue;
    }
    if (x > 214 && x < 294) continue;
    if (x % 8 === 2) deco('bush', x + 0.25, top, 0.95 + (x % 4) * 0.06);
    else if (x % 8 === 4) deco('flower', x + 0.45, top, 0.9);
    else if (x % 8 === 6) deco('tuft', x + 0.2, top, 1);
    if (x % 14 === 0) deco('fence', x + 0.2, top, 1);
  }
  deco('tree', 8, 3, 1.15);
  deco('tree', 28, 3, 0.95);
  deco('tree', 46, 3, 1.0);
  deco('tree', 72, 3, 1.1);
  deco('tree', 90, 3, 1.2);
  deco('tree', 132, 3, 1.0);
  deco('tree', 150, 3, 1.05);
  deco('tree', 300, 3, 1.1);
  deco('tree', 318, 3, 0.95);
  deco('sign', 5.2, 3, 1);
  deco('sign', 86, 3, 1);
  deco('sign', 148, 3, 1);
  deco('sign', 298, 3, 1);

  return L;
}

export function surfaceTop(L, x) {
  const tx = Math.max(0, Math.min(L.W - 1, Math.floor(x)));
  for (let y = L.H - 1; y >= 0; y--) {
    const v = L.t[y * L.W + tx];
    if (v === TILE.GROUND || v === TILE.CAVE || v === TILE.CLOUD || v === TILE.BLOOM || v === TILE.SLOPE_R || v === TILE.SLOPE_L) return y + 1;
  }
  return 0;
}

export function sectionAt(L, x) {
  for (const s of L.sections) if (x >= s.x0 && x < s.x1) return s;
  return L.sections[L.sections.length - 1];
}
