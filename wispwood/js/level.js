// WISPWOOD — The Heartwood. Original level data. 1 unit = 1 tile. y grows downward.
(function (root) {
  'use strict';
  var W = 340, H = 48;
  var g = new Uint8Array(W * H);
  function set(x, y, t) { if (x >= 0 && y >= 0 && x < W && y < H) g[y * W + x] = t; }
  function fill(x, y, w, h, t) {
    for (var yy = y; yy < y + h; yy++) for (var xx = x; xx < x + w; xx++) set(xx, yy, t);
  }
  function ground(x, w, top) { fill(x, top, w, H - top, 1); }
  function plat(x, y, w) { fill(x, y, w, 1, 2); }
  function solid(x, y, w, h) { fill(x, y, w, h, 1); }
  function thorn(x, y, w) { fill(x, y, w, 1, 3); }
  function carve(x, y, w, h) { fill(x, y, w, h, 0); }

  fill(0, 0, 2, H, 1);
  fill(W - 2, 0, 2, H, 1);
  fill(0, H - 1, W, 1, 1);

  // 1. Root ledge
  ground(2, 46, 36);
  carve(22, 36, 3, 4);
  thorn(22, 40, 3);
  plat(17, 33, 4);
  plat(30, 33, 3);

  // 2. Glowgrove
  ground(48, 16, 36);
  carve(64, 36, 4, 6);
  thorn(64, 42, 4);
  plat(64, 33, 3);
  ground(68, 24, 36);
  plat(73, 32, 4);
  plat(78, 30, 3);
  // wall shaft: doorway at the bottom, solid chimney above
  solid(82, 16, 2, 18);
  solid(90, 16, 2, 3);
  ground(82, 10, 36);
  plat(84, 33, 3);
  plat(87, 30, 3);
  plat(84, 27, 3);
  plat(87, 24, 3);
  plat(84, 21, 14);
  solid(98, 21, 1, 7);
  ground(92, 26, 34);
  plat(100, 31, 3);
  plat(108, 29, 4);
  // 3. Thornvine caverns
  ground(118, 14, 34);
  solid(118, 10, 66, 2);
  carve(132, 34, 5, 8);
  thorn(132, 38, 5);
  solid(132, 28, 5, 1);
  ground(137, 10, 34);
  plat(142, 31, 3);
  ground(147, 16, 34);
  plat(152, 30, 3);
  plat(158, 28, 3);
  ground(163, 21, 34);
  plat(170, 31, 3);
  plat(176, 29, 4);

  // 4. Flare shrine
  ground(184, 16, 34);
  carve(200, 34, 28, 8);
  thorn(200, 42, 28);
  ground(228, 18, 34);
  plat(232, 30, 4);

  // 5. Feather chasm
  ground(246, 10, 34);
  carve(256, 34, 36, 14);
  ground(292, 12, 34);

  // 6. The Rising — short hops up, then a high run to the heart
  ground(304, 8, 34);
  plat(311, 33, 4);
  plat(314, 32, 4);
  plat(317, 31, 4);
  plat(320, 30, 4);
  plat(323, 29, 4);
  plat(326, 28, 12);
  fill(326, 28, 14, 2, 1);
  fill(318, 44, 22, 2, 1);

  var ents = [];
  function E(t, x, y, extra) {
    var o = { t: t, x: x, y: y };
    if (extra) for (var k in extra) o[k] = extra[k];
    ents.push(o);
  }

  E('spawn', 8.2, 35.4);
  E('sign', 12.5, 35.2, { text: 'Move, then jump the little root-gap. The Heartwood is waiting.' });
  E('orb', 16.2, 35.2); E('orb', 18.6, 32.2); E('orb', 31.2, 32.2); E('orb', 38, 35.2);
  E('well', 44, 35.2);

  E('shrine', 51, 35.1, { ab: 'dj', name: 'Twinleaf', line: 'A second spark answers in the air. Jump again, and hold to living walls.' });
  E('orb', 56, 35.2); E('orb', 65.2, 32.2); E('orb', 74.5, 31.2); E('orb', 79, 29.2);
  E('orb', 86.2, 27.2); E('orb', 86.2, 23.2); E('orb', 86.2, 19.2);
  E('life', 94.2, 20.2);
  E('orb', 95.4, 20.2);
  E('well', 104, 33.2);
  E('orb', 109.6, 28.2); E('orb', 114, 33.2);

  E('shrine', 121, 33.1, { ab: 'dash', name: 'Rushlight', line: 'Light gathers at your heels. Dash on the ground, or in the air.' });
  E('sign', 125, 33.2, { text: 'Dash the broken span. Attack with a short spirit-blade.' });
  E('mite', 128.5, 32.2);
  E('orb', 133.2, 30.2);
  E('puff', 141, 33.2);
  E('orb', 149, 33.2); E('orb', 158.6, 27.2);
  E('mite', 166, 32.2);
  E('puff', 172, 33.2);
  E('energy', 177.6, 28.2);
  E('orb', 178.4, 28.2);
  E('well', 182, 33.2);

  E('shrine', 188, 33.1, { ab: 'flare', name: 'Flare Launch', line: 'Hold Launch near a lantern, drifting orb, or foe. Time slows. Aim, then release.' });
  E('lantern', 197.4, 31.5);
  E('lantern', 202.8, 30.0);
  E('lantern', 208.2, 29.0);
  E('lantern', 213.6, 28.6);
  E('lantern', 219.0, 28.8);
  E('lantern', 224.2, 30.0);
  E('lantern', 228.6, 31.6);
  E('orb', 208.2, 27.2); E('orb', 213.6, 26.8); E('orb', 219.0, 27.0);
  E('well', 236, 33.2);
  E('orb', 233.2, 29.2);

  E('shrine', 249, 33.1, { ab: 'glide', name: 'Nox Feather', line: 'Nox offers a dusk feather. Hold Jump as you fall to glide. Updrafts lift you.' });
  E('updraft', 264, 40, { h: 22 });
  E('updraft', 274, 40, { h: 24 });
  E('updraft', 284, 40, { h: 22 });
  E('orb', 264, 22); E('orb', 274, 18); E('orb', 284, 22);
  E('well', 298, 33.2);

  E('sign', 306, 33.2, { text: 'When the rising light comes, climb and keep moving.' });
  E('well', 306.2, 33.2);
  E('orb', 312.4, 32.2); E('orb', 315.4, 31.2); E('orb', 318.4, 30.2); E('orb', 321.4, 29.2); E('orb', 324.4, 28.2);
  E('well', 328.2, 27.2);
  E('orb', 331.2, 27.2);
  E('well', 333.4, 27.2);
  E('heart', 336.2, 27.15);

  var sections = [
    { id: 1, name: 'Root Ledge', x0: 0, x1: 48 },
    { id: 2, name: 'Glowgrove', x0: 48, x1: 118 },
    { id: 3, name: 'Thornvine Caverns', x0: 118, x1: 184 },
    { id: 4, name: 'Flare Shrine', x0: 184, x1: 246 },
    { id: 5, name: 'Feather Chasm', x0: 246, x1: 304 },
    { id: 6, name: 'The Rising', x0: 304, x1: 330 },
    { id: 7, name: 'Heart of the Tree', x0: 330, x1: 340 }
  ];

  var route = [
    { x: 21.2, y: 35.4, jump: 1 },
    { x: 44, y: 35.4 },
    { x: 51, y: 35.4 },
    { x: 63.2, y: 35.4, jump: 1, djump: 1 },
    { x: 80, y: 35.4 },
    { x: 86.6, y: 20.5, climb: 1 },
    { x: 94.2, y: 20.4, secret: 1 },
    { x: 100, y: 33.2 },
    { x: 121, y: 33.2 },
    { x: 131.2, y: 33.2, jump: 1, dash: 1 },
    { x: 150, y: 33.2, fight: 1 },
    { x: 182, y: 33.2, fight: 1 },
    { x: 188, y: 33.2 },
    { x: 197.2, y: 31.6, launch: { ax: 0.96, ay: -0.26 } },
    { x: 202.6, y: 30.1, launch: { ax: 0.97, ay: -0.16 } },
    { x: 208.0, y: 29.1, launch: { ax: 0.98, ay: -0.06 } },
    { x: 213.4, y: 28.7, launch: { ax: 0.98, ay: 0.04 } },
    { x: 218.8, y: 28.9, launch: { ax: 0.97, ay: 0.14 } },
    { x: 224.0, y: 30.1, launch: { ax: 0.95, ay: 0.22 } },
    { x: 228.4, y: 31.7, launch: { ax: 0.9, ay: 0.2 } },
    { x: 236, y: 33.2 },
    { x: 249, y: 33.2 },
    { x: 254.5, y: 33.2, jump: 1, glide: 1 },
    { x: 298, y: 33.2, glide: 1 },
    { x: 306, y: 33.2 },
    { x: 327, y: 27.4, climb: 1, escape: 1 },
    { x: 333, y: 27.2 },
    { x: 336.1, y: 27.1 }
  ];

  root.WW_LEVEL = {
    W: W, H: H, grid: g, ents: ents, sections: sections, route: route,
    escape: { triggerX: 304.4, startY: 46.6, speed: 0.72, killPad: 0.15, waveX: 296 },
    totalOrbs: ents.filter(function (e) { return e.t === 'orb'; }).length,
    totalSecrets: 2
  };
})(typeof window !== 'undefined' ? window : globalThis);
