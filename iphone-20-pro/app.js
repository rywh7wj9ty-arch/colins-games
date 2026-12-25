import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const $ = id => document.getElementById(id);
const canvas = $('c');
const isMobile = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const maxAniso = renderer.capabilities.getMaxAnisotropy();

// ---------------- quality tiers ----------------
// 2 = high (desktop), 1 = medium (phones), 0 = low. 'auto' steps down if the frame rate drops.
const TIERS = [
  { dpr: 1.25, samples: 2, bloom: false, shadow: 1024 },
  { dpr: 2.0, samples: 4, bloom: true, shadow: 1024 },
  { dpr: 2.0, samples: 4, bloom: true, shadow: 2048 },
];
let qualityMode = 'auto', tier = isMobile ? 1 : 2;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, innerWidth / innerHeight, 5, 5000);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.minDistance = 45; controls.maxDistance = 1800;
controls.autoRotateSpeed = 2.2; controls.zoomSpeed = 0.9;

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 }));
const renderPass = new RenderPass(scene, camera); composer.addPass(renderPass);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.14, 0.3, 3.0); composer.addPass(bloom);
composer.addPass(new OutputPass());
function applyTier() {
  const t = TIERS[tier];
  const dpr = Math.min(devicePixelRatio || 1, t.dpr);
  renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false);
  composer.setPixelRatio(dpr); composer.setSize(innerWidth, innerHeight);
  for (const rt of [composer.renderTarget1, composer.renderTarget2]) if (rt.samples !== t.samples) { rt.samples = t.samples; rt.dispose(); }
  bloom.enabled = t.bloom;
  if (key.shadow.mapSize.x !== t.shadow) { key.shadow.mapSize.set(t.shadow, t.shadow); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } }
}
const renderFrame = () => composer.render();

// ---------------- environment: HDRI + softboxes ----------------
const pmrem = new THREE.PMREMGenerator(renderer);
let hdrTex = null;
function studioEnv(dark) {
  const s = new THREE.Scene();
  if (hdrTex) { s.background = hdrTex; s.backgroundIntensity = dark ? 0.25 : 0.9; }
  else { const room = new RoomEnvironment(); s.add(room); if (dark) room.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color && o.material.color.multiplyScalar(0.32); } }); }
  const box = (w, h, x, y, z, inten, col = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
    m.material.color.multiplyScalar(inten); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  const k = hdrTex ? 0.75 : 1;
  box(5, 34, -16, 4, 6, (dark ? 10 : 7) * k);
  box(4, 34, 16, 4, 4, (dark ? 7 : 5.5) * k, 0xf4fff8);
  box(4, 34, 2, 4, -17, (dark ? 6 : 4) * k);
  box(34, 5, 0, 19, 0, (dark ? 4 : 3.5) * k);
  if (!dark && !hdrTex) box(50, 50, 0, -22, 0, 1.0, 0xe8eaec);
  return pmrem.fromScene(s, 0.02).texture;
}
let envLight = studioEnv(false), envDark = studioEnv(true);
let dark = false;
scene.environment = envLight; scene.environmentIntensity = 0.6;
new RGBELoader().load('vendor/hdr/studio.hdr', t => {
  t.mapping = THREE.EquirectangularReflectionMapping; hdrTex = t;
  envLight = studioEnv(false); envDark = studioEnv(true); scene.environment = dark ? envDark : envLight;
}, undefined, () => {});

// background colour chosen so that after ACES tone mapping it matches the page's CSS colour
function invAces(srgb8) {
  const target = Math.pow((srgb8 / 255 + 0.055) / 1.055, 2.4);
  const fwd = x => { let v = x * renderer.toneMappingExposure / 0.6; const a = v * (v + 0.0245786) - 0.000090537, b = v * (0.983729 * v + 0.432951) + 0.238081; return Math.min(1, Math.max(0, a / b)); };
  let lo = 0, hi = 64; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (fwd(m) < target) lo = m; else hi = m; } return (lo + hi) / 2;
}
const bgFor = hex => new THREE.Color(invAces((hex >> 16) & 255), invAces((hex >> 8) & 255), invAces(hex & 255));
const bgLight = bgFor(0xeef0f2), bgDark = bgFor(0x0b0d0c);
scene.background = bgLight.clone();

// ---------------- dimensions (mm) ----------------
const W = 66, H = 160, T = 8.2, R = 10.6, BEV = 2.6;
const ZC = T / 2 - BEV, GL = 0.09;
const FRONT_D0 = 0.55, BACK_D0 = 0.7;
const PI_ = 2.4;
const PW = W - 2 * PI_, PH = 46, PR = R - PI_, PD = 1.9, PF = 1.8, PRT = 1.3;
const PCX = 0, PCY = H / 2 - PI_ - PH / 2;
const pl = (u, v) => [-PW / 2 + u, H / 2 - PI_ - v];
const LENS_R = 8.4;
const LENSES = [pl(12.1, 12.1), pl(29.6, 23.4), pl(11.8, 34.0)];
const LENS_INFO = [
  { name: 'Main', zoom: 1, mp: '48 MP' }, { name: 'Ultra Wide', zoom: 0.5, mp: '48 MP' }, { name: 'Telephoto', zoom: 5, mp: '48 MP' },
];
const FLASH = pl(52.6, 12.9), MIC = pl(52.6, 24.2), LIDAR = pl(52.6, 35.2);
const floorY = -H / 2 - 0.05;

// ---------------- lights & floor ----------------
const key = new THREE.DirectionalLight(0xffffff, 1.6);
key.position.set(-70, 160, 120); key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
Object.assign(key.shadow.camera, { left: -190, right: 190, top: 190, bottom: -190, near: 20, far: 650 });
key.shadow.bias = -0.0005; key.shadow.normalBias = 0.5; key.shadow.radius = 9;
scene.add(key);
const rim = new THREE.DirectionalLight(0xeafff2, 0.7); rim.position.set(120, 60, -140); scene.add(rim);
const hemi = new THREE.HemisphereLight(0xffffff, 0x9aa09c, 0.3); scene.add(hemi);

const floorGroup = new THREE.Group(); scene.add(floorGroup);
const fade = new THREE.Mesh(new THREE.CircleGeometry(1600, 64), new THREE.MeshBasicMaterial({ color: bgLight, transparent: true, opacity: 0.86 }));
fade.rotation.x = -Math.PI / 2; fade.position.y = floorY - 0.02; fade.renderOrder = 1; floorGroup.add(fade);
const shadowFloor = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.ShadowMaterial({ opacity: 0.2 }));
shadowFloor.rotation.x = -Math.PI / 2; shadowFloor.position.y = floorY; shadowFloor.receiveShadow = true; shadowFloor.renderOrder = 2; floorGroup.add(shadowFloor);
// contact shadow: soft dark ellipse right under the phone's edge
const contactTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 32, 2, 128, 32, 128); gr.addColorStop(0, 'rgba(0,0,0,.75)'); gr.addColorStop(0.35, 'rgba(0,0,0,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.setTransform(1, 0, 0, 0.25, 0, 24); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
function makeContact() { const m = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.5, 26), new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, opacity: 0.85 })); m.rotation.x = -Math.PI / 2; m.position.y = floorY + 0.06; m.renderOrder = 3; floorGroup.add(m); return m; }
const contactA = makeContact(), contactB = makeContact(); contactB.visible = false;
const reflGroup = new THREE.Group(); reflGroup.scale.y = -1; reflGroup.position.y = 2 * floorY; scene.add(reflGroup);

// ---------------- geometry helpers ----------------
function rrShape(w, h, r, path = new THREE.Shape()) {
  const x = -w / 2, y = -h / 2; r = Math.min(r, w / 2, h / 2);
  path.moveTo(x + r, y); path.lineTo(x + w - r, y); path.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  path.lineTo(x + w, y + h - r); path.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  path.lineTo(x + r, y + h); path.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(x, y + r); path.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return path;
}
function plate(w, h, r, thick, bevel, seg = 12, cseg = 32) {
  const g = new THREE.ExtrudeGeometry(rrShape(w - 2 * bevel, h - 2 * bevel, Math.max(0.2, r - bevel)), {
    depth: Math.max(0.01, thick - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: seg, curveSegments: cseg });
  g.translate(0, 0, -(thick - 2 * bevel) / 2); g.computeVertexNormals(); return g;
}
const NC = 14, NX = 10, NY = 22;
function rrRing(cx, cy, w, h, r) {
  const hw = w / 2, hh = h / 2; r = Math.max(0.001, Math.min(r, hw - 0.001, hh - 0.001));
  const pts = [];
  const seg = (x0, y0, x1, y1, n) => { for (let i = 0; i < n; i++) { const t = i / n; pts.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]); } };
  const arc = (ax, ay, a0, n) => { for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI / 2; pts.push([ax + r * Math.cos(a), ay + r * Math.sin(a)]); } };
  seg(hw, -hh + r, hw, hh - r, NY); arc(hw - r, hh - r, 0, NC);
  seg(hw - r, hh, -hw + r, hh, NX); arc(-hw + r, hh - r, Math.PI / 2, NC);
  seg(-hw, hh - r, -hw, -hh + r, NY); arc(-hw + r, -hh + r, Math.PI, NC);
  seg(-hw + r, -hh, hw - r, -hh, NX); arc(hw - r, -hh + r, Math.PI * 1.5, NC);
  return pts.map(([x, y]) => [x + cx, y + cy]);
}
function ringSurface(cx, cy, w, h, r, rings, zTop, uvW = W, uvH = H, zFn = null) {
  const pos = [], uv = [], idx = [];
  let N = 0;
  rings.forEach(rg => {
    const pts = rrRing(cx, cy, w - 2 * rg.d, h - 2 * rg.d, r - rg.d); N = pts.length;
    for (const [x, y] of pts) { const z = zFn ? zFn(x, y, rg) : rg.z; pos.push(x, y, z); uv.push(x / uvW + 0.5, y / uvH + 0.5); }
  });
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < N; i++) {
    const j = (i + 1) % N, a = k * N + i, b = k * N + j, c = (k + 1) * N + j, d = (k + 1) * N + i;
    idx.push(a, b, c, a, c, d);
  }
  const base = (rings.length - 1) * N, ci = pos.length / 3;
  pos.push(cx, cy, zFn ? zFn(cx, cy, { d: 1e3, top: true }) : zTop); uv.push(cx / uvW + 0.5, cy / uvH + 0.5);
  for (let i = 0; i < N; i++) idx.push(base + i, base + (i + 1) % N, ci);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
const edgeZ = d => d >= BEV ? T / 2 : ZC + Math.sqrt(Math.max(0, BEV * BEV - (BEV - d) * (BEV - d)));
function sdRR(x, y, w, h, r) { const qx = Math.abs(x) - (w / 2 - r), qy = Math.abs(y) - (h / 2 - r); return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; }
const glassZAt = (x, y) => edgeZ(Math.max(BACK_D0, -sdRR(x, y, W, H, R))) + GL;
function glassRings(d0) {
  const ds = [d0 - 0.02, d0, d0 + 0.08, d0 + 0.2, d0 + 0.38, d0 + 0.6, d0 + 0.85, 1.25, 1.55, 1.85, 2.15, 2.4, BEV, BEV + 0.6];
  return ds.map((d, i) => ({ d, z: i === 0 ? edgeZ(d0) - 0.1 : edgeZ(d) + GL }));
}
const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * t * (t * (t * 6 - 15) + 10); };
const lathe = (pts, seg = 64) => { const g = new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), seg); g.rotateX(Math.PI / 2); return g; };

// ---------------- procedural textures ----------------
function canvasTex(w, h, draw, srgb = false, repeat = null) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); } return t;
}
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// brushed metal: fine streaks along u
const brushedRough = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = 'rgb(70,70,70)'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { const y = rnd() * h, v = 40 + rnd() * 70; g.strokeStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + (0.25 + rnd() * 0.5) + ')'; g.lineWidth = 0.5 + rnd(); g.beginPath(); const x = rnd() * w; g.moveTo(x - 200, y); g.lineTo(x + 200 + rnd() * 300, y); g.stroke(); }
}, false, [1 / 30, 1 / 8]);
// frosted glass: fine grain for roughness + matching normal map
const frostRough = canvasTex(512, 512, (g, w, h) => {
  const im = g.createImageData(w, h); for (let i = 0; i < im.data.length; i += 4) { const v = 150 + rnd() * 70; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } g.putImageData(im, 0, 0);
}, false, [6, 14]);
const frostNormal = canvasTex(512, 512, (g, w, h) => {
  const im = g.createImageData(w, h); for (let i = 0; i < im.data.length; i += 4) { im.data[i] = 128 + (rnd() - 0.5) * 26; im.data[i + 1] = 128 + (rnd() - 0.5) * 26; im.data[i + 2] = 255; im.data[i + 3] = 255; } g.putImageData(im, 0, 0);
}, false, [6, 14]);

