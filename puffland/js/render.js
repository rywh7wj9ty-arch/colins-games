// Puffland 2.5D renderer: painted parallax, tiled terrain, glossy hero.
import * as THREE from '../vendor/three/three.module.js';
import { TILE, W, H } from './level.js';
import { loadMeadowArt, loadCaveArt } from './art.js';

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
  color, roughness: 0.16, metalness: 0.03, clearcoat: 1, clearcoatRoughness: 0.06,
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
      g.addColorStop(0, '#1f6f9a'); g.addColorStop(0.45, '#2f93b4'); g.addColorStop(1, '#5ec4c8');
    } else if (kind === 'sky') {
      g.addColorStop(0, '#0d62e0'); g.addColorStop(0.4, '#1f86f2'); g.addColorStop(1, '#7ec8ff');
    } else {
      g.addColorStop(0, '#1470ea'); g.addColorStop(0.38, '#2b8ef5'); g.addColorStop(0.72, '#62b6ff'); g.addColorStop(1, '#b7e4ff');
    }
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
}

function paintPlane(tex, w, h, transparent) {
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: !!transparent, depthWrite: !transparent, toneMapped: false,
    alphaTest: transparent ? 0.08 : 0,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
}

function tileStrip(x0, x1, y, z, tex, uScale, v0, v1) {
  const w = x1 - x0;
  const geo = new THREE.PlaneGeometry(w, 1.02);
  const uv = geo.attributes.uv;
  const uA = x0 / uScale, uB = x1 / uScale;
  uv.setXY(0, uA, v1); uv.setXY(1, uB, v1); uv.setXY(2, uA, v0); uv.setXY(3, uB, v0);
  const mat = new THREE.MeshStandardMaterial({
    map: tex, roughness: 0.38, metalness: 0.04, color: 0xffffff,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set((x0 + x1) / 2, y + 0.5, z);
  mesh.receiveShadow = true;
  return mesh;
}

export function createRenderer(host) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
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
      fragmentShader: 'varying vec3 p; void main(){ float h=normalize(p).y; vec3 c=mix(vec3(.22,.62,.98),vec3(1.,.98,.92),smoothstep(-.2,.18,h)); c=mix(c,vec3(.12,.46,.96),smoothstep(.16,.85,h)); gl_FragColor=vec4(c,1.); }',
    }));
    env.add(dome);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(22, 10), new THREE.MeshBasicMaterial({ color: 0xfff4dc }));
    panel.position.set(-10, 24, 18); panel.lookAt(0, 0, 0); env.add(panel);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.03).texture;
    scene.environmentIntensity = 0.72;
  }

  const hemi = new THREE.HemisphereLight(0x9ad8ff, 0x4cc85a, 0.82);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe2b4, 3.05);
  sun.castShadow = true;
  sun.shadow.mapSize.set(512, 512);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 2.8;
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 16, bottom: -12, near: 1, far: 80 });
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0xd4ecff, 0.5);
  fill.position.set(10, 5, 16);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xfff1d0, 1.35);
  rim.position.set(4, 6, -8);
  scene.add(rim);
  const rim2 = new THREE.DirectionalLight(0x9ef0ff, 0.55);
  rim2.position.set(-6, 3, -6);
  scene.add(rim2);

  const bg = new THREE.Group(); scene.add(bg);
  const painted = new THREE.Group(); scene.add(painted);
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
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.88, 16, 12), gloss(0x22b83a, { roughness: 0.28 }));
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
  });
  const caveTex = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#1f6f8c'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 36; i++) {
      c.fillStyle = i % 2 ? '#185e78' : '#2f8eaa';
      c.beginPath(); c.arc(rnd(0, w), rnd(0, h), rnd(4, 10), 0, 7); c.fill();
    }
  });

  const dirtMat = plastic(0xffffff, { map: dirtTex, roughness: 0.55 });
  const caveMat = plastic(0xffffff, { map: caveTex, roughness: 0.4 });
  const grassMat = gloss(0x2fbf3c, { roughness: 0.22, clearcoat: 0.85 });
  const mossMat = gloss(0x2ec8b0, { roughness: 0.24, clearcoat: 0.7 });
  const cloudPlatMat = gloss(0xffffff, { roughness: 0.2, clearcoat: 0.7 });

  let art = null;
  let caveArt = null;
  let caveLoading = false;
  let paintedOn = true;
  const mountCopies = [];
  const hillCopies = [];
  const caveFgCopies = [];
  const frontFaces = [];
  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: 0x7ec8ff, depthWrite: false, toneMapped: false })
  );
  backdrop.position.set(0, 0, -80);
  backdrop.renderOrder = -10;
  scene.add(backdrop);

  function addMirroredRow(list, tex, w, h, y, z, transparent, count) {
    for (let i = 0; i < count; i++) {
      const mesh = paintPlane(tex, w, h, transparent);
      mesh.userData = { i, w, baseY: y, z };
      mesh.position.set(i * w, y, z);
      mesh.scale.x = i % 2 ? -1 : 1;
      painted.add(mesh);
      list.push(mesh);
    }
  }

  const ready = loadMeadowArt().then((pack) => {
    art = pack;
    addMirroredRow(mountCopies, pack.mountains, 48, 13.2, 6.4, -48, true, 12);
    addMirroredRow(hillCopies, pack.hills, 42, 9.4, 1.7, -20, true, 12);
    backdrop.material.map = pack.sky;
    backdrop.material.needsUpdate = true;
    dirtMat.map = pack.ground;
    dirtMat.needsUpdate = true;
    caveMat.map = pack.caveTile;
    caveMat.needsUpdate = true;
    grassMat.color.set(0x3ad64a);
    return pack;
  }).catch((err) => {
    console.warn('painted art failed', err);
    paintedOn = false;
    return null;
  });

  function ensureCaveArt() {
    if (caveArt || caveLoading) return;
    caveLoading = true;
    loadCaveArt().then((pack) => {
      caveArt = pack;
      addMirroredRow(caveFgCopies, pack.fg, 36, 20.5, 6.4, -9.2, true, 10);
      caveFgCopies.forEach(m => { m.visible = false; });
    }).catch(() => { caveLoading = false; });
  }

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
  const crystals = [];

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

  function addFrontRuns(L, kind, tex, cave) {
    if (!tex) return;
    for (let y = 0; y < H; y++) {
      let x = 0;
      while (x < W) {
        if (L.get(x, y) !== kind) { x++; continue; }
        let x1 = x + 1;
        while (x1 < W && L.get(x1, y) === kind) x1++;
        const top = L.get(x, y + 1) === TILE.EMPTY || L.get(x, y + 1) === TILE.SPIKE || L.get(x, y + 1) === TILE.GIFT;
        const v0 = cave ? (y * 0.5) % 1 : (top ? 0.42 : 0.02);
        const v1 = cave ? v0 + 0.5 : (top ? 0.99 : 0.48);
        const mesh = tileStrip(x, x1, y, 1.64, tex, cave ? 2 : 2.15, v0, v1);
        world.add(mesh); frontFaces.push(mesh);
        x = x1;
      }
    }
  }

  function buildWorld(L) {
    while (world.children.length) world.remove(world.children[0]);
    giftMeshes.clear(); brickMeshes.length = 0; decoNodes.length = 0;
    gemMeshes.length = 0; pearlMeshes.length = 0; enemyNodes.length = 0;
    moverMeshes.length = 0; spinMeshes.length = 0; bloomMeshes.length = 0;
    frontFaces.length = 0; crystals.length = 0;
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

    for (let x = -6; x < 0; x++) for (let y = 0; y < 3; y++) dirt.push({ x: x + 0.5, y: y + 0.5, x0: x, y0: y });
    grass.push({ x: -5.5, y: 2.98, x0: -6 });
    for (let x = -5; x < 0; x++) grass.push({ x: x + 0.5, y: 2.98, x0: x });
    addInstanced(dirt, rbox(1.02, 1.02, 3.2, 0.16, 2), dirtMat, () => 0xffffff);
    addInstanced(grass, rbox(1.18, 0.42, 3.48, 0.2, 3), grassMat, (it) => it.x0 % 2 ? 0x3ad64a : 0x2fc43e);
    addInstanced(cave, rbox(1.02, 1.02, 3.2, 0.16, 2), caveMat, () => 0xffffff);
    addInstanced(moss, rbox(1.14, 0.36, 3.4, 0.16, 2), mossMat, () => 0x3ad8c0);
    addInstanced(cloudsT, rbox(1.16, 0.78, 2.7, 0.32, 3), cloudPlatMat, () => 0xffffff);
    if (paintedOn && art) {
      addFrontRuns(L, TILE.GROUND, art.ground, false);
      addFrontRuns(L, TILE.CAVE, art.caveTile, true);
      world.add(tileStrip(-6, 0, 2, 1.64, art.ground, 2.15, 0.42, 0.99));
      world.add(tileStrip(-6, 0, 1, 1.64, art.ground, 2.15, 0.02, 0.48));
      world.add(tileStrip(-6, 0, 0, 1.64, art.ground, 2.15, 0.02, 0.48));
    }

    slopes.forEach(s => {
      const mesh = new THREE.Mesh(rbox(1.12, 0.5, 3.15, 0.14, 2), grassMat);
      mesh.position.set(s.x + 0.5, s.y + 0.62, 0);
      mesh.rotation.z = s.v === TILE.SLOPE_R ? 0.52 : -0.52;
      mesh.castShadow = true; mesh.receiveShadow = true;
      world.add(mesh);
    });

    bricks.forEach(b => {
      const mesh = new THREE.Mesh(rbox(0.96, 0.96, 0.96, 0.12, 3), gloss(0xff8a28, { roughness: 0.2 }));
      const inset = new THREE.Mesh(rbox(0.62, 0.62, 0.08, 0.06, 2), gloss(0xffb24a, { roughness: 0.26 }));
      inset.position.z = 0.46; mesh.add(inset);
      mesh.position.set(b.x + 0.5, b.y + 0.5, 0);
      mesh.castShadow = true; mesh.receiveShadow = true;
      mesh.userData = { x: b.x, y: b.y };
      world.add(mesh); brickMeshes.push(mesh);
    });

    L.gifts.forEach(g => {
      const mesh = new THREE.Mesh(rbox(0.94, 0.94, 0.94, 0.16, 3), gloss(0xffe14a, {
        emissive: 0xffb000, emissiveIntensity: 0.55, roughness: 0.1, clearcoat: 1,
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
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 14), gloss(0xff4fa8, { roughness: 0.16 }));
      cap.scale.set(1.18, 0.52, 1.05); cap.position.y = 0.54; cap.castShadow = true; g.add(cap);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), gloss(0xfff2a8));
      dot.position.set(0.16, 0.64, 0.28); g.add(dot);
      g.position.set(b.x + 0.5, b.y, 0);
      world.add(g); bloomMeshes.push({ g, b });
    });

    for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
      if (L.get(x, y) !== TILE.SPIKE) continue;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.78, 8), gloss(0x7af4ff, { roughness: 0.1, emissive: 0x1ec8e0, emissiveIntensity: 0.55 }));
      sp.position.set(x + 0.5, y + 0.38, 0); sp.castShadow = true; world.add(sp);
    }

    L.gems.forEach(gm => {
      const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 1), gloss(0x2ad4ff, {
        emissive: 0x12a8e0, emissiveIntensity: 0.5, roughness: 0.08, metalness: 0.12,
      }));
      mesh.position.set(gm.x, gm.y, 0.25); mesh.castShadow = true;
      const spark = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      spark.position.set(0.12, 0.16, 0.16); mesh.add(spark);
      world.add(mesh); gemMeshes.push({ mesh, gm });
    });
    L.pearls.forEach(p => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.4, 22, 16), gloss(0xfff1a0, {
        emissive: 0xffc43a, emissiveIntensity: 0.55, roughness: 0.08,
      }));
      mesh.position.set(p.x, p.y, 0.25); mesh.castShadow = true;
      world.add(mesh); pearlMeshes.push({ mesh, p });
    });

    L.movers.forEach(m => {
      const mesh = new THREE.Mesh(rbox(m.w, 0.42, 1.9, 0.14, 2), gloss(0xffb03a, { roughness: 0.18 }));
      mesh.castShadow = true; mesh.receiveShadow = true; world.add(mesh); moverMeshes.push(mesh);
    });
    L.spins.forEach(s => {
      const mesh = new THREE.Mesh(rbox(s.len, 0.3, 1.55, 0.12, 2), gloss(0x3ec8ff, { roughness: 0.16 }));
      mesh.castShadow = true; world.add(mesh); spinMeshes.push(mesh);
    });

    L.checkpoints.forEach(c => {
      const post = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.7, 8), gloss(0xfff4d0));
      pole.position.y = 0.85; pole.castShadow = true; post.add(pole);
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), gloss(0xff4f9a));
      puff.position.y = 1.82; post.add(puff);
      post.position.set(c.x, c.y, -0.7); world.add(post);
    });

    {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 8.2, 12), gloss(0xfff4d4, { roughness: 0.18 }));
      pole.position.y = 4.1; pole.castShadow = true; g.add(pole);
      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.58, 18, 14), gloss(0xffd024, { roughness: 0.1, metalness: 0.22, emissive: 0xffb000, emissiveIntensity: 0.32 }));
      bell.scale.set(1, 0.86, 1); bell.position.y = 8.15; g.add(bell);
      const sunD = new THREE.Mesh(new THREE.CircleGeometry(0.78, 20), gloss(0xfff08a, { emissive: 0xffd24a, emissiveIntensity: 0.5 }));
      sunD.position.set(0, 8.95, 0.12); g.add(sunD);
      g.position.set(L.goal.x, L.goal.y, 0); world.add(g);
    }

    for (let x = 190; x < 266; x += 7) {
      const lamp = new THREE.PointLight(0xffc078, 0.2, 11, 1.5);
      lamp.position.set(x, 7.4, 1.6);
      scene.add(lamp); lanterns.push(lamp);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), gloss(0xffe0a0, { emissive: 0xffb050, emissiveIntensity: 0.95 }));
      bulb.position.set(x, 7.4, 1.15); world.add(bulb);
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.3, 6), gloss(0xc9a06a));
      chain.position.set(x, 8.15, 1.15); world.add(chain);
    }
    for (let x = 192; x < 264; x += 6) {
      const cry = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), gloss(x % 12 < 6 ? 0x7af4ff : 0xc48cff, {
        emissive: x % 12 < 6 ? 0x2ad4f0 : 0x8a4cff, emissiveIntensity: 0.7, roughness: 0.08,
      }));
      cry.position.set(x + 0.4, 3.45, 0.7);
      cry.castShadow = true;
      world.add(cry); crystals.push(cry);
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
        node = new THREE.Mesh(new THREE.OctahedronGeometry(0.34 * d.s, 0), gloss(0x7af4ff, { emissive: 0x2ad4f0, emissiveIntensity: 0.7, roughness: 0.08 }));
        node.position.y = 0.32;
      } else if (d.kind === 'lantern') {
        node = new THREE.Group();
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), gloss(0xffe0a0, { emissive: 0xffb050, emissiveIntensity: 0.9 }));
        bulb.position.y = 0.7; node.add(bulb);
      } else if (d.kind === 'butterfly') {
        node = new THREE.Group();
        const w1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), gloss(0xff8ad0, { roughness: 0.2 }));
        w1.scale.set(1.3, 0.18, 0.8); w1.position.x = -0.12; node.add(w1);
        const w2 = w1.clone(); w2.position.x = 0.12; node.add(w2);
        node.userData.w1 = w1; node.userData.w2 = w2;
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
  const bodyM = gloss(0xff5a24, { roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 });
  const creamM = gloss(0xfff6ea, { roughness: 0.18, clearcoat: 0.7 });
  const tealM = gloss(0x00d2c6, { roughness: 0.1, clearcoat: 1 });
  const shoeM = gloss(0x00b7c9, { roughness: 0.12, clearcoat: 1 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 36, 28), bodyM);
  body.scale.set(1.1, 1.0, 1.0); body.position.y = 0.4; body.castShadow = true; nimbo.add(body);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 14), creamM);
  belly.position.set(0, 0.34, 0.26); nimbo.add(belly);
  const pack = new THREE.Mesh(rbox(0.36, 0.4, 0.22, 0.08, 2), tealM);
  pack.position.set(0, 0.46, -0.36); pack.castShadow = true; nimbo.add(pack);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 40, 30), bodyM);
  head.position.y = 0.94; head.castShadow = true; nimbo.add(head);
  const sprout = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.28, 8), gloss(0x1fbf4a));
  stem.position.y = 0.14; sprout.add(stem);
  const leafA = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), gloss(0x3dff78, { emissive: 0x1adf55, emissiveIntensity: 0.28, roughness: 0.14 }));
  leafA.scale.set(1.3, 0.45, 0.7); leafA.position.set(-0.1, 0.3, 0); leafA.rotation.z = 0.6; sprout.add(leafA);
  const leafB = leafA.clone(); leafB.position.x = 0.1; leafB.rotation.z = -0.6; sprout.add(leafB);
  sprout.position.set(0.02, 1.32, 0); nimbo.add(sprout);
  const prop = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const petal = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), gloss(0xff4fa8, { roughness: 0.12 }));
    petal.scale.set(1.5, 0.28, 0.7);
    petal.position.set(Math.cos(i * Math.PI / 2) * 0.2, 0, Math.sin(i * Math.PI / 2) * 0.2);
    petal.rotation.y = i * Math.PI / 2;
    prop.add(petal);
  }
  prop.add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), gloss(0xffe14a)));
  prop.position.set(0, 1.46, 0); prop.visible = false; nimbo.add(prop);
  const eyeWL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), gloss(0xffffff, { roughness: 0.04, clearcoat: 1 }));
  eyeWL.position.set(-0.16, 1.0, 0.36); nimbo.add(eyeWL);
  const eyeWR = eyeWL.clone(); eyeWR.position.x = 0.16; nimbo.add(eyeWR);
  const pupilL = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), gloss(0x14203f, { roughness: 0.08 }));
  pupilL.position.set(-0.16, 0.99, 0.49); nimbo.add(pupilL);
  const pupilR = pupilL.clone(); pupilR.position.x = 0.16; nimbo.add(pupilR);
  const shineL = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  shineL.position.set(-0.11, 1.06, 0.54); nimbo.add(shineL);
  const shineR = shineL.clone(); shineR.position.x = 0.21; nimbo.add(shineR);
  const lidL = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), bodyM);
  lidL.position.set(-0.16, 1.02, 0.36); lidL.rotation.x = -0.2; nimbo.add(lidL);
  const lidR = lidL.clone(); lidR.position.x = 0.16; nimbo.add(lidR);
  const browL = new THREE.Mesh(rbox(0.17, 0.038, 0.04, 0.015, 1), gloss(0x8a2a12));
  browL.position.set(-0.16, 1.18, 0.42); nimbo.add(browL);
  const browR = browL.clone(); browR.position.x = 0.16; nimbo.add(browR);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.026, 8, 14, Math.PI), gloss(0xd62828));
  mouth.position.set(0, 0.78, 0.4); mouth.rotation.x = 0.25; nimbo.add(mouth);
  const mouthO = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 8, 14), gloss(0xd62828));
  mouthO.position.set(0, 0.78, 0.42); mouthO.visible = false; nimbo.add(mouthO);
  const grin = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), creamM);
  grin.position.set(0.08, 0.76, 0.42); grin.scale.set(1.4, 0.5, 0.4); nimbo.add(grin);
  const scarf = new THREE.Group();
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 10, 18), tealM);
  collar.rotation.x = Math.PI / 2; scarf.add(collar);
  const tails = [];
  const scarfSpring = [];
  for (let i = 0; i < 7; i++) {
    const bit = new THREE.Mesh(rbox(0.18, 0.09, 0.3 - i * 0.02, 0.035, 1), tealM);
        bit.position.set(-0.34 - i * 0.1, -0.04 - i * 0.02, -0.08 - i * 0.12);
        bit.scale.set(1.15, 1.05, 1.25);
    scarf.add(bit); tails.push(bit);
    scarfSpring.push({ x: bit.position.x, y: bit.position.y, z: bit.position.z, vx: 0, vy: 0, vz: 0 });
  }
  scarf.position.y = 0.68; nimbo.add(scarf);
  function makeArm(side) {
    const g = new THREE.Group();
    const upper = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), bodyM);
    upper.position.y = -0.02; g.add(upper);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.032, 8, 12), tealM);
    cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.13; g.add(cuff);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), creamM);
    glove.position.y = -0.26; g.add(glove);
    g.position.set(side * 0.48, 0.5, 0.04);
    return g;
  }
  const armL = makeArm(-1); nimbo.add(armL);
  const armR = makeArm(1); nimbo.add(armR);
  function makeShoe(side) {
    const g = new THREE.Group();
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), shoeM);
    shoe.scale.set(1.22, 0.78, 1.7); g.add(shoe);
    const sole = new THREE.Mesh(rbox(0.4, 0.08, 0.54, 0.035, 1), creamM);
    sole.position.y = -0.12; g.add(sole);
    const stripe = new THREE.Mesh(rbox(0.26, 0.055, 0.09, 0.02, 1), gloss(0xfff4e8));
    stripe.position.set(0, 0.05, 0.18); g.add(stripe);
    g.position.set(side * 0.2, 0.13, 0.12);
    g.castShadow = true;
    return g;
  }
  const footL = makeShoe(-1); nimbo.add(footL);
  const footR = makeShoe(1); nimbo.add(footR);
  const balloon = new THREE.Group();
  const bal = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 14), gloss(0xff4fb0, { roughness: 0.1 }));
  bal.position.y = 0.72; balloon.add(bal);
  balloon.position.set(0.28, 1.05, -0.2); balloon.visible = false; nimbo.add(balloon);
  scene.add(nimbo);

  function faceBits(g, y, z, spread = 0.12) {
    const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), gloss(0xffffff, { roughness: 0.06 }));
    e1.position.set(-spread, y, z); g.add(e1);
    const e2 = e1.clone(); e2.position.x = spread; g.add(e2);
    const p1 = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), gloss(0x1c2748));
    p1.position.set(-spread, y, z + 0.06); g.add(p1);
    const p2 = p1.clone(); p2.position.x = spread; g.add(p2);
  }

  function makeEnemy(type) {
    const g = new THREE.Group();
    if (type === 'wobblin') {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.4, 20, 14), gloss(0xff4f8a, { roughness: 0.12 }));
      b.scale.set(1.12, 0.88, 1); b.position.y = 0.34; b.castShadow = true; g.add(b);
      faceBits(g, 0.42, 0.3, 0.13);
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), gloss(0xffd0e4));
      cheek.position.set(-0.22, 0.3, 0.28); g.add(cheek);
      const cheek2 = cheek.clone(); cheek2.position.x = 0.22; g.add(cheek2);
    } else if (type === 'shellbug') {
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), gloss(0x7a4dff));
      body.position.y = 0.24; body.castShadow = true; g.add(body);
      faceBits(g, 0.3, 0.24, 0.1);
      const shell = new THREE.Mesh(new THREE.SphereGeometry(0.38, 18, 14), gloss(0xffc21a, { roughness: 0.1 }));
      shell.scale.set(1.08, 0.72, 1); shell.position.y = 0.42; shell.castShadow = true; g.add(shell);
      g.userData.shell = shell; g.userData.body = body;
    } else if (type === 'petalmoth') {
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 10), gloss(0xffe14a));
      body.castShadow = true; g.add(body);
      faceBits(g, 0.04, 0.14, 0.07);
      const w1 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), gloss(0xff4fa8, { roughness: 0.2 }));
      w1.scale.set(1.35, 0.16, 0.85); w1.position.set(-0.3, 0.06, 0); g.add(w1);
      const w2 = w1.clone(); w2.position.x = 0.3; g.add(w2);
      g.userData.w1 = w1; g.userData.w2 = w2;
    } else {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.34, 12), gloss(0xfff0d0));
      pot.position.y = 0.17; pot.castShadow = true; g.add(pot);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), gloss(0xff3b2f));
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

  const MAXP = 220;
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
  let lastLevel = null;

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

  function placeRow(list, cam, y, z, parallax) {
    if (!list.length) return;
    const w = list[0].userData.w;
    const anchor = cam * (1 - parallax);
    const start = Math.floor((cam - anchor - 90) / w) - 1;
    list.forEach((mesh, i) => {
      const idx = start + i;
      mesh.position.set(idx * w + anchor, y, z);
      mesh.scale.x = idx % 2 ? -1 : 1;
    });
  }

  let closeup = false;
  let titleSpark = 0;
  function sync(sim, dt, t, viewMode) {
    const { P, G, enemies, gems, pearls, gifts, blooms, movers, spins, pickups } = sim;
    if (!built) return;
    lastLevel = sim.level;
    if (P.x > 150) ensureCaveArt();

    const title = viewMode === 'title';
    const cheer = G.mode === 'goal' || G.mode === 'results' || viewMode === 'results';
    const air = !P.onG && !title;
    const running = P.onG && Math.abs(P.vx) > 1.2;
    const pose = title ? 'idle' : (P.pose || 'idle');
    nimbo.position.set(title ? -2.15 : P.x, title ? 0.02 : P.y, 0);
    nimbo.scale.setScalar(title ? 1.85 : 1);
    nimbo.rotation.y = title ? 0.42 : (P.face > 0 ? 0.28 : -0.28);
    const lean = clamp(P.vx * 0.035, -0.26, 0.26) + (P.skid > 0 ? -P.face * 0.25 : 0);
    nimbo.rotation.z = title ? Math.sin(t * 2.2) * 0.06 : -lean;
    if (P.flip > 0) nimbo.rotation.y += (0.42 - P.flip) / 0.42 * Math.PI * 2 * (P.face > 0 ? 1 : -1);
    if (pose === 'pound') nimbo.rotation.y += t * 10;
    let sy = 1 + P.stretch - P.squash;
    let sx = 1 - P.stretch * 0.55 + P.squash * 0.7;
    if (P.pound) { sy = 0.62; sx = 1.28; }
    if (title) { sy = 1 + Math.sin(t * 3.2) * 0.04; sx = 1 - Math.sin(t * 3.2) * 0.03; }
    else if (P.onG && Math.abs(P.vx) < 0.4) nimbo.position.y += Math.sin(t * 2.6) * 0.035;
    nimbo.scale.set(sx * (title ? 1.85 : 1), sy * (title ? 1.85 : 1), sx * (title ? 1.85 : 1));

    const blink = P.blink < 0 && !cheer;
    eyeWL.scale.set(1, blink ? 0.12 : (air ? 1.12 : 1), 1);
    eyeWR.scale.copy(eyeWL.scale);
    lidL.rotation.x = blink ? 0.9 : -0.15;
    lidR.rotation.x = lidL.rotation.x;
    const lookX = title ? Math.sin(t * 0.7) * 0.06 : P.look;
    const lookY = pose === 'jump' ? 0.03 : pose === 'fall' ? -0.025 : 0;
    pupilL.position.x = -0.16 + lookX; pupilR.position.x = 0.16 + lookX;
    pupilL.position.y = 0.99 + lookY; pupilR.position.y = pupilL.position.y;
    shineL.position.x = -0.11 + lookX; shineR.position.x = 0.21 + lookX;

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

    const followX = -P.vx * 0.045;
    tails.forEach((bit, i) => {
      const s = scarfSpring[i];
      const tx = -0.36 - i * 0.11 + followX * (i + 1) * 0.5;
      const ty = -0.02 - i * 0.02 + Math.sin(t * 5 - i) * 0.03 - (pose === 'fall' ? 0.04 : 0);
      const tz = -0.16 - i * 0.18;
      s.vx += (tx - s.x) * 18 * dt; s.vy += (ty - s.y) * 18 * dt; s.vz += (tz - s.z) * 18 * dt;
      s.vx *= 0.82; s.vy *= 0.82; s.vz *= 0.82;
      s.x += s.vx; s.y += s.vy; s.z += s.vz;
      bit.position.set(s.x, s.y, s.z);
      bit.rotation.x = Math.sin(t * 6 - i * 0.7) * 0.2 + clamp(P.vx * 0.03, -0.35, 0.35);
    });
    scarf.rotation.z = Math.sin(t * 4) * 0.05;

    balloon.visible = !!P.balloon;
    if (P.balloon) balloon.position.y = 1.05 + Math.sin(t * 6) * 0.05;
    const run = Math.abs(P.vx);
    const stride = P.onG ? Math.sin(t * 14) * Math.min(0.18, run * 0.028) : 0.05;
    footL.position.y = 0.13 + Math.max(0, stride);
    footR.position.y = 0.13 + Math.max(0, -stride);
    footL.rotation.x = stride * 1.5;
    footR.rotation.x = -stride * 1.5;
    if (cheer || title) {
      armL.rotation.z = 2.35 + Math.sin(t * 6) * 0.15;
      armR.rotation.z = -2.35 - Math.sin(t * 6) * 0.15;
    } else if (pose === 'jump') {
      armL.rotation.z = 2.1; armR.rotation.z = -2.1;
      footL.position.y = 0.2; footR.position.y = 0.08;
    } else if (pose === 'fall') {
      armL.rotation.z = 1.15; armR.rotation.z = -1.15;
      footL.rotation.x = 0.4; footR.rotation.x = -0.2;
    } else if (pose === 'slide') {
      armL.rotation.z = P.wall > 0 ? 2.4 : 0.4;
      armR.rotation.z = P.wall < 0 ? -2.4 : -0.4;
    } else if (pose === 'pound') {
      armL.rotation.z = 0.2; armR.rotation.z = -0.2;
    } else if (air) {
      armL.rotation.z = 0.95; armR.rotation.z = -0.95;
    } else {
      armL.rotation.z = Math.sin(t * 12) * Math.min(0.95, 0.18 + run * 0.11);
      armR.rotation.z = -armL.rotation.z;
    }
    nimbo.visible = !(P.inv > 0 && Math.floor(t * 16) % 2 === 0 && G.mode === 'play');
    if (title) {
      titleSpark -= dt;
      if (titleSpark <= 0) { burst(2.4, 4.4, 6, 0xfff4a8, 1.8); titleSpark = 0.35; }
    }
    if (G.mode === 'goal' && Math.random() < 0.45) {
      burst(sim.level.goal.x + rnd(-1.2, 1.2), sim.level.goal.y + 7.5, 4, [0xffe08a, 0xff6aa8, 0x7af0ff, 0xffffff][Math.floor(t * 8) % 4], 4.2);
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
    movers.forEach((m, i) => {
      moverMeshes[i].position.set(m.x + m.w / 2, m.y + 0.2, 0);
      moverMeshes[i].rotation.z = Math.sin(G.t * m.spd + m.phase) * 0.16;
    });
    spins.forEach((s, i) => { spinMeshes[i].position.set(s.x, s.y, 0); spinMeshes[i].rotation.z = s.ang; });

    pickups.forEach(u => {
      if (u.got) { if (u.mesh) u.mesh.visible = false; return; }
      if (!u.mesh) {
        u.mesh = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), gloss(0xff4fb0, { roughness: 0.1 }));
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
      if (d.kind === 'butterfly' && node.userData.w1) {
        node.position.y = d.y + Math.sin(t * 3 + d.x) * 0.25;
        node.userData.w1.rotation.z = Math.sin(t * 18) * 0.6;
        node.userData.w2.rotation.z = -node.userData.w1.rotation.z;
      }
      if (near && Math.random() < 0.1) burst(d.x, d.y + 0.45, 1, 0xfff4c8, 1.5);
    });
    crystals.forEach((c, i) => {
      c.rotation.y = t * 0.8 + i;
      c.position.y = 3.45 + Math.sin(t * 2 + i) * 0.06;
    });

    const look = P.face * (sim.feat.camera2 ? 4.2 : 3.6);
    camX = lerp(camX, (title ? 6.4 : P.x) + (title ? 0 : look), 1 - Math.pow(sim.feat.camera2 ? 0.0004 : 0.0008, dt));
    const caveCam = G.section === 'grotto';
    const wantY = caveCam ? clamp(P.y + 3.8, 6.3, 8.6) : clamp(P.y + 3.15, 5.6, 10.2);
    if (!sim.feat.camera2 || P.onG || Math.abs(wantY - camY) > 2.4 || caveCam) {
      camY = lerp(camY, wantY, 1 - Math.pow(0.002, dt));
    }
    const shake = sim.feat.shake ? G.shake : 0;
    if (closeup) {
      camera.position.set(P.x + 2.1, P.y + 1.35, 6.4);
      camera.lookAt(P.x - 0.15, P.y + 0.85, 0);
    } else if (title) {
      camera.position.set(-0.7, 1.42, 6.5);
      camera.lookAt(-1.15, 1.22, 0);
    } else {
      camera.position.set(camX + rnd(-shake, shake), camY + rnd(-shake, shake), 21.6);
      camera.lookAt(camX, camY - 0.35, 0);
    }
    sun.position.set((title ? 7 : camX) - 9, 18, 14);
    sun.target.position.set(title ? 7 : camX, 2.5, 0);
    rim.position.set((title ? 7 : camX) + 3, 6, -7);
    rim2.position.set((title ? 7 : camX) - 5, 3.5, -5);

    const caveTarget = (!title && (G.section === 'grotto' || (P.x > 184 && P.x < 270))) ? 1 : 0;
    const skyTarget = (G.section === 'sky' || G.section === 'finale') ? 1 : 0;
    caveK = lerp(caveK, caveTarget, Math.min(1, dt * 4.5));
    skyK = lerp(skyK, skyTarget, dt * 2.2);

    const usePaint = paintedOn && !!art;
    painted.visible = usePaint;
    bg.visible = !usePaint;
    world.visible = !title;
    const inCave = caveTarget > 0.5 || caveK > 0.35;
    mountCopies.forEach(m => { m.visible = usePaint && !title && !inCave && skyK < 0.9; });
    hillCopies.forEach(m => { m.visible = usePaint && !title && !inCave; });
    caveFgCopies.forEach(m => {
      m.visible = usePaint && !title && (inCave || caveK > 0.2);
      m.material.opacity = caveK;
    });

    const dist = camera.position.z + 80;
    const viewH = 2 * Math.tan((camera.fov * Math.PI / 180) / 2) * dist;
    backdrop.scale.set(viewH * camera.aspect * 1.08, viewH * 1.08, 1);
    backdrop.quaternion.copy(camera.quaternion);
    backdrop.position.copy(camera.position).add(new THREE.Vector3(0, 0, -80).applyQuaternion(camera.quaternion));
    backdrop.visible = usePaint;
    if (usePaint) {
      const map = title && art.title ? art.title : ((inCave || caveK > 0.35) && caveArt ? caveArt.bg : art.sky);
      if (backdrop.material.map !== map) {
        backdrop.material.map = map;
        backdrop.material.needsUpdate = true;
      }
      scene.background = new THREE.Color(caveK > 0.45 ? 0x1a6f88 : 0x6ec4f5);
      placeRow(mountCopies, camX, 6.4, -48, 0.22);
      placeRow(hillCopies, camX, 1.7, -20, 0.46);
      placeRow(caveFgCopies, camX, 5.6, -8.4, 0.55);
    } else if (caveK > 0.55) scene.background = skyGrotto;
    else if (skyK > 0.55) scene.background = skyHigh;
    else scene.background = skyMeadow;

    hemi.color.set(caveK > 0.5 ? 0x8ee0f4 : 0x9ad8ff);
    hemi.groundColor.set(caveK > 0.5 ? 0x2f9aaa : 0x4cc85a);
    hemi.intensity = caveK > 0.5 ? 0.95 : 0.82;
    sun.intensity = caveK > 0.5 ? 2.05 : 3.05;
    sun.color.set(caveK > 0.5 ? 0xffe8c8 : 0xffe2b4);
    lanterns.forEach(l => { l.intensity = 0.15 + caveK * 1.85; });

    hills.forEach((h, i) => {
      h.position.x = (i * 15 - 8) + camX * 0.42;
      h.visible = !usePaint && caveK < 0.7 && skyK < 0.75;
    });
    hillTrees.forEach((tr, i) => {
      tr.position.x = (i * 30 - 3) + camX * 0.42;
      tr.visible = !usePaint && caveK < 0.7 && skyK < 0.75;
    });
    mounts.forEach((m, i) => {
      m.position.x = (i * 20 - 10) + camX * 0.18;
      m.visible = !usePaint && skyK < 0.8;
    });
    clouds.forEach((c, i) => {
      c.position.x = (i * 16 - 12) + camX * 0.1;
      c.position.y = (skyK > 0.5 ? 7.2 : 10.4) + (i % 3) * 0.8;
      c.visible = !usePaint && caveK < 0.45;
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
    renderer.toneMappingExposure = 1.12 * bright;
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
      if (e.type === 'bell') burst(e.x, e.y, 28, 0xffe08a, 4.4);
    }
  }

  function render() { renderer.render(scene, camera); }
  function setBright(v) { bright = v; }
  function setQuality(low) {
    renderer.shadowMap.enabled = !low;
    sun.castShadow = !low;
  }
  function setPainted(on) {
    paintedOn = !!on && !!art;
    if (lastLevel) buildWorld(lastLevel);
  }

  ready.then(() => { if (lastLevel) buildWorld(lastLevel); });

  return {
    renderer, camera, scene, buildWorld, sync, render, resize, handleEvents, burst, setBright, setQuality, nimbo,
    ready, setPainted, ensureCaveArt,
    setCloseup(v) { closeup = !!v; },
  };
}
