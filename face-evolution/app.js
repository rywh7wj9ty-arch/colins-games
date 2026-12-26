import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PARAMS, PAST, NEANDERTHAL, SCENARIOS, ANCHORS, CARDS, FUTURE_CARDS, S, ABOUT } from './data.js';

const $ = id => document.getElementById(id);
const KEYS = PARAMS.map(p => p[0]);
const isPhone = () => innerWidth < 820;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const ss = (a, b, x) => { let t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
const gs = (x, c, s) => Math.exp(-(((x - c) / s) ** 2));
const zero = () => Object.fromEntries(KEYS.map(k => [k, 0]));

// ---------------------------------------------------------------- renderer
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.88;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, innerWidth / innerHeight, 0.5, 300);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.enablePan = false; controls.minDistance = 7; controls.maxDistance = 60;
controls.minPolarAngle = 0.35; controls.maxPolarAngle = 1.95;
controls.rotateSpeed = 0.8; controls.autoRotateSpeed = 1.4;
const TARGET = new THREE.Vector3(0, 0.75, 0.1);
controls.target.copy(TARGET);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const key = new THREE.DirectionalLight(0xffeedd, 2.0);
key.position.set(-6, 9, 10); key.castShadow = true;
const sm = isPhone() ? 1024 : 2048;
key.shadow.mapSize.set(sm, sm);
Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.025;
key.target.position.set(0, 0, 0);
scene.add(key, key.target);
const fill = new THREE.DirectionalLight(0xbcd4ff, 0.35); fill.position.set(9, 2, 7); scene.add(fill);
const rimA = new THREE.DirectionalLight(0x8fd8ff, 1.8); rimA.position.set(-7, 5, -8); scene.add(rimA);
const rimB = new THREE.DirectionalLight(0xffbf8a, 1.2); rimB.position.set(8, 5, -6); scene.add(rimB);
scene.add(new THREE.HemisphereLight(0x9fb5c8, 0x1a1410, 0.3));

// plinth
const plinthMat = new THREE.MeshLambertMaterial({ color: 0x1a1c1f });
const plinth = new THREE.Mesh(new THREE.CylinderGeometry(4.9, 5.1, 3.2, 96), plinthMat);
plinth.position.set(0, -3.97 - 1.6, -0.7); plinth.receiveShadow = true; scene.add(plinth);
const ring = new THREE.Mesh(new THREE.TorusGeometry(4.92, 0.05, 12, 160), new THREE.MeshStandardMaterial({ color: 0xc9a66b, metalness: 1, roughness: 0.3 }));
ring.rotation.x = Math.PI / 2; ring.position.set(0, -3.98, -0.7); scene.add(ring);
const plinth2 = plinth.clone(); const ring2 = ring.clone(); plinth2.visible = ring2.visible = false; scene.add(plinth2, ring2);

// ---------------------------------------------------------------- deformation fields
// Head-scan space: y up, z forward (nose tip ~ (0,1.05,2.6)), 1 unit ~ 5 cm.
const MID = -0.065; // the scan's facial midline
const EYE = { x: 0.595, y: 1.64, z: 1.49, r: 0.3 };
function deform(k, x, y, z, o) {
  o[0] = o[1] = o[2] = 0;
  const xm = x - MID, ax = Math.abs(xm), sx = xm < 0 ? -1 : 1;
  const neck = ss(-1.7, -0.7, y);
  switch (k) {
    case 'jaw': { const w = neck * ss(1.0, 0.25, y) * ss(-1.2, 0.4, z);
      o[0] = 0.17 * xm * w; o[2] = 0.2 * w * ss(-0.2, 2.0, z); o[1] = -0.3 * w * clamp((0.9 - y) / 1.5, 0, 1); break; }
    case 'progn': { const w = neck * gs(y, 0.4, 0.8) * ss(0.3, 1.9, z) * ss(1.9, 0.6, ax); o[2] = 0.5 * w; o[1] = -0.05 * w; break; }
    case 'brow': { const w = gs(y, 2.0, 0.26) * ss(1.7, 0.9, ax) * ss(1.1, 1.8, z); o[2] = 0.32 * w; o[1] = 0.06 * w;
      const w2 = gs(y, 2.55, 0.3) * ss(1.6, 0.7, ax) * ss(1.0, 1.8, z); o[2] -= 0.09 * w2; break; }
    case 'glob': { const wc = ss(1.7, 2.5, y); const h = Math.max(0, (y - 1.7) / 2.3);
      o[1] = 0.6 * wc * h;
      o[2] = 0.32 * wc * gs(y, 2.9, 0.75) * ss(-0.3, 1.6, z) + 0.3 * ss(0.8, 1.8, y) * ss(0.0, -1.8, z); break; }
    case 'cran': { const w = Math.max(ss(1.4, 2.4, y), ss(0.4, 1.4, y) * ss(0.6, -0.9, z));
      o[0] = xm * 0.14 * w; o[1] = (y - 1.6) * 0.14 * w; o[2] = (z + 0.2) * 0.14 * w; break; }
    case 'occ': { const w = gs(y, 1.45, 0.6) * ss(-0.7, -1.7, z) * ss(1.5, 0.5, ax); o[2] = -0.45 * w; o[1] = -0.05 * w; break; }
    case 'eyes': { const cx = MID + sx * EYE.x, dx = x - cx, dy = y - EYE.y, dz = z - EYE.z; const r = Math.hypot(dx, dy, dz);
      const f = ss(0.72, 0.36, r) * ss(1.15, 1.6, z); o[0] = dx * 0.3 * f; o[1] = dy * 0.3 * f; o[2] = dz * 0.3 * f; break; }
    case 'nose': { const r = Math.hypot(xm, y - 1.15, z - 2.25); const w = Math.exp(-((r / 0.55) ** 2)) * ss(1.5, 2.1, z); o[2] = 0.32 * w; o[1] = -0.04 * w; break; }
    case 'noseW': { const w = gs(y, 0.95, 0.32) * ss(0.95, 0.25, ax) * ss(1.4, 2.0, z); o[0] = 0.35 * xm * w; break; }
    case 'cheek': { const w = gs(y, 1.25, 0.45) * ss(0.5, 1.25, ax) * ss(-0.8, 0.5, z) * neck; o[0] = 0.24 * sx * w; o[2] = 0.05 * w; break; }
    case 'chin': { const w = gs(y, -0.3, 0.32) * ss(0.95, 0.2, ax) * ss(1.1, 1.9, z); o[2] = 0.3 * w; o[1] = -0.07 * w; break; }
    case 'faceH': { const w = neck * ss(1.75, 1.2, y) * ss(-0.6, 1.0, z); o[1] = -0.42 * w * clamp((1.75 - y) / 2.3, 0, 1); break; }
  }
}