// ---------------- materials ----------------
const FINISHES = [
  { id: 'green', name: 'Alpine Green', frame: 0x355544, back: 0x1d3026, plat: 0x0a1a12, logo: 0x0f2419, ring: 0x587a66, sw: 'linear-gradient(135deg,#4f7561,#1b2e24)', wall: ['#0c2419', '#164634', '#216148', '#2e7a5a', '#4b9878', '#8cc7a9'] },
  { id: 'black', name: 'Space Black', frame: 0x3c3d41, back: 0x232427, plat: 0x0d0d0f, logo: 0x141518, ring: 0x55565b, sw: 'linear-gradient(135deg,#5c5d62,#18181b)', wall: ['#0c0c10', '#25262d', '#3b3d47', '#5a5d6b', '#878b9c', '#c3c6d3'] },
  { id: 'silver', name: 'Silver', frame: 0xdcdde0, back: 0xdedfe1, plat: 0xc8c9cc, logo: 0xf0f0f2, ring: 0xe8e9ec, sw: 'linear-gradient(135deg,#ffffff,#b8bbc0)', wall: ['#2a3140', '#4c5a72', '#6f81a0', '#98a9c4', '#c4d0e2', '#eef2f8'] },
  { id: 'blue', name: 'Deep Blue', frame: 0x3a4c72, back: 0x29385a, plat: 0x141c30, logo: 0x4a5d88, ring: 0x5a6e98, sw: 'linear-gradient(135deg,#5f77a6,#1d2944)', wall: ['#0b1430', '#1c2f62', '#2d4a8c', '#4a6fb3', '#7d9ed6', '#bfd2f2'] },
  { id: 'desert', name: 'Desert Titanium', frame: 0xc9b099, back: 0xc4ad97, plat: 0xa8927d, logo: 0xe0cbb6, ring: 0xd8c3ae, sw: 'linear-gradient(135deg,#e6d3c0,#9c8470)', wall: ['#2b1d14', '#5a3d2a', '#8a6045', '#b48766', '#d7b293', '#f2dcc8'] },
];
let finish = FINISHES[0];
const mFrame = new THREE.MeshPhysicalMaterial({ color: finish.frame, metalness: 1, roughness: 0.3, roughnessMap: brushedRough, anisotropy: 0.75, anisotropyRotation: 0, clearcoat: 0.5, clearcoatRoughness: 0.08, envMapIntensity: 1.35 });
const mButton = mFrame.clone(); mButton.roughnessMap = null; mButton.roughness = 0.22;
const mBack = new THREE.MeshPhysicalMaterial({ color: finish.back, metalness: 0, roughness: 0.75, roughnessMap: frostRough, normalMap: frostNormal, normalScale: new THREE.Vector2(0.35, 0.35), clearcoat: 0.4, clearcoatRoughness: 0.38, envMapIntensity: 0.75, sheen: 0.12, sheenRoughness: 0.7, sheenColor: 0x7fa08d });
const mPlat = new THREE.MeshPhysicalMaterial({ color: finish.plat, metalness: 0.05, roughness: 0.22, clearcoat: 0.35, clearcoatRoughness: 0.04, envMapIntensity: 0.3, ior: 1.5, specularIntensity: 0.35 });
const mLogo = new THREE.MeshPhysicalMaterial({ color: finish.logo, metalness: 1, roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 0.9 });
const mRing = new THREE.MeshPhysicalMaterial({ color: finish.ring, metalness: 1, roughness: 0.09, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6 });
const mSapphire = new THREE.MeshPhysicalMaterial({ color: 0x0c1014, metalness: 0, roughness: 0.0, transparent: true, opacity: 0.3, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 2.0, depthWrite: false, iridescence: 0.55, iridescenceIOR: 1.35, iridescenceThicknessRange: [180, 420], ior: 1.77 });
const mBarrel = new THREE.MeshPhysicalMaterial({ color: 0x090a0b, metalness: 0.3, roughness: 0.45 });
const mBarrelRing = new THREE.MeshPhysicalMaterial({ color: 0x2a2d30, metalness: 0.9, roughness: 0.22 });
const mGasket = new THREE.MeshStandardMaterial({ color: 0x030303, roughness: 0.85 });
const mElementBack = new THREE.MeshPhysicalMaterial({ color: 0x0d1a12, metalness: 0.4, roughness: 0.05, clearcoat: 1, iridescence: 1, iridescenceIOR: 2.0, iridescenceThicknessRange: [100, 220], envMapIntensity: 1.2 });
const mElement = new THREE.MeshPhysicalMaterial({ color: 0x0e1a4a, metalness: 0.5, roughness: 0.04, clearcoat: 1, iridescence: 0.6, iridescenceIOR: 1.85, iridescenceThicknessRange: [140, 280], envMapIntensity: 1.5 });
const mPupil = new THREE.MeshPhysicalMaterial({ color: 0x010103, metalness: 0.2, roughness: 0.0, clearcoat: 1 });
const mBlackGloss = new THREE.MeshPhysicalMaterial({ color: 0x050607, metalness: 0.1, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 });
const mHole = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.9 });
const mAntenna = new THREE.MeshPhysicalMaterial({ color: 0x2a3530, metalness: 0, roughness: 0.55, clearcoat: 0.4 });
const flashTex = canvasTex(256, 256, (g) => {
  const gr = g.createRadialGradient(128, 128, 6, 128, 128, 128); gr.addColorStop(0, '#fbf6e6'); gr.addColorStop(0.6, '#e5dcc2'); gr.addColorStop(1, '#a29c88');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(110,100,70,.32)'; g.lineWidth = 2; for (let r = 18; r < 128; r += 11) { g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); }
  [[100, 128, '#fff6c8'], [156, 128, '#f2f6ff']].forEach(([x, y, c]) => { g.fillStyle = 'rgba(160,140,90,.6)'; g.fillRect(x - 17, y - 17, 34, 34); g.fillStyle = c; g.fillRect(x - 13, y - 13, 26, 26); });
}, true);
const mFlash = new THREE.MeshPhysicalMaterial({ map: flashTex, roughness: 0.15, clearcoat: 1, emissive: 0xffffff, emissiveMap: flashTex, emissiveIntensity: 0.18 });
const lidarTex = canvasTex(256, 256, (g) => {
  const gr = g.createRadialGradient(128, 128, 10, 128, 128, 128); gr.addColorStop(0, '#16181c'); gr.addColorStop(1, '#050506'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.fillStyle = 'rgba(70,60,110,.55)'; for (let x = 40; x < 220; x += 14) for (let y = 40; y < 220; y += 14) { if ((x - 128) ** 2 + (y - 128) ** 2 < 7000) { g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); } }
  g.fillStyle = '#0a0b0e'; g.beginPath(); g.arc(128, 128, 26, 0, 7); g.fill(); g.strokeStyle = 'rgba(120,120,160,.35)'; g.lineWidth = 3; g.stroke();
}, true);
const mLidar = new THREE.MeshPhysicalMaterial({ map: lidarTex, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.02, metalness: 0.1 });


