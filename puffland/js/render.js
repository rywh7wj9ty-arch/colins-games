// Puffland 2.5D renderer: saturated candy plastics, pulled-back camera, distinct sections.
import * as THREE from '../vendor/three/three.module.js';
import { TILE, W, H } from './level.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, k) => a + (b - a) * k;
const rnd = (a, b) => a + Math.random() * (b - a);

function rbox(w, h, d, r, s = 3) {
  const g = new THREE.BoxGeometry(w, h, d, s * 2, s * 2, s * 2);
  const p = g.attributes.position, v = new THREE.Vector3(), inner = new THREE.Vector3();
  const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    inner.set(clamp(v.x, -hx, hx), clamp(v.y, -hy, hy), clamp(v.z, -hz, hz));
    v.sub(inner).normalize().multiplyScalar(r).add(inner);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

const gloss = (color, o = {}) => new THREE.MeshPhysicalMaterial(Object.assign({
  color, roughness: 0.18, metalness: 0.02, clearcoat: 1, clearcoatRoughness: 0.08,
}, o));
const plastic = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({
  color, roughness: 0.42, metalness: 0.02,
}, o));

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function skyTexture(kind) {
  return canvasTex(8, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    if (kind === 'grotto') {
      g.addColorStop(0, '#1f6f9a');
      g.addColorStop(0.45, '#2f93b4');
      g.addColorStop(1, '#5ec4c8');
    } else if (kind === 'sky') {
      g.addColorStop(0, '#0d62e0');
      g.addColorStop(0.4, '#1f86f2');
      g.addColorStop(1, '#7ec8ff');
    } else {
      g.addColorStop(0, '#1470ea');
      g.addColorStop(0.38, '#2b8ef5');
      g.addColorStop(0.72, '#62b6ff');
      g.addColorStop(1, '#b7e4ff');
    }
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
}

export function createRenderer(host) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const skyMeadow = skyTexture('meadow');
  const skyGrotto = skyTexture('grotto');
  const skyHigh = skyTexture('sky');
  scene.background = skyMeadow;

  const camera = new THREE.PerspectiveCamera(32, 2, 0.2, 280);

  {
    const env = new THREE.Scene();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(40, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec3 p; void main(){ float h=normalize(p).y; vec3 c=mix(vec3(.18,.55,.95),vec3(.95,.98,1.),smoothstep(-.2,.15,h)); c=mix(c,vec3(.08,.38,.92),smoothstep(.12,.8,h)); gl_FragColor=vec4(c,1.); }',
    }));
    env.add(dome);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(22, 10), new THREE.MeshBasicMaterial({ color: 0xfff6e8 }));
    panel.position.set(-10, 24, 18); panel.lookAt(0, 0, 0); env.add(panel);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.03).texture;
    scene.environmentIntensity = 0.55;
  }

  const hemi = new THREE.HemisphereLight(0x8fd0ff, 0x3cb84a, 0.72);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe0b0, 2.85);
  sun.castShadow = true;
  sun.shadow.mapSize.set(512, 512);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 2.8;
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 16, bottom: -12, near: 1, far: 80 });
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0xc8e4ff, 0.42);
  fill.position.set(10, 5, 16);
  scene.add(fill);

  const bg = new THREE.Group(); scene.add(bg);
  const world = new THREE.Group(); scene.add(world);
  const fx = new THREE.Group(); scene.add(fx);

  function puffCloud(scale) {
    const g = new THREE.Group();
    const m = gloss(0xffffff, { roughness: 0.28, clearcoat: 0.55, emissive: 0xffffff, emissiveIntensity: 0.08 });
    [[0, 0, 0, 1], [0.72, 0.08, 0.08, 0.74], [-0.68, 0.04, -0.04, 0.7], [0.18, 0.4, 0, 0.56], [-0.2, 0.28, 0.12, 0.48]].forEach(([x, y, z, s]) => {
      const srf = new THREE.Mesh(new THREE.SphereGeometry(0.72 * s, 16, 12), m);
      srf.position.set(x, y, z); g.add(srf);
    });
    g.scale.setScalar(scale);
    return g;
  }
  const clouds = [];
  for (let i = 0; i < 16; i++) {
    const c = puffCloud(rnd(1.5, 2.8));
    c.position.set(i * 16 - 12, rnd(8.8, 13.8), -32 - (i % 3) * 2.4);
    bg.add(c); clouds.push(c);
  }

  const mountMat = plastic(0x3d78d8, { roughness: 0.62 });
  const mount2 = plastic(0x2f68c8, { roughness: 0.66 });
  const mounts = [];
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(7.2 + (i % 3), 16, 12), i % 2 ? mountMat : mount2);
    m.scale.set(1.7, 0.78, 0.72);
    m.position.set(i * 20 - 10, 0.6, -42);
    bg.add(m); mounts.push(m);
  }

  const hillTex = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#3ecf45'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#2fb53a';
    for (let y = 10; y < h; y += 18) c.fillRect(0, y, w, 7);
    c.fillStyle = '#ffe14a';
    for (let i = 0; i < 18; i++) { c.beginPath(); c.arc((i * 37) % w, (i * 53) % h, 3.2, 0, 7); c.fill(); }
  });
  const hillA = plastic(0xffffff, { map: hillTex, roughness: 0.55 });
  const hillB = plastic(0xd8ffd0, { map: hillTex, roughness: 0.58 });
  const hills = [];
  const hillTrees = [];
  for (let i = 0; i < 18; i++) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(4.6 + (i % 4) * 0.35, 18, 12), i % 2 ? hillA : hillB);
    h.scale.set(1.85, 0.64, 0.85);
    h.position.set(i * 15 - 8, 0.15, -18);
    bg.add(h); hills.push(h);
    if (i % 2 === 0) {
      const tree = makeTree(0.95);
      tree.position.set(i * 15 - 3, 1.35, -16.2);
      bg.add(tree); hillTrees.push(tree);
    }
  }

  function makeTree(s) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.15, 8), gloss(0xc46a28, { roughness: 0.38 }));
    trunk.position.y = 0.55; trunk.castShadow = true; g.add(trunk);
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.88, 14, 10), gloss(0x22b83a, { roughness: 0.28 }));
    canopy.position.y = 1.48; canopy.scale.set(1.18, 0.92, 1); canopy.castShadow = true; g.add(canopy);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 8), gloss(0x3ad64c));
    cap.position.set(0.3, 1.9, 0.08); g.add(cap);
    g.scale.setScalar(s);
    return g;
  }

  const dirtTex = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#e0893a'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      c.fillStyle = i % 3 ? '#c86a28' : '#f0a24e';
      c.beginPath(); c.arc(rnd(0, w), rnd(0, h), rnd(3, 8), 0, 7); c.fill();
    }
    for (let i = 0; i < 16; i++) {
      c.fillStyle = i % 2 ? '#8d8a86' : '#b7b1a8';
      c.beginPath(); c.ellipse(rnd(0, w), rnd(0, h), rnd(2.5, 5), rnd(1.6, 3.2), rnd(0, 3), 0, 7); c.fill();
    }
  });
  const caveTex = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#1f6f8c'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 36; i++) {
      c.fillStyle = i % 2 ? '#185e78' : '#2f8eaa';
      c.beginPath(); c.arc(rnd(0, w), rnd(0, h), rnd(4, 10), 0, 7); c.fill();
    }
    c.fillStyle = '#7af0ff';
    for (let i = 0; i < 8; i++) { c.beginPath(); c.arc(rnd(0, w), rnd(0, h), 1.6, 0, 7); c.fill(); }
  });

  const dirtMat = plastic(0xffffff, { map: dirtTex, roughness: 0.55 });
  const caveMat = plastic(0xffffff, { map: caveTex, roughness: 0.4 });
  const grassMat = gloss(0x2fbf3c, { roughness: 0.26, clearcoat: 0.7 });
  const mossMat = gloss(0x2ec8b0, { roughness: 0.28, clearcoat: 0.55 });
  const cloudPlatMat = gloss(0xffffff, { roughness: 0.22, clearcoat: 0.65 });

  let built = false;
  const giftMeshes = new Map();
  const brickMeshes = [];
  const decoNodes = [];
  const gemMeshes = [];
  const pearlMeshes = [];
  const enemyNodes = [];
  const moverMeshes = [];
  const spinMeshes = [];
  const bloomMeshes = [];
  const lanterns = [];

  function addInstanced(list, geo, mat, colorFn) {
    if (!list.length) return null;
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    list.forEach((it, i) => {
      m4.makeTranslation(it.x, it.y, 0);
      mesh.setMatrixAt(i, m4);
      if (colorFn) { col.set(colorFn(it, i)); mesh.setColorAt(i, col); }
    });
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    world.add(mesh);
    return mesh;
  }

  function buildWorld(L) {
    while (world.children.length) world.remove(world.children[0]);
    giftMeshes.clear(); brickMeshes.length = 0; decoNodes.length = 0;
    gemMeshes.length = 0; pearlMeshes.length = 0; enemyNodes.length = 0;
    moverMeshes.length = 0; spinMeshes.length = 0; bloomMeshes.length = 0;
    lanterns.forEach(l => scene.remove(l)); lanterns.length = 0;

    const dirt = [], grass = [], cave = [], moss = [], cloudsT = [], bricks = [], slopes = [];
    for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
      const v = L.get(x, y);
      if (v === TILE.GROUND) {
        dirt.push({ x: x + 0.5, y: y + 0.5, x0: x, y0: y });
        if (L.get(x, y + 1) === TILE.EMPTY || L.get(x, y + 1) === TILE.SPIKE) grass.push({ x: x + 0.5, y: y + 0.98, x0: x });
      } else if (v === TILE.CAVE) {
        cave.push({ x: x + 0.5, y: y + 0.5, x0: x, y0: y });
        if (L.get(x, y + 1) === TILE.EMPTY) moss.push({ x: x + 0.5, y: y + 0.96 });
      } else if (v === TILE.CLOUD) {
        cloudsT.push({ x: x + 0.5, y: y + 0.52 });
      } else if (v === TILE.BRICK) {
        bricks.push({ x, y });
      } else if (v === TILE.SLOPE_R || v === TILE.SLOPE_L) {
        slopes.push({ x, y, v });
        for (let yy = 0; yy < y; yy++) dirt.push({ x: x + 0.5, y: yy + 0.5, x0: x, y0: yy });
      }
    }

    addInstanced(dirt, rbox(1.02, 1.02, 3.2, 0.16, 2), dirtMat, (it) => it.x0 % 2 ? 0xffffff : 0xfff1e0);
    addInstanced(grass, rbox(1.16, 0.46, 3.45, 0.2, 3), grassMat, (it) => it.x0 % 2 ? 0x34d044 : 0x28b838);
    addInstanced(cave, rbox(1.02, 1.02, 3.2, 0.16, 2), caveMat, () => 0xffffff);
    addInstanced(moss, rbox(1.14, 0.4, 3.4, 0.18, 2), mossMat, () => 0x3ad8c0);
    addInstanced(cloudsT, rbox(1.16, 0.78, 2.7, 0.32, 3), cloudPlatMat, () => 0xffffff);

    slopes.forEach(s => {
      const mesh = new THREE.Mesh(rbox(1.12, 0.5, 3.15, 0.14, 2), grassMat);
      mesh.position.set(s.x + 0.5, s.y + 0.62, 0);
      mesh.rotation.z = s.v === TILE.SLOPE_R ? 0.52 : -0.52;
      mesh.castShadow = true; mesh.receiveShadow = true;
      world.add(mesh);
    });

    bricks.forEach(b => {
      const mesh = new THREE.Mesh(rbox(0.96, 0.96, 0.96, 0.12, 3), gloss(0xff8a28, { roughness: 0.22 }));
      const inset = new THREE.Mesh(rbox(0.62, 0.62, 0.08, 0.06, 2), gloss(0xffb24a, { roughness: 0.28 }));
      inset.position.z = 0.46; mesh.add(inset);
      mesh.position.set(b.x + 0.5, b.y + 0.5, 0);
      mesh.castShadow = true; mesh.receiveShadow = true;
      mesh.userData = { x: b.x, y: b.y };
      world.add(mesh); brickMeshes.push(mesh);
    });

    L.gifts.forEach(g => {
      const mesh = new THREE.Mesh(rbox(0.94, 0.94, 0.94, 0.16, 3), gloss(0xffe14a, {
        emissive: 0xffb000, emissiveIntensity: 0.55, roughness: 0.12, clearcoat: 1,
      }));
      const bevel = new THREE.Mesh(rbox(0.7, 0.7, 0.08, 0.08, 2), gloss(0xfff3a0, { emissive: 0xffd24a, emissiveIntensity: 0.35 }));
      bevel.position.z = 0.46; mesh.add(bevel);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), gloss(0xfff6c0, { emissive: 0xffe08a, emissiveIntensity: 0.7 }));
      gem.position.z = 0.52; mesh.add(gem);
      mesh.position.set(g.x + 0.5, g.y + 0.5, 0);
      mesh.castShadow = true;
      world.add(mesh); giftMeshes.set(g.x + ',' + g.y, mesh);
    });

    L.blooms.forEach(b => {
      const g = new THREE.Group();
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.48, 8), gloss(0x2fbf3c));
      stem.position.y = 0.24; g.add(stem);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), gloss(0xff4fa8, { roughness: 0.18 }));
      cap.scale.set(1.18, 0.52, 1.05); cap.position.y = 0.54; cap.castShadow = true; g.add(cap);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), gloss(0xfff2a8));
      dot.position.set(0.16, 0.64, 0.28); g.add(dot);
      g.position.set(b.x + 0.5, b.y, 0);
      world.add(g); bloomMeshes.push({ g, b });
    });

    for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
      if (L.get(x, y) !== TILE.SPIKE) continue;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.78, 8), gloss(0x7af4ff, { roughness: 0.12, emissive: 0x1ec8e0, emissiveIntensity: 0.45 }));
      sp.position.set(x + 0.5, y + 0.38, 0); sp.castShadow = true; world.add(sp);
    }

    L.gems.forEach(gm => {
      const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), gloss(0x2ad4ff, {
        emissive: 0x12a8e0, emissiveIntensity: 0.45, roughness: 0.1, metalness: 0.08,
      }));
      mesh.position.set(gm.x, gm.y, 0.25); mesh.castShadow = true;
      const spark = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      spark.position.set(0.12, 0.16, 0.16); mesh.add(spark);
      world.add(mesh); gemMeshes.push({ mesh, gm });
    });
    L.pearls.forEach(p => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.4, 18, 14), gloss(0xfff1a0, {
        emissive: 0xffc43a, emissiveIntensity: 0.5, roughness: 0.1,
      }));
      mesh.position.set(p.x, p.y, 0.25); mesh.castShadow = true;
      world.add(mesh); pearlMeshes.push({ mesh, p });
    });

    L.movers.forEach(m => {
      const mesh = new THREE.Mesh(rbox(m.w, 0.4, 1.85, 0.14, 2), gloss(0xffb03a, { roughness: 0.2 }));
      mesh.castShadow = true; mesh.receiveShadow = true; world.add(mesh); moverMeshes.push(mesh);
    });
    L.spins.forEach(s => {
      const mesh = new THREE.Mesh(rbox(s.len, 0.3, 1.55, 0.12, 2), gloss(0x3ec8ff, { roughness: 0.18 }));
      mesh.castShadow = true; world.add(mesh); spinMeshes.push(mesh);
    });

    L.checkpoints.forEach(c => {
      const post = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.7, 8), gloss(0xfff4d0));
      pole.position.y = 0.85; pole.castShadow = true; post.add(pole);
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), gloss(0xff4f9a));
      puff.position.y = 1.82; post.add(puff);
      post.position.set(c.x, c.y, -0.7); world.add(post);
    });

    {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 8.2, 12), gloss(0xfff4d4, { roughness: 0.2 }));
      pole.position.y = 4.1; pole.castShadow = true; g.add(pole);
      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.58, 16, 12), gloss(0xffd024, { roughness: 0.12, metalness: 0.18, emissive: 0xffb000, emissiveIntensity: 0.28 }));
      bell.scale.set(1, 0.86, 1); bell.position.y = 8.15; g.add(bell);
      const sunD = new THREE.Mesh(new THREE.CircleGeometry(0.78, 18), gloss(0xfff08a, { emissive: 0xffd24a, emissiveIntensity: 0.45 }));
      sunD.position.set(0, 8.95, 0.12); g.add(sunD);
      g.position.set(L.goal.x, L.goal.y, 0); world.add(g);
    }

    for (let x = 158; x < 212; x += 8) {
      const lamp = new THREE.PointLight(0xffc078, 1.35, 9, 1.6);
      lamp.position.set(x, 6.2, 1.4);
      scene.add(lamp); lanterns.push(lamp);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), gloss(0xffe0a0, { emissive: 0xffb050, emissiveIntensity: 0.8 }));
      bulb.position.set(x, 6.2, 1.2); world.add(bulb);
    }

    L.deco.forEach(d => {
      let node;
      if (d.kind === 'tree') node = makeTree(d.s);
      else if (d.kind === 'bush') {
        node = new THREE.Group();
        const a = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 8), gloss(0x22b83a));
        a.position.y = 0.3; a.castShadow = true; node.add(a);
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), gloss(0x3ad64c));
        b.position.set(0.24, 0.36, 0.06); node.add(b);
      } else if (d.kind === 'flower') {
        node = new THREE.Group();
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.42, 6), gloss(0x2fbf3c));
        st.position.y = 0.21; node.add(st);
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), gloss([0xff4f9a, 0xffe14a, 0xffffff, 0xff5a3a, 0x6aa8ff][Math.floor(d.x) % 5]));
        fl.position.y = 0.46; node.add(fl);
      } else if (d.kind === 'crystal') {
        node = new THREE.Mesh(new THREE.OctahedronGeometry(0.34 * d.s, 0), gloss(0x7af4ff, { emissive: 0x2ad4f0, emissiveIntensity: 0.55, roughness: 0.1 }));
        node.position.y = 0.32;
      } else if (d.kind === 'sign') {
        node = new THREE.Group();
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.85, 6), gloss(0xc46a28));
        p.position.y = 0.42; node.add(p);
        const board = new THREE.Mesh(rbox(0.78, 0.42, 0.08, 0.06, 2), gloss(0xfff1c8));
        board.position.y = 0.9; node.add(board);
      } else if (d.kind === 'fence') {
        node = new THREE.Group();
        for (let i = 0; i < 3; i++) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.7, 6), gloss(0xf0d2a0));
          post.position.set(i * 0.38, 0.35, 0); node.add(post);
        }
        const rail = new THREE.Mesh(rbox(0.9, 0.08, 0.08, 0.03, 1), gloss(0xffe0b0));
        rail.position.set(0.38, 0.48, 0); node.add(rail);
      } else {
        node = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42, 5), gloss(0x3ad64c));
        node.position.y = 0.21;
      }
      node.position.x = d.x; node.position.y += d.y;
      node.position.z = d.kind === 'tree' ? -1.35 : 1.2;
      world.add(node); decoNodes.push({ node, d });
    });

    built = true;
  }

  const nimbo = new THREE.Group();
  const bodyM = gloss(0xff5a24, { roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.06 });
  const creamM = gloss(0xfff6ea, { roughness: 0.2 });
  const tealM = gloss(0x00d2c6, { roughness: 0.12, clearcoat: 1 });
  const shoeM = gloss(0x00b7c9, { roughness: 0.14 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.4, 22, 16), bodyM);
  body.scale.set(1.08, 0.98, 0.98); body.position.y = 0.4; body.castShadow = true; nimbo.add(body);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), creamM);
  belly.position.set(0, 0.34, 0.24); nimbo.add(belly);
  const pack = new THREE.Mesh(rbox(0.34, 0.38, 0.2, 0.08, 2), tealM);
  pack.position.set(0, 0.46, -0.34); pack.castShadow = true; nimbo.add(pack);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.44, 24, 18), bodyM);
  head.position.y = 0.92; head.castShadow = true; nimbo.add(head);
  const sprout = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.28, 8), gloss(0x1fbf4a));
  stem.position.y = 0.14; sprout.add(stem);
  const leafA = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), gloss(0x3dff78, { emissive: 0x1adf55, emissiveIntensity: 0.28, roughness: 0.16 }));
  leafA.scale.set(1.3, 0.45, 0.7); leafA.position.set(-0.1, 0.3, 0); leafA.rotation.z = 0.6; sprout.add(leafA);
  const leafB = leafA.clone(); leafB.position.x = 0.1; leafB.rotation.z = -0.6; sprout.add(leafB);
  sprout.position.set(0.02, 1.28, 0); nimbo.add(sprout);
  const prop = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const petal = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), gloss(0xff4fa8, { roughness: 0.14 }));
    petal.scale.set(1.5, 0.28, 0.7);
    petal.position.set(Math.cos(i * Math.PI / 2) * 0.2, 0, Math.sin(i * Math.PI / 2) * 0.2);
    petal.rotation.y = i * Math.PI / 2;
    prop.add(petal);
  }
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), gloss(0xffe14a));
  prop.add(hub);
  prop.position.set(0, 1.42, 0); prop.visible = false; nimbo.add(prop);
  const eyeWL = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 10), gloss(0xffffff, { roughness: 0.06 }));
  eyeWL.position.set(-0.15, 0.98, 0.34); nimbo.add(eyeWL);
  const eyeWR = eyeWL.clone(); eyeWR.position.x = 0.15; nimbo.add(eyeWR);
  const pupilL = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), gloss(0x14203f, { roughness: 0.1 }));
  pupilL.position.set(-0.15, 0.97, 0.46); nimbo.add(pupilL);
  const pupilR = pupilL.clone(); pupilR.position.x = 0.15; nimbo.add(pupilR);
  const shineL = new THREE.Mesh(new THREE.SphereGeometry(0.034, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  shineL.position.set(-0.11, 1.03, 0.51); nimbo.add(shineL);
  const shineR = shineL.clone(); shineR.position.x = 0.19; nimbo.add(shineR);
  const browL = new THREE.Mesh(rbox(0.16, 0.035, 0.04, 0.015, 1), gloss(0x8a2a12));
  browL.position.set(-0.15, 1.14, 0.4); nimbo.add(browL);
  const browR = browL.clone(); browR.position.x = 0.15; nimbo.add(browR);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.026, 6, 12, Math.PI), gloss(0xd62828));
  mouth.position.set(0, 0.78, 0.38); mouth.rotation.x = 0.25; nimbo.add(mouth);
  const mouthO = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 6, 12), gloss(0xd62828));
  mouthO.position.set(0, 0.78, 0.4); mouthO.visible = false; nimbo.add(mouthO);
  const grin = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), creamM);
  grin.position.set(0.08, 0.76, 0.4); grin.scale.set(1.4, 0.5, 0.4); nimbo.add(grin);
  const scarf = new THREE.Group();
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.07, 8, 16), tealM);
  collar.rotation.x = Math.PI / 2; scarf.add(collar);
  const tails = [];
  for (let i = 0; i < 4; i++) {
    const bit = new THREE.Mesh(rbox(0.16, 0.08, 0.28 - i * 0.03, 0.03, 1), tealM);
    bit.position.set(-0.22 - i * 0.04, -0.04 - i * 0.03, -0.18 - i * 0.16);
    bit.rotation.y = 0.7;
    scarf.add(bit); tails.push(bit);
  }
  scarf.position.y = 0.66; nimbo.add(scarf);
  function makeArm(side) {
    const g = new THREE.Group();
    const upper = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bodyM);
    upper.position.y = -0.02; g.add(upper);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.03, 6, 10), tealM);
    cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.12; g.add(cuff);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), creamM);
    glove.position.y = -0.22; g.add(glove);
    g.position.set(side * 0.46, 0.5, 0.04);
    return g;
  }
  const armL = makeArm(-1); nimbo.add(armL);
  const armR = makeArm(1); nimbo.add(armR);
  function makeShoe(side) {
    const g = new THREE.Group();
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), shoeM);
    shoe.scale.set(1.15, 0.72, 1.55); g.add(shoe);
    const sole = new THREE.Mesh(rbox(0.34, 0.07, 0.46, 0.03, 1), creamM);
    sole.position.y = -0.1; g.add(sole);
    const stripe = new THREE.Mesh(rbox(0.22, 0.05, 0.08, 0.02, 1), gloss(0xfff4e8));
    stripe.position.set(0, 0.04, 0.16); g.add(stripe);
    g.position.set(side * 0.18, 0.12, 0.1);
    g.castShadow = true;
    return g;
  }
  const footL = makeShoe(-1); nimbo.add(footL);
  const footR = makeShoe(1); nimbo.add(footR);
  const balloon = new THREE.Group();
  const bal = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), gloss(0xff4fb0, { roughness: 0.12 }));
  bal.position.y = 0.72; balloon.add(bal);
  balloon.position.set(0.28, 1.05, -0.2); balloon.visible = false; nimbo.add(balloon);
  scene.add(nimbo);

  const rim = new THREE.DirectionalLight(0xd8f4ff, 0.85);
  rim.position.set(4, 6, -8);
  scene.add(rim);

  function faceBits(g, y, z, spread = 0.12) {
    const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), gloss(0xffffff, { roughness: 0.08 }));
    e1.position.set(-spread, y, z); g.add(e1);
    const e2 = e1.clone(); e2.position.x = spread; g.add(e2);
    const p1 = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), gloss(0x1c2748));
    p1.position.set(-spread, y, z + 0.06); g.add(p1);
    const p2 = p1.clone(); p2.position.x = spread; g.add(p2);
  }

  function makeEnemy(type) {
    const g = new THREE.Group();
    if (type === 'wobblin') {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), gloss(0xff4f8a, { roughness: 0.14 }));
      b.scale.set(1.12, 0.88, 1); b.position.y = 0.34; b.castShadow = true; g.add(b);
      faceBits(g, 0.42, 0.3, 0.13);
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), gloss(0xffd0e4));
      cheek.position.set(-0.22, 0.3, 0.28); g.add(cheek);
      const cheek2 = cheek.clone(); cheek2.position.x = 0.22; g.add(cheek2);
    } else if (type === 'shellbug') {
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), gloss(0x7a4dff));
      body.position.y = 0.24; body.castShadow = true; g.add(body);
      faceBits(g, 0.3, 0.24, 0.1);
      const shell = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 12), gloss(0xffc21a, { roughness: 0.12 }));
      shell.scale.set(1.08, 0.72, 1); shell.position.y = 0.42; shell.castShadow = true; g.add(shell);
      g.userData.shell = shell; g.userData.body = body;
    } else if (type === 'petalmoth') {
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), gloss(0xffe14a));
      body.castShadow = true; g.add(body);
      faceBits(g, 0.04, 0.14, 0.07);
      const w1 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8), gloss(0xff4fa8, { roughness: 0.22 }));
      w1.scale.set(1.35, 0.16, 0.85); w1.position.set(-0.3, 0.06, 0); g.add(w1);
      const w2 = w1.clone(); w2.position.x = 0.3; g.add(w2);
      g.userData.w1 = w1; g.userData.w2 = w2;
    } else {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.34, 10), gloss(0xfff0d0));
      pot.position.y = 0.17; pot.castShadow = true; g.add(pot);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), gloss(0xff3b2f));
      head.position.y = 0.58; head.castShadow = true; g.add(head);
      faceBits(g, 0.64, 0.24, 0.1);
      const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), gloss(0xfff4d8));
      jaw.position.set(0, 0.42, 0.18); g.add(jaw);
      g.userData.head = head;
    }
    g.scale.setScalar(1.12);
    scene.add(g);
    return g;
  }

  const MAXP = 200;
  const pGeo = new THREE.SphereGeometry(0.07, 6, 4);
  const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const pMesh = new THREE.InstancedMesh(pGeo, pMat, MAXP);
  pMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  fx.add(pMesh);
  const parts = [];
  const dummy = new THREE.Object3D();
  function burst(x, y, n, color, spd = 3) {
    for (let i = 0; i < n && parts.length < MAXP; i++) {
      parts.push({ x, y, z: rnd(-0.2, 0.4), vx: rnd(-spd, spd), vy: rnd(1, spd + 1), life: rnd(0.25, 0.55), color });
    }
  }

  let camX = 10, camY = 5.4, bright = 1, caveK = 0, skyK = 0;

  function resize() {
    const w = innerWidth, h = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  let closeup = false;
  let titleSpark = 0;
  function sync(sim, dt, t, viewMode) {
    const { P, G, enemies, gems, pearls, gifts, blooms, movers, spins, pickups } = sim;
    if (!built) return;

    const title = viewMode === 'title';
    const cheer = G.mode === 'goal' || G.mode === 'results' || viewMode === 'results';
    const air = !P.onG && !title;
    const running = P.onG && Math.abs(P.vx) > 1.2;
    nimbo.position.set(title ? 1.7 : P.x, title ? 3 : P.y, 0);
    nimbo.rotation.y = title ? 0.35 : (P.face > 0 ? 0.28 : -0.28);
    const lean = clamp(P.vx * 0.035, -0.26, 0.26) + (P.skid > 0 ? -P.face * 0.25 : 0);
    nimbo.rotation.z = title ? Math.sin(t * 2.2) * 0.06 : -lean;
    if (P.flip > 0) nimbo.rotation.y += (0.42 - P.flip) / 0.42 * Math.PI * 2 * (P.face > 0 ? 1 : -1);
    let sy = 1 + P.stretch - P.squash;
    let sx = 1 - P.stretch * 0.55 + P.squash * 0.7;
    if (P.pound) { sy = 0.62; sx = 1.28; }
    if (title) { sy = 1 + Math.sin(t * 3.2) * 0.04; sx = 1 - Math.sin(t * 3.2) * 0.03; }
    else if (P.onG && Math.abs(P.vx) < 0.4) nimbo.position.y += Math.sin(t * 2.6) * 0.035;
    nimbo.scale.set(sx, sy, sx);

    const blink = P.blink < 0 && !cheer;
    eyeWL.scale.set(1, blink ? 0.12 : (air ? 1.12 : 1), 1);
    eyeWR.scale.copy(eyeWL.scale);
    const lookX = title ? Math.sin(t * 0.7) * 0.05 : P.look;
    pupilL.position.x = -0.15 + lookX; pupilR.position.x = 0.15 + lookX;
    pupilL.position.y = air ? 1.0 : 0.97; pupilR.position.y = pupilL.position.y;

    browL.rotation.z = 0; browR.rotation.z = 0;
    mouth.visible = false; mouthO.visible = false; grin.visible = false;
    if (P.hurtFace > 0) {
      browL.rotation.z = 0.5; browR.rotation.z = -0.5;
      mouthO.visible = true; mouthO.scale.set(1.1, 0.7, 1);
    } else if (cheer) {
      browL.rotation.z = -0.25; browR.rotation.z = 0.25;
      mouth.visible = true; mouth.scale.set(1.25, 1.15, 1); grin.visible = true;
    } else if (air) {
      mouthO.visible = true; mouthO.scale.set(1, 1.15, 1);
      browL.rotation.z = -0.15; browR.rotation.z = 0.15;
    } else if (running) {
      browL.rotation.z = 0.35; browR.rotation.z = -0.35;
      mouth.visible = true; mouth.scale.set(1.05, 0.85, 1);
    } else {
      mouth.visible = true; mouth.scale.set(1, 1, 1); grin.visible = true;
    }

    sprout.visible = !P.balloon;
    prop.visible = !!P.balloon;
    if (P.balloon) prop.rotation.y = t * 14;
    sprout.rotation.z = Math.sin(t * 3.4) * 0.18 + clamp(-P.vx * 0.03, -0.25, 0.25);
    sprout.rotation.x = Math.sin(t * 2.2) * 0.08;
    tails.forEach((bit, i) => {
      bit.rotation.x = Math.sin(t * 6 - i * 0.7) * 0.25 + clamp(P.vx * 0.04, -0.4, 0.4);
      bit.position.y = -0.02 - i * 0.02 + Math.sin(t * 5 - i) * 0.03;
    });
    scarf.rotation.z = Math.sin(t * 4) * 0.05;

    balloon.visible = !!P.balloon;
    if (P.balloon) balloon.position.y = 1.05 + Math.sin(t * 6) * 0.05;
    const run = Math.abs(P.vx);
    const stride = P.onG ? Math.sin(t * 14) * Math.min(0.16, run * 0.025) : 0.05;
    footL.position.y = 0.12 + Math.max(0, stride);
    footR.position.y = 0.12 + Math.max(0, -stride);
    footL.rotation.x = stride * 1.4;
    footR.rotation.x = -stride * 1.4;
    if (cheer || title) {
      armL.rotation.z = 2.3 + Math.sin(t * 6) * 0.15;
      armR.rotation.z = -2.3 - Math.sin(t * 6) * 0.15;
    } else if (air) {
      armL.rotation.z = 0.9; armR.rotation.z = -0.9;
    } else {
      armL.rotation.z = Math.sin(t * 12) * Math.min(0.85, 0.15 + run * 0.1);
      armR.rotation.z = -armL.rotation.z;
    }
    nimbo.visible = !(P.inv > 0 && Math.floor(t * 16) % 2 === 0 && G.mode === 'play');
    if (title) {
      titleSpark -= dt;
      if (titleSpark <= 0) { burst(1.7, 4.3, 6, 0xfff4a8, 1.8); titleSpark = 0.35; }
    }

    while (enemyNodes.length < enemies.length) enemyNodes.push(makeEnemy(enemies[enemyNodes.length].type));
    enemies.forEach((e, i) => {
      const n = enemyNodes[i];
      n.visible = e.alive || e.dead < 0.9;
      n.position.set(e.x, e.y, 0);
      n.rotation.z = e.alive ? 0 : e.dead * 8;
      n.rotation.y = e.face > 0 ? 0.25 : -0.25;
      if (e.type === 'wobblin') n.scale.set(1.2, 0.98 + Math.sin(t * 8 + i) * 0.08, 1.12);
      if (e.type === 'shellbug' && n.userData.shell) {
        n.userData.shell.position.y = e.shell ? 0.24 : 0.42;
        n.userData.body.visible = !e.shell;
      }
      if (e.type === 'petalmoth' && n.userData.w1) {
        n.userData.w1.rotation.z = Math.sin(t * 16) * 0.55;
        n.userData.w2.rotation.z = -n.userData.w1.rotation.z;
      }
      if (e.type === 'snapblossom' && n.userData.head) n.userData.head.position.y = 0.42 + e.h * 0.28;
    });

    gemMeshes.forEach(({ mesh, gm }) => {
      const live = gems.find(g => g.x === gm.x && g.y === gm.y);
      mesh.visible = !!(live && !live.got);
      mesh.rotation.y = t * 2.8;
      mesh.rotation.z = Math.sin(t * 2 + gm.x) * 0.2;
      mesh.position.y = gm.y + Math.sin(t * 3.2 + gm.x) * 0.1;
      mesh.scale.setScalar(1 + Math.sin(t * 6 + gm.x) * 0.06);
    });
    pearlMeshes.forEach(({ mesh, p }) => {
      const live = pearls.find(q => q.id === p.id);
      mesh.visible = !!(live && !live.got);
      mesh.rotation.y = t * 1.8;
      mesh.position.y = p.y + Math.sin(t * 2.4) * 0.12;
      mesh.scale.setScalar(1 + Math.sin(t * 4) * 0.07);
    });
    gifts.forEach(g => {
      const mesh = giftMeshes.get(g.x + ',' + g.y);
      if (!mesh) return;
      mesh.position.y = g.y + 0.5 + (g.bump > 0 ? Math.sin((0.22 - g.bump) / 0.22 * Math.PI) * 0.22 : 0);
      mesh.rotation.y = Math.sin(t * 1.4) * 0.08;
      mesh.material.emissiveIntensity = g.used ? 0.06 : 0.45 + Math.sin(t * 4) * 0.18;
    });
    brickMeshes.forEach(mesh => {
      mesh.visible = sim.tile(mesh.userData.x, mesh.userData.y) === TILE.BRICK;
    });
    bloomMeshes.forEach(({ g, b }) => {
      const live = blooms.find(x => x.x === b.x);
      g.scale.y = live && live.bounce > 0 ? 0.72 : 1;
    });
    movers.forEach((m, i) => { moverMeshes[i].position.set(m.x + m.w / 2, m.y + 0.2, 0); });
    spins.forEach((s, i) => { spinMeshes[i].position.set(s.x, s.y, 0); spinMeshes[i].rotation.z = s.ang; });

    pickups.forEach(u => {
      if (u.got) { if (u.mesh) u.mesh.visible = false; return; }
      if (!u.mesh) {
        u.mesh = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), gloss(0xff4fb0, { roughness: 0.12 }));
        u.mesh.castShadow = true;
        scene.add(u.mesh);
      }
      u.mesh.visible = true;
      u.mesh.position.set(u.x, u.y + 0.32, 0);
      u.mesh.rotation.y = t * 2;
    });

    decoNodes.forEach(({ node, d }) => {
      const near = Math.abs(P.x - d.x) < 1.8 && Math.abs(P.y - d.y) < 1.6;
      node.rotation.z = near ? Math.sin(t * 18) * 0.2 : Math.sin(t * 1.4 + d.x) * 0.045;
      if (near && Math.random() < 0.1) burst(d.x, d.y + 0.45, 1, 0xfff4c8, 1.5);
    });

    const look = P.face * (sim.feat.camera2 ? 4.2 : 3.6);
    camX = lerp(camX, P.x + look, 1 - Math.pow(sim.feat.camera2 ? 0.0004 : 0.0008, dt));
    const wantY = clamp(P.y + 3.15, 5.6, 10.2);
    if (!sim.feat.camera2 || P.onG || Math.abs(wantY - camY) > 2.4) {
      camY = lerp(camY, wantY, 1 - Math.pow(0.002, dt));
    }
    const shake = sim.feat.shake ? G.shake : 0;
    if (closeup) {
      camera.position.set(P.x + 2.1, P.y + 1.35, 6.4);
      camera.lookAt(P.x - 0.15, P.y + 0.85, 0);
    } else if (title) {
      camera.position.set(6.2, 5.2, 15.2);
      camera.lookAt(4.6, 4.2, 0);
    } else {
      camera.position.set(camX + rnd(-shake, shake), camY + rnd(-shake, shake), 21.6);
      camera.lookAt(camX, camY - 0.35, 0);
    }
    sun.position.set((title ? 7 : camX) - 9, 18, 14);
    sun.target.position.set(title ? 7 : camX, 2.5, 0);
    rim.position.set((title ? 7 : camX) + 3, 5, -7);

    const caveTarget = G.section === 'grotto' ? 1 : 0;
    const skyTarget = (G.section === 'sky' || G.section === 'finale') ? 1 : 0;
    caveK = lerp(caveK, caveTarget, dt * 2.2);
    skyK = lerp(skyK, skyTarget, dt * 2.2);
    if (caveK > 0.55) scene.background = skyGrotto;
    else if (skyK > 0.55) scene.background = skyHigh;
    else scene.background = skyMeadow;

    hemi.color.set(caveK > 0.5 ? 0x7ad4ee : 0x8fd0ff);
    hemi.groundColor.set(caveK > 0.5 ? 0x2a8aa0 : 0x3cb84a);
    hemi.intensity = 0.7;
    sun.intensity = caveK > 0.5 ? 2.15 : 2.85;
    sun.color.set(caveK > 0.5 ? 0xffe8c8 : 0xffe0b0);
    lanterns.forEach(l => { l.intensity = 0.2 + caveK * 1.4; });

    hills.forEach((h, i) => {
      h.position.x = (i * 15 - 8) + camX * 0.42;
      h.visible = caveK < 0.7 && skyK < 0.75;
    });
    hillTrees.forEach((tr, i) => {
      tr.position.x = (i * 30 - 3) + camX * 0.42;
      tr.visible = caveK < 0.7 && skyK < 0.75;
    });
    mounts.forEach((m, i) => {
      m.position.x = (i * 20 - 10) + camX * 0.18;
      m.visible = skyK < 0.8;
    });
    clouds.forEach((c, i) => {
      c.position.x = (i * 16 - 12) + camX * 0.1;
      c.position.y = (skyK > 0.5 ? 7.2 : 10.4) + (i % 3) * 0.8;
    });

    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 8 * dt;
      if (p.life <= 0) parts.splice(i, 1);
    }
    for (let i = 0; i < MAXP; i++) {
      if (i < parts.length) {
        const p = parts[i];
        dummy.position.set(p.x, p.y, p.z);
        dummy.scale.setScalar(Math.max(0.05, p.life * 2.2));
        dummy.updateMatrix();
        pMesh.setMatrixAt(i, dummy.matrix);
      } else {
        dummy.scale.setScalar(0); dummy.updateMatrix(); pMesh.setMatrixAt(i, dummy.matrix);
      }
    }
    pMesh.instanceMatrix.needsUpdate = true;
    renderer.toneMappingExposure = 1.02 * bright;
  }

  function handleEvents(evs, juice) {
    if (!juice) return;
    for (const e of evs) {
      if (e.type === 'jump' || e.type === 'land' || e.type === 'dust' || e.type === 'skid') burst(e.x || 0, e.y || 0, e.n || 5, 0xfff6e0, 2.4);
      if (e.type === 'gem') burst(e.x, e.y, 12, 0x7af0ff, 3.4);
      if (e.type === 'pearl') burst(e.x, e.y, 16, 0xffe08a, 3.6);
      if (e.type === 'stomp') burst(e.x, e.y, 12, 0xffffff, 3.4);
      if (e.type === 'break') burst(e.x, e.y, 14, 0xff9a3a, 3.8);
      if (e.type === 'bloom') burst(e.x, e.y, 8, 0xff7ac0, 3);
      if (e.type === 'balloon') burst(e.x, e.y, 12, 0xff4fb0, 3);
      if (e.type === 'bell') burst(e.x, e.y, 20, 0xffe08a, 4);
    }
  }

  function render() { renderer.render(scene, camera); }
  function setBright(v) { bright = v; }
  function setQuality(low) {
    renderer.shadowMap.enabled = !low;
    sun.castShadow = !low;
  }

  return {
    renderer, camera, scene, buildWorld, sync, render, resize, handleEvents, burst, setBright, setQuality, nimbo,
    setCloseup(v) { closeup = !!v; },
  };
}