// ---------------------------------------------------------------- head
const U = { heatA: { value: 0 }, heatB: { value: 0 } };
let geo, meshA, meshB, ghost, D = {}, N = 0;
const EYE_GLSL = 'float almondF(vec3 p){ if (p.z < 1.3) return 10.0; float xm = p.x - (' + MID.toFixed(3) + '); float sx = xm < 0.0 ? -1.0 : 1.0;' +
  ' float u = (xm - sx * ' + EYE.x.toFixed(3) + ') / 0.235; if (abs(u) >= 1.0) return 10.0; float v = p.y - ' + (EYE.y - 0.012).toFixed(3) + ';' +
  ' float k = 1.0 - u * u; float up = 0.108 * pow(k, 1.05) + 1e-4; float lo = 0.066 * pow(k, 1.15) + 1e-4; return v >= 0.0 ? v / up : -v / lo; }\n';
function skinMaterial(heatU, maps) {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xeed3c4, map: maps.col, normalMap: maps.nrm, normalScale: new THREE.Vector2(0.8, 0.8), roughnessMap: maps.rough,
    roughness: 1.0, metalness: 0, specularIntensity: 0.55, sheen: 0.18, sheenRoughness: 0.6, sheenColor: new THREE.Color(0.9, 0.42, 0.36),
    clearcoat: 0.05, clearcoatRoughness: 0.4, envMapIntensity: 0.3,
  });
  m.onBeforeCompile = sh => {
    sh.uniforms.uHeat = heatU; sh.uniforms.uSSS = { value: new THREE.Color(0.95, 0.3, 0.22) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aEye; attribute float aHeat; attribute vec3 aOrig; varying float vEye; varying float vHeat; varying vec3 vOrig;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEye = aEye; vHeat = aHeat; vOrig = aOrig;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vEye; varying float vHeat; varying vec3 vOrig; uniform float uHeat; uniform vec3 uSSS;\n' + EYE_GLSL +
        'vec3 heatRamp(float t){ t = clamp(t,0.,1.); return t < .33 ? mix(vec3(.06,.14,.45), vec3(.08,.7,.82), t/.33) : t < .66 ? mix(vec3(.08,.7,.82), vec3(1.,.82,.2), (t-.33)/.33) : mix(vec3(1.,.82,.2), vec3(1.,.18,.1), (t-.66)/.34); }')
      .replace('#include <color_fragment>', '#include <color_fragment>\n float eA = almondF(vOrig); if (eA < 1.0) discard; float lidRim = 1.0 - smoothstep(1.0, 1.45, eA); diffuseColor.rgb *= 1. - 0.55 * lidRim * (1. - uHeat);\n diffuseColor.rgb = mix(diffuseColor.rgb, heatRamp(vHeat) * .75, uHeat);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.15, lidRim * (1. - uHeat));')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS > 0\n for (int i = 0; i < NUM_DIR_LIGHTS; i++) { vec3 L = directionalLights[i].direction; float ndl = dot(normal, L);' +
        ' float wrap = clamp((ndl + 0.65) / 1.65, 0.0, 1.0) - clamp(ndl, 0.0, 1.0); reflectedLight.directDiffuse += directionalLights[i].color * max(wrap, 0.0) * uSSS * diffuseColor.rgb * (1.0 - uHeat) * 0.85; }\n#endif');
  };
  return m;
}

async function loadTex(url, srgb) {
  const t = await new THREE.TextureLoader().loadAsync(url);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}
async function roughFromSpec(url) {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const s = (a[i] + a[i + 1] + a[i + 2]) / 765; const r = clamp(0.72 - s * 0.55, 0.25, 0.8) * 255; a[i] = a[i + 1] = a[i + 2] = r; }
  x.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); return t;
}