// ---------------- screen (live lock screen, home screen, Dynamic Island) ----------------
const SCR_W = 900, SCR_H = Math.round(SCR_W * H / W), S = SCR_W / W;
const scrCanvas = document.createElement('canvas'); scrCanvas.width = SCR_W; scrCanvas.height = SCR_H;
const screenTex = new THREE.CanvasTexture(scrCanvas); screenTex.colorSpace = THREE.SRGBColorSpace; screenTex.anisotropy = maxAniso;
const scr = { mode: 'lock', unlock: 0, unlockTarget: 0, drag: 0, island: 0, islandTarget: 0, islandUntil: 0, awake: true, wake: 1, torch: false, dirty: true, lastMin: -1, kind: 'music' };
const FONT = '-apple-system, "SF Pro Display", "Helvetica Neue", Helvetica, Arial, sans-serif';
function rrPath(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function drawWallpaper(g, w, h, pal) {
  const bg = g.createLinearGradient(0, 0, w * 0.3, h); bg.addColorStop(0, pal[0]); bg.addColorStop(0.45, pal[1]); bg.addColorStop(1, pal[2]);
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = w * 0.05; g.shadowOffsetY = w * 0.012;
  const cx = -w * 0.25, cy = h * 1.12;
  const radii = [1.12, 1.0, 0.89, 0.78, 0.68, 0.58, 0.49, 0.4];
  radii.forEach((k, i) => {
    const r = h * k; const t = i / (radii.length - 1);
    const gr = g.createRadialGradient(cx, cy, r * 0.6, cx, cy, r);
    gr.addColorStop(0, pal[1 + Math.floor(t * 2.6)]); gr.addColorStop(0.9, pal[2 + Math.floor(t * 2.2)]); gr.addColorStop(1, pal[Math.min(5, 3 + Math.floor(t * 2.0))]);
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  });
  g.restore();
  g.save(); g.globalAlpha = 0.55; const top = g.createLinearGradient(0, 0, 0, h * 0.42); top.addColorStop(0, pal[0]); top.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = top; g.fillRect(0, 0, w, h * 0.45); g.restore();
  const hl = g.createRadialGradient(w * 0.62, h * 0.6, 0, w * 0.62, h * 0.6, w * 0.9); hl.addColorStop(0, 'rgba(255,255,255,.10)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = hl; g.fillRect(0, 0, w, h);
}
const caches = {};
function cached(name, draw) {
  const k = name + finish.id; if (caches[k]) return caches[k];
  const c = document.createElement('canvas'); c.width = SCR_W; c.height = SCR_H; draw(c.getContext('2d'), SCR_W, SCR_H); return caches[k] = c;
}
const APPS = [
  ['Messages', '#34c759', '#30b350', 'msg'], ['Camera', '#8e8e93', '#5d5d62', 'cam'], ['Photos', '#ffffff', '#f2f2f7', 'photos'], ['Maps', '#7fd08a', '#4fae5f', 'map'],
  ['Weather', '#4aa8ff', '#1f6fd6', 'sun'], ['Clock', '#111', '#000', 'clock'], ['Birds', '#9be08f', '#3f8f4f', 'bird'], ['Notes', '#ffe66d', '#f7c948', 'notes'],
  ['Music', '#ff5f6d', '#fc3c44', 'music'], ['Wallet', '#1c1c1e', '#000', 'wallet'], ['Settings', '#a5a5aa', '#7c7c82', 'gear'], ['Health', '#ffffff', '#f5f5f7', 'heart'],
  ['Stocks', '#1c1c1e', '#000', 'stocks'], ['Fitness', '#1c1c1e', '#000', 'rings'], ['Home', '#ffb340', '#ff9500', 'house'], ['Books', '#ff9f0a', '#f27b00', 'book'],
];
function drawGlyph(g, kind, x, y, s) {
  g.save(); g.translate(x, y); g.lineCap = 'round'; g.lineJoin = 'round';
  const W_ = s;
  switch (kind) {
    case 'msg': g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, -W_ * 0.03, W_ * 0.3, W_ * 0.24, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(-W_ * 0.18, W_ * 0.12); g.lineTo(-W_ * 0.26, W_ * 0.27); g.lineTo(-W_ * 0.04, W_ * 0.18); g.fill(); break;
    case 'cam': g.fillStyle = '#e5e5ea'; rrPath(g, -W_ * 0.3, -W_ * 0.17, W_ * 0.6, W_ * 0.4, W_ * 0.07); g.fill(); g.fillStyle = '#3a3a3c'; g.beginPath(); g.arc(0, W_ * 0.03, W_ * 0.13, 0, 7); g.fill(); break;
    case 'photos': ['#ff9500', '#ffcc00', '#34c759', '#5ac8fa', '#007aff', '#af52de', '#ff2d55', '#ff3b30'].forEach((c, i) => { g.save(); g.rotate(i * Math.PI / 4); g.fillStyle = c; g.globalAlpha = 0.85; g.beginPath(); g.ellipse(0, -W_ * 0.15, W_ * 0.08, W_ * 0.16, 0, 0, 7); g.fill(); g.restore(); }); break;
    case 'map': g.strokeStyle = '#fff'; g.lineWidth = W_ * 0.07; g.beginPath(); g.moveTo(-W_ * 0.4, W_ * 0.2); g.lineTo(W_ * 0.4, -W_ * 0.25); g.stroke(); g.fillStyle = '#ff3b30'; g.beginPath(); g.arc(W_ * 0.08, -W_ * 0.05, W_ * 0.1, 0, 7); g.fill(); break;
    case 'sun': g.fillStyle = '#ffd60a'; g.beginPath(); g.arc(-W_ * 0.08, -W_ * 0.08, W_ * 0.15, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(W_ * 0.05, W_ * 0.1, W_ * 0.25, W_ * 0.12, 0, 0, 7); g.fill(); break;
    case 'clock': { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, W_ * 0.34, 0, 7); g.fill(); const d = new Date(); g.strokeStyle = '#000'; g.lineWidth = W_ * 0.04; const hA = ((d.getHours() % 12) + d.getMinutes() / 60) / 12 * Math.PI * 2, mA = d.getMinutes() / 60 * Math.PI * 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(hA) * W_ * 0.16, -Math.cos(hA) * W_ * 0.16); g.moveTo(0, 0); g.lineTo(Math.sin(mA) * W_ * 0.26, -Math.cos(mA) * W_ * 0.26); g.stroke(); break; }
    case 'bird': g.fillStyle = '#163b22'; g.beginPath(); g.ellipse(0, W_ * 0.04, W_ * 0.22, W_ * 0.13, -0.3, 0, 7); g.fill(); g.beginPath(); g.arc(W_ * 0.17, -W_ * 0.1, W_ * 0.09, 0, 7); g.fill(); g.beginPath(); g.moveTo(W_ * 0.25, -W_ * 0.12); g.lineTo(W_ * 0.36, -W_ * 0.08); g.lineTo(W_ * 0.25, -W_ * 0.06); g.fill(); g.beginPath(); g.moveTo(-W_ * 0.18, W_ * 0.06); g.lineTo(-W_ * 0.38, W_ * 0.2); g.lineTo(-W_ * 0.16, W_ * 0.16); g.fill(); break;
    case 'notes': g.fillStyle = '#fff'; g.fillRect(-W_ * 0.5, -W_ * 0.12, W_, W_ * 0.62); g.strokeStyle = '#d1d1d6'; g.lineWidth = W_ * 0.025; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-W_ * 0.35, W_ * (0.02 + i * 0.11)); g.lineTo(W_ * 0.35, W_ * (0.02 + i * 0.11)); g.stroke(); } break;
    case 'music': g.fillStyle = '#fff'; g.font = '700 ' + W_ * 0.55 + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♫', 0, W_ * 0.03); break;
    case 'wallet': ['#ff9f0a', '#34c759', '#0a84ff'].forEach((c, i) => { g.fillStyle = c; rrPath(g, -W_ * 0.3, -W_ * 0.22 + i * W_ * 0.1, W_ * 0.6, W_ * 0.22, W_ * 0.04); g.fill(); }); g.fillStyle = '#e5e5ea'; rrPath(g, -W_ * 0.3, W_ * 0.05, W_ * 0.6, W_ * 0.2, W_ * 0.04); g.fill(); break;
    case 'gear': g.strokeStyle = '#e5e5ea'; g.lineWidth = W_ * 0.09; for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * Math.PI / 4); g.beginPath(); g.moveTo(0, -W_ * 0.2); g.lineTo(0, -W_ * 0.32); g.stroke(); g.restore(); } g.beginPath(); g.arc(0, 0, W_ * 0.18, 0, 7); g.stroke(); break;
    case 'heart': g.fillStyle = '#ff2d55'; g.beginPath(); g.moveTo(0, W_ * 0.24); g.bezierCurveTo(-W_ * 0.45, -W_ * 0.05, -W_ * 0.2, -W_ * 0.38, 0, -W_ * 0.14); g.bezierCurveTo(W_ * 0.2, -W_ * 0.38, W_ * 0.45, -W_ * 0.05, 0, W_ * 0.24); g.fill(); break;
    case 'stocks': g.strokeStyle = '#34c759'; g.lineWidth = W_ * 0.05; g.beginPath(); g.moveTo(-W_ * 0.32, W_ * 0.15); g.lineTo(-W_ * 0.12, -W_ * 0.02); g.lineTo(W_ * 0.04, W_ * 0.08); g.lineTo(W_ * 0.32, -W_ * 0.2); g.stroke(); break;
    case 'rings': [['#fa114f', 0.3], ['#a6ff00', 0.21], ['#00f0ff', 0.12]].forEach(([c, r]) => { g.strokeStyle = c; g.lineWidth = W_ * 0.07; g.beginPath(); g.arc(0, 0, W_ * r, -Math.PI / 2, Math.PI * 1.1); g.stroke(); }); break;
    case 'house': g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -W_ * 0.3); g.lineTo(W_ * 0.3, -W_ * 0.02); g.lineTo(W_ * 0.22, -W_ * 0.02); g.lineTo(W_ * 0.22, W_ * 0.26); g.lineTo(-W_ * 0.22, W_ * 0.26); g.lineTo(-W_ * 0.22, -W_ * 0.02); g.lineTo(-W_ * 0.3, -W_ * 0.02); g.fill(); break;
    case 'book': g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-W_ * 0.3, -W_ * 0.2); g.quadraticCurveTo(-W_ * 0.15, -W_ * 0.26, 0, -W_ * 0.18); g.lineTo(0, W_ * 0.24); g.quadraticCurveTo(-W_ * 0.15, W_ * 0.16, -W_ * 0.3, W_ * 0.22); g.fill(); g.beginPath(); g.moveTo(W_ * 0.3, -W_ * 0.2); g.quadraticCurveTo(W_ * 0.15, -W_ * 0.26, 0, -W_ * 0.18); g.lineTo(0, W_ * 0.24); g.quadraticCurveTo(W_ * 0.15, W_ * 0.16, W_ * 0.3, W_ * 0.22); g.fill(); break;
  }
  g.restore();
}
function homeLayer() {
  return cached('home', (g, w, h) => {
    g.drawImage(cached('wall', (g2, w2, h2) => drawWallpaper(g2, w2, h2, finish.wall)), 0, 0);
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, w, h);
    // widget
    g.save(); g.fillStyle = 'rgba(255,255,255,.2)'; rrPath(g, w * 0.07, h * 0.075, w * 0.86, h * 0.12, 5 * S); g.fill();
    g.fillStyle = '#fff'; g.font = '600 ' + 2.4 * S + 'px ' + FONT; g.textAlign = 'left'; g.fillText('Stodmarsh, Kent', w * 0.11, h * 0.105);
    g.font = '300 ' + 7 * S + 'px ' + FONT; g.fillText('8°', w * 0.11, h * 0.165); g.font = '600 ' + 2.1 * S + 'px ' + FONT; g.fillText('Partly cloudy · H 9° L 4°', w * 0.36, h * 0.15);
    g.fillText('Sunset 15:58', w * 0.36, h * 0.172); g.restore();
    const cols = 4, iw = 11.6 * S, gapX = (w - cols * iw) / (cols + 1);
    APPS.forEach(([name, c0, c1, kind], i) => {
      const cx = gapX + (i % cols) * (iw + gapX), cy = h * 0.225 + Math.floor(i / cols) * (iw + 6.3 * S);
      const gr = g.createLinearGradient(0, cy, 0, cy + iw); gr.addColorStop(0, c0); gr.addColorStop(1, c1);
      g.save(); g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 1.2 * S; g.fillStyle = gr; rrPath(g, cx, cy, iw, iw, iw * 0.23); g.fill(); g.restore();
      drawGlyph(g, kind, cx + iw / 2, cy + iw / 2, iw);
      g.fillStyle = '#fff'; g.font = '500 ' + 1.75 * S + 'px ' + FONT; g.textAlign = 'center'; g.fillText(name, cx + iw / 2, cy + iw + 2.6 * S);
    });
    // search pill + dock
    g.fillStyle = 'rgba(255,255,255,.22)'; rrPath(g, w / 2 - 9 * S, h * 0.79, 18 * S, 4 * S, 2 * S); g.fill();
    g.fillStyle = '#fff'; g.font = '600 ' + 1.9 * S + 'px ' + FONT; g.textAlign = 'center'; g.fillText('🔍 Search', w / 2, h * 0.79 + 2.75 * S);
    g.fillStyle = 'rgba(255,255,255,.2)'; rrPath(g, w * 0.045, h * 0.835, w * 0.91, 17 * S, 8 * S); g.fill();
    [['#34c759', '#28a745', 'msg'], ['#ffffff', '#f2f2f7', 'photos'], ['#ff5f6d', '#fc3c44', 'music'], ['#9be08f', '#3f8f4f', 'bird']].forEach(([c0, c1, k], i) => {
      const cx = gapX + i * (iw + gapX), cy = h * 0.835 + 2.7 * S; const gr = g.createLinearGradient(0, cy, 0, cy + iw); gr.addColorStop(0, c0); gr.addColorStop(1, c1);
      g.fillStyle = gr; rrPath(g, cx, cy, iw, iw, iw * 0.23); g.fill(); drawGlyph(g, k, cx + iw / 2, cy + iw / 2, iw);
    });
  });
}
function drawStatus(g, w, s, now) {
  const sy = 3.05 * s;
  g.fillStyle = '#fff'; g.font = '600 ' + 2.5 * s + 'px ' + FONT; g.textAlign = 'center';
  g.fillText(now.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hourCycle: 'h23' }), w * 0.18, sy + 3.0 * s);
  const by = sy + 0.9 * s;
  for (let i = 0; i < 4; i++) { const bh = (0.7 + i * 0.45) * s; g.fillRect(w * 0.70 + i * 0.95 * s, by + 1.9 * s - bh, 0.6 * s, bh); }
  g.lineWidth = 0.42 * s; g.strokeStyle = '#fff';
  for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(w * 0.785, by + 2.0 * s, (0.6 + i * 0.75) * s, -Math.PI * 0.75, -Math.PI * 0.25); g.stroke(); }
  const bx = w * 0.84; rrPath(g, bx, by, 4.2 * s, 2.0 * s, 0.6 * s); g.lineWidth = 0.22 * s; g.stroke(); rrPath(g, bx + 0.35 * s, by + 0.35 * s, 3.5 * s, 1.3 * s, 0.35 * s); g.fill();
}
function drawLockUI(g, w, h, s, now) {
  g.textAlign = 'center'; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 8;
  const date = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  g.font = '600 ' + 3.3 * s + 'px ' + FONT; g.fillText(date, w / 2, h * 0.118);
  g.font = '700 ' + 18.5 * s + 'px ' + FONT; g.fillText(now.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hourCycle: 'h23' }), w / 2, h * 0.215);
  g.shadowBlur = 0;
  const wy = h * 0.272, wr = 3.9 * s;
  [0.29, 0.5, 0.71].forEach((fx, i) => {
    const x = w * fx; g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.arc(x, wy, wr, 0, 7); g.fill(); g.lineCap = 'round';
    if (i === 0) { g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 0.55 * s; g.beginPath(); g.arc(x, wy, wr * 0.74, Math.PI * 0.75, Math.PI * 2.25); g.stroke();
      g.strokeStyle = '#fff'; g.beginPath(); g.arc(x, wy, wr * 0.74, Math.PI * 0.75, Math.PI * 1.6); g.stroke();
      g.fillStyle = '#fff'; g.font = '700 ' + 2.2 * s + 'px ' + FONT; g.fillText('8°', x, wy + 0.8 * s); g.font = '600 ' + 1.0 * s + 'px ' + FONT; g.fillText('4    9', x, wy + 2.7 * s); }
    if (i === 1) { [[0.78, 0.82], [0.56, 0.7], [0.34, 0.9]].forEach(([k, f]) => { g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 0.55 * s; g.beginPath(); g.arc(x, wy, wr * k, 0, 7); g.stroke(); g.strokeStyle = '#fff'; g.beginPath(); g.arc(x, wy, wr * k, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); g.stroke(); }); }
    if (i === 2) { g.strokeStyle = '#fff'; g.lineWidth = 0.55 * s; g.beginPath(); g.arc(x, wy, wr * 0.74, 0, 7); g.stroke(); g.fillStyle = '#fff';
      rrPath(g, x - 1.3 * s, wy - 1.4 * s, 2.4 * s, 1.2 * s, 0.3 * s); g.fill(); g.font = '700 ' + 1.15 * s + 'px ' + FONT; g.fillText('100%', x, wy + 1.7 * s); }
  });
  [[0.17, 'torch'], [0.83, 'cam']].forEach(([fx, k]) => {
    const x = w * fx, y = h * 0.893, r = 3.4 * s; const lit = k === 'torch' && scr.torch;
    g.fillStyle = lit ? 'rgba(255,255,255,.95)' : 'rgba(20,30,25,.42)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    const fg = lit ? '#1b1b1b' : '#fff', bgc = lit ? '#fff' : 'rgba(20,30,25,.9)';
    g.fillStyle = fg;
    if (k === 'torch') { rrPath(g, x - 0.55 * s, y - 1.3 * s, 1.1 * s, 2.9 * s, 0.25 * s); g.fill(); g.fillRect(x - 0.75 * s, y - 1.6 * s, 1.5 * s, 0.6 * s); g.fillStyle = bgc; g.fillRect(x - 0.12 * s, y - 0.4 * s, 0.24 * s, 0.6 * s); }
    else { rrPath(g, x - 1.5 * s, y - 0.9 * s, 3.0 * s, 2.1 * s, 0.4 * s); g.fill(); g.fillRect(x - 0.5 * s, y - 1.25 * s, 1.0 * s, 0.5 * s); g.fillStyle = bgc; g.beginPath(); g.arc(x, y + 0.15 * s, 0.6 * s, 0, 7); g.fill(); }
  });
  g.fillStyle = 'rgba(255,255,255,.7)'; g.font = '500 ' + 1.7 * s + 'px ' + FONT; g.fillText('Swipe up to open', w / 2, h * 0.948);
}
function drawIsland(g, w, s, t, now) {
  const e = smooth(t);
  const iw = (17.2 + (52 - 17.2) * e) * s, ih = (5.0 + (8.4 - 5.0) * e) * s, x = w / 2 - iw / 2, y = 3.4 * s;
  g.fillStyle = '#000'; rrPath(g, x, y, iw, ih, ih / 2); g.fill();
  g.fillStyle = '#0b0d16'; g.beginPath(); g.arc(x + iw - 2.5 * s, y + ih / 2, 1.05 * s, 0, 7); g.fill();
  if (e > 0.35) {
    g.save(); g.globalAlpha = (e - 0.35) / 0.65; rrPath(g, x, y, iw, ih, ih / 2); g.clip();
    if (scr.kind === 'torch') {
      g.fillStyle = '#ffd60a'; g.font = '700 ' + 2.3 * s + 'px ' + FONT; g.textAlign = 'left'; g.fillText('🔦 Torch on', x + 3 * s, y + ih / 2 + 0.8 * s);
    } else if (scr.kind === 'unlock') {
      g.fillStyle = '#fff'; g.font = '700 ' + 2.3 * s + 'px ' + FONT; g.textAlign = 'left'; g.fillText('Face ID ✓', x + 3 * s, y + ih / 2 + 0.8 * s);
    } else {
      const ax = x + 2.0 * s, ay = y + 1.6 * s, asz = ih - 3.2 * s; const gr = g.createLinearGradient(ax, ay, ax + asz, ay + asz); gr.addColorStop(0, '#5fd3a0'); gr.addColorStop(1, '#1f5b43');
      g.fillStyle = gr; rrPath(g, ax, ay, asz, asz, 1 * s); g.fill();
      g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = '700 ' + 1.9 * s + 'px ' + FONT; g.fillText('On the Nature of Daylight', ax + asz + 1.6 * s, ay + 2.0 * s);
      g.fillStyle = 'rgba(255,255,255,.6)'; g.font = '500 ' + 1.7 * s + 'px ' + FONT; g.fillText('Max Richter', ax + asz + 1.6 * s, ay + 4.2 * s);
      const tt = now.getTime() / 1000; g.fillStyle = '#5fd3a0';
      for (let i = 0; i < 5; i++) { const bh = (0.8 + 1.6 * Math.abs(Math.sin(tt * 5 + i * 1.3))) * s; g.fillRect(x + iw - 10.5 * s + i * 1.05 * s, y + ih / 2 - bh / 2, 0.6 * s, bh); }
    }
    g.restore();
  }
}
function drawScreen() {
  const g = scrCanvas.getContext('2d'), w = SCR_W, h = SCR_H, s = S, now = new Date();
  g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  const inset = (FRONT_D0 + 0.45) * s;
  g.save(); rrPath(g, inset, inset, w - 2 * inset, h - 2 * inset, (R - FRONT_D0 - 0.45) * s); g.clip();
  if (scr.mode !== 'off' && scr.wake > 0.01) {
    g.globalAlpha = scr.wake;
    const wall = cached('wall', (g2, w2, h2) => drawWallpaper(g2, w2, h2, finish.wall));
    if (scr.mode === 'wall') g.drawImage(wall, 0, 0);
    else {
      const u = Math.min(1, Math.max(0, scr.unlock + scr.drag));
      if (u > 0.001) { g.save(); const k = 0.94 + 0.06 * u; g.translate(w / 2, h / 2); g.scale(k, k); g.translate(-w / 2, -h / 2); g.globalAlpha = scr.wake * Math.min(1, u * 1.6); g.drawImage(homeLayer(), 0, 0); g.restore(); g.globalAlpha = scr.wake; }
      if (u < 0.999) { g.save(); g.translate(0, -u * h); g.globalAlpha = scr.wake * (1 - u * 0.6); g.drawImage(wall, 0, 0); drawLockUI(g, w, h, s, now); g.restore(); g.globalAlpha = scr.wake; }
    }
    drawStatus(g, w, s, now);
    g.fillStyle = 'rgba(255,255,255,.92)'; rrPath(g, w * 0.35, h * 0.963, w * 0.3, 0.55 * s, 0.27 * s); g.fill();
  }
  g.restore(); g.globalAlpha = 1;
  drawIsland(g, w, s, scr.island, now);
  screenTex.needsUpdate = true; scr.dirty = false;
}


