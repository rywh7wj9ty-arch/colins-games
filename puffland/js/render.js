// Puffland 2.5D renderer: glossy molded-plastic toys, 4-layer parallax, crisp characters.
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
  color, roughness: 0.28, metalness: 0.04, clearcoat: 0.85, clearcoatRoughness: 0.16,
}, o));
const matte = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.72 }, o));

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function createRenderer(host) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x7fd4ff);
  const camera = new THREE.PerspectiveCamera(28, 2, 0.2, 220);

  // glossy toy reflections
  {
    const env = new THREE.Scene();
    const sky = new THREE.Mesh(new THREE.SphereGeometry(40, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec3 p; void main(){ float h=normalize(p).y; vec3 c=mix(vec3(.62,.86,.55),vec3(1.,1.,.96),smoothstep(-.25,.08,h)); c=mix(c,vec3(.38,.7,1.),smoothstep(.08,.75,h)); gl_FragColor=vec4(c*1.15,1.); }',
    }));
    env.add(sky);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(28, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    panel.position.set(-8, 26, 22); panel.lookAt(0, 0, 0); env.add(panel);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.04).texture;
    scene.environmentIntensity = 0.48;
  }

  const hemi = new THREE.HemisphereLight(0xd8f1ff, 0x9adf78, 0.95);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.35);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3.5;
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 14, bottom: -10, near: 1, far: 70 });
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0xd6ecff, 0.65);
  fill.position.set(8, 6, 18); scene.add(fill);

  const bg = new THREE.Group(); scene.add(bg);
  const world = new THREE.Group(); scene.add(world);
  const fx = new THREE.Group(); scene.add(fx);

  // ---- sky dome + clouds (layer 4) ----
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uCave: { value: 0 }, uSky: { value: 0 } },
    vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 p; uniform float uCave,uSky;
      void main(){
        float h=normalize(p).y;
        vec3 top=mix(vec3(.28,.62,1.), vec3(.42,.78,1.), uSky);
        vec3 bot=mix(vec3(.78,.93,1.), vec3(.86,.96,1.), uSky);
        vec3 caveT=vec3(.55,.82,1.), caveB=vec3(.78,.94,.92);
        vec3 c=mix(bot, top, smoothstep(-.05,.72,h));
        c=mix(c, mix(caveB, caveT, smoothstep(-.05,.7,h)), uCave);
        gl_FragColor=vec4(c,1.);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 16), skyMat);
  bg.add(sky);

  function puffCloud(scale) {
    const g = new THREE.Group();
    const m = gloss(0xffffff, { roughness: 0.55, clearcoat: 0.25, emissive: 0x223344, emissiveIntensity: 0.04 });
    [[0, 0, 0, 1], [0.7, 0.1, 0.1, 0.72], [-0.65, 0.05, -0.05, 0.68], [0.2, 0.38, 0, 0.55]].forEach(([x, y, z, s]) => {
      const srf = new THREE.Mesh(new THREE.SphereGeometry(0.7 * s, 14, 10), m);
      srf.position.set(x, y, z); g.add(srf);
    });
    g.scale.setScalar(scale);
    return g;
  }
  const clouds = [];
  for (let i = 0; i < 14; i++) {
    const c = puffCloud(rnd(1.4, 2.6));
    c.position.set(i * 18 - 10, rnd(9.5, 14.5), -28 - (i % 3) * 3);
    bg.add(c); clouds.push(c);
  }

  // ---- distant mountains (layer 3) ----
  const mountMat = matte(0xb7c9f2, { roughness: 0.9 });
  const mount2 = matte(0xc9d6f6, { roughness: 0.92 });
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(7 + (i % 3), 16, 12), i % 2 ? mountMat : mount2);
    m.scale.set(1.6, 0.72, 0.7);
    m.position.set(i * 22 - 8, 1.2, -36);
    bg.add(m);
  }

  // ---- mid hills + landmarks (layer 2) ----
  const hillA = matte(0x8fd98a, { roughness: 0.86 });
  const hillB = matte(0x7dce80, { roughness: 0.88 });
  const hills = [];
  for (let i = 0; i < 16; i++) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(4.4 + (i % 4) * 0.4, 16, 12), i % 2 ? hillA : hillB);
    h.scale.set(1.8, 0.62, 0.8);
    h.position.set(i * 16 - 6, 0.4, -16);
    bg.add(h); hills.push(h);
    if (i % 3 === 0) {
      const tree = makeTree(0.85);
      tree.position.set(i * 16 - 2, 1.6, -14.2);
      bg.add(tree);
    }
  }

  function makeTree(s) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.1, 8), gloss(0xd0894a, { roughness: 0.45 }));
    trunk.position.y = 0.55; g.add(trunk);
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 10), gloss(0x4fd15a, { roughness: 0.38 }));
    canopy.position.y = 1.45; canopy.scale.set(1.15, 0.9, 1); g.add(canopy);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), gloss(0x6be06a));
    cap.position.set(0.28, 1.85, 0.1); g.add(cap);
    g.scale.setScalar(s);
    return g;
  }

  // dirt texture
  const dirtTex = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) { c.fillStyle = `rgba(140,80,36,${rnd(0.06, 0.16)})`; c.beginPath(); c.arc(rnd(0, w), rnd(0, h), rnd(3, 9), 0, 7); c.fill(); }
    for (let i = 0; i < 14; i++) { c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.arc(rnd(0, w), rnd(0, h), rnd(2, 4), 0, 7); c.fill(); }
  });

  const dirtMat = matte(0xffffff, { roughness: 0.78, map: dirtTex });
  const caveMat = matte(0xffffff, { roughness: 0.55, map: dirtTex });
  const grassMat = gloss(0xffffff, { roughness: 0.4, clearcoat: 0.55 });
  const mossMat = gloss(0x7af0d8, { roughness: 0.38, clearcoat: 0.5 });
  const cloudMat = gloss(0xf4fbff, { roughness: 0.42, clearcoat: 0.4 });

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

  function addInstanced(list, geo, mat, colorFn, yOff = 0) {
    if (!list.length) return null;
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    list.forEach((it, i) => {
      m4.makeTranslation(it.x, it.y + yOff, 0);
      mesh.setMatrixAt(i, m4);
      if (colorFn) { col.set(colorFn(it, i)); mesh.setColorAt(i, col); }
    });
    mesh.castShadow = false; mesh.receiveShadow = true;
    world.add(mesh);
    return mesh;
  }

  function buildWorld(L) {
    while (world.children.length) world.remove(world.children[0]);
    giftMeshes.clear(); brickMeshes.length = 0; decoNodes.length = 0;
    gemMeshes.length = 0; pearlMeshes.length = 0; enemyNodes.length = 0;
    moverMeshes.length = 0; spinMeshes.length = 0; bloomMeshes.length = 0;

    const dirt = [], grass = [], cave = [], moss = [], cloudsT = [], bricks = [], slopes = [];
    for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
      const v = L.get(x, y);
      if (v === TILE.GROUND) {
        dirt.push({ x: x + 0.5, y: y + 0.5, x0: x, y0: y });
        if (L.get(x, y + 1) === TILE.EMPTY || L.get(x, y + 1) === TILE.SPIKE) grass.push({ x: x + 0.5, y: y + 0.92, x0: x });
      } else if (v === TILE.CAVE) {
        cave.push({ x: x + 0.5, y: y + 0.5, x0: x, y0: y });
        if (L.get(x, y + 1) === TILE.EMPTY) moss.push({ x: x + 0.5, y: y + 0.92 });
      } else if (v === TILE.CLOUD) {
        cloudsT.push({ x: x + 0.5, y: y + 0.55 });
      } else if (v === TILE.BRICK) {
        bricks.push({ x, y });
      } else if (v === TILE.SLOPE_R || v === TILE.SLOPE_L) {
        slopes.push({ x, y, v });
        dirt.push({ x: x + 0.5, y: y * 0.5, x0: x, y0: 0 });
      }
    }

    addInstanced(dirt, rbox(1.02, 1.02, 3.15, 0.14, 2), dirtMat, (it) => {
      const pal = [0xf0b06a, 0xe39a52, 0xd48844, 0xc4783a];
      return pal[(it.x0 + it.y0) % 4];
    });
    addInstanced(grass, rbox(1.1, 0.4, 3.35, 0.16, 2), grassMat, (it) => it.x0 % 2 ? 0x5ee056 : 0x4fd44c);
    addInstanced(cave, rbox(1.02, 1.02, 3.15, 0.14, 2), caveMat, (it) => {
      const pal = [0xc9b6ff, 0xb8a4f4, 0xa894ea, 0x9ad8f0];
      return pal[(it.x0 + it.y0) % 4];
    });
    addInstanced(moss, rbox(1.1, 0.38, 3.3, 0.16, 2), mossMat, () => 0x7af0d8);
    addInstanced(cloudsT, rbox(1.12, 0.7, 2.6, 0.28, 3), cloudMat, () => 0xf7fcff);

    // slopes as tilted glossy wedges
    slopes.forEach(s => {
      const mesh = new THREE.Mesh(rbox(1.05, 0.55, 3.1, 0.12, 2), grassMat);
      mesh.position.set(s.x + 0.5, s.y + 0.55, 0);
      mesh.rotation.z = s.v === TILE.SLOPE_R ? 0.55 : -0.55;
      mesh.castShadow = true; mesh.receiveShadow = true;
      world.add(mesh);
    });

    // bricks
    bricks.forEach(b => {
      const mesh = new THREE.Mesh(rbox(0.96, 0.96, 0.96, 0.14, 3), gloss(0xf0c27a, { roughness: 0.34 }));
      mesh.position.set(b.x + 0.5, b.y + 0.5, 0);
      mesh.castShadow = true; mesh.userData = { x: b.x, y: b.y, bump: 0 };
      world.add(mesh); brickMeshes.push(mesh);
    });

    // gifts
    L.gifts.forEach(g => {
      const mesh = new THREE.Mesh(rbox(0.92, 0.92, 0.92, 0.18, 3), gloss(0xffc233, { emissive: 0xff9a12, emissiveIntensity: 0.55, roughness: 0.16 }));
      mesh.position.set(g.x + 0.5, g.y + 0.5, 0);
      mesh.castShadow = true;
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), gloss(0xfff6c8, { emissive: 0xffe08a, emissiveIntensity: 0.5 }));
      star.position.z = 0.48; mesh.add(star);
      world.add(mesh); giftMeshes.set(g.x + ',' + g.y, mesh);
    });

    // blooms
    L.blooms.forEach(b => {
      const g = new THREE.Group();
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.45, 8), gloss(0x4ec85a));
      stem.position.y = 0.22; g.add(stem);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 12), gloss(0xff8ad0, { roughness: 0.26 }));
      cap.scale.set(1.15, 0.55, 1.05); cap.position.y = 0.52; g.add(cap);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), gloss(0xfff2a8));
      dot.position.set(0.16, 0.62, 0.28); g.add(dot);
      g.position.set(b.x + 0.5, b.y, 0);
      world.add(g); bloomMeshes.push({ g, b });
    });

    // spikes
    for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
      if (L.get(x, y) !== TILE.SPIKE) continue;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 8), gloss(0x9ef0ff, { roughness: 0.2, emissive: 0x3ab8d0, emissiveIntensity: 0.15 }));
      sp.position.set(x + 0.5, y + 0.35, 0); sp.castShadow = true; world.add(sp);
    }

    // gems
    L.gems.forEach(gm => {
      const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), gloss(0x5ce0ff, { emissive: 0x2ab0d8, emissiveIntensity: 0.35, roughness: 0.18 }));
      mesh.position.set(gm.x, gm.y, 0.2); mesh.castShadow = true;
      world.add(mesh); gemMeshes.push({ mesh, gm });
    });
    L.pearls.forEach(p => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), gloss(0xfff1a8, { emissive: 0xffd36a, emissiveIntensity: 0.4, roughness: 0.16 }));
      mesh.position.set(p.x, p.y, 0.2);
      world.add(mesh); pearlMeshes.push({ mesh, p });
    });

    // movers / spins
    L.movers.forEach(m => {
      const mesh = new THREE.Mesh(rbox(m.w, 0.38, 1.8, 0.14, 2), gloss(0xffc46a, { roughness: 0.3 }));
      mesh.castShadow = true; world.add(mesh); moverMeshes.push(mesh);
    });
    L.spins.forEach(s => {
      const mesh = new THREE.Mesh(rbox(s.len, 0.28, 1.5, 0.12, 2), gloss(0x8ad0ff, { roughness: 0.28 }));
      mesh.castShadow = true; world.add(mesh); spinMeshes.push(mesh);
    });

    // checkpoints: puff posts
    L.checkpoints.forEach(c => {
      const post = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.6, 8), gloss(0xfff4d8));
      pole.position.y = 0.8; post.add(pole);
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), gloss(0xff9ad0));
      puff.position.y = 1.7; post.add(puff);
      post.position.set(c.x, c.y, -0.6); world.add(post);
    });

    // goal Sun Bell
    {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 8.2, 10), gloss(0xfff1c8, { roughness: 0.3 }));
      pole.position.y = 4.1; g.add(pole);
      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), gloss(0xffd24a, { roughness: 0.18, metalness: 0.2, emissive: 0xffb020, emissiveIntensity: 0.2 }));
      bell.scale.set(1, 0.85, 1); bell.position.y = 8.15; g.add(bell);
      const sunD = new THREE.Mesh(new THREE.CircleGeometry(0.7, 16), gloss(0xfff0a0, { emissive: 0xffe08a, emissiveIntensity: 0.35 }));
      sunD.position.set(0, 8.9, 0.1); g.add(sunD);
      g.position.set(L.goal.x, L.goal.y, 0); world.add(g);
    }

    // decorations
    L.deco.forEach(d => {
      let node;
      if (d.kind === 'tree') node = makeTree(d.s);
      else if (d.kind === 'bush') {
        node = new THREE.Group();
        const a = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 8), gloss(0x4fd45c));
        a.position.y = 0.28; node.add(a);
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), gloss(0x62e06a));
        b.position.set(0.22, 0.34, 0.05); node.add(b);
      } else if (d.kind === 'flower') {
        node = new THREE.Group();
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.38, 6), gloss(0x4ec85a));
        st.position.y = 0.19; node.add(st);
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), gloss([0xff7ac8, 0xffd23f, 0xffffff, 0x8fb8ff][Math.floor(d.x) % 4]));
        fl.position.y = 0.42; node.add(fl);
      } else if (d.kind === 'crystal') {
        node = new THREE.Mesh(new THREE.OctahedronGeometry(0.28 * d.s, 0), gloss(0x9ef0ff, { emissive: 0x4ad0e8, emissiveIntensity: 0.2 }));
        node.position.y = 0.28;
      } else if (d.kind === 'sign') {
        node = new THREE.Group();
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.8, 6), gloss(0xd0894a));
        p.position.y = 0.4; node.add(p);
        const board = new THREE.Mesh(rbox(0.7, 0.38, 0.08, 0.06, 2), gloss(0xfff1c8));
        board.position.y = 0.85; node.add(board);
      } else {
        node = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.4, 5), gloss(0x6be85a));
        node.position.y = 0.2;
      }
      node.position.x = d.x; node.position.y += d.y; node.position.z = d.kind === 'tree' ? -1.3 : 1.15;
      world.add(node); decoNodes.push({ node, d, base: node.rotation.z });
    });

    built = true;
  }

  // ---- Nimbo the puff hero ----
  const nimbo = new THREE.Group();
  const bodyM = gloss(0xffb07a, { roughness: 0.26 });
  const creamM = gloss(0xfff1dc, { roughness: 0.32 });
  const tealM = gloss(0x3ec8c0, { roughness: 0.28 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.38, 18, 14), bodyM);
  body.scale.set(1.05, 0.95, 0.95); body.position.y = 0.38; body.castShadow = true; nimbo.add(body);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), creamM);
  belly.position.set(0, 0.32, 0.2); nimbo.add(belly);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 20, 16), bodyM);
  head.position.y = 0.86; head.castShadow = true; nimbo.add(head);
  const tuftL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), creamM);
  tuftL.position.set(-0.22, 1.18, 0); nimbo.add(tuftL);
  const tuftR = tuftL.clone(); tuftR.position.x = 0.22; nimbo.add(tuftR);
  const eyeWL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), gloss(0xffffff, { roughness: 0.15 }));
  eyeWL.position.set(-0.13, 0.92, 0.32); nimbo.add(eyeWL);
  const eyeWR = eyeWL.clone(); eyeWR.position.x = 0.13; nimbo.add(eyeWR);
  const pupilL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), gloss(0x2a3358, { roughness: 0.2 }));
  pupilL.position.set(-0.13, 0.92, 0.41); nimbo.add(pupilL);
  const pupilR = pupilL.clone(); pupilR.position.x = 0.13; nimbo.add(pupilR);
  const shineL = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  shineL.position.set(-0.11, 0.95, 0.45); nimbo.add(shineL);
  const shineR = shineL.clone(); shineR.position.x = 0.15; nimbo.add(shineR);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 6, 10, Math.PI), gloss(0xc45a48));
  mouth.position.set(0, 0.76, 0.34); mouth.rotation.x = 0.3; nimbo.add(mouth);
  const mouthO = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 6, 12), gloss(0xc45a48));
  mouthO.position.set(0, 0.76, 0.35); mouthO.visible = false; nimbo.add(mouthO);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 8, 16), tealM);
  scarf.rotation.x = Math.PI / 2; scarf.position.y = 0.62; nimbo.add(scarf);
  const armL = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), bodyM);
  armL.position.set(-0.4, 0.42, 0.05); nimbo.add(armL);
  const armR = armL.clone(); armR.position.x = 0.4; nimbo.add(armR);
  const footL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), gloss(0xf08a58));
  footL.scale.set(1.15, 0.7, 1.3); footL.position.set(-0.16, 0.1, 0.08); nimbo.add(footL);
  const footR = footL.clone(); footR.position.x = 0.16; nimbo.add(footR);
  const balloon = new THREE.Group();
  const bal = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), gloss(0xff8ad4, { roughness: 0.2 }));
  bal.position.y = 0.7; balloon.add(bal);
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), gloss(0xff8ad4));
  balloon.add(knot);
  balloon.position.set(0, 1.15, -0.15); balloon.visible = false; nimbo.add(balloon);
  scene.add(nimbo);

  function makeEnemy(type) {
    const g = new THREE.Group();
    if (type === 'wobblin') {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), gloss(0x5ad8c8, { roughness: 0.22, transparent: true, opacity: 0.92 }));
      b.scale.set(1.1, 0.85, 1); b.position.y = 0.3; b.castShadow = true; g.add(b);
      const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), gloss(0xffffff));
      e1.position.set(-0.1, 0.38, 0.26); g.add(e1);
      const e2 = e1.clone(); e2.position.x = 0.1; g.add(e2);
    } else if (type === 'shellbug') {
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), gloss(0x8a6ad8));
      body.position.y = 0.22; g.add(body);
      const shell = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), gloss(0xffd24a, { roughness: 0.18 }));
      shell.scale.set(1.05, 0.7, 1); shell.position.y = 0.38; shell.castShadow = true; g.add(shell);
      g.userData.shell = shell; g.userData.body = body;
    } else if (type === 'petalmoth') {
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), gloss(0xffb0e0));
      g.add(body);
      const w1 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), gloss(0xffd0f0, { roughness: 0.35 }));
      w1.scale.set(1.3, 0.18, 0.8); w1.position.set(-0.28, 0.05, 0); g.add(w1);
      const w2 = w1.clone(); w2.position.x = 0.28; g.add(w2);
      g.userData.w1 = w1; g.userData.w2 = w2;
    } else {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.32, 10), gloss(0xf0c8a0));
      pot.position.y = 0.16; g.add(pot);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), gloss(0xff9a4a));
      head.position.y = 0.55; g.add(head);
      const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), gloss(0xfff0c8));
      jaw.position.set(0, 0.42, 0.16); g.add(jaw);
      g.userData.head = head;
    }
    scene.add(g);
    return g;
  }

  // particles
  const MAXP = 180;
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

  let camX = 8, camY = 5.2, bright = 1, caveK = 0, skyK = 0;
  const _m = new THREE.Matrix4();

  function resize() {
    const w = innerWidth, h = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  function sync(sim, dt, t) {
    const { P, G, enemies, gems, pearls, gifts, blooms, movers, spins, pickups } = sim;
    if (!built) return;

    // character
    nimbo.position.set(P.x, P.y, 0);
    nimbo.rotation.y = P.face > 0 ? 0.18 : -0.18;
    const lean = clamp(P.vx * 0.04, -0.28, 0.28) + (P.skid > 0 ? -P.face * 0.25 : 0);
    nimbo.rotation.z = -lean;
    let sy = 1 + P.stretch - P.squash;
    let sx = 1 - P.stretch * 0.55 + P.squash * 0.7;
    if (P.pound) { sy = 1.18; sx = 0.86; }
    nimbo.scale.set(sx * 1.22, sy * 1.22, sx * 1.22);
    const blink = P.blink < 0;
    eyeWL.scale.y = blink ? 0.12 : 1; eyeWR.scale.y = blink ? 0.12 : 1;
    pupilL.position.x = -0.13 + P.look; pupilR.position.x = 0.13 + P.look;
    mouth.visible = P.hurtFace <= 0; mouthO.visible = P.hurtFace > 0;
    balloon.visible = !!P.balloon;
    if (P.balloon) balloon.position.y = 1.15 + Math.sin(t * 6) * 0.05;
    const run = Math.abs(P.vx);
    footL.position.y = 0.1 + (P.onG ? Math.max(0, Math.sin(t * 14)) * Math.min(0.12, run * 0.02) : 0.06);
    footR.position.y = 0.1 + (P.onG ? Math.max(0, Math.sin(t * 14 + Math.PI)) * Math.min(0.12, run * 0.02) : 0.06);
    armL.rotation.z = Math.sin(t * 12) * Math.min(0.5, run * 0.08);
    armR.rotation.z = -armL.rotation.z;
    nimbo.visible = !(P.inv > 0 && Math.floor(t * 16) % 2 === 0 && G.mode === 'play');

    // enemies
    while (enemyNodes.length < enemies.length) enemyNodes.push(makeEnemy(enemies[enemyNodes.length].type));
    enemies.forEach((e, i) => {
      const n = enemyNodes[i];
      n.visible = e.alive || e.dead < 0.9;
      n.position.set(e.x, e.y, 0);
      n.rotation.z = e.alive ? 0 : e.dead * 8;
      n.rotation.y = e.face > 0 ? 0.2 : -0.2;
      if (e.type === 'wobblin') n.scale.set(1.08, 0.88 + Math.sin(t * 8 + i) * 0.08, 1);
      if (e.type === 'shellbug' && n.userData.shell) {
        n.userData.shell.position.y = e.shell ? 0.22 : 0.38;
        n.userData.body.visible = !e.shell;
      }
      if (e.type === 'petalmoth' && n.userData.w1) {
        n.userData.w1.rotation.z = Math.sin(t * 16) * 0.5;
        n.userData.w2.rotation.z = -n.userData.w1.rotation.z;
      }
      if (e.type === 'snapblossom' && n.userData.head) n.userData.head.position.y = 0.4 + e.h * 0.25;
    });

    gemMeshes.forEach(({ mesh, gm }) => {
      const live = gems.find(g => g.x === gm.x && g.y === gm.y);
      mesh.visible = live && !live.got;
      mesh.rotation.y = t * 2.2;
      mesh.position.y = gm.y + Math.sin(t * 3 + gm.x) * 0.08;
    });
    pearlMeshes.forEach(({ mesh, p }) => {
      const live = pearls.find(q => q.id === p.id);
      mesh.visible = live && !live.got;
      mesh.rotation.y = t * 1.6;
      mesh.position.y = p.y + Math.sin(t * 2.4) * 0.1;
      mesh.scale.setScalar(1 + Math.sin(t * 4) * 0.06);
    });
    gifts.forEach(g => {
      const mesh = giftMeshes.get(g.x + ',' + g.y);
      if (!mesh) return;
      mesh.position.y = g.y + 0.5 + (g.bump > 0 ? Math.sin((0.22 - g.bump) / 0.22 * Math.PI) * 0.22 : 0);
      mesh.rotation.y = t * 0.6;
      if (g.used) mesh.material.emissiveIntensity = 0.05;
    });
    brickMeshes.forEach(mesh => {
      const gone = sim.tile(mesh.userData.x, mesh.userData.y) !== TILE.BRICK;
      mesh.visible = !gone;
    });
    bloomMeshes.forEach(({ g, b }) => {
      const live = blooms.find(x => x.x === b.x);
      g.scale.y = live && live.bounce > 0 ? 0.7 : 1;
    });
    movers.forEach((m, i) => { moverMeshes[i].position.set(m.x + m.w / 2, m.y + 0.2, 0); });
    spins.forEach((s, i) => { spinMeshes[i].position.set(s.x, s.y, 0); spinMeshes[i].rotation.z = s.ang; });

    // pickups
    pickups.forEach(u => {
      if (u.got) return;
      if (!u.mesh) {
        u.mesh = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), gloss(0xff8ad4));
        scene.add(u.mesh);
      }
      u.mesh.visible = true;
      u.mesh.position.set(u.x, u.y + 0.3, 0);
    });

    // deco wiggle when player near
    decoNodes.forEach(({ node, d }) => {
      const near = Math.abs(P.x - d.x) < 1.6 && Math.abs(P.y - d.y) < 1.4;
      node.rotation.z = near ? Math.sin(t * 18) * 0.18 : Math.sin(t * 1.4 + d.x) * 0.04;
      if (near && Math.random() < 0.08) burst(d.x, d.y + 0.4, 1, 0xfff2c8, 1.4);
    });

    // camera
    const look = P.face * 2.2;
    camX = lerp(camX, P.x + look, 1 - Math.pow(0.001, dt));
    camY = lerp(camY, clamp(P.y + 2.9, 5.1, 10.2), 1 - Math.pow(0.002, dt));
    const shake = (sim.feat.shake ? G.shake : 0);
    camera.position.set(camX + rnd(-shake, shake), camY + rnd(-shake, shake), 13.6);
    camera.lookAt(camX, camY - 0.15, 0);
    sun.position.set(camX - 8, 16, 12);
    sun.target.position.set(camX, 3, 0);
    sky.position.set(camX, 4, 0);

    const caveTarget = G.section === 'grotto' ? 1 : 0;
    const skyTarget = G.section === 'sky' ? 1 : 0;
    caveK = lerp(caveK, caveTarget, dt * 2);
    skyK = lerp(skyK, skyTarget, dt * 2);
    skyMat.uniforms.uCave.value = caveK;
    skyMat.uniforms.uSky.value = skyK;
    hemi.intensity = 0.95 + caveK * 0.15;
    scene.background.set(caveK > 0.5 ? 0x8ad8f0 : 0x7fd4ff);

    // parallax
    clouds.forEach((c, i) => { c.position.x = (i * 18 - 10) + camX * 0.12; });
    hills.forEach((h, i) => { h.position.x = (i * 16 - 6) + camX * 0.38; });

    // particles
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

    renderer.toneMappingExposure = 1.08 * bright;
  }

  function handleEvents(evs, juice) {
    if (!juice) return;
    for (const e of evs) {
      if (e.type === 'jump' || e.type === 'land' || e.type === 'dust' || e.type === 'skid') burst(e.x || 0, e.y || 0, e.n || 5, 0xfff6e0, 2.4);
      if (e.type === 'gem') burst(e.x, e.y, 10, 0x8af0ff, 3.2);
      if (e.type === 'pearl') burst(e.x, e.y, 16, 0xffe08a, 3.6);
      if (e.type === 'stomp') burst(e.x, e.y, 12, 0xffffff, 3.4);
      if (e.type === 'break') burst(e.x, e.y, 14, 0xf0c27a, 3.8);
      if (e.type === 'bloom') burst(e.x, e.y, 8, 0xffb0e0, 3);
      if (e.type === 'balloon') burst(e.x, e.y, 12, 0xff8ad4, 3);
      if (e.type === 'bell') burst(e.x, e.y, 20, 0xffe08a, 4);
    }
  }

  function render() { renderer.render(scene, camera); }
  function setBright(v) { bright = v; }
  function setQuality(low) {
    renderer.shadowMap.enabled = !low;
    sun.castShadow = !low;
  }

  return { renderer, camera, scene, buildWorld, sync, render, resize, handleEvents, burst, setBright, nimbo };
}