// Eye opening (almond) in the closed-eyed scan: returns <1 inside the opening.
function almond(x, y) {
  const xm = x - MID, sx = xm < 0 ? -1 : 1, u = (xm - sx * EYE.x) / 0.215, v = y - (EYE.y - 0.01);
  if (Math.abs(u) >= 1) return 2 + (Math.abs(u) - 1) * 3 + Math.abs(v) * 10;
  const k = 1 - u * u, up = 0.095 * Math.pow(k, 1.1), lo = 0.06 * Math.pow(k, 1.2);
  return v >= 0 ? v / Math.max(up, 1e-3) : -v / Math.max(lo, 1e-3);
}
function cutEyes(g) {
  const p = g.attributes.position.array, idx = g.index.array, keep = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const cx = (p[a] + p[b] + p[c]) / 3, cy = (p[a + 1] + p[b + 1] + p[c + 1]) / 3, cz = (p[a + 2] + p[b + 2] + p[c + 2]) / 3;
    const al = almond(cx, cy); if (cz > 1.3 && al < 1) continue; if (cz > 1.2 && cz < 1.7 && al < 2.6 && Math.abs(cy - EYE.y) < 0.3) continue;
    keep.push(idx[t], idx[t + 1], idx[t + 2]);
  }
  g.setIndex(keep);
}
function irisTexture() {
  const W = 512, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const img = x.createImageData(W, H), d = img.data;
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const fib = new Float32Array(W); for (let i = 0; i < W; i++) fib[i] = rnd();
  for (let j = 0; j < H; j++) {
    const th = j / H * 180; // degrees from the front pole
    for (let i = 0; i < W; i++) {
      const f = 0.65 + 0.35 * (fib[i] * 0.6 + fib[(i + 3) % W] * 0.4);
      let r, g, b;
      if (th < 9.5) { r = g = b = 6; }
      else if (th < 27) {
        const t = (th - 9.5) / 17.5; const col = [[150, 112, 62], [96, 118, 98], [52, 74, 70]];
        const k = t < 0.4 ? t / 0.4 : 1; const A = t < 0.4 ? col[0] : col[1], B = t < 0.4 ? col[1] : col[2], q = t < 0.4 ? k : (t - 0.4) / 0.6;
        r = (A[0] + (B[0] - A[0]) * q) * f; g = (A[1] + (B[1] - A[1]) * q) * f; b = (A[2] + (B[2] - A[2]) * q) * f;
        const limb = ss(23.5, 27, th); r *= 1 - 0.6 * limb; g *= 1 - 0.6 * limb; b *= 1 - 0.6 * limb;
      } else {
        const t = ss(27, 30, th), vein = ss(50, 110, th) * (fib[(i * 7) % W] > 0.93 ? 0.35 : 0.06);
        r = 214 - 20 * (1 - t) ; g = 200 - 60 * vein - 30 * ss(60, 120, th); b = 188 - 70 * vein - 35 * ss(60, 120, th);
        r = r * t + 20 * (1 - t); g = g * t + 22 * (1 - t); b = b * t + 20 * (1 - t);
      }
      const o = (j * W + i) * 4; d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
let eyeMat; const sockGeo = new THREE.SphereGeometry(0.33, 24, 16); const sockMat = new THREE.MeshStandardMaterial({ color: 0x6a2c26, roughness: 0.5, side: THREE.BackSide });
function makeEyes(parent) {
  const g = new THREE.SphereGeometry(EYE.r, 48, 32); g.rotateX(Math.PI / 2);
  const eyes = [];
  for (const s of [1, -1]) {
    const m = new THREE.Mesh(g, eyeMat); m.castShadow = false; m.receiveShadow = false;
    m.userData.c = new THREE.Vector3(MID + s * EYE.x, EYE.y, EYE.z);
    m.position.copy(m.userData.c); m.rotation.y = -s * 0.04; parent.add(m); eyes.push(m);
    const sock = new THREE.Mesh(sockGeo, sockMat); sock.scale.set(1.25, 1.0, 1.0); m.add(sock);
  }
  parent.userData.eyes = eyes;
}
const eo = [0, 0, 0];
function placeEyes(mesh, cur) {
  for (const e of mesh.userData.eyes || []) {
    const c = e.userData.c; let x = c.x, y = c.y, z = c.z;
    for (const k of KEYS) { if (k === 'eyes' || !cur[k]) continue; deform(k, c.x, c.y, c.z, eo); x += eo[0] * cur[k]; y += eo[1] * cur[k]; z += eo[2] * cur[k]; }
    e.position.set(x, y, z); e.scale.setScalar(1 + 0.26 * cur.eyes);
  }
}

async function buildHead() {
  const [gltf, col, nrm, rough] = await Promise.all([
    new GLTFLoader().loadAsync('assets/head.glb'), loadTex('assets/col.jpg', true), loadTex('assets/normal.jpg', false), roughFromSpec('assets/spec.jpg')]);
  let src; gltf.scene.traverse(o => { if (o.isMesh && !src) src = o; });
  geo = src.geometry;
  const pos = geo.attributes.position; N = pos.count;
  const base = pos.array;
  const nb = (() => { const g = new THREE.BufferGeometry(); g.setIndex(geo.index); g.setAttribute('position', new THREE.BufferAttribute(base.slice(), 3)); g.computeVertexNormals(); return g.attributes.normal.array; })();
  geo.morphAttributes.position = []; geo.morphAttributes.normal = []; geo.morphTargetsRelative = true;
  const o = [0, 0, 0];
  for (const k of KEYS) {
    const d = new Float32Array(N * 3), p2 = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      deform(k, base[i * 3], base[i * 3 + 1], base[i * 3 + 2], o);
      d[i * 3] = o[0]; d[i * 3 + 1] = o[1]; d[i * 3 + 2] = o[2];
      p2[i * 3] = base[i * 3] + o[0]; p2[i * 3 + 1] = base[i * 3 + 1] + o[1]; p2[i * 3 + 2] = base[i * 3 + 2] + o[2];
    }
    const g = new THREE.BufferGeometry(); g.setIndex(geo.index); g.setAttribute('position', new THREE.BufferAttribute(p2, 3)); g.computeVertexNormals();
    const tn = g.attributes.normal.array, nd = new Float32Array(N * 3);
    for (let i = 0; i < N * 3; i++) nd[i] = tn[i] - nb[i];
    geo.morphAttributes.position.push(new THREE.BufferAttribute(d, 3));
    geo.morphAttributes.normal.push(new THREE.BufferAttribute(nd, 3));
    D[k] = d; g.dispose();
  }
  const eye = new Float32Array(N), heat = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2];
    const e = almond(x, y);
    eye[i] = ss(1.6, 1.0, e) * ss(1.5, 1.8, z);
  }
  geo.setAttribute('aEye', new THREE.BufferAttribute(eye, 1));
  geo.setAttribute('aOrig', new THREE.BufferAttribute(base.slice(), 3));
  geo.setAttribute('aHeat', new THREE.BufferAttribute(heat, 1));
  geo.computeBoundingSphere(); geo.boundingSphere.radius *= 1.4;
  const maps = { col, nrm, rough };
  meshA = new THREE.Mesh(geo, skinMaterial(U.heatA, maps));
  meshB = new THREE.Mesh(geo, skinMaterial(U.heatB, maps));
  for (const m of [meshA, meshB]) { m.castShadow = m.receiveShadow = true; m.updateMorphTargets(); scene.add(m); }
  meshB.visible = false;
  eyeMat = new THREE.MeshPhysicalMaterial({ map: irisTexture(), roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.9, specularIntensity: 0.6 });
  makeEyes(meshA); makeEyes(meshB);
  ghost = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x7fe6ff, wireframe: true, transparent: true, opacity: 0.09, depthWrite: false, blending: THREE.AdditiveBlending }));
  ghost.updateMorphTargets(); ghost.visible = false; ghost.renderOrder = 2; scene.add(ghost);
}

