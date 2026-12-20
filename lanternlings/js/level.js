// Glowmoth Hollow — one demo level. y grows downward.
(function (root) {
  'use strict';

  var GY = 980; // meadow / canopy ground top

  function plat(x, y, w, h, extra) {
    var p = { x: x, y: y, w: w, h: h || 48, kind: 'moss' };
    if (extra) for (var k in extra) p[k] = extra[k];
    return p;
  }

  var platforms = [
    // 1. Meadow
    plat(0, GY, 620, 220, { kind: 'meadow' }),
    plat(700, GY, 860, 220, { kind: 'meadow' }),
    plat(430, 900, 150, 22, { oneWay: true, kind: 'leaf' }),
    plat(980, 888, 170, 22, { oneWay: true, kind: 'leaf' }),
    plat(1188, 812, 150, 22, { oneWay: true, kind: 'leaf' }), // charm 1 perch

    // 2. Creek
    plat(1560, GY, 150, 220, { kind: 'bank' }),
    plat(1624, 892, 86, 22, { oneWay: true, kind: 'leaf' }), // swing stump
    plat(1904, GY, 514, 220, { kind: 'bank' }),
    plat(1796, 908, 70, 18, { kind: 'stone' }), // mid-creek stone, safety

    // 3. Pulley garden + lever
    plat(2418, GY, 270, 220, { kind: 'moss' }),
    plat(2688, 1088, 92, 36, { kind: 'pit' }), // pit floor, jumpable so it never traps
    plat(2704, 1028, 64, 18, { oneWay: true, kind: 'stone' }),
    plat(2780, GY, 158, 220, { kind: 'moss' }),
    plat(2920, 860, 250, 26, { oneWay: true, kind: 'leaf' }), // high ledge the pulley reaches
    plat(3170, GY, 520, 220, { kind: 'moss' }),
    plat(3520, 900, 28, 80, { kind: 'gate', gate: true }),

    // 4. Waterfall terraces
    plat(3690, GY, 220, 220, { kind: 'wet' }),
    plat(3940, 940, 170, 28, { kind: 'wet' }),
    plat(4140, 900, 170, 28, { kind: 'wet' }),
    plat(4340, 940, 170, 28, { kind: 'wet' }),
    plat(4540, 970, 120, 28, { kind: 'wet' }),
    plat(4640, 980, 280, 180, { kind: 'wet' }),
    plat(4920, 1040, 220, 160, { kind: 'moss' }),

    // 5. Hollow tree climb
    plat(5140, 1100, 460, 80, { kind: 'bark' }),
    plat(5110, 430, 28, 560, { kind: 'bark' }),
    plat(5588, 470, 28, 560, { kind: 'bark' }),
    plat(5148, 1012, 230, 22, { oneWay: true, kind: 'bark' }),
    plat(5348, 932, 230, 22, { oneWay: true, kind: 'bark' }),
    plat(5148, 852, 230, 22, { oneWay: true, kind: 'bark' }),
    plat(5348, 772, 230, 22, { oneWay: true, kind: 'bark' }),
    plat(5148, 692, 230, 22, { oneWay: true, kind: 'bark' }),
    plat(5348, 612, 230, 22, { oneWay: true, kind: 'bark' }),
    plat(5148, 532, 230, 22, { oneWay: true, kind: 'bark' }),
    plat(5348, 456, 230, 22, { oneWay: true, kind: 'bark' }),
    plat(5068, 800, 96, 20, { oneWay: true, kind: 'bark' }), // charm 3 nook
    plat(5488, 430, 280, 28, { kind: 'bark' }), // crown landing

    // 6. Finale canopy
    plat(5748, 430, 2500, 70, { kind: 'canopy' }),
    plat(8180, 200, 40, 240, { kind: 'canopy' }),
    plat(6120, 360, 160, 20, { oneWay: true, kind: 'leaf' }),
    plat(6680, 350, 160, 20, { oneWay: true, kind: 'leaf' }),
    plat(7240, 360, 180, 20, { oneWay: true, kind: 'leaf' })
  ];

  var waters = [
    { x: 1710, y: 1048, w: 194, h: 180, kind: 'creek' },
    { x: 3910, y: 1088, w: 730, h: 180, kind: 'fall' },
    { x: 5560, y: 1180, w: 200, h: 80, kind: 'pool' }
  ];

  var pegs = [
    { x: 1848, y: 812, r: 11, id: 'creek' },
    { x: 2762, y: 792, r: 12, id: 'pulley' },
    { x: 4070, y: 742, r: 11, id: 'fall1' },
    { x: 4296, y: 700, r: 11, id: 'fall2' },
    { x: 4524, y: 742, r: 11, id: 'fall3' },
    { x: 5288, y: 900, r: 10, id: 'tree1' },
    { x: 5288, y: 740, r: 10, id: 'tree2' },
    { x: 5288, y: 580, r: 10, id: 'tree3' }
  ];

  var levers = [
    { x: 3348, y: GY - 36, w: 36, h: 36, id: 'gate' }
  ];

  var flowers = [
    { x: 6040, y: 400, r: 26, id: 0 },
    { x: 6288, y: 400, r: 26, id: 1 },
    { x: 6520, y: 400, r: 26, id: 2 },
    { x: 6768, y: 400, r: 26, id: 3 },
    { x: 7008, y: 400, r: 26, id: 4 },
    { x: 7248, y: 400, r: 26, id: 5 },
    { x: 7488, y: 400, r: 26, id: 6 }
  ];

  // 30 glimmer motes
  var motes = [
    { x: 220, y: 930 }, { x: 340, y: 930 }, { x: 500, y: 860 },
    { x: 640, y: 930 }, { x: 820, y: 930 }, { x: 1040, y: 848 },
    { x: 1320, y: 930 }, { x: 1480, y: 930 },
    { x: 1848, y: 860 }, { x: 2060, y: 930 }, { x: 2220, y: 930 },
    { x: 2360, y: 930 },
    { x: 2540, y: 930 }, { x: 2762, y: 860 }, { x: 3020, y: 808 },
    { x: 3220, y: 930 }, { x: 3440, y: 930 },
    { x: 3780, y: 930 }, { x: 4030, y: 880 }, { x: 4250, y: 830 },
    { x: 4480, y: 880 }, { x: 4760, y: 930 },
    { x: 5240, y: 1040 }, { x: 5420, y: 880 }, { x: 5240, y: 640 },
    { x: 5420, y: 500 },
    { x: 5900, y: 390 }, { x: 6400, y: 390 }, { x: 6900, y: 390 },
    { x: 7420, y: 390 }
  ];

  var charms = [
    { x: 1258, y: 772, id: 0, name: 'Meadow Charm' },
    { x: 3036, y: 808, id: 1, name: 'Pulley Charm' },
    { x: 5128, y: 760, id: 2, name: 'Hollow Charm' }
  ];

  var lanterns = [
    { x: 140, y: GY, id: 0, name: 'Meadow Lantern' },
    { x: 1488, y: GY, id: 1, name: 'Creek Lantern' },
    { x: 2060, y: GY, id: 2, name: 'Far Bank Lantern' },
    { x: 2488, y: GY, id: 3, name: 'Garden Lantern' },
    { x: 3220, y: GY, id: 4, name: 'Gate Lantern' },
    { x: 3720, y: GY, id: 5, name: 'Falls Lantern' },
    { x: 4780, y: 980, id: 6, name: 'Pool Lantern' },
    { x: 5220, y: 1100, id: 7, name: 'Root Lantern' },
    { x: 5560, y: 430, id: 8, name: 'Crown Lantern' },
    { x: 6400, y: 430, id: 9, name: 'Canopy Lantern' },
    { x: 7360, y: 430, id: 10, name: 'Moth Lantern' }
  ];

  var winds = [
    { x: 3920, y: 640, w: 780, h: 420, fx: 210, fy: -30 }
  ];

  var inks = [
    { x: 1680, y: 760, w: 360, h: 280 },
    { x: 2620, y: 760, w: 280, h: 420 },
    { x: 3880, y: 620, w: 860, h: 460 },
    { x: 5120, y: 420, w: 460, h: 720 },
    { x: 5980, y: 240, w: 1700, h: 260 }
  ];

  var hints = [
    { x: 200, y: 900, t: 'Walk together. The thread keeps you close.' },
    { x: 500, y: 860, t: 'Jump the little gap.' },
    { x: 1100, y: 860, t: 'Tap Swap — your partner becomes the light that leads.' },
    { x: 1680, y: 900, t: 'Swing! Your partner holds the thread.' },
    { x: 2700, y: 900, t: 'Drape the thread over the peg to lift your friend.' },
    { x: 3260, y: 920, t: 'A lever. Grab it, or just brush past.' },
    { x: 4000, y: 860, t: 'The falls are loud. Swing through the gusts.' },
    { x: 5260, y: 980, t: 'Climb the hollow tree. Leapfrog, swap, rise.' },
    { x: 6000, y: 380, t: 'Thread the lantern flowers. Wake the Great Moth.' }
  ];

  var sections = [
    { id: 'meadow', name: 'Glowmoth Meadow', x0: 0, x1: 1560, camX: 420, camY: 860 },
    { id: 'creek', name: 'Lantern Creek', x0: 1560, x1: 2420, camX: 1860, camY: 860 },
    { id: 'pulley', name: 'Peg Garden', x0: 2420, x1: 3690, camX: 3000, camY: 860 },
    { id: 'falls', name: 'Whisper Falls', x0: 3690, x1: 5140, camX: 4300, camY: 820 },
    { id: 'tree', name: 'Hollow Tree', x0: 5140, x1: 5750, camX: 5340, camY: 760 },
    { id: 'finale', name: 'Great Moth Canopy', x0: 5750, x1: 7900, camX: 6800, camY: 340 }
  ];

  root.LL_LEVEL = {
    name: 'Glowmoth Hollow',
    w: 8300,
    h: 1400,
    gy: GY,
    spawn: { x: 180, y: GY - 15 },
    spawn2: { x: 214, y: GY - 15 },
    platforms: platforms,
    waters: waters,
    pegs: pegs,
    levers: levers,
    flowers: flowers,
    motes: motes,
    charms: charms,
    lanterns: lanterns,
    winds: winds,
    inks: inks,
    hints: hints,
    sections: sections,
    moth: { x: 7680, y: 300 },
    gate: { x: 3520, y: 900, w: 28, h: 80 },
    killY: 1160
  };
})(typeof window !== 'undefined' ? window : globalThis);