// ---------------- the phone ----------------
const rig = new THREE.Group(); scene.add(rig);           // used for drop/spin/tilt
const phone = new THREE.Group(); rig.add(phone);
const P = {};
const shadowy = m => { m.castShadow = true; m.receiveShadow = true; return m; };
const add = (parent, geo, mat, name) => { const m = shadowy(new THREE.Mesh(geo, mat)); if (name) m.name = name; parent.add(m); return m; };

P.body = new THREE.Group(); phone.add(P.body);
add(P.body, plate(W, H, R, T, BEV, 14, 40), mFrame, 'frame');
// antenna bands: thin insulating strips through the frame
const antG = new THREE.BoxGeometry(0.22, 1.0, T - 2 * BEV + 1.4);
for (const sx of [-1, 1]) for (const yy of [H / 2 - 13, -H / 2 + 13, -H / 2 + 33]) { const m = add(P.body, antG, mAntenna); m.position.set(sx * (W / 2 + 0.006), yy, 0); }
for (const sy of [-1, 1]) for (const xx of [-14, 14]) { const m = add(P.body, new THREE.BoxGeometry(1.0, 0.22, T - 2 * BEV + 1.4), mAntenna); m.position.set(xx * sy, sy * (H / 2 + 0.006), 0); }
function sideButton(len, x, y, out = 0.55, h = 2.3, act = null) {
  const g = new THREE.ExtrudeGeometry(rrShape(h, len, h / 2), { depth: out, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.18, bevelSegments: 4, curveSegments: 16 });
  g.rotateY(Math.PI / 2 * Math.sign(x)); const m = add(P.body, g, mButton); m.position.set(x, y, 0); if (act) m.userData.act = act; return m;
}
sideButton(7, -W / 2 - 0.35, H / 2 - 30, 0.55, 2.3, 'action'); sideButton(12, -W / 2 - 0.35, H / 2 - 45, 0.55, 2.3, 'vol'); sideButton(12, -W / 2 - 0.35, H / 2 - 60, 0.55, 2.3, 'vol');
P.side = sideButton(19, W / 2 + 0.35 - 0.55, H / 2 - 48, 0.55, 2.3, 'side');
{ const cc = sideButton(15, W / 2 + 0.05 - 0.55, -H / 2 + 52, 0.55, 2.6, 'cameraControl'); cc.material = mBlackGloss.clone(); cc.material.color.set(0x2c3a33); cc.material.roughness = 0.06; P.cc = cc; }
{
  const port = new THREE.Mesh(new THREE.ShapeGeometry(rrShape(8.6, 2.9, 1.45), 16), mHole); port.rotation.x = Math.PI / 2; port.position.set(0, -H / 2 - 0.02, 0); P.body.add(port);
  const portRim = new THREE.Mesh(new THREE.ShapeGeometry(rrShape(6.6, 0.9, 0.45), 8), new THREE.MeshStandardMaterial({ color: 0x777, metalness: 1, roughness: 0.3 })); portRim.rotation.x = Math.PI / 2; portRim.position.set(0, -H / 2 - 0.03, 0); P.body.add(portRim);
  const holeG = new THREE.CircleGeometry(0.55, 14);
  for (const side of [-1, 1]) for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(holeG, mHole); m.rotation.x = Math.PI / 2; m.position.set(side * (9.5 + i * 1.75), -H / 2 - 0.02, 0); P.body.add(m); }
  const m2 = new THREE.Mesh(holeG, mHole); m2.rotation.x = -Math.PI / 2; m2.position.set(-9, H / 2 + 0.02, 0); P.body.add(m2);
}

// front display: curved glass with the live screen under a clear coat
P.display = new THREE.Group(); phone.add(P.display);
const mScreen = new THREE.MeshPhysicalMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: screenTex, emissiveIntensity: 0.95, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.0, envMapIntensity: 0.75, specularIntensity: 1, ior: 1.6 });
P.screen = add(P.display, ringSurface(0, 0, W, H, R, glassRings(FRONT_D0), T / 2 + GL), mScreen, 'screen'); P.screen.castShadow = false; P.screen.userData.act = 'screen';
{ const bp = add(P.display, plate(W - 1.4, H - 1.4, R - 0.7, 0.7, 0.25, 3, 24), new THREE.MeshPhysicalMaterial({ color: 0x0c0d0e, roughness: 0.5, metalness: 0.4 })); bp.position.z = T / 2 - 0.45; }

// back assembly (authored as seen from the back; +z = outward)
const back = new THREE.Group(); back.rotation.y = Math.PI; phone.add(back);
P.backGlass = new THREE.Group(); back.add(P.backGlass);
add(P.backGlass, ringSurface(0, 0, W, H, R, glassRings(BACK_D0), T / 2 + GL), mBack, 'backglass');
const plTop = T / 2 + GL + PD;
{
  const ds = []; const n = 30;
  for (let i = 0; i <= n; i++) ds.push(-PF + (PF + PRT) * Math.pow(i / n, 1.0));
  ds.push(PRT + 1.2);
  const rings = ds.map(d => ({ d, s: smooth((d + PF) / (PF + PRT)) }));
  const zFn = (x, y, rg) => rg.top ? plTop : (glassZAt(x, y) + 0.015) * (1 - rg.s) + plTop * rg.s;
  P.plateau = add(P.backGlass, ringSurface(PCX, PCY, PW, PH, PR, rings, plTop, W, H, zFn), mPlat, 'plateau');
}
const LOGO = 'M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-164-39.5c-76.5 0-103.7 40.8-165.9 40.8s-105.6-57-155.5-127C46.7 790.7 0 663 0 541.8c0-194.4 126.4-297.5 250.8-297.5 66.1 0 121.2 43.4 162.7 43.4 39.5 0 101.1-46 176.3-46 28.5 0 130.9 2.6 198.3 99.2zm-234-181.5c31.1-36.9 53.1-88.1 53.1-139.3 0-7.1-.6-14.3-1.9-20.1-50.6 1.9-110.8 33.7-147.1 75.8-28.5 32.4-55.1 83.6-55.1 135.5 0 7.8 1.3 15.6 1.9 18.1 3.2.6 8.4 1.3 13.6 1.3 45.4 0 102.5-30.4 135.5-71.3z';
{
  const data = new SVGLoader().parse('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 814 1000"><path d="' + LOGO + '"/></svg>');
  const shapes = []; data.paths.forEach(p => SVGLoader.createShapes(p).forEach(s => shapes.push(s)));
  const g = new THREE.ExtrudeGeometry(shapes, { depth: 3, bevelEnabled: true, bevelThickness: 2, bevelSize: 2, bevelSegments: 2, curveSegments: 24 });
  const sc = 19 / 1000; g.scale(sc, -sc, 0.01); g.computeBoundingBox(); const bb = g.boundingBox;
  g.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -bb.min.z);
  const idx = g.index ? g.index.array : null;
  if (idx) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } }
  else { const p = g.attributes.position; const n = g.attributes.normal; const uv = g.attributes.uv; for (let i = 0; i < p.count; i += 3) { for (const a of [p, n, uv]) { if (!a) continue; const s = a.itemSize; for (let k = 0; k < s; k++) { const t = a.array[i * s + k]; a.array[i * s + k] = a.array[(i + 1) * s + k]; a.array[(i + 1) * s + k] = t; } } } }
  g.computeVertexNormals();
  const logo = new THREE.Mesh(g, mLogo); logo.position.set(0, -2, T / 2 + GL + 0.005); logo.receiveShadow = true; P.backGlass.add(logo); P.logo = logo;
}
P.lenses = new THREE.Group(); back.add(P.lenses);
P.sensors = new THREE.Group(); P.backGlass.add(P.sensors);
function makeLens() {
  const g = new THREE.Group(); const Ro = LENS_R;
  // polished ring with a stepped inner wall
  add(g, lathe([[Ro + 0.45, 0], [Ro + 0.05, 0.2], [Ro, 0.5], [Ro, 1.25], [Ro - 0.22, 1.5], [Ro - 0.6, 1.5], [Ro - 0.72, 1.42], [Ro - 0.78, 1.3], [Ro - 0.95, 1.28], [Ro - 1.0, 1.1], [Ro - 1.0, 0.4]], 96), mRing);
  const inner = Ro - 1.0;
  add(g, lathe([[inner + 0.01, 1.34], [inner - 0.25, 1.34], [inner - 0.25, 1.2]], 72), mGasket);           // gasket under the sapphire
  add(g, lathe([[0.01, 0.2], [inner, 0.2]], 48), mBarrel);
  // barrel with ribbed baffles
  const prof = [[inner, 0.2]]; for (let k = 0; k < 5; k++) { const r = inner * (0.97 - k * 0.07); prof.push([r, 0.32 + k * 0.1], [r - 0.18, 0.37 + k * 0.1]); }
  prof.push([inner * 0.6, 0.85], [inner * 0.56, 0.8]); add(g, lathe(prof, 72), mBarrel);
  const tr = (r, z, t = 0.06, m = mBarrelRing) => { const mm = add(g, new THREE.TorusGeometry(r, t, 8, 72), m); mm.position.z = z; };
  tr(inner * 0.9, 0.36, 0.05); tr(inner * 0.76, 0.56, 0.05); tr(inner * 0.62, 0.78, 0.06); tr(inner * 0.5, 0.86, 0.045);
  // rear element (green/violet AR coat) and front element (blue/violet)
  const cap = (r, ang, mat, z) => { const m = add(g, new THREE.SphereGeometry(r, 48, 16, 0, Math.PI * 2, 0, ang), mat); m.rotation.x = Math.PI / 2; m.position.z = z - r * Math.cos(ang); return m; };
  cap(inner * 0.62, 0.5, mElementBack, 0.62);
  cap(inner * 0.47, 0.62, mElement, 0.98);
  const pu = add(g, new THREE.CircleGeometry(inner * 0.15, 32), mPupil); pu.position.z = 0.99;
  // aperture blades hint
  const blades = new THREE.Mesh(new THREE.RingGeometry(inner * 0.18, inner * 0.3, 6, 1), new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.4, metalness: 0.6 })); blades.position.z = 0.7; g.add(blades);
  // sapphire cover (slightly domed, AR-coated)
  const cov = new THREE.Mesh(new THREE.SphereGeometry(42, 72, 8, 0, Math.PI * 2, 0, Math.asin((inner + 0.05) / 42)), mSapphire);
  cov.rotation.x = Math.PI / 2; cov.position.z = 1.32 - 42 + 0.12; cov.renderOrder = 5; g.add(cov);
  return g;
}
const lensProto = makeLens();
LENSES.forEach(([x, y], i) => { const l = i === 0 ? lensProto : lensProto.clone(); l.position.set(x, y, plTop - 0.02); l.userData.act = 'lens'; l.userData.lens = i; P.lenses.add(l); });
let flashGroup;
{ const g = new THREE.Group(); g.position.set(FLASH[0], FLASH[1], plTop); g.userData.act = 'flash';
  add(g, lathe([[3.25, 0], [3.0, 0.3], [2.75, 0.32], [2.65, 0.2]], 48), mRing); const d = add(g, new THREE.CircleGeometry(2.66, 40), mFlash); d.position.z = 0.2; P.sensors.add(g); flashGroup = g; }
{ const g = new THREE.Group(); g.position.set(LIDAR[0], LIDAR[1], plTop);
  add(g, lathe([[3.75, 0], [3.6, 0.12], [3.5, 0.3]], 48), mBlackGloss);
  const d = add(g, new THREE.CircleGeometry(3.52, 48), mLidar); d.position.z = 0.3; P.sensors.add(g); }
{ const d = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), mHole); d.position.set(MIC[0], MIC[1], plTop + 0.01); P.sensors.add(d); }