// ---------------------------------------------------------------- timeline maths
const ERA_NAMES = { erectus: 'Homo erectus', heid: 'Homo heidelbergensis', sapiens: 'Early Homo sapiens', ice: 'Ice Age humans', farm: 'First farmers', today: 'Homo sapiens, 2026' };
function kf(id, scen) { return PAST[id] || SCENARIOS[scen][id]; }
function seg(u) { for (let i = 0; i < ANCHORS.length - 1; i++) if (u <= ANCHORS[i + 1].u) return i; return ANCHORS.length - 2; }
function paramsAt(u, scen) {
  const i = seg(u), a = ANCHORS[i], b = ANCHORS[i + 1], t = clamp((u - a.u) / (b.u - a.u), 0, 1);
  const A = kf(a.id, scen), B = kf(b.id, scen), r = {};
  for (const k of KEYS) r[k] = A[k] + (B[k] - A[k]) * t;
  return r;
}
function yearAt(u) { const i = seg(u), a = ANCHORS[i], b = ANCHORS[i + 1], t = clamp((u - a.u) / (b.u - a.u), 0, 1); return a.y + (b.y - a.y) * t; }
function nearestAnchor(u) { let best = ANCHORS[0]; for (const a of ANCHORS) if (Math.abs(a.u - u) < Math.abs(best.u - u)) best = a; return best; }
function fmtYear(y) {
  const a = Math.abs(y);
  if (a < 50) return 'Today';
  let s;
  if (a >= 1e6) s = (a / 1e6).toFixed(2).replace(/0$/, '') + ' million';
  else if (a >= 10000) s = (Math.round(a / 1000) * 1000).toLocaleString('en-GB');
  else s = (Math.round(a / 100) * 100).toLocaleString('en-GB');
  return y < 0 ? s + ' years ago' : '+' + s + ' years';
}

// ---------------------------------------------------------------- state
const st = {
  mode: 'timeline', u: 420, uT: 420, scen: 'natural', view: 'skin', cam: 'three', spin: false,
  sandbox: zero(), match: zero(), matchTarget: null, cmpA: 'today', playing: false, playT: 0,
  curA: zero(), curB: zero(), tgtA: zero(), tgtB: zero(), card: !isPhone(), lastAnchor: null,
  quiz: null,
};
let best = +(localStorage.getItem('ff-best') || 0);

const POOL = [
  { id: 'erectus', label: 'Homo erectus', sub: '1.8 million years ago', p: () => PAST.erectus, card: CARDS.erectus },
  { id: 'heid', label: 'Heidelbergensis', sub: '600,000 years ago', p: () => PAST.heid, card: CARDS.heid },
  { id: 'sapiens', label: 'Early sapiens', sub: '300,000 years ago', p: () => PAST.sapiens, card: CARDS.sapiens },
  { id: 'nea', label: 'Neanderthal', sub: 'our cousin', p: () => NEANDERTHAL, card: CARDS.neanderthal },
  { id: 'ice', label: 'Ice Age human', sub: '35,000 years ago', p: () => PAST.ice, card: CARDS.ice },
  { id: 'today', label: 'Today', sub: '2026', p: () => PAST.today, card: CARDS.today },
  { id: 'n100', label: '+100,000 years', sub: 'natural trend', p: () => SCENARIOS.natural.f100, card: FUTURE_CARDS.natural.f100 },
  { id: 'n250', label: '+250,000 years', sub: 'natural trend', p: () => SCENARIOS.natural.f250, card: FUTURE_CARDS.natural.f250 },
  { id: 'n500', label: '+500,000 years', sub: 'natural trend', p: () => SCENARIOS.natural.f500, card: FUTURE_CARDS.natural.f500 },
  { id: 's500', label: '+500,000 years', sub: 'low gravity', p: () => SCENARIOS.space.f500, card: FUTURE_CARDS.space.f500 },
];
const poolById = id => POOL.find(p => p.id === id);

// ---------------------------------------------------------------- UI build
const ticks = $('ticks');
const TICKLAB = { erectus: '1.8M', heid: '600k', sapiens: '300k', ice: '35k', farm: '12k', today: 'Today', f10: '+10k', f50: '+50k', f100: '+100k', f250: '+250k', f500: '+500k' };
const HIDE_LAB = new Set(["ice", "farm", "f10"]);
for (const a of ANCHORS) {
  const b = document.createElement('button'); b.textContent = TICKLAB[a.id]; b.dataset.id = a.id; b.style.left = (a.u / 10) + '%';
  if (a.id === 'today') b.classList.add('now');
  b.onclick = () => { stopPlay(); st.uT = a.u; };
  ticks.appendChild(b);
}
function layoutTicks() { for (const b of ticks.children) if (HIDE_LAB.has(b.dataset.id)) b.classList.add("dot"); }

function mkSliders(host, obj, onChange) {
  host.innerHTML = '';
  for (const [k, label] of PARAMS) {
    const row = document.createElement('label'); row.className = 'sl';
    row.innerHTML = '<span>' + label + '</span><input type="range" min="-1.2" max="1.2" step="0.01" value="' + obj[k] + '"><output></output>';
    const inp = row.querySelector('input'), out = row.querySelector('output');
    const sync = () => { out.textContent = (obj[k] >= 0 ? '+' : '') + obj[k].toFixed(2); };
    inp.oninput = () => { obj[k] = +inp.value; sync(); onChange && onChange(); };
    sync(); row._set = () => { inp.value = obj[k]; sync(); };
    host.appendChild(row);
  }
}
const refreshSliders = host => { for (const r of host.children) r._set && r._set(); };
mkSliders($('sbSliders'), st.sandbox);
mkSliders($('mSliders'), st.match, () => updateMatchScore());

$('sbRand').onclick = () => { for (const k of KEYS) st.sandbox[k] = +((Math.random() * 2 - 1) * 0.9).toFixed(2); refreshSliders($('sbSliders')); };
$('sbReset').onclick = () => { Object.assign(st.sandbox, zero()); refreshSliders($('sbSliders')); };
$('sbFrom').onclick = () => { Object.assign(st.sandbox, paramsAt(st.u, st.scen)); for (const k of KEYS) st.sandbox[k] = +st.sandbox[k].toFixed(2); refreshSliders($('sbSliders')); };

const cmpOpts = ['erectus', 'heid', 'sapiens', 'nea', 'ice', 'today'];
for (const id of cmpOpts) { const b = document.createElement('button'); const p = poolById(id); b.textContent = p.label; b.dataset.a = id; if (id === 'today') b.classList.add('on'); b.onclick = () => { st.cmpA = id; for (const x of $('cmpA').children) x.classList.toggle('on', x === b); }; $('cmpA').appendChild(b); }

// About modal
$('aboutBody').innerHTML = ABOUT.map(p => '<p>' + p + '</p>').join('');
$('allSrc').innerHTML = Object.values(S).map(([t, u]) => '<li><a href="' + u + '" target="_blank" rel="noopener">' + t + '</a></li>').join('');
$('specBadge').onclick = () => $('modal').classList.remove('hide');
$('modalX').onclick = () => $('modal').classList.add('hide');
$('modal').onclick = e => { if (e.target.id === 'modal') $('modal').classList.add('hide'); };

$('cardToggle').onclick = () => { st.card = !st.card; renderCard(true); layout(); };

const timeEl = $('time');
timeEl.addEventListener('input', () => { stopPlay(); st.u = st.uT = +timeEl.value; });

document.querySelectorAll('#modes [data-mode]').forEach(b => b.onclick = () => setMode(b.dataset.mode));
$('playBtn').onclick = () => st.playing ? stopPlay() : startPlay();
$('playBtn2').onclick = () => st.playing ? stopPlay() : startPlay();
document.querySelectorAll('#scen button').forEach(b => b.onclick = () => setScen(b.dataset.s));
document.querySelectorAll('#views button').forEach(b => b.onclick = () => setView(b.dataset.v));
document.querySelectorAll('#cams button').forEach(b => b.onclick = () => setCam(b.dataset.c));

function setScen(s) { st.scen = s; document.querySelectorAll('#scen button').forEach(b => b.classList.toggle('on', b.dataset.s === s)); st.cardKey = null; }
function setView(v) { st.view = v; document.querySelectorAll('#views button').forEach(b => b.classList.toggle('on', b.dataset.v === v)); }
function setCam(c, yawJitter = 0) {
  if (c === 'spin') { st.spin = !st.spin; controls.autoRotate = st.spin || st.playing; document.querySelector('#cams [data-c=spin]').classList.toggle('on', st.spin); return; }
  st.cam = c; document.querySelectorAll('#cams button').forEach(b => { if (b.dataset.c !== 'spin') b.classList.toggle('on', b.dataset.c === c); });
  const d = frameDist();
  const yaw = (c === 'front' ? 0 : c === 'side' ? Math.PI / 2 : twoHeads() ? 0.3 : 0.68) + yawJitter, pitch = c === 'side' ? 0.04 : 0.1;
  const fromT = controls.target.clone(); TARGET.y = spec().ty;
  camAnim = { from: camera.position.clone(), fromT, toT: TARGET.clone(), to: new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch) * d, Math.sin(pitch) * d, Math.cos(yaw) * Math.cos(pitch) * d).add(TARGET), t: 0 };
}
let camAnim = null;