// torch: spotlight + soft beam
const torch = { on: false, k: 0 };
const spot = new THREE.SpotLight(0xfff4e0, 0, 0, 0.62, 0.65, 0); spot.position.set(0, 0, 0.5); flashGroup.add(spot);
const spotTarget = new THREE.Object3D(); spotTarget.position.set(0, -60, 200); flashGroup.add(spotTarget); spot.target = spotTarget;
const beamTex = canvasTex(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 70, 260, 48, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff0d0, alphaMap: beamTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
beam.geometry.translate(0, -130, 0); beam.geometry.rotateX(-Math.PI / 2); // narrow end at the flash, opening along +z
beam.name = 'beam'; beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), spotTarget.position.clone().normalize()); beam.visible = false; flashGroup.add(beam);
const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(128, 128, (g) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,245,220,.6)'); gr.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
glow.name = 'glow'; glow.scale.set(18, 18, 1); glow.position.z = 1.2; flashGroup.add(glow);
const _bA = new THREE.Vector3(), _bP = new THREE.Vector3(), _bQ = new THREE.Quaternion();
function beamFade() { beam.getWorldQuaternion(_bQ); _bA.set(0, 0, 1).applyQuaternion(_bQ); beam.getWorldPosition(_bP); const c = _bA.dot(_bP.sub(camera.position).negate().normalize()); return Math.max(0, Math.min(1, (0.75 - c) / 0.35)); }
function setTorch(on) {
  torch.on = on; scr.torch = on; scr.dirty = true; $('pTorch').classList.toggle('on', on);
  if (on) { scr.kind = 'torch'; scr.islandTarget = 1; scr.islandUntil = performance.now() + 2200; }
  toast(on ? 'Torch on' : 'Torch off');
}

// internals
P.internals = new THREE.Group(); P.internals.name = 'internals'; phone.add(P.internals); P.internals.visible = false;
function labelTex(lines, bg, fg, w = 512, h = 256) {
  return canvasTex(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; lines.forEach(([t, sz, y]) => { g.font = '700 ' + sz + 'px -apple-system, Helvetica, Arial'; g.fillText(t, w / 2, y); }); }, true);
}
{
  const bat = new THREE.Mesh(plate(56, 92, 5, 4.2, 0.8, 4, 12), [
    new THREE.MeshPhysicalMaterial({ color: 0x1c1d20, roughness: 0.5, metalness: 0.3, map: labelTex([['6,000 mAh', 64, 120], ['rumoured battery', 30, 170]], '#1c1d20', '#e8e8ea') }),
    new THREE.MeshStandardMaterial({ color: 0x2a2b2e, roughness: 0.6 })]);
  { const uv = bat.geometry.attributes.uv, p = bat.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 56 + 0.5, p.getY(i) / 92 + 0.5); }
  bat.position.set(0, -22, 0); bat.rotation.y = Math.PI; shadowy(bat); P.internals.add(bat);
  const pcb = add(P.internals, plate(54, 30, 4, 1.2, 0.3, 2, 8), new THREE.MeshPhysicalMaterial({ color: 0x1d3b2c, roughness: 0.45, metalness: 0.2 })); pcb.position.set(0, 48, 0);
  const chip = new THREE.Mesh(new THREE.BoxGeometry(13, 13, 1.2), [0, 1, 2, 3].map(() => new THREE.MeshStandardMaterial({ color: 0x8a8d92, metalness: 0.8, roughness: 0.3 })).concat([
    new THREE.MeshStandardMaterial({ color: 0x9c9fa5, metalness: 0.85, roughness: 0.28 }),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.7, roughness: 0.3, map: labelTex([['A21 Pro', 92, 140], ['rumoured', 34, 200]], '#a3a6ab', '#1b1c1f', 512, 512) })]));
  chip.position.set(-8, 48, -1.2); chip.rotation.y = Math.PI; shadowy(chip); P.internals.add(chip);
  for (const [x, y] of [[-17, 52], [6, 56], [14, 44], [-20, 40]]) { const b = add(P.internals, new THREE.BoxGeometry(5, 3.5, 1.2), new THREE.MeshStandardMaterial({ color: 0x2b2d31, metalness: 0.5, roughness: 0.4 })); b.position.set(x, y, -1.0); }
  LENSES.forEach(([x, y]) => { const c = add(P.internals, new THREE.CylinderGeometry(6.8, 6.8, 6, 40), new THREE.MeshPhysicalMaterial({ color: 0x3a3d42, metalness: 0.9, roughness: 0.25 })); c.rotation.x = Math.PI / 2; c.position.set(-x, y, -2); });
  const tap = add(P.internals, new THREE.BoxGeometry(22, 8, 3.5), new THREE.MeshStandardMaterial({ color: 0x55585e, metalness: 0.8, roughness: 0.3 })); tap.position.set(-12, -73, 0);
}

// ---------------- explode ----------------
let explodeT = 0, explodeTarget = 0;
function applyExplode(e) {
  P.display.position.z = 34 * e;
  P.internals.visible = e > 0.01; P.internals.position.z = -19 * e;
  P.backGlass.position.z = 38 * e; P.lenses.position.z = 52 * e;
}

// ---------------- finishes ----------------
function setFinish(id) {
  finish = FINISHES.find(f => f.id === id) || FINISHES[0];
  mFrame.color.set(finish.frame); mButton.color.set(finish.frame); mBack.color.set(finish.back); mPlat.color.set(finish.plat); mLogo.color.set(finish.logo); mRing.color.set(finish.ring);
  mBack.sheenColor.set(finish.ring);
  if (P.cc) P.cc.material.color.set(finish.plat).lerp(new THREE.Color(finish.frame), 0.35);
  scr.dirty = true;
  document.querySelectorAll('.sw').forEach(b => b.classList.toggle('on', b.dataset.id === finish.id));
}

// ---------------- reflection & duo ----------------
let duo = null;
function buildDuo() { if (duo) return duo; duo = phone.clone(true); duo.visible = false; scene.add(duo); duo.traverse(o => { if (o.isLight) o.intensity = 0; if (o.name === 'beam' || o.name === 'glow') o.visible = false; }); return duo; }
function rebuildReflection() {
  reflGroup.clear();
  if (explodeT > 0.01 || toy.mode) return;
  for (const src of [phone, duo]) { if (!src || !src.visible) continue; const c = src.clone(true); c.traverse(o => { o.castShadow = false; o.receiveShadow = false; if (o.isLight) o.visible = false; if (o.isSprite || (o.material && o.material.blending === THREE.AdditiveBlending)) o.visible = false; }); if (src === phone) { c.applyMatrix4(rig.matrix); } reflGroup.add(c); }
}

// ---------------- size comparison silhouettes ----------------
const sizeGroup = new THREE.Group(); sizeGroup.visible = false; scene.add(sizeGroup);
function textPlane(lines, w, h, col = '#1b1f1c') {
  const t = canvasTex(1024, Math.round(1024 * h / w), (g, cw, ch) => { g.textAlign = 'center'; g.fillStyle = col; lines.forEach(([s, size, y, weight]) => { g.font = (weight || 600) + ' ' + size + 'px ' + FONT; g.fillText(s, cw / 2, y); }); }, true);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); return m;
}
const SIZES = [
  { name: 'iPhone 17 Pro', w: 71.9, h: 149.6, r: 12, x: -92, col: 0x8a8f96, sub: '149.6 × 71.9 × 8.75 mm (also v1)' },
  { name: 'iPhone 17 Pro Max', w: 78.0, h: 163.4, r: 13, x: 96, col: 0x8a8f96, sub: '163.4 × 78.0 × 8.75 mm' },
];
const sizeLabels = [];
SIZES.forEach(s => {
  const g = new THREE.Group(); g.position.set(s.x, floorY + s.h / 2, 0);
  const fill = new THREE.Mesh(new THREE.ShapeGeometry(rrShape(s.w, s.h, s.r), 32), new THREE.MeshPhysicalMaterial({ color: 0x6a7078, transparent: true, opacity: 0.16, roughness: 0.3, side: THREE.DoubleSide, depthWrite: false }));
  g.add(fill);
  const pts = rrShape(s.w, s.h, s.r).getPoints(40).map(p => new THREE.Vector3(p.x, p.y, 0.1));
  g.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x2c3036 })));
  const lab = textPlane([[s.name, 64, 70, 700], [s.sub, 40, 130]], 110, 18); lab.position.set(0, s.h / 2 + 12, 0); g.add(lab); sizeLabels.push(lab);
  sizeGroup.add(g);
});
{ const lab = textPlane([['iPhone 20 Pro concept', 64, 70, 700], ['≈ 160 × 66 × 8.2 mm (estimated)', 40, 130]], 110, 18); lab.position.set(0, floorY + H + 12, 0); sizeGroup.add(lab); sizeLabels.push(lab); }

// ---------------- hotspots ----------------
const HOT = [
  { id: 'plateau', label: 'Camera plateau', title: 'Big square camera plateau', kind: 's', text: 'A large, nearly square plateau across the top of the back. It is darker and glossier than the glass and blends in with a soft fillet rather than a hard step. Tap a lens to try the camera.', at: [PCX + 10, PCY - PH / 2 + 3.6, plTop], part: 'backGlass', face: 'back' },
  { id: 'lens', label: '17nm camera tech', title: 'Triple camera, new 17nm sensor tech', kind: 'r', text: 'Three big lenses in a triangle under sapphire covers. A less certain rumour says the sensors use a new 17nm process for better low light and lower power.', at: [LENSES[1][0], LENSES[1][1], plTop + 1.6], part: 'lenses', face: 'back' },
  { id: 'lidar', label: 'Flash, mic, LiDAR', title: 'Flash, microphone and LiDAR', kind: 's', text: 'Down the right of the plateau: the two-tone flash (tap it for the torch), a tiny microphone hole and the LiDAR scanner.', at: [LIDAR[0], LIDAR[1], plTop + 0.3], part: 'backGlass', face: 'back', left: true },
  { id: 'backglass', label: 'Curved glass back', title: 'Curved glass back', kind: 's', text: 'Frosted green glass that curves into the metal frame on every edge, with a polished Apple logo.', at: [-W / 2 + 6, -40, T / 2 + GL - 0.05], part: 'backGlass', face: 'back' },
  { id: 'frame', label: 'Titanium frame', title: 'Titanium frame and ceramic parts', kind: 'r', text: 'The renders show a green metal band, shown here brushed. Less certain rumours say it is titanium, with ceramic parts in the body.', at: [W / 2 + 0.1, -10, 0], n: [1, 0, 0], part: 'body' },
  { id: 'buttons', label: 'Side buttons', title: 'Side buttons', kind: 's', text: 'Action button and volume on the left edge, the side button and Camera Control on the right. Tap the side button to sleep or wake the screen.', at: [-W / 2 - 0.9, H / 2 - 45, 0], n: [-1, 0, 0], part: 'body', left: true },
  { id: 'screen', label: 'Curved screen', title: 'Curved screen, new Ceramic Shield', kind: 'r', text: 'The display curves over all four edges, with nearly invisible bezels. A less certain rumour says it gets a new, tougher Ceramic Shield. Swipe up from the bottom to unlock.', at: [W / 2 - 1.4, -30, edgeZ(1.4) + GL], n: [0.6, 0, 0.8], part: 'display' },
  { id: 'island', label: 'Dynamic Island', title: 'Dynamic Island', kind: 's', text: 'The pill-shaped Dynamic Island stays at the top of the screen in the renders. Tap it on the model to see it expand.', at: [0, H / 2 - 6.2, T / 2 + GL], n: [0, 0, 1], part: 'display' },
  { id: 'battery', label: '6,000 mAh battery', title: '6,000 mAh battery', kind: 'r', text: 'A less certain rumour. It would be the biggest iPhone battery so far. The battery shown is a simplified stand-in.', at: [0, -22, -2.2], n: [0, 0, -1], part: 'internals', exploded: true },
  { id: 'chip', label: 'A21 Pro chip', title: 'A21 Pro chip', kind: 'r', text: 'A less certain rumour: the A21 Pro, likely on a 2nm-class process. The board shown is a simplified stand-in.', at: [8, 48, -1.9], n: [0, 0, -1], part: 'internals', exploded: true, left: true },
];
let showHot = true;
HOT.forEach(h => {
  const el = document.createElement('div'); el.className = 'hot' + (h.kind === 'r' ? ' r' : '') + (h.left ? ' left' : '');
  el.innerHTML = '<div class="dot"></div><div class="tag">' + h.label + '</div>';
  el.addEventListener('click', e => { e.stopPropagation(); openInfo(h); });
  document.body.appendChild(el); h.el = el;
  const a = new THREE.Object3D(); a.position.set(...h.at);
  const pg = P[h.part]; const b = new THREE.Object3D();
  if (h.face === 'back') b.position.set(h.at[0], h.at[1], h.at[2] + 5); else b.position.set(h.at[0] + h.n[0] * 5, h.at[1] + h.n[1] * 5, h.at[2] + h.n[2] * 5);
  pg.add(b); h.tip = b; pg.add(a); h.anchor = a;
});
function openInfo(h) {
  const i = $('info'); i.style.display = 'block';
  i.querySelector('em').textContent = h.kind === 'r' ? 'Less certain rumour' : 'From the renders';
  i.querySelector('em').className = h.kind;
  i.querySelector('b').textContent = h.title; i.querySelector('span').textContent = h.text;
}
$('info').querySelector('button').onclick = () => $('info').style.display = 'none';