function setMode(m) {
  if (m !== 'timeline' && st.playing) stopPlay();
  st.mode = m;
  document.querySelectorAll('#modes [data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
  const show = (id, on) => $(id).classList.toggle('hide', !on);
  const tl = m === 'timeline' || m === 'compare';
  show('sliderWrap', tl); show('card', tl); show('cardToggle', tl); show('playBtn2', m === 'timeline');
  show('sandbox', m === 'sandbox'); show('quiz', m === 'quiz'); show('match', m === 'match'); show('compareCtl', m === 'compare');
  $('scen').parentElement.classList.toggle('hide', !tl);
  if (m === 'quiz') startQuiz();
  if (m === 'match' && !st.matchTarget) newMatch();
  if (m !== 'quiz') { $('labA').style.display = $('labB').style.display = 'none'; }
  st.cardKey = null; layout(); setCam(st.cam === 'spin' ? 'three' : st.cam);
}

// ---------------------------------------------------------------- cards
function cardFor(u) {
  const a = nearestAnchor(u);
  if (PAST[a.id]) return { key: a.id, c: CARDS[a.id], fut: false };
  return { key: st.scen + a.id, c: { ...FUTURE_CARDS[st.scen][a.id], when: 'Around AD ' + (2026 + a.y).toLocaleString('en-GB') + ' · ' + SCENARIOS[st.scen].name, tag: 'Speculative extrapolation' }, fut: true };
}
function renderCard(force) {
  const { key, c, fut } = cardFor(st.u);
  $('card').classList.toggle('collapsed', !st.card);
  $('cardToggle').textContent = st.card ? 'Hide ▴' : 'Why? ▾';
  if (!force && st.cardKey === key) return; st.cardKey = key;
  const src = c.src.map(s => S[s]).map(([t, u]) => '<li><a href="' + u + '" target="_blank" rel="noopener">' + t + '</a></li>').join('');
  $('card').innerHTML = '<span class="tag ' + (fut ? 'fut' : '') + '">' + c.tag + '</span><h3>' + c.title + '</h3><div class="when">' + c.when + '</div>' +
    (fut ? '<div class="when">' + SCENARIOS[st.scen].blurb + '</div>' : '') +
    '<h4>What changed</h4><ul>' + c.what.map(x => '<li>' + x + '</li>').join('') + '</ul>' +
    '<h4>Why</h4><ul>' + c.why.map(x => '<li>' + x + '</li>').join('') + '</ul>' +
    '<h4>Sources</h4><ul class="src">' + src + '</ul>' +
    (fut ? '<div class="warn">⚠ Informed extrapolation, not a prediction. Evolution has no set direction, and technology could override it.</div>' : '');
  for (const b of ticks.children) b.classList.toggle('on', nearestAnchor(st.u).id === b.dataset.id);
}

// ---------------------------------------------------------------- quiz
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function startQuiz() { st.quiz = { round: 0, score: 0, order: shuffle(POOL.slice()).slice(0, 8) }; nextQ(); }
function nextQ() {
  const q = st.quiz;
  if (q.round >= q.order.length) {
    if (q.score > best) { best = q.score; localStorage.setItem('ff-best', best); }
    $('qText').innerHTML = '<b>You scored ' + q.score + ' / ' + q.order.length + '</b>' + (q.score === q.order.length ? ' 🏆 Perfect!' : q.score >= 6 ? ' 🎉 Great eye!' : '');
    $('qOpts').innerHTML = ''; const b = document.createElement('button'); b.textContent = 'Play again'; b.onclick = startQuiz; $('qOpts').appendChild(b);
    $('qFeed').textContent = ''; updQ(); return;
  }
  const item = q.order[q.round]; q.cur = item; q.answered = false;
  Object.assign(st.tgtA, item.p());
  const opts = shuffle([item, ...shuffle(POOL.filter(p => p !== item)).slice(0, 3)]);
  $('qText').textContent = 'Which era is this face from?';
  $('qOpts').innerHTML = ''; $('qFeed').textContent = '';
  for (const o of opts) {
    const b = document.createElement('button'); b.innerHTML = o.label + '<br><small style="color:#9aa8b0">' + o.sub + '</small>';
    b.onclick = () => {
      if (q.answered) return; q.answered = true;
      const ok = o === item; if (ok) q.score++;
      b.classList.add(ok ? 'right' : 'wrong');
      [...$('qOpts').children].forEach((x, i) => { if (opts[i] === item) x.classList.add('right'); });
      $('qFeed').innerHTML = (ok ? '✅ Correct! ' : '❌ It was ' + item.label + ' (' + item.sub + '). ') + item.card.what[0] + '.' + (item.id[0] === 'n' || item.id[0] === 's' ? ' (speculative)' : '');
      updQ(); setTimeout(() => { q.round++; nextQ(); }, 2600);
    };
    $('qOpts').appendChild(b);
  }
  updQ();
  setCam(['front', 'three', 'side'][Math.floor(Math.random() * 3)], (Math.random() - 0.5) * 0.5);
}
function updQ() { const q = st.quiz; $('qProg').textContent = 'Round ' + Math.min(q.round + 1, q.order.length) + ' / ' + q.order.length; $('qScore').textContent = 'Score ' + q.score; $('qBest').textContent = best ? 'Best ' + best : ''; }

// ---------------------------------------------------------------- match challenge
function newMatch() {
  const opts = POOL.filter(p => p.id !== 'today');
  const p = opts[Math.floor(Math.random() * opts.length)];
  st.matchTarget = p; Object.assign(st.match, zero()); refreshSliders($('mSliders'));
  $('mText').textContent = 'Left: a mystery face. Right: yours. Use the sliders to match it, then lock in.';
  updateMatchScore();
}
function similarity() { const t = st.matchTarget.p(); let s = 0; for (const k of KEYS) s += (t[k] - st.match[k]) ** 2; const rms = Math.sqrt(s / KEYS.length); return Math.round(clamp(100 * (1 - rms / 0.7), 0, 100)); }
function updateMatchScore() { if (st.matchTarget) $('mScore').textContent = 'Similarity ' + similarity() + '%'; }
$('mNew').onclick = newMatch;
$('mReveal').onclick = () => { const p = st.matchTarget; $('mText').innerHTML = 'The target is <b>' + p.label + '</b> (' + p.sub + '). ' + p.card.what[0] + '.'; };
$('mLock').onclick = () => { const s = similarity(); const p = st.matchTarget; $('mText').innerHTML = (s >= 90 ? '🥇 Superb sculpting! ' : s >= 75 ? '🥈 Very close! ' : s >= 55 ? '🥉 Getting there. ' : 'Keep sculpting. ') + '<b>' + s + '%</b> match. It was <b>' + p.label + '</b> (' + p.sub + ').'; };

// ---------------------------------------------------------------- time-lapse
function startPlay() {
  if (st.mode !== 'timeline') setMode('timeline');
  st.playing = true; st.playT = 0; st.u = st.uT = 0; st.lastAnchor = null;
  controls.autoRotate = true; $('playBtn').classList.add('on'); $('playBtn').textContent = '■ Stop'; $('playBtn2').textContent = '■ Stop';
  if (isPhone()) { st.card = false; renderCard(true); layout(); }
}
function stopPlay() {
  if (!st.playing) return; st.playing = false; controls.autoRotate = st.spin;
  $('playBtn').classList.remove('on'); $('playBtn').textContent = '▶ Time-lapse'; $('playBtn2').textContent = '▶ Play'; $('caption').classList.remove('show');
}
let capTimer;
function caption(a) {
  const name = PAST[a.id] ? ERA_NAMES[a.id] : SCENARIOS[st.scen].name + (a.id === 'f500' ? ' · speculative' : '');
  $('caption').innerHTML = '<b>' + fmtYear(a.y) + '</b><span>' + name + '</span>';
  $('caption').classList.add('show'); clearTimeout(capTimer); capTimer = setTimeout(() => $('caption').classList.remove('show'), 2200);
}

// ---------------------------------------------------------------- layout & framing
let viewOff = { x: 0, y: 0 }, viewOffT = { x: 0, y: 0 };
function area() {
  const w = innerWidth, h = innerHeight;
  const p = $('panel').getBoundingClientRect();
  if (isPhone()) { const top = $('side').getBoundingClientRect().bottom + 6; const bottom = p.top - 8; return { l: 0, r: w, t: top, b: bottom, w, h }; }
  return { l: 190, r: p.left - 10, t: 100, b: h - 10, w, h };
}
function twoHeads() { return st.mode === 'compare' || st.mode === 'match'; }
const SEP = () => isPhone() ? 2.9 : 4.5;
function spec() { return twoHeads() ? { H: 6.4, W: 2 * SEP() + 4.4, ty: 1.35 } : { H: 9.2, W: 7.6, ty: 0.75 }; }
function frameDist() {
  const A = area(), aw = Math.max(120, A.r - A.l), ah = Math.max(120, A.b - A.t);
  const { H, W } = spec(), tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  return Math.max(H * A.h / ah, W * A.h / aw) / (2 * tan) * 1.04;
}
function layout() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  const A = area(); const cx = (A.l + A.r) / 2, cy = (A.t + A.b) / 2;
  viewOffT.x = innerWidth / 2 - cx; viewOffT.y = innerHeight / 2 - cy;
  layoutTicks();
  const capY = A.t + (A.b - A.t) * 0.06; if (isPhone()) $('caption').style.top = capY + 'px';
}
function applyViewOffset() {
  camera.setViewOffset(innerWidth, innerHeight, viewOff.x, viewOff.y, innerWidth, innerHeight);
  camera.updateProjectionMatrix();
}
addEventListener('resize', () => { layout(); setCam(st.cam); });
new ResizeObserver(() => layout()).observe($('panel'));

// ---------------------------------------------------------------- heat map
const tmpW = new Float32Array(KEYS.length);
let heatSig = '';
function updateHeat(cur) {
  const sig = KEYS.map(k => cur[k].toFixed(3)).join(','); if (sig === heatSig) return; heatSig = sig;
  const h = geo.attributes.aHeat.array; KEYS.forEach((k, j) => tmpW[j] = cur[k]);
  const Ds = KEYS.map(k => D[k]);
  for (let i = 0; i < N; i++) {
    let x = 0, y = 0, z = 0;
    for (let j = 0; j < Ds.length; j++) { const w = tmpW[j]; if (!w) continue; const d = Ds[j]; x += d[i * 3] * w; y += d[i * 3 + 1] * w; z += d[i * 3 + 2] * w; }
    h[i] = Math.min(1, Math.sqrt(x * x + y * y + z * z) / 0.55);
  }
  geo.attributes.aHeat.needsUpdate = true;
}

// ---------------------------------------------------------------- loop
const clock = new THREE.Clock();
const PLAY_SECONDS = 42;
const v3 = new THREE.Vector3();
function setInfl(mesh, cur) { const m = mesh.morphTargetInfluences; KEYS.forEach((k, i) => m[i] = cur[k]); }
function labelAt(el, mesh, text) {
  v3.set(mesh.position.x, 4.5, 0.2).project(camera);
  el.style.display = 'block'; el.textContent = text;
  el.style.left = ((v3.x + 1) / 2 * innerWidth) + 'px'; el.style.top = ((1 - v3.y) / 2 * innerHeight - 30) + 'px';
}
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  // time-lapse
  if (st.playing) {
    st.playT += dt; const t = clamp(st.playT / PLAY_SECONDS, 0, 1);
    st.u = st.uT = t * 1000;
    const a = ANCHORS.find(a => Math.abs(a.u - st.u) < 6);
    if (a && a !== st.lastAnchor) { st.lastAnchor = a; caption(a); }
    if (t >= 1) stopPlay();
  } else if (Math.abs(st.uT - st.u) > 0.05) st.u += (st.uT - st.u) * Math.min(1, dt * 5);
  else st.u = st.uT;
  if (+timeEl.value !== Math.round(st.u)) timeEl.value = Math.round(st.u);

  // targets per mode
  const two = twoHeads();
  if (st.mode === 'timeline' || st.mode === 'compare') Object.assign(st.tgtA, paramsAt(st.u, st.scen));
  else if (st.mode === 'sandbox') Object.assign(st.tgtA, st.sandbox);
  else if (st.mode === 'match') Object.assign(st.tgtA, st.match);
  if (st.mode === 'compare') Object.assign(st.tgtB, poolById(st.cmpA).p());
  if (st.mode === 'match' && st.matchTarget) Object.assign(st.tgtB, st.matchTarget.p());
  const kf2 = Math.min(1, dt * 9);
  for (const k of KEYS) { st.curA[k] += (st.tgtA[k] - st.curA[k]) * kf2; st.curB[k] += (st.tgtB[k] - st.curB[k]) * kf2; }
  setInfl(meshA, st.curA); setInfl(meshB, st.curB); placeEyes(meshA, st.curA); placeEyes(meshB, st.curB);

  // positions
  const xA = two ? SEP() : 0, xB = -SEP();
  meshA.position.x += (xA - meshA.position.x) * Math.min(1, dt * 6);
  meshB.visible = two; meshB.position.x = xB;
  plinth.position.x = ring.position.x = meshA.position.x;
  plinth.visible = ring.visible = !two;
  ghost.visible = st.view === 'ghost' && !two; ghost.position.copy(meshA.position);
  const heatOn = st.view === 'heat' && st.mode !== 'quiz' && !two;
  U.heatA.value += ((heatOn ? 1 : 0) - U.heatA.value) * Math.min(1, dt * 6);
  if (heatOn || U.heatA.value > 0.01) updateHeat(st.curA);

  // labels
  if (st.mode === 'compare') { labelAt($('labB'), meshB, poolById(st.cmpA).label); labelAt($('labA'), meshA, fmtYear(yearAt(st.u))); }
  else if (st.mode === 'match') { labelAt($('labB'), meshB, 'Target'); labelAt($('labA'), meshA, 'Yours'); }
  else { $('labA').style.display = $('labB').style.display = 'none'; }

  // era readout
  if (st.mode === 'timeline' || st.mode === 'compare') {
    const y = yearAt(st.u); $('eraYear').textContent = fmtYear(y);
    const a = nearestAnchor(st.u);
    $('eraName').textContent = y > 50 ? SCENARIOS[st.scen].name + ' · around AD ' + (Math.round((2026 + y) / 100) * 100).toLocaleString('en-GB') + ' · speculative' : (Math.abs(a.u - st.u) < 40 ? ERA_NAMES[a.id] : 'Homo lineage');
    renderCard(false);
  } else if (st.mode === 'sandbox') { $('eraYear').textContent = 'Sandbox'; $('eraName').textContent = 'Your own design · drag the sliders'; }
  else if (st.mode === 'quiz') { $('eraYear').textContent = 'Guess the era'; $('eraName').textContent = '10 faces from the past and possible futures'; }
  else if (st.mode === 'match') { $('eraYear').textContent = 'Match it'; $('eraName').textContent = 'Sculpt your face to match the target'; }

  // camera
  if (camAnim) { camAnim.t = Math.min(1, camAnim.t + dt / 0.9); const e = 1 - Math.pow(1 - camAnim.t, 3); camera.position.lerpVectors(camAnim.from, camAnim.to, e); controls.target.lerpVectors(camAnim.fromT, camAnim.toT, e); if (camAnim.t >= 1) camAnim = null; }
  viewOff.x += (viewOffT.x - viewOff.x) * Math.min(1, dt * 8); viewOff.y += (viewOffT.y - viewOff.y) * Math.min(1, dt * 8);
  applyViewOffset();
  controls.update();
  key.position.set(-6, 9, 10);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- boot