// ---------------- framing / views ----------------
function band() {
  const top = $('top').getBoundingClientRect(), pan = $('panel').getBoundingClientRect();
  const W_ = innerWidth, H_ = innerHeight;
  if (document.body.classList.contains('touring')) return { l: 0, r: W_, t: top.bottom * 0.5, b: H_ - (W_ < 700 ? 170 : 150) };
  if (W_ >= 900) return { l: 0, r: pan.left - 10, t: top.bottom * 0.6, b: H_ };
  const t = top.bottom + 4, b = Math.max(t + 100, pan.top + 14);
  return { l: 0, r: W_, t, b };
}
let curBand = null;
function applyFraming() {
  const bd = curBand = band(); const W_ = innerWidth, H_ = innerHeight;
  camera.aspect = W_ / H_;
  camera.setViewOffset(W_, H_, W_ / 2 - (bd.l + bd.r) / 2, H_ / 2 - (bd.t + bd.b) / 2, W_, H_);
  camera.updateProjectionMatrix();
}
function fitDist(fh, fw) {
  const bd = curBand || band(); const th = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const bh = (bd.b - bd.t) / innerHeight, bw = (bd.r - bd.l) / innerWidth;
  return Math.max(fh / (2 * th * bh), fw / (2 * th * camera.aspect * bw));
}
const V = {
  hero: { dir: [0.62, 0.12, 0.78], tgt: [0, 0, 0], fh: 182, fw: 90 },
  front: { dir: [0, 0.02, 1], tgt: [0, 0, 0], fh: 170, fw: 74 },
  back: { dir: [0, 0.02, -1], tgt: [0, 0, 0], fh: 170, fw: 74 },
  side: { dir: [1, 0.05, 0.0], tgt: [0, 0, 0], fh: 170, fw: 30 },
  top: { dir: [0.12, 0.9, -0.42], tgt: [0, H / 2 - 18, 0], fh: 62, fw: 80 },
  bottom: { dir: [0.12, -0.9, 0.38], tgt: [0, -H / 2 + 8, 0], fh: 46, fw: 80 },
  plateau: { dir: [0.35, 0.28, -0.89], tgt: [0, PCY + 2, -T / 2], fh: 82, fw: 86 },
  render: { dir: [0.36, 0.04, -0.93], tgt: [0, 0, 0], fh: 172, fw: 80 },
  duo: { dir: [0, 0.06, 1], tgt: [0, 0, 0], fh: 176, fw: 158, duo: true },
  exploded: { dir: [0.72, 0.2, -0.66], tgt: [0, 0, -8], fh: 225, fw: 200 },
  corner: { dir: [0.5, -0.25, 0.83], tgt: [0, -H / 2 + 34, 0], fh: 80, fw: 80 },
  island: { dir: [0.1, 0.12, 1], tgt: [0, H / 2 - 16, 0], fh: 44, fw: 62 },
  glass: { dir: [-0.75, 0.25, 0.62], tgt: [0, 10, 0], fh: 150, fw: 80 },
  size: { dir: [0, 0.04, 1], tgt: [0, 4, 0], fh: 200, fw: 300 },
  spin: { dir: [0.3, 0.88, 0.36], tgt: [0, floorY, 0], fh: 190, fw: 190 },
  intro: { dir: [-0.9, 0.55, -0.6], tgt: [0, 20, 0], fh: 900, fw: 600 },
};
let tween = null, curView = 'hero';
const _sp0 = new THREE.Spherical(), _sp1 = new THREE.Spherical(), _o = new THREE.Vector3();
function viewPose(name) {
  const v = V[name]; const d = fitDist(v.fh, v.fw);
  const tgt = new THREE.Vector3(...v.tgt); return { tgt, pos: tgt.clone().addScaledVector(new THREE.Vector3(...v.dir).normalize(), d) };
}
function setView(name, instant = false, dur = 0.9) {
  const v = V[name]; if (!v) return; curView = name;
  setDuo(!!v.duo);
  const { pos, tgt } = viewPose(name);
  document.querySelectorAll('#views .b').forEach(b => b.classList.toggle('on', b.dataset.view === name));
  if (instant) { camera.position.copy(pos); controls.target.copy(tgt); controls.update(); tween = null; return; }
  tween = { t: 0, dur, p0: camera.position.clone(), p1: pos, q0: controls.target.clone(), q1: tgt };
}
function stepTween(dt) {
  if (!tween) return;
  tween.t = Math.min(1, tween.t + dt / tween.dur);
  const x = tween.t, k = x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  controls.target.lerpVectors(tween.q0, tween.q1, k);
  _sp0.setFromVector3(_o.copy(tween.p0).sub(tween.q0)); _sp1.setFromVector3(_o.copy(tween.p1).sub(tween.q1));
  let dth = _sp1.theta - _sp0.theta; if (dth > Math.PI) dth -= 2 * Math.PI; if (dth < -Math.PI) dth += 2 * Math.PI;
  const r = Math.exp(Math.log(_sp0.radius) + (Math.log(_sp1.radius) - Math.log(_sp0.radius)) * k);
  _sp0.set(r, _sp0.phi + (_sp1.phi - _sp0.phi) * k, _sp0.theta + dth * k);
  camera.position.copy(controls.target).add(_o.setFromSpherical(_sp0));
  if (tween.t >= 1) tween = null;
}
function setDuo(on) {
  if (on) {
    resetPose(); buildDuo(); duo.visible = true;
    phone.position.set(-38, 0, 0); phone.rotation.set(0, Math.PI - 0.32, 0);
    duo.position.set(38, 0, 0); duo.rotation.set(0, -0.3, 0);
    duo.traverse(o => { if (o.name === 'internals') o.visible = false; });
    contactB.visible = true;
  } else {
    if (duo) duo.visible = false; contactB.visible = false;
    if (!toy.mode) { phone.position.set(0, 0, 0); phone.rotation.set(0, 0, 0); }
  }
  rebuildReflection();
}

// ---------------- toys: drop test, spin, tilt ----------------
const toy = { mode: null };
function resetPose() {
  rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); phone.position.set(0, 0, 0); phone.rotation.set(0, 0, 0);
  const was = toy.mode; toy.mode = null; $('pDrop').classList.remove('on'); $('pSpin').classList.remove('on');
  if (was) rebuildReflection();
}
function startDrop() {
  leaveModes(); setView('hero', false, 0.6);
  toy.mode = 'drop'; toy.y = 150; toy.v = 0; toy.rz = 0.05; toy.vr = 0; toy.rx = 0; toy.vx = 0; toy.bounces = 0; toy.max = 0;
  reflGroup.clear(); $('pDrop').classList.add('on');
}
function startSpin() {
  leaveModes(); resetPose();
  toy.mode = 'spin'; toy.w = 13; toy.t = 0;
  phone.rotation.x = -Math.PI / 2; phone.position.y = floorY + T / 2 + GL + PD;
  reflGroup.clear(); setView('spin', false, 1.1); $('pSpin').classList.add('on');
}
function stepToy(dt) {
  if (toy.mode === 'drop') {
    toy.v -= 5200 * dt; toy.y += toy.v * dt;
    if (toy.y <= 0) { toy.y = 0; if (Math.abs(toy.v) > 90) { toy.max = Math.max(toy.max, -toy.v); toy.v = -toy.v * 0.4; toy.vr += (Math.random() - 0.5) * 2.6 / (1 + toy.bounces); toy.vx += (Math.random() - 0.5) * 1.2 / (1 + toy.bounces); toy.bounces++; } else toy.v = 0; }
    toy.vr += (-toy.rz * 70 - toy.vr * 5) * dt; toy.rz += toy.vr * dt;
    toy.vx += (-toy.rx * 70 - toy.vx * 5) * dt; toy.rx += toy.vx * dt;
    rig.position.y = toy.y; rig.rotation.z = toy.rz; rig.rotation.x = toy.rx;
    if (toy.y === 0 && toy.v === 0 && Math.abs(toy.rz) < 0.002 && Math.abs(toy.vr) < 0.02 && Math.abs(toy.rx) < 0.002) {
      resetPose(); toast('Dropped from 15 cm: ' + toy.bounces + ' bounces, not a scratch (it’s virtual)');
    }
  } else if (toy.mode === 'spin') {
    toy.t += dt; toy.w = Math.max(0, toy.w - (0.9 + 0.12 * toy.w) * dt);
    rig.rotation.y += toy.w * dt;
    const wob = Math.min(1, 0.6 / (toy.w + 0.4)) * 0.03; phone.rotation.z = Math.sin(toy.t * 9) * wob; 
    if (toy.w <= 0.02) { toy.mode = 'flat'; $('pSpin').classList.remove('on'); toast('Tap a view to stand it back up'); }
  }
}
const gy = { on: false, tx: 0, ty: 0 };
async function enableTilt() {
  if (gy.on) { gy.on = false; $('pTilt').classList.remove('on'); rig.rotation.set(0, 0, 0); return; }
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') { toast('Motion access was not allowed'); return; }
    }
    addEventListener('deviceorientation', e => { if (e.gamma == null) return; gy.tx = Math.max(-1, Math.min(1, e.gamma / 40)) * 0.7; gy.ty = Math.max(-1, Math.min(1, (e.beta - 50) / 40)) * 0.35; });
    gy.on = true; $('pTilt').classList.add('on'); toast('Tilt your phone to turn the model');
  } catch (err) { toast('Tilt is not available here'); }
}

// ---------------- size compare ----------------
let sizeOn = false;
function setSize(on) {
  sizeOn = on; sizeGroup.visible = on; $('pSize').classList.toggle('on', on);
  if (on) { leaveModes('size'); resetPose(); setDuo(false); setView('size'); scr.dirty = true; }
}

// ---------------- camera viewfinder ----------------
const vf = $('vf'); let camOpen = false, camZoom = 1, camT = 0, shownZoom = 1;
function lensFor(z) { return z < 1 ? 'Ultra Wide' : z < 5 ? 'Main' : 'Telephoto'; }
function setZoom(z) { camZoom = z; document.querySelectorAll('#zooms button').forEach(b => b.classList.toggle('on', +b.dataset.z === z)); $('lensName').textContent = lensFor(z) + ' · ' + (z < 1 ? '0.5' : z) + '×' + (z === 2 ? ' (48 MP crop)' : z === 10 ? ' (digital)' : ''); }
function openCamera(lensIdx = 0) {
  camOpen = true; $('cam').classList.add('on');
  const land = innerWidth > innerHeight; vf.width = land ? 1600 : 1200; vf.height = land ? 1200 : 1600;
  setZoom(LENS_INFO[lensIdx].zoom); shownZoom = camZoom; scr.kind = 'music';
}
function closeCamera() { camOpen = false; $('cam').classList.remove('on'); }
const TREES = []; { let s2 = 3; const r2 = () => (s2 = (s2 * 16807) % 2147483647) / 2147483647; for (let x = -2400; x <= 2400; x += 18) TREES.push([x, 20 + r2() * 55 + (Math.sin(x / 260) + 1) * 22]); }
const REEDS = []; { let s3 = 11; const r3 = () => (s3 = (s3 * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 170; i++) { const side = i % 2 ? 1 : -1; const x = side * (520 + r3() * 900); REEDS.push([x, 380 + r3() * 260, 160 + r3() * 260, r3() * 6.28, r3()]); } }
function drawVF() {
  const g = vf.getContext('2d'), cw = vf.width, ch = vf.height; camT += 1 / 60;
  shownZoom += (camZoom - shownZoom) * 0.18;
  const z = shownZoom, viewW = 1000 / z;
  const fx = 180 * (1 - 0.5 / z) , fy = (40 - 60) * (1 - 0.5 / z) + 60 * 0;
  const sc = cw / viewW;
  // sky (screen space, shifts with zoom)
  const horizonY = ch / 2 + (0 - fy) * sc;
  const sky = g.createLinearGradient(0, horizonY - ch * 1.2, 0, horizonY); sky.addColorStop(0, '#5d8cc0'); sky.addColorStop(0.65, '#c9b6a3'); sky.addColorStop(1, '#f6c78a');
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = sky; g.fillRect(0, 0, cw, ch);
  g.setTransform(sc, 0, 0, sc, cw / 2 - fx * sc, ch / 2 - fy * sc);
  // sun
  const sun = g.createRadialGradient(-420, -150, 0, -420, -150, 260); sun.addColorStop(0, 'rgba(255,244,214,1)'); sun.addColorStop(0.12, 'rgba(255,226,170,.9)'); sun.addColorStop(1, 'rgba(255,200,140,0)');
  g.fillStyle = sun; g.beginPath(); g.arc(-420, -150, 260, 0, 7); g.fill();
  // distant tree line
  g.fillStyle = '#4b6656'; g.beginPath(); g.moveTo(-2400, 2); TREES.forEach(([x, h]) => g.lineTo(x, -h)); g.lineTo(2400, 2); g.closePath(); g.fill();
  g.fillStyle = 'rgba(246,199,138,.25)'; g.fillRect(-2400, -140, 4800, 142);
  // water
  const wat = g.createLinearGradient(0, 0, 0, 900); wat.addColorStop(0, '#d9b98d'); wat.addColorStop(0.25, '#8aa9b5'); wat.addColorStop(1, '#3f6170');
  g.fillStyle = wat; g.fillRect(-2400, 0, 4800, 1400);
  g.fillStyle = 'rgba(255,236,200,.55)'; for (let i = 0; i < 26; i++) { const y = 8 + i * i * 1.4, w = 60 + i * 9; g.fillRect(-420 - w / 2 + Math.sin(camT * 1.3 + i) * 8, y, w, 2 + i * 0.25); }
  // starlings
  g.strokeStyle = '#2b2f33'; g.lineWidth = 2.2; g.lineCap = 'round';
  for (let i = 0; i < 40; i++) { const bx = ((i * 97 + camT * 40) % 1600) - 900, by = -260 - (i % 7) * 14 + Math.sin(i * 1.7 + camT) * 10; const f = Math.sin(camT * 12 + i) * 3; g.beginPath(); g.moveTo(bx - 6, by - f); g.lineTo(bx, by); g.lineTo(bx + 6, by - f); g.stroke(); }
  // marsh harrier gliding
  { const hx = -220 + Math.sin(camT * 0.3) * 80, hy = -190 + Math.cos(camT * 0.4) * 12; g.fillStyle = '#3a2a1e'; g.beginPath(); g.moveTo(hx - 46, hy - 8); g.quadraticCurveTo(hx - 20, hy - 14, hx, hy); g.quadraticCurveTo(hx + 20, hy - 14, hx + 46, hy - 8); g.quadraticCurveTo(hx + 20, hy - 4, hx + 4, hy + 4); g.lineTo(hx + 3, hy + 14); g.lineTo(hx - 3, hy + 14); g.lineTo(hx - 4, hy + 4); g.quadraticCurveTo(hx - 20, hy - 4, hx - 46, hy - 8); g.fill(); }
  // grey heron
  const H0x = 180, H0y = 60;
  const heron = (flip) => {
    g.save(); g.translate(H0x, H0y); if (flip) { g.scale(1, -0.7); g.globalAlpha = 0.35; }
    g.strokeStyle = '#c9a54a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-3, -2); g.lineTo(-4, -34); g.moveTo(3, -2); g.lineTo(5, -34); g.stroke();
    g.fillStyle = '#8e969c'; g.beginPath(); g.ellipse(0, -46, 15, 10, -0.35, 0, 7); g.fill();
    g.fillStyle = '#6b7379'; g.beginPath(); g.moveTo(-14, -42); g.quadraticCurveTo(-26, -38, -30, -30); g.quadraticCurveTo(-18, -36, -6, -38); g.fill();
    g.strokeStyle = '#d6dadd'; g.lineWidth = 5; g.beginPath(); g.moveTo(9, -52); g.bezierCurveTo(20, -60, 6, -70, 12, -82); g.stroke();
    g.fillStyle = '#e9ecee'; g.beginPath(); g.ellipse(14, -85, 5.2, 4.2, 0.2, 0, 7); g.fill();
    g.strokeStyle = '#1d1f21'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(12, -88); g.quadraticCurveTo(6, -90, 1, -86); g.stroke();
    g.fillStyle = '#e1b23a'; g.beginPath(); g.moveTo(18, -86); g.lineTo(31, -84); g.lineTo(18, -83); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.arc(15.5, -86, 0.9, 0, 7); g.fill();
    g.strokeStyle = 'rgba(40,40,40,.5)'; g.lineWidth = 0.6; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(10 + i * 0.6, -70 + i * 3); g.lineTo(13 + i * 0.6, -70 + i * 3); g.stroke(); }
    g.restore();
  };
  heron(true); heron(false);
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 0.8; g.beginPath(); g.ellipse(H0x, H0y - 1, 14 + Math.sin(camT * 2) * 2, 2.5, 0, 0, 7); g.stroke();
  // reeds
  REEDS.forEach(([x, y, h, ph, k]) => {
    const sw = Math.sin(camT * 1.4 + ph) * 10; g.strokeStyle = k > 0.5 ? '#b49660' : '#8a7446'; g.lineWidth = 3 + k * 2;
    g.beginPath(); g.moveTo(x, y + 200); g.quadraticCurveTo(x + sw * 0.3, y, x + sw, y - h); g.stroke();
    g.fillStyle = '#6d5532'; g.beginPath(); g.ellipse(x + sw, y - h - 14, 5, 18, sw / 80, 0, 7); g.fill();
  });
  g.setTransform(1, 0, 0, 1, 0, 0);
  // focus box on the heron at zoom > 1.5
  if (camZoom >= 2) { const sx = cw / 2 + (H0x - fx) * sc, sy = ch / 2 + (H0y - 45 - fy) * sc, bs = Math.min(cw * 0.3, 110 * sc); g.strokeStyle = '#ffd60a'; g.lineWidth = 3; g.strokeRect(sx - bs / 2, sy - bs / 2, bs, bs); }
  g.fillStyle = 'rgba(0,0,0,.45)'; g.font = '600 26px ' + FONT; g.fillText('', 0, 0);
}
$('zooms').querySelectorAll('button').forEach(b => b.onclick = () => setZoom(+b.dataset.z));
$('camClose').onclick = closeCamera;
$('shutter').onclick = () => { const f = $('vflash'); f.style.transition = 'none'; f.style.opacity = 0.9; requestAnimationFrame(() => { f.style.transition = 'opacity .35s'; f.style.opacity = 0; }); $('thumb').style.backgroundImage = 'url(' + vf.toDataURL('image/jpeg', 0.7) + ')'; };

// ---------------- touch interactions on the model ----------------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let down = null, gesture = null;
function pick(e) {
  const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObject(phone, true);
  for (const h of hits) {
    if (!h.object.visible || (h.object.material && h.object.material.transparent && h.object.material.opacity < 0.05)) continue;
    let o = h.object; while (o && !o.userData.act && o !== phone) o = o.parent;
    return { act: o && o.userData.act ? o.userData.act : 'body', obj: o, uv: h.uv };
  }
  return null;
}
canvas.addEventListener('pointerdown', e => {
  if (!e.isPrimary || tourOn) return;
  const p = pick(e); down = { x: e.clientX, y: e.clientY, t: performance.now(), p };
  if (p && p.act === 'screen' && p.uv && scr.awake && scr.mode === 'lock' && explodeT < 0.05) {
    const py = (1 - p.uv.y);
    if (scr.unlock < 0.5 && py > 0.78) gesture = 'up';
    else if (scr.unlock > 0.5 && py < 0.2) gesture = 'down';
    if (gesture) { controls.enabled = false; tween = null; }
  }
}, { capture: true });
addEventListener('pointermove', e => {
  if (!gesture || !down) return;
  const dy = (e.clientY - down.y) / (canvas.clientHeight * 0.4);
  scr.drag = gesture === 'up' ? Math.max(0, Math.min(1, -dy)) : -Math.max(0, Math.min(1, dy)); scr.dirty = true;
});
addEventListener('pointerup', e => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dtm = performance.now() - down.t;
  if (gesture) {
    const d = scr.drag; scr.unlock = Math.min(1, Math.max(0, scr.unlock + d)); scr.drag = 0;
    if (gesture === 'up') { scr.unlockTarget = d > 0.2 || (moved < 8) ? 1 : 0; if (scr.unlockTarget) { scr.kind = 'unlock'; scr.islandTarget = 1; scr.islandUntil = performance.now() + 1300; } }
    else scr.unlockTarget = -d > 0.2 || moved < 8 ? 0 : 1;
    controls.enabled = true; gesture = null; down = null; scr.dirty = true; return;
  }
  if (moved < 8 && dtm < 450 && down.p) handleTap(down.p);
  down = null;
});
function handleTap(p) {
  const a = p.act;
  if (a === 'screen') {
    if (!scr.awake) { wakeScreen(true); return; }
    if (!p.uv) return;
    const px = p.uv.x * SCR_W, py = (1 - p.uv.y) * SCR_H;
    if (Math.abs(px - SCR_W / 2) < 10 * S && py < 10 * S) { scr.kind = 'music'; scr.islandTarget = scr.island > 0.5 ? 0 : 1; scr.islandUntil = performance.now() + 4500; return; }
    if (scr.mode !== 'lock') return;
    if (scr.unlock < 0.5) {
      if (Math.hypot(px - SCR_W * 0.17, py - SCR_H * 0.893) < 5 * S) { setTorch(!torch.on); return; }
      if (Math.hypot(px - SCR_W * 0.83, py - SCR_H * 0.893) < 5 * S) { openCamera(0); return; }
    } else {
      const cols = 4, iw = 11.6 * S, gapX = (SCR_W - cols * iw) / (cols + 1);
      for (let i = 0; i < APPS.length; i++) { const cx = gapX + (i % cols) * (iw + gapX), cy = SCR_H * 0.225 + Math.floor(i / cols) * (iw + 6.3 * S); if (px > cx && px < cx + iw && py > cy && py < cy + iw) { if (APPS[i][3] === 'cam') openCamera(0); else if (APPS[i][3] === 'music') { scr.kind = 'music'; scr.islandTarget = 1; scr.islandUntil = performance.now() + 4500; } else toast(APPS[i][0] + ' (just for show)'); return; } }
    }
  } else if (a === 'lens') openCamera(p.obj.userData.lens || 0);
  else if (a === 'flash' || a === 'action') setTorch(!torch.on);
  else if (a === 'cameraControl') openCamera(0);
  else if (a === 'side') wakeScreen(!scr.awake);
  else if (a === 'vol') toast('Volume');
}
function wakeScreen(on) { scr.awake = on; scr.dirty = true; if (on && scr.mode === 'off') setScreen('lock'); }

// ---------------- Keynote reveal tour ----------------
const TOUR = [
  { v: 'hero', tag: 'Rumour', title: 'iPhone 20 Pro', sub: 'The rumoured 20th-anniversary iPhone, expected in fall 2027.' },
  { v: 'front', tag: 'Design rumour', title: 'Curved screen', sub: 'The glass curves over all four edges.' },
  { v: 'corner', tag: 'Design rumour', title: 'Thinner bezels', sub: 'Nearly invisible borders around the display.' },
  { v: 'island', tag: 'From the renders', title: 'Dynamic Island', sub: 'Still there, and still animated.', fn: () => { scr.kind = 'music'; scr.islandTarget = 1; scr.islandUntil = performance.now() + 3800; } },
  { v: 'back', tag: 'Design rumour', title: 'Curved glass back', sub: 'Frosted glass that curves into the metal frame.' },
  { v: 'plateau', tag: 'Less certain', r: true, title: 'Square camera plateau', sub: 'Three big lenses. Rumoured: new 17nm camera tech.' },
  { v: 'side', tag: 'Less certain', r: true, title: 'Titanium frame', sub: 'Rumoured titanium, with ceramic parts.' },
  { v: 'exploded', tag: 'Less certain', r: true, title: '6,000 mAh battery · A21 Pro', sub: 'The biggest iPhone battery yet and a new chip, if the rumours are right.', fn: () => { explodeTarget = 1; } },
  { v: 'glass', tag: 'Less certain', r: true, title: 'New Ceramic Shield', sub: 'A tougher front glass to go with the curves.', fn: () => { explodeTarget = 0; } },
  { v: 'duo', tag: 'Timing rumour', title: 'Fall 2027', sub: 'The 20th-anniversary iPhone. Unofficial concept.' },
];
let tourOn = false, tourTimer = null, tourIdx = 0; const TOUR_DUR = 4.6;
function startTour() {
  leaveModes('tour'); resetPose(); tourOn = true; document.body.classList.add('touring'); applyFraming(); $('info').style.display = 'none';
  const dots = $('caption').querySelector('.dots'); dots.innerHTML = TOUR.map(() => '<i></i>').join('');
  tourIdx = 0; tourStep();
}
function tourStep() {
  if (!tourOn) return;
  if (tourIdx >= TOUR.length) { stopTour(); return; }
  const s = TOUR[tourIdx]; const cap = $('caption');
  cap.classList.remove('on'); void cap.offsetWidth; cap.classList.add('on');
  cap.querySelector('em').textContent = s.tag; cap.querySelector('em').className = s.r ? 'r' : '';
  cap.querySelector('h3').textContent = s.title; cap.querySelector('p').textContent = s.sub;
  cap.style.setProperty('--dur', TOUR_DUR + 's');
  cap.querySelectorAll('.dots i').forEach((d, i) => { d.className = i < tourIdx ? 'done' : i === tourIdx ? 'cur' : ''; });
  if (s.v !== 'exploded' && explodeTarget) explodeTarget = 0;
  setView(s.v, false, 1.7); s.fn && s.fn();
  tourTimer = setTimeout(() => { tourIdx++; tourStep(); }, TOUR_DUR * 1000);
}
function stopTour() {
  tourOn = false; clearTimeout(tourTimer); document.body.classList.remove('touring'); $('caption').classList.remove('on');
  explodeTarget = 0; applyFraming(); setView('hero', false, 1.2);
}
$('tourStop').onclick = stopTour; $('btnTour').onclick = () => tourOn ? stopTour() : startTour();