(async () => {
  try {
    await buildHead();
    layout(); setCam('three'); camera.position.copy(camAnim.to); controls.target.copy(camAnim.toT); camAnim = null;
    renderCard(true);
    setMode('timeline');
    if (camAnim) { camera.position.copy(camAnim.to); controls.target.copy(camAnim.toT); } camAnim = null;
    requestAnimationFrame(frame);
    setTimeout(() => { $('loading').style.opacity = 0; setTimeout(() => $('loading').remove(), 700); window.__ready = true; }, 300);
  } catch (e) { console.error(e); $('loadTxt').textContent = 'Sorry, the 3D head failed to load: ' + e.message; }
})();

window.FE = { st, infl: () => meshA.morphTargetInfluences.map(v => +v.toFixed(2)).join(','), setMode, setScen, setView, setCam, startPlay, stopPlay, setU: u => { st.u = st.uT = u; }, setCmp: id => { st.cmpA = id; }, newMatch,
  snap: () => { for (const k of KEYS) { st.curA[k] = st.tgtA[k]; st.curB[k] = st.tgtB[k]; } if (camAnim) { camera.position.copy(camAnim.to); controls.target.copy(camAnim.toT); camAnim = null; } viewOff.x = viewOffT.x; viewOff.y = viewOffT.y; } };