// ---------------- UI ----------------
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => {
  document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('.pane').forEach(p => p.classList.toggle('on', p.id === (b.dataset.tab === 'finish' ? 'swatches' : b.dataset.tab)));
  requestAnimationFrame(applyFraming);
});
function leaveModes(except) {
  if (except !== 'size' && sizeOn) { sizeOn = false; sizeGroup.visible = false; $('pSize').classList.remove('on'); }
  if (except !== 'tour' && tourOn) { tourOn = false; clearTimeout(tourTimer); document.body.classList.remove('touring'); $('caption').classList.remove('on'); applyFraming(); }
  if (explodeTarget && except !== 'explode') toggleExplode(false, true);
  if (toy.mode && except !== 'toy') resetPose();
}
const sw = $('swatches');
FINISHES.forEach(f => { const b = document.createElement('button'); b.className = 'sw'; b.dataset.id = f.id; b.innerHTML = '<i style="background:' + f.sw + '"></i>' + f.name; b.onclick = () => { setFinish(f.id); if (duo) { scene.remove(duo); duo = null; if (curView === 'duo') setDuo(true); } rebuildReflection(); toast(f.name); }; sw.appendChild(b); });
document.querySelectorAll('#views .b').forEach(b => b.onclick = () => { leaveModes(); setView(b.dataset.view); });
let toastT; function toast(s) { const t = $('toast'); t.textContent = s; t.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => t.style.opacity = 0, 1800); }
$('pRotate').onclick = e => { controls.autoRotate = !controls.autoRotate; e.currentTarget.classList.toggle('on', controls.autoRotate); if (controls.autoRotate && (curView === 'duo' || toy.mode || sizeOn)) { leaveModes(); setView('hero'); } };
function toggleExplode(on, quiet) {
  explodeTarget = on ? 1 : 0; $('tExplode').classList.toggle('on', on); $('explodeRow').style.display = on ? 'flex' : 'none'; $('explodeSlider').value = 100;
  if (on) { leaveModes('explode'); setDuo(false); setView('exploded'); } else if (!quiet && curView === 'exploded') setView('hero');
  requestAnimationFrame(applyFraming);
}
$('tExplode').onclick = () => toggleExplode(!explodeTarget);
$('explodeSlider').oninput = e => { explodeTarget = e.target.value / 100; };
$('tLabels').onclick = e => { showHot = !showHot; e.currentTarget.classList.toggle('on', showHot); if (!showHot) $('info').style.display = 'none'; };
const MODES = ['lock', 'wall', 'off'], MODE_LBL = { lock: 'Screen: lock', wall: 'Screen: wallpaper', off: 'Screen: off' };
function setScreen(m) { scr.mode = m; scr.awake = m !== 'off'; scr.dirty = true; $('tScreen').textContent = MODE_LBL[m]; $('tScreen').classList.toggle('on', m !== 'lock'); }
$('tScreen').onclick = () => setScreen(MODES[(MODES.indexOf(scr.mode) + 1) % 3]);
$('tLight').onclick = e => {
  dark = !dark; document.body.classList.toggle('dark', dark); e.currentTarget.textContent = dark ? 'Studio: dark' : 'Studio: light';
  scene.environment = dark ? envDark : envLight; scene.background = (dark ? bgDark : bgLight).clone(); fade.material.color.copy(dark ? bgDark : bgLight);
  shadowFloor.material.opacity = dark ? 0.5 : 0.2; key.intensity = dark ? 1.1 : 1.6;
  sizeLabels.forEach(l => { l.material.color.set(dark ? 0xdfe5e1 : 0xffffff); });
};
const QL = ['low', 'medium', 'high'];
$('tQuality').onclick = () => { qualityMode = qualityMode === 'auto' ? 'high' : qualityMode === 'high' ? 'low' : 'auto'; if (qualityMode === 'high') tier = 2; if (qualityMode === 'low') tier = 0; if (qualityMode === 'auto') tier = isMobile ? 1 : 2; applyTier(); updQ(); };
function updQ() { $('tQuality').textContent = 'Quality: ' + qualityMode + (qualityMode === 'auto' ? ' (' + QL[tier] + ')' : ''); }
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('.sheetwrap').classList.remove('on'));
document.querySelectorAll('.sheetwrap').forEach(s => s.addEventListener('click', e => { if (e.target === s) s.classList.remove('on'); }));
$('btnNotes').onclick = () => $('notes').classList.add('on');
$('btnSpecs').onclick = () => $('specs').classList.add('on');
$('pCamera').onclick = () => openCamera(0);
$('pTorch').onclick = () => { setTorch(!torch.on); if (torch.on && !['back', 'plateau', 'render', 'hero'].includes(curView)) { leaveModes(); setView('render'); } };
$('pDrop').onclick = startDrop; $('pSpin').onclick = startSpin; $('pSize').onclick = () => setSize(!sizeOn);
if (isMobile && typeof DeviceOrientationEvent !== 'undefined') { $('pTilt').style.display = ''; $('pTilt').onclick = enableTilt; }
{ const a = document.createElement('a'); if (a.relList && a.relList.supports && a.relList.supports('ar')) $('arLink').style.display = 'inline-flex'; }

// compare
let compareOpen = false;
const CMP = [
  { id: 'hero', name: 'Front + back', img: 'compare/ref-hero.jpg', view: 'duo' },
  { id: 'back', name: 'Back close-up', img: 'compare/ref-back.jpg', view: 'render' },
  { id: 'rum', name: 'Edges', img: 'compare/ref-rumored.jpg', view: 'corner' },
];
function snapshot(view) {
  const save = { p: camera.position.clone(), q: controls.target.clone(), v: curView, rot: controls.autoRotate, e: explodeTarget };
  controls.autoRotate = false; explodeT = 0; applyExplode(0);
  const ow = innerWidth, oh = innerHeight, sz = Math.min(ow, oh);
  curBand = { l: (ow - sz) / 2, r: (ow + sz) / 2, t: (oh - sz) / 2, b: (oh + sz) / 2 };
  camera.clearViewOffset(); camera.updateProjectionMatrix();
  setView(view, true); renderFrame();
  const src = canvas.toDataURL('image/jpeg', 0.9);
  const img = new Image(); img.src = src;
  applyFraming(); explodeT = save.e; applyExplode(save.e);
  setView(save.v === 'duo' && view !== 'duo' ? 'hero' : save.v, true); camera.position.copy(save.p); controls.target.copy(save.q); controls.update(); controls.autoRotate = save.rot;
  return new Promise(res => img.onload = () => { const c = document.createElement('canvas'); const s = Math.min(img.width, img.height); c.width = c.height = Math.min(1100, s);
    c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.9)); });
}
async function showCompare(i) {
  const c = CMP[i];
  document.querySelectorAll('#cmpTabs .b').forEach((b, k) => b.classList.toggle('on', k === i));
  $('cmpRefImg').src = c.img; $('cmpModelImg').src = await snapshot(c.view);
}
CMP.forEach((c, i) => { const b = document.createElement('button'); b.className = 'b'; b.textContent = c.name; b.onclick = () => showCompare(i); $('cmpTabs').appendChild(b); });
$('tCompare').onclick = () => { leaveModes(); compareOpen = true; $('compare').classList.add('on'); showCompare(0); };
$('cmpClose').onclick = () => { compareOpen = false; $('compare').classList.remove('on'); };
canvas.addEventListener('pointerdown', () => { if (!tourOn) tween = null; });

// ---------------- hotspots ----------------
const _v = new THREE.Vector3(), _t = new THREE.Vector3(), _c = new THREE.Vector3();
let introUntil = 0, occN = 0;
const occRay = new THREE.Raycaster();
function occluded(h, p) {
  const d = p.distanceTo(_c); occRay.camera = camera; occRay.set(_c, p.clone().sub(_c).normalize()); occRay.far = d - 1.2;
  let hits; try { hits = occRay.intersectObject(phone, true); } catch (e) { return false; }
  const hit = hits.find(x => x.object.visible && x.object.isMesh && !(x.object.material && x.object.material.transparent && x.object.material.opacity < 0.5));
  return !!hit;
}
function updateHotspots() {
  const doOcc = (occN++ % 8) === 0;
  const rect = canvas.getBoundingClientRect(); camera.getWorldPosition(_c);
  const any = showHot && !compareOpen && !camOpen && !tourOn && curView !== 'duo' && !toy.mode && !sizeOn && performance.now() > introUntil && !(tween && tween.dur > 2);
  for (const h of HOT) {
    const show = any && (h.exploded ? explodeT > 0.6 : explodeT < 0.3);
    if (!show) { if (h.el.style.display !== 'none') h.el.style.display = 'none'; continue; }
    h.anchor.getWorldPosition(_v); h.tip.getWorldPosition(_t);
    const n = _t.clone().sub(_v).normalize(); const toCam = _c.clone().sub(_v).normalize();
    if (n.dot(toCam) < 0.12) { h.el.style.display = 'none'; continue; }
    if (doOcc) h.occ = h.id !== 'lens' && occluded(h, _v.clone());
    if (h.occ) { h.el.style.display = 'none'; continue; }
    _v.project(camera);
    if (_v.z > 1 || Math.abs(_v.x) > 1 || Math.abs(_v.y) > 1) { h.el.style.display = 'none'; continue; }
    const x = (_v.x * 0.5 + 0.5) * rect.width, y = (-_v.y * 0.5 + 0.5) * rect.height;
    if (curBand && (y > curBand.b - 4 || y < curBand.t - 20 || x > curBand.r)) { h.el.style.display = 'none'; continue; }
    h.el.style.display = 'flex';
    const w = h.el.offsetWidth, vw = innerWidth; let L = !!h.left;
    if (!L && x - 8 + w > vw - 4) L = true; else if (L && x + 8 - w < 4) L = false;
    if (h.el.classList.contains('left') !== L) h.el.classList.toggle('left', L);
    h.el.style.transform = 'translate(' + (L ? x - w + 8 : x - 8) + 'px,' + (y - 8) + 'px)';
  }
}

// ---------------- loop ----------------
addEventListener('resize', () => { applyTier(); applyFraming(); });
const clock = new THREE.Clock();
let fpsAcc = 0, fpsN = 0, lastScr = 0;
const _fp = new THREE.Vector3(), _fd = new THREE.Vector3();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, clock.getDelta());
  if (camOpen) { drawVF(); return; }
  stepTween(dt); stepToy(dt);
  if (tourOn && !tween) { _o.copy(camera.position).sub(controls.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.07); camera.position.copy(controls.target).add(_o); }
  if (gy.on && !toy.mode) { rig.rotation.y += (gy.tx - rig.rotation.y) * 0.08; rig.rotation.x += (gy.ty - rig.rotation.x) * 0.08; }
  if (Math.abs(explodeT - explodeTarget) > 0.001) {
    explodeT += (explodeTarget - explodeT) * Math.min(1, dt * 5); applyExplode(explodeT);
    if (reflGroup.children.length && explodeT > 0.01) reflGroup.clear();
    if (Math.abs(explodeT - explodeTarget) <= 0.001 && explodeTarget === 0) { explodeT = 0; applyExplode(0); rebuildReflection(); }
  }
  // screen animation
  const now = performance.now();
  if (now > scr.islandUntil) scr.islandTarget = 0;
  const ease = (cur, tgt, k) => { const d = tgt - cur; return Math.abs(d) < 0.002 ? tgt : cur + d * Math.min(1, dt * k); };
  const before = scr.unlock + scr.island * 3 + scr.wake * 7;
  if (!gesture) scr.unlock = ease(scr.unlock, scr.unlockTarget, 9);
  scr.island = ease(scr.island, scr.islandTarget, 7); scr.wake = ease(scr.wake, scr.awake ? 1 : 0, 8);
  if (before !== scr.unlock + scr.island * 3 + scr.wake * 7 || scr.island > 0.4) scr.dirty = true;
  const min = new Date().getMinutes(); if (min !== scr.lastMin) { scr.lastMin = min; scr.dirty = true; }
  if (scr.dirty && now - lastScr > (tier === 0 ? 60 : 30)) { drawScreen(); lastScr = now; }
  // torch
  torch.k = ease(torch.k, torch.on ? 1 : 0, 10);
  mFlash.emissiveIntensity = 0.18 + torch.k * 9; spot.intensity = torch.k * 9; beam.visible = torch.k > 0.01; beam.material.opacity = torch.k * (dark ? 0.16 : 0.08) * beamFade(); glow.material.opacity = torch.k * 0.9;
  // contact shadows follow the phones
  phone.getWorldPosition(_fp);
  const upright = toy.mode !== 'spin' && toy.mode !== 'flat' && explodeT < 0.3;
  contactA.visible = upright; contactA.position.x = _fp.x; contactA.position.z = _fp.z;
  const lift = Math.max(0, rig.position.y); contactA.material.opacity = 0.85 / (1 + lift / 25); contactA.scale.set(1 + lift / 150, 1 + lift / 60, 1);
  if (duo && duo.visible) { contactB.position.x = duo.position.x; contactB.position.z = duo.position.z; }
  if (sizeOn) sizeLabels.forEach(l => l.quaternion.copy(camera.quaternion));
  controls.update();
  const below = camera.position.y < floorY + 2;
  floorGroup.visible = !below; reflGroup.visible = !below && !toy.mode;
  renderFrame();
  updateHotspots();
  // adaptive quality
  if (qualityMode === 'auto' && now > introUntil && document.visibilityState === 'visible') {
    fpsAcc += dt; fpsN++;
    if (fpsAcc > 2.5) { const fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; if (fps < 38 && tier > 0) { tier--; applyTier(); updQ(); } }
  }
}

// ---------------- start ----------------
const q = new URLSearchParams(location.search);
if (q.get('q') === 'high') { qualityMode = 'high'; tier = 2; } else if (q.get('q') === 'low') { qualityMode = 'low'; tier = 0; }
applyTier(); updQ();
setFinish('green'); drawScreen();
applyFraming();
const noIntro = q.has('nointro') || q.get('view');
if (noIntro) setView(q.get('view') || 'hero', true);
else { setView('intro', true); introUntil = performance.now() + 3300; setTimeout(() => setView('hero', false, 2.8), 250); }
rebuildReflection();
frame();
setTimeout(() => { $('load').classList.add('hide'); window.__ready = true; }, 350);

// AR export (used at build time to produce the Quick Look file)
window.__exportUSDZ = async () => {
  const { USDZExporter } = await import('three/addons/exporters/USDZExporter.js');
  const root = new THREE.Group(); const c = phone.clone(true);
  c.traverse(o => { if (o.isLight || o.isSprite || o.name === 'beam' || o.name === 'glow' || o.name === 'internals') o.visible = false; });
  const strip = []; c.traverse(o => { if (!o.visible || o.isLight || o.isSprite || o.name === 'beam' || o.name === 'internals' || (o.isMesh && o.material && o.material.transparent)) strip.push(o); });
  strip.forEach(o => o.parent && o.parent.remove(o));
  c.position.set(0, H / 2, 0); c.rotation.set(0, 0, 0); root.add(c); root.scale.setScalar(0.001); root.updateMatrixWorld(true);
  const ab = await new USDZExporter().parseAsync(root);
  let bin = ''; const u8 = new Uint8Array(ab); for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(bin);
};
window.__iphone = { bloom, pmrem, setView, setFinish, setScreen, toggleExplode, showCompare, openCamera, closeCamera, setTorch, startDrop, startSpin, setSize, startTour, stopTour, scr, setExplode: e => { explodeTarget = explodeT = e; applyExplode(e); }, openInfo: id => openInfo(HOT.find(h => h.id === id)), camera, controls, scene, tier: () => tier, setZoom };
