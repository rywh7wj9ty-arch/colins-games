import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';

const $ = id => document.getElementById(id);
const canvas = $('c');
const isMobile = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 2.5 : 2));
renderer.setSize(innerWidth, innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const maxAniso = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, innerWidth / innerHeight, 5, 4000);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.minDistance = 45; controls.maxDistance = 1600;
controls.autoRotateSpeed = 2.2;
controls.zoomSpeed = 0.9;

// ---------------- environment ----------------
const pmrem = new THREE.PMREMGenerator(renderer);
function studioEnv(dark) {
  const s = new THREE.Scene();
  const room = new RoomEnvironment();
  s.add(room);
  const box = (w, h, x, y, z, inten, col = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
    m.material.color.multiplyScalar(inten); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  if (dark) room.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color && o.material.color.multiplyScalar(0.32); } });
  box(5, 34, -16, 4, 6, dark ? 10 : 7);          // tall strip left-front
  box(4, 34, 16, 4, 4, dark ? 7 : 5.5, 0xf4fff8); // tall strip right
  box(4, 34, 2, 4, -17, dark ? 6 : 4);           // back strip
  box(34, 5, 0, 19, 0, dark ? 4 : 3.5);          // top soft box
  if (!dark) box(50, 50, 0, -22, 0, 1.0, 0xe8eaec);
  return pmrem.fromScene(s, 0.03).texture;
}
const envLight = studioEnv(false), envDark = studioEnv(true);
scene.environment = envLight;
const bgLight = new THREE.Color(0xeef0f2), bgDark = new THREE.Color(0x0b0d0c);
scene.background = bgLight.clone();

// ---------------- dimensions (mm) ----------------
const W = 66, H = 160, T = 8.2, R = 10.6, BEV = 2.6;
const ZC = T / 2 - BEV;          // centre of the edge round
const GL = 0.09;                 // glass sits just proud of the metal
const FRONT_D0 = 0.55, BACK_D0 = 0.7;
// camera plateau, authored "as seen from the back" (x to the right when looking at the back)
const PI_ = 2.4;                 // inset from top/left/right edge
const PW = W - 2 * PI_, PH = 46, PR = R - PI_, PD = 1.9, PF = 1.7, PRT = 1.25;
const PCX = 0, PCY = H / 2 - PI_ - PH / 2;
const pl = (u, v) => [-PW / 2 + u, H / 2 - PI_ - v]; // plateau-local (from top-left, mm) -> back coords
const LENS_R = 8.4;
const LENSES = [pl(12.1, 12.1), pl(29.6, 23.4), pl(11.8, 34.0)];
const FLASH = pl(52.6, 12.9), MIC = pl(52.6, 24.2), LIDAR = pl(52.6, 35.2);
const floorY = -H / 2 - 0.05;

// ---------------- lights & floor ----------------
const key = new THREE.DirectionalLight(0xffffff, 1.7);
key.position.set(-70, 160, 120); key.castShadow = true;
const sm = isMobile ? 1024 : 2048; key.shadow.mapSize.set(sm, sm);
Object.assign(key.shadow.camera, { left: -170, right: 170, top: 170, bottom: -170, near: 20, far: 600 });
key.shadow.bias = -0.0005; key.shadow.normalBias = 0.5; key.shadow.radius = 8;
scene.add(key);
const rim = new THREE.DirectionalLight(0xeafff2, 0.8); rim.position.set(120, 60, -140); scene.add(rim);
const hemi = new THREE.HemisphereLight(0xffffff, 0x9aa09c, 0.35); scene.add(hemi);

const floorGroup = new THREE.Group(); scene.add(floorGroup);
const fade = new THREE.Mesh(new THREE.CircleGeometry(1400, 64), new THREE.MeshBasicMaterial({ color: bgLight, transparent: true, opacity: 0.86, depthWrite: true, toneMapped: false }));
fade.rotation.x = -Math.PI / 2; fade.position.y = floorY - 0.02; fade.renderOrder = 1; floorGroup.add(fade);
const shadowFloor = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.ShadowMaterial({ opacity: 0.22 }));
shadowFloor.rotation.x = -Math.PI / 2; shadowFloor.position.y = floorY; shadowFloor.receiveShadow = true; shadowFloor.renderOrder = 2; floorGroup.add(shadowFloor);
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
// rounded-rect ring with a fixed vertex layout (so rings at different insets can be stitched)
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
// surface made of stitched rings; rings: [{d (inset), z or zf(x,y)}], last ring is closed with a flat fan at zTop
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
// height of the glass at inset distance d from the phone edge (matches the metal edge round)
const edgeZ = d => d >= BEV ? T / 2 : ZC + Math.sqrt(Math.max(0, BEV * BEV - (BEV - d) * (BEV - d)));
function sdRR(x, y, w, h, r) { const qx = Math.abs(x) - (w / 2 - r), qy = Math.abs(y) - (h / 2 - r); return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; }
const glassZAt = (x, y) => edgeZ(Math.max(BACK_D0, -sdRR(x, y, W, H, R))) + GL;
function glassRings(d0) {
  const ds = [d0 - 0.02, d0, d0 + 0.08, d0 + 0.2, d0 + 0.38, d0 + 0.6, d0 + 0.85, 1.25, 1.55, 1.85, 2.15, 2.4, BEV, BEV + 0.6];
  return ds.map((d, i) => ({ d, z: i === 0 ? edgeZ(d0) - 0.1 : edgeZ(d) + GL }));
}
const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * t * (t * (t * 6 - 15) + 10); };
const lathe = (pts, seg = 64) => { const g = new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), seg); g.rotateX(Math.PI / 2); return g; };

// ---------------- materials ----------------
const FINISHES = [
  { id: 'green', name: 'Alpine Green', frame: 0x355544, back: 0x1d3026, plat: 0x0a1a12, logo: 0x0f1f17, ring: 0x587a66, sw: 'linear-gradient(135deg,#4f7561,#1b2e24)', wall: ['#0c2419', '#164634', '#216148', '#2e7a5a', '#4b9878', '#8cc7a9'] },
  { id: 'black', name: 'Space Black', frame: 0x3c3d41, back: 0x232427, plat: 0x0d0d0f, logo: 0x111113, ring: 0x55565b, sw: 'linear-gradient(135deg,#5c5d62,#18181b)', wall: ['#0c0c10', '#25262d', '#3b3d47', '#5a5d6b', '#878b9c', '#c3c6d3'] },
  { id: 'silver', name: 'Silver', frame: 0xdcdde0, back: 0xdedfe1, plat: 0xc8c9cc, logo: 0xc0c1c5, ring: 0xe8e9ec, sw: 'linear-gradient(135deg,#ffffff,#b8bbc0)', wall: ['#2a3140', '#4c5a72', '#6f81a0', '#98a9c4', '#c4d0e2', '#eef2f8'] },
  { id: 'blue', name: 'Deep Blue', frame: 0x3a4c72, back: 0x29385a, plat: 0x141c30, logo: 0x18223b, ring: 0x5a6e98, sw: 'linear-gradient(135deg,#5f77a6,#1d2944)', wall: ['#0b1430', '#1c2f62', '#2d4a8c', '#4a6fb3', '#7d9ed6', '#bfd2f2'] },
  { id: 'desert', name: 'Desert Titanium', frame: 0xc9b099, back: 0xc4ad97, plat: 0xa8927d, logo: 0xb39d88, ring: 0xd8c3ae, sw: 'linear-gradient(135deg,#e6d3c0,#9c8470)', wall: ['#2b1d14', '#5a3d2a', '#8a6045', '#b48766', '#d7b293', '#f2dcc8'] },
];
let finish = FINISHES[0];
const mFrame = new THREE.MeshPhysicalMaterial({ color: finish.frame, metalness: 1, roughness: 0.17, clearcoat: 0.7, clearcoatRoughness: 0.06, envMapIntensity: 1.35 });
const mBack = new THREE.MeshPhysicalMaterial({ color: finish.back, metalness: 0, roughness: 0.62, clearcoat: 0.35, clearcoatRoughness: 0.42, envMapIntensity: 0.9, sheen: 0.18, sheenRoughness: 0.7, sheenColor: 0x7fa08d });
const mPlat = new THREE.MeshPhysicalMaterial({ color: finish.plat, metalness: 0.05, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.85 });
const mLogo = new THREE.MeshPhysicalMaterial({ color: finish.logo, metalness: 0.2, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05 });
const mRing = new THREE.MeshPhysicalMaterial({ color: finish.ring, metalness: 1, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.5 });
const mLensCover = new THREE.MeshPhysicalMaterial({ color: 0x0a0d0c, metalness: 0, roughness: 0.02, transparent: true, opacity: 0.42, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 1.8, depthWrite: false });
const mBarrel = new THREE.MeshPhysicalMaterial({ color: 0x0b0c0d, metalness: 0.4, roughness: 0.35 });
const mBarrelRing = new THREE.MeshPhysicalMaterial({ color: 0x2a2d30, metalness: 0.9, roughness: 0.25 });
const mElement = new THREE.MeshPhysicalMaterial({ color: 0x14204a, metalness: 0.5, roughness: 0.05, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessRange: [250, 650], envMapIntensity: 1.6 });
const mPupil = new THREE.MeshPhysicalMaterial({ color: 0x020205, metalness: 0.2, roughness: 0.0, clearcoat: 1 });
const mBlackGloss = new THREE.MeshPhysicalMaterial({ color: 0x050607, metalness: 0.1, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 });
const mHole = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.9 });
const mAntenna = new THREE.MeshPhysicalMaterial({ color: 0x24302a, metalness: 0, roughness: 0.4, clearcoat: 0.6 });
const flashTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, '#fffbe8'); gr.addColorStop(0.45, '#f3e6c0'); gr.addColorStop(0.75, '#d9cfb3'); gr.addColorStop(1, '#9d9886');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); g.strokeStyle = 'rgba(120,110,80,.35)'; for (let r = 14; r < 64; r += 9) { g.beginPath(); g.arc(64, 64, r, 0, 7); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const mFlash = new THREE.MeshPhysicalMaterial({ map: flashTex, roughness: 0.2, clearcoat: 1, emissive: 0xffffff, emissiveMap: flashTex, emissiveIntensity: 0.25 });

// ---------------- screen texture ----------------
const SCR_W = 1100, SCR_H = Math.round(SCR_W * H / W), PXMM = SCR_W / W;
const scrCanvas = document.createElement('canvas'); scrCanvas.width = SCR_W; scrCanvas.height = SCR_H;
const screenTex = new THREE.CanvasTexture(scrCanvas); screenTex.colorSpace = THREE.SRGBColorSpace; screenTex.anisotropy = maxAniso;
let screenMode = 'lock';
function rrPath(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function drawWallpaper(g, w, h, pal) {
  const bg = g.createLinearGradient(0, 0, w * 0.3, h); bg.addColorStop(0, pal[0]); bg.addColorStop(0.45, pal[1]); bg.addColorStop(1, pal[2]);
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  // upper sweep
  g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = w * 0.05; g.shadowOffsetY = w * 0.012;
  const cx = -w * 0.25, cy = h * 1.12;
  const radii = [1.12, 1.0, 0.89, 0.78, 0.68, 0.58, 0.49, 0.4];
  radii.forEach((k, i) => {
    const r = h * k; const t = i / (radii.length - 1);
    const gr = g.createRadialGradient(cx, cy, r * 0.6, cx, cy, r);
    const c0 = pal[1 + Math.floor(t * 2.6)], c1 = pal[2 + Math.floor(t * 2.2)];
    gr.addColorStop(0, c0); gr.addColorStop(0.9, c1); gr.addColorStop(1, pal[Math.min(5, 3 + Math.floor(t * 2.0))]);
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  });
  g.restore();
  // big dark arch across the top
  g.save(); g.globalAlpha = 0.55; const top = g.createLinearGradient(0, 0, 0, h * 0.42); top.addColorStop(0, pal[0]); top.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = top; g.fillRect(0, 0, w, h * 0.45); g.restore();
  // soft highlight bloom
  const hl = g.createRadialGradient(w * 0.62, h * 0.6, 0, w * 0.62, h * 0.6, w * 0.9); hl.addColorStop(0, 'rgba(255,255,255,.10)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = hl; g.fillRect(0, 0, w, h);
}
function drawScreen() {
  const g = scrCanvas.getContext('2d'), w = SCR_W, h = SCR_H, s = PXMM;
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  const inset = (FRONT_D0 + 0.45) * s;
  g.save(); rrPath(g, inset, inset, w - 2 * inset, h - 2 * inset, (R - FRONT_D0 - 0.45) * s); g.clip();
  if (screenMode === 'off') {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#0b0c0d'); gr.addColorStop(1, '#030304'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  } else {
    drawWallpaper(g, w, h, finish.wall);
    if (screenMode === 'lock') {
      const F = '-apple-system, "SF Pro Display", "Helvetica Neue", Helvetica, Arial, sans-serif';
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 8;
      // status bar
      const sy = h * 0.03;
      g.font = '600 ' + (2.6 * s) + 'px ' + F;
      g.textAlign = 'left'; g.fillText('9:41', w * 0.12, sy + 1.0 * s);
      // signal / wifi / battery
      const bx = w * 0.84, by = sy - 0.4 * s;
      for (let i = 0; i < 4; i++) { const bh = (0.7 + i * 0.45) * s; g.fillRect(w * 0.70 + i * 0.95 * s, by + 1.9 * s - bh, 0.6 * s, bh); }
      g.lineWidth = 0.42 * s; g.strokeStyle = '#fff';
      for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(w * 0.785, by + 2.0 * s, (0.6 + i * 0.75) * s, -Math.PI * 0.75, -Math.PI * 0.25); g.stroke(); }
      rrPath(g, bx, by, 4.2 * s, 2.0 * s, 0.6 * s); g.lineWidth = 0.22 * s; g.stroke(); rrPath(g, bx + 0.35 * s, by + 0.35 * s, 3.5 * s, 1.3 * s, 0.35 * s); g.fill();
      g.textAlign = 'center';
      g.font = '600 ' + (3.3 * s) + 'px ' + F; g.fillText('Saturday, January 9', w / 2, h * 0.118);
      g.font = '700 ' + (18.5 * s) + 'px ' + F; g.fillText('9:41', w / 2, h * 0.215);
      g.shadowBlur = 0;
      // widgets
      const wy = h * 0.272, wr = 3.9 * s;
      [0.29, 0.5, 0.71].forEach((fx, i) => {
        const x = w * fx; g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.arc(x, wy, wr, 0, 7); g.fill();
        g.lineCap = 'round';
        if (i === 0) { g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 0.55 * s; g.beginPath(); g.arc(x, wy, wr * 0.74, Math.PI * 0.75, Math.PI * 2.25); g.stroke();
          g.strokeStyle = '#fff'; g.beginPath(); g.arc(x, wy, wr * 0.74, Math.PI * 0.75, Math.PI * 1.75); g.stroke();
          g.fillStyle = '#fff'; g.font = '700 ' + (2.2 * s) + 'px ' + F; g.fillText('72°', x, wy + 0.8 * s); g.font = '600 ' + (1.0 * s) + 'px ' + F; g.fillText('64   81', x, wy + 2.7 * s); }
        if (i === 1) { [[0.78, 0.82], [0.56, 0.7], [0.34, 0.9]].forEach(([k, f]) => { g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 0.55 * s; g.beginPath(); g.arc(x, wy, wr * k, 0, 7); g.stroke(); g.strokeStyle = '#fff'; g.beginPath(); g.arc(x, wy, wr * k, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); g.stroke(); }); }
        if (i === 2) { g.strokeStyle = '#fff'; g.lineWidth = 0.55 * s; g.beginPath(); g.arc(x, wy, wr * 0.74, 0, 7); g.stroke(); g.fillStyle = '#fff';
          rrPath(g, x - 1.3 * s, wy - 1.4 * s, 2.4 * s, 1.2 * s, 0.3 * s); g.fill(); g.font = '700 ' + (1.15 * s) + 'px ' + F; g.fillText('100%', x, wy + 1.7 * s); }
      });
      // torch + camera
      [[0.17, 'torch'], [0.83, 'cam']].forEach(([fx, k]) => {
        const x = w * fx, y = h * 0.893, r = 3.4 * s;
        g.fillStyle = 'rgba(20,30,25,.42)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
        g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = 0.3 * s;
        if (k === 'torch') { rrPath(g, x - 0.55 * s, y - 1.3 * s, 1.1 * s, 2.9 * s, 0.25 * s); g.fill(); g.fillRect(x - 0.75 * s, y - 1.6 * s, 1.5 * s, 0.6 * s); g.fillStyle = 'rgba(20,30,25,.9)'; g.fillRect(x - 0.12 * s, y - 0.4 * s, 0.24 * s, 0.6 * s); }
        else { rrPath(g, x - 1.5 * s, y - 0.9 * s, 3.0 * s, 2.1 * s, 0.4 * s); g.fill(); g.fillRect(x - 0.5 * s, y - 1.25 * s, 1.0 * s, 0.5 * s); g.fillStyle = 'rgba(20,30,25,.95)'; g.beginPath(); g.arc(x, y + 0.15 * s, 0.6 * s, 0, 7); g.fill(); }
      });
    }
    // home indicator
    g.fillStyle = 'rgba(255,255,255,.92)'; rrPath(g, w * 0.35, h * 0.963, w * 0.3, 0.55 * s, 0.27 * s); g.fill();
  }
  g.restore();
  // Dynamic Island
  g.fillStyle = '#000'; rrPath(g, w / 2 - 8.6 * s, 3.4 * s, 17.2 * s, 5.0 * s, 2.5 * s); g.fill();
  g.fillStyle = '#0b0d16'; g.beginPath(); g.arc(w / 2 + 6.0 * s, 5.9 * s, 1.05 * s, 0, 7); g.fill();
  screenTex.needsUpdate = true;
}

// ---------------- the phone ----------------
const phone = new THREE.Group(); scene.add(phone);
const P = {}; // exploding parts
const shadowy = m => { m.castShadow = true; m.receiveShadow = true; return m; };
const add = (parent, geo, mat, name) => { const m = shadowy(new THREE.Mesh(geo, mat)); if (name) m.name = name; parent.add(m); return m; };

// body (metal frame)
P.body = new THREE.Group(); phone.add(P.body);
add(P.body, plate(W, H, R, T, BEV, 14, 40), mFrame, 'frame');
// antenna bands
for (const sx of [-1, 1]) for (const yy of [H / 2 - 13, -H / 2 + 13]) {
  const m = add(P.body, new THREE.BoxGeometry(0.2, 1.1, T - 2 * BEV + 0.2), mAntenna); m.position.set(sx * (W / 2 + 0.005), yy, 0);
}
for (const sy of [-1, 1]) { const m = add(P.body, new THREE.BoxGeometry(1.1, 0.2, T - 2 * BEV + 0.2), mAntenna); m.position.set(sy * 14, sy * (H / 2 + 0.005), 0); }
// buttons
function sideButton(len, x, y, out = 0.55, h = 2.3) {
  const g = new THREE.ExtrudeGeometry(rrShape(h, len, h / 2), { depth: out, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.18, bevelSegments: 4, curveSegments: 16 });
  g.rotateY(Math.PI / 2 * Math.sign(x)); const m = add(P.body, g, mFrame); m.position.set(x, y, 0); return m;
}
// left (-x): Action, volume up, volume down
sideButton(7, -W / 2 - 0.35, H / 2 - 30); sideButton(12, -W / 2 - 0.35, H / 2 - 45); sideButton(12, -W / 2 - 0.35, H / 2 - 60);
// right (+x): side button, Camera Control
sideButton(19, W / 2 + 0.35 - 0.55, H / 2 - 48);
{ const cc = sideButton(15, W / 2 + 0.05 - 0.55, -H / 2 + 52, 0.55, 2.6); cc.material = mBlackGloss.clone(); cc.material.color.set(0x2c3a33); cc.material.roughness = 0.08; P.cc = cc; }
// bottom: USB-C + speaker holes + mic holes (shown as dark recesses)
{
  const port = new THREE.Mesh(new THREE.ShapeGeometry(rrShape(8.6, 2.9, 1.45), 16), mHole); port.rotation.x = Math.PI / 2; port.position.set(0, -H / 2 - 0.02, 0); P.body.add(port);
  const holeG = new THREE.CircleGeometry(0.55, 14);
  for (const side of [-1, 1]) for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(holeG, mHole); m.rotation.x = Math.PI / 2; m.position.set(side * (9.5 + i * 1.75), -H / 2 - 0.02, 0); P.body.add(m); }
  const m2 = new THREE.Mesh(holeG, mHole); m2.rotation.x = -Math.PI / 2; m2.position.set(-9, H / 2 + 0.02, 0); P.body.add(m2);
}

// front display (curved on all four edges)
P.display = new THREE.Group(); phone.add(P.display);
const mScreen = new THREE.MeshPhysicalMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: screenTex, emissiveIntensity: 1.0, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 0.55 });
add(P.display, ringSurface(0, 0, W, H, R, glassRings(FRONT_D0), T / 2 + GL), mScreen, 'screen').castShadow = false;
{ const bp = add(P.display, plate(W - 1.4, H - 1.4, R - 0.7, 0.7, 0.25, 3, 24), new THREE.MeshPhysicalMaterial({ color: 0x0c0d0e, roughness: 0.5, metalness: 0.4 })); bp.position.z = T / 2 - 0.45; }

// back assembly, authored as seen from the back (+z = outward from the back)
const back = new THREE.Group(); back.rotation.y = Math.PI; phone.add(back);
P.backGlass = new THREE.Group(); back.add(P.backGlass);
add(P.backGlass, ringSurface(0, 0, W, H, R, glassRings(BACK_D0), T / 2 + GL), mBack, 'backglass');
// plateau: rounded square raised from the glass with a smooth fillet
{
  const ds = []; const n = 22;
  for (let i = 0; i <= n; i++) ds.push(-PF + (PF + PRT) * (i / n));
  ds.push(PRT + 1.2);
  const rings = ds.map(d => ({ d, s: smooth((d + PF) / (PF + PRT)) }));
  const topZ = T / 2 + GL + PD;
  const zFn = (x, y, rg) => rg.top ? topZ : (glassZAt(x, y) + 0.015) * (1 - rg.s) + topZ * rg.s;
  const pg = ringSurface(PCX, PCY, PW, PH, PR, rings, topZ, W, H, zFn);
  pg.attributes.position.array.forEach((v, i, a) => { if (i % 3 === 2 && rings.length) {} });
  P.plateau = add(P.backGlass, pg, mPlat, 'plateau');
}
// Apple logo
const LOGO = 'M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-164-39.5c-76.5 0-103.7 40.8-165.9 40.8s-105.6-57-155.5-127C46.7 790.7 0 663 0 541.8c0-194.4 126.4-297.5 250.8-297.5 66.1 0 121.2 43.4 162.7 43.4 39.5 0 101.1-46 176.3-46 28.5 0 130.9 2.6 198.3 99.2zm-234-181.5c31.1-36.9 53.1-88.1 53.1-139.3 0-7.1-.6-14.3-1.9-20.1-50.6 1.9-110.8 33.7-147.1 75.8-28.5 32.4-55.1 83.6-55.1 135.5 0 7.8 1.3 15.6 1.9 18.1 3.2.6 8.4 1.3 13.6 1.3 45.4 0 102.5-30.4 135.5-71.3z';
{
  const data = new SVGLoader().parse('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 814 1000"><path d="' + LOGO + '"/></svg>');
  const shapes = []; data.paths.forEach(p => SVGLoader.createShapes(p).forEach(s => shapes.push(s)));
  const g = new THREE.ShapeGeometry(shapes, 24);
  const sc = 13.6 / 1000; g.scale(sc, -sc, 1); g.computeBoundingBox(); const bb = g.boundingBox;
  g.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, 0);
  // flip winding (scale -y)
  const idx = g.index.array; for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; }
  g.computeVertexNormals();
  const logo = new THREE.Mesh(g, mLogo); logo.position.set(0, -2, T / 2 + GL + 0.012); logo.receiveShadow = true; P.backGlass.add(logo);
}
// camera parts on the plateau
const plTop = T / 2 + GL + PD;
P.lenses = new THREE.Group(); back.add(P.lenses);
P.sensors = new THREE.Group(); P.backGlass.add(P.sensors);
function makeLens() {
  const g = new THREE.Group(); const Ro = LENS_R;
  add(g, lathe([[Ro + 0.45, 0], [Ro + 0.05, 0.2], [Ro, 0.5], [Ro, 1.25], [Ro - 0.22, 1.5], [Ro - 0.75, 1.5], [Ro - 0.95, 1.3], [Ro - 1.0, 0.9], [Ro - 1.0, 0.4]], 72), mRing);
  const inner = Ro - 1.0;
  add(g, lathe([[0.01, 0.3], [inner, 0.3]], 48), mBarrel);                                     // floor
  add(g, lathe([[inner, 0.3], [inner * 0.82, 0.55], [inner * 0.8, 0.75], [inner * 0.62, 0.62], [inner * 0.58, 0.7]], 64), mBarrel);
  const tr = (r, z, t = 0.07) => { const m = add(g, new THREE.TorusGeometry(r, t, 8, 64), mBarrelRing); m.position.z = z; };
  tr(inner * 0.8, 0.76, 0.06); tr(inner * 0.66, 0.66, 0.05); tr(inner * 0.5, 0.7, 0.05);
  const el = add(g, new THREE.SphereGeometry(inner * 0.46, 40, 16, 0, Math.PI * 2, 0, 0.55), mElement); el.rotation.x = Math.PI / 2; el.position.z = 0.75 - inner * 0.46 * Math.cos(0.55) + 0.05;
  const pu = add(g, new THREE.CircleGeometry(inner * 0.16, 32), mPupil); pu.position.z = 0.9;
  const cov = new THREE.Mesh(new THREE.SphereGeometry(40, 64, 8, 0, Math.PI * 2, 0, Math.asin((inner + 0.05) / 40)), mLensCover);
  cov.rotation.x = Math.PI / 2; cov.position.z = 1.3 - 40 + 0.15; cov.renderOrder = 5; g.add(cov);
  return g;
}
const lensProto = makeLens();
LENSES.forEach(([x, y], i) => { const l = i === 0 ? lensProto : lensProto.clone(); l.position.set(x, y, plTop - 0.02); P.lenses.add(l); });
// flash
{ const g = new THREE.Group(); g.position.set(FLASH[0], FLASH[1], plTop);
  add(g, lathe([[3.25, 0], [3.0, 0.3], [2.75, 0.32], [2.65, 0.2]], 48), mRing); const d = add(g, new THREE.CircleGeometry(2.66, 40), mFlash); d.position.z = 0.2; P.sensors.add(g); }
// LiDAR
{ const g = new THREE.Group(); g.position.set(LIDAR[0], LIDAR[1], plTop);
  const d = add(g, new THREE.CylinderGeometry(3.5, 3.6, 0.3, 48), mBlackGloss); d.rotation.x = Math.PI / 2; d.position.z = 0.1; P.sensors.add(g); }
// mic
{ const d = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), mHole); d.position.set(MIC[0], MIC[1], plTop + 0.01); P.sensors.add(d); }

// internals (only visible when exploded)
P.internals = new THREE.Group(); P.internals.name = 'internals'; phone.add(P.internals); P.internals.visible = false;
function labelTex(lines, bg, fg, w = 512, h = 256) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center';
  lines.forEach(([t, sz, y]) => { g.font = '700 ' + sz + 'px -apple-system, Helvetica, Arial'; g.fillText(t, w / 2, y); });
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx;
}
{
  const bat = new THREE.Mesh(plate(56, 92, 5, 4.2, 0.8, 4, 12), [
    new THREE.MeshPhysicalMaterial({ color: 0x1c1d20, roughness: 0.5, metalness: 0.3, map: labelTex([['6,000 mAh', 64, 120], ['rumoured battery', 30, 170]], '#1c1d20', '#e8e8ea') }),
    new THREE.MeshStandardMaterial({ color: 0x2a2b2e, roughness: 0.6 })]);
  // map only front cap; ExtrudeGeometry groups: 0 = caps, 1 = sides
  bat.geometry.computeBoundingBox();
  { const uv = bat.geometry.attributes.uv, p = bat.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 56 + 0.5, p.getY(i) / 92 + 0.5); }
  bat.position.set(0, -22, 0); bat.rotation.y = Math.PI; shadowy(bat); P.internals.add(bat);
  const pcbMat = new THREE.MeshPhysicalMaterial({ color: 0x1d3b2c, roughness: 0.45, metalness: 0.2 });
  const pcb = add(P.internals, plate(54, 30, 4, 1.2, 0.3, 2, 8), pcbMat); pcb.position.set(0, 48, 0);
  const chip = new THREE.Mesh(new THREE.BoxGeometry(13, 13, 1.2), [0, 1, 2, 3].map(() => new THREE.MeshStandardMaterial({ color: 0x8a8d92, metalness: 0.8, roughness: 0.3 })).concat([
    new THREE.MeshStandardMaterial({ color: 0x9c9fa5, metalness: 0.85, roughness: 0.28 }),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.7, roughness: 0.3, map: labelTex([['A21 Pro', 92, 140], ['rumoured', 34, 200]], '#a3a6ab', '#1b1c1f', 512, 512) })]));
  chip.position.set(-8, 48, -1.2); chip.rotation.y = Math.PI; shadowy(chip); P.internals.add(chip);
  for (const [x, y] of [[-17, 52], [6, 56], [14, 44], [-20, 40]]) { const b = add(P.internals, new THREE.BoxGeometry(5, 3.5, 1.2), new THREE.MeshStandardMaterial({ color: 0x2b2d31, metalness: 0.5, roughness: 0.4 })); b.position.set(x, y, -1.0); }
  // camera modules behind the lenses (back coords mirrored to phone x)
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
  mFrame.color.set(finish.frame); mBack.color.set(finish.back); mPlat.color.set(finish.plat); mLogo.color.set(finish.logo); mRing.color.set(finish.ring);
  mBack.sheenColor.set(finish.ring);
  if (P.cc) P.cc.material.color.set(finish.plat).lerp(new THREE.Color(finish.frame), 0.35);
  drawScreen();
  document.querySelectorAll('.sw').forEach(b => b.classList.toggle('on', b.dataset.id === finish.id));
}

// ---------------- reflection & duo ----------------
let duo = null;
function buildDuo() {
  if (duo) return duo;
  duo = phone.clone(true); duo.visible = false; scene.add(duo); return duo;
}
function rebuildReflection() {
  reflGroup.clear();
  if (explodeT > 0.01) return;
  for (const src of [phone, duo]) { if (!src || !src.visible) continue; const c = src.clone(true); c.traverse(o => { o.castShadow = false; o.receiveShadow = false; }); reflGroup.add(c); }
}

// ---------------- hotspots ----------------
const HOT = [
  { id: 'plateau', label: 'Camera plateau', title: 'Big square camera plateau', kind: 's', text: 'A large, nearly square plateau across the top of the back. It is darker and glossier than the glass, and it blends in with a soft fillet rather than a hard step.', at: [PCX + 10, PCY - PH / 2 + 3.6, plTop], part: 'backGlass', face: 'back' },
  { id: 'lens', label: '17nm camera tech', title: 'Triple camera, new 17nm sensor tech', kind: 'r', text: 'Three big lenses in a triangle: top-left, middle-right and bottom-left. A less certain rumour says the sensors use a new 17nm process for better low light and lower power.', at: [LENSES[1][0], LENSES[1][1], plTop + 1.6], part: 'lenses', face: 'back' },
  { id: 'lidar', label: 'Flash, mic, LiDAR', title: 'Flash, microphone and LiDAR', kind: 's', text: 'Down the right of the plateau: the True Tone flash, a tiny microphone hole and the LiDAR scanner.', at: [LIDAR[0], LIDAR[1], plTop + 0.3], part: 'backGlass', face: 'back', left: true },
  { id: 'backglass', label: 'Curved glass back', title: 'Curved glass back', kind: 's', text: 'Frosted green glass that curves into the metal frame on every edge, with a darker gloss Apple logo.', at: [-W / 2 + 6, -40, T / 2 + GL - 0.05], part: 'backGlass', face: 'back' },
  { id: 'frame', label: 'Titanium frame', title: 'Titanium frame and ceramic parts', kind: 'r', text: 'The renders show a polished green metal band. Less certain rumours say it is titanium, with ceramic parts in the body.', at: [W / 2 + 0.1, -10, 0], n: [1, 0, 0], part: 'body' },
  { id: 'buttons', label: 'Side buttons', title: 'Side buttons', kind: 's', text: 'Action button and volume on the left edge, the side button and Camera Control on the right, following current iPhones.', at: [-W / 2 - 0.9, H / 2 - 45, 0], n: [-1, 0, 0], part: 'body', left: true },
  { id: 'screen', label: 'Curved screen', title: 'Curved screen, new Ceramic Shield', kind: 'r', text: 'The display curves over all four edges, with nearly invisible bezels. A less certain rumour says it gets a new, tougher Ceramic Shield.', at: [W / 2 - 1.4, -30, edgeZ(1.4) + GL], n: [0.6, 0, 0.8], part: 'display' },
  { id: 'island', label: 'Dynamic Island', title: 'Dynamic Island', kind: 's', text: 'The pill-shaped Dynamic Island stays at the top of the screen in the renders.', at: [0, H / 2 - 6.2, T / 2 + GL], n: [0, 0, 1], part: 'display' },
  { id: 'battery', label: '6,000 mAh battery', title: '6,000 mAh battery', kind: 'r', text: 'A less certain rumour. It would be the biggest iPhone battery so far. The battery shown here is a simplified stand-in.', at: [0, -22, -2.2], n: [0, 0, -1], part: 'internals', exploded: true },
  { id: 'chip', label: 'A21 Pro chip', title: 'A21 Pro chip', kind: 'r', text: 'A less certain rumour: the A21 Pro, likely on a 2nm-class process. The board shown is a simplified stand-in.', at: [8, 48, -1.9], n: [0, 0, -1], part: 'internals', exploded: true, left: true },
];
const hotLayer = document.body; let showHot = true;
HOT.forEach(h => {
  const el = document.createElement('div'); el.className = 'hot' + (h.kind === 'r' ? ' r' : '') + (h.left ? ' left' : '');
  el.innerHTML = '<div class="dot"></div><div class="tag">' + h.label + '</div>';
  el.addEventListener('click', e => { e.stopPropagation(); openInfo(h); });
  hotLayer.appendChild(el); h.el = el;
  const a = new THREE.Object3D(); a.position.set(...h.at);
  const parentGroup = P[h.part];
  if (h.face === 'back') { const b = new THREE.Object3D(); b.position.set(h.at[0], h.at[1], h.at[2] + 5); parentGroup.add(b); h.tip = b; }
  else { const b = new THREE.Object3D(); const n = h.n; b.position.set(h.at[0] + n[0] * 5, h.at[1] + n[1] * 5, h.at[2] + n[2] * 5); parentGroup.add(b); h.tip = b; }
  parentGroup.add(a); h.anchor = a;
});
function openInfo(h) {
  const i = $('info'); i.style.display = 'block';
  i.querySelector('em').textContent = h.kind === 'r' ? 'Less certain rumour' : 'From the renders';
  i.querySelector('em').className = h.kind;
  i.querySelector('b').textContent = h.title; i.querySelector('span').textContent = h.text;
}
$('info').querySelector('button').onclick = () => $('info').style.display = 'none';
const _v = new THREE.Vector3(), _t = new THREE.Vector3(), _c = new THREE.Vector3();
function updateHotspots() {
  const rect = canvas.getBoundingClientRect();
  camera.getWorldPosition(_c);
  for (const h of HOT) {
    const show = showHot && !compareOpen && curView !== 'duo' && (h.exploded ? explodeT > 0.6 : true) && phone.visible;
    if (!show) { h.el.style.display = 'none'; continue; }
    h.anchor.getWorldPosition(_v); h.tip.getWorldPosition(_t);
    const n = _t.clone().sub(_v).normalize(); const toCam = _c.clone().sub(_v).normalize();
    if (n.dot(toCam) < 0.12) { h.el.style.display = 'none'; continue; }
    _v.project(camera);
    if (_v.z > 1 || Math.abs(_v.x) > 1 || Math.abs(_v.y) > 1) { h.el.style.display = 'none'; continue; }
    const x = (_v.x * 0.5 + 0.5) * rect.width, y = (-_v.y * 0.5 + 0.5) * rect.height;
    if (curBand && (y > curBand.b - 4 || y < curBand.t - 20 || x > curBand.r)) { h.el.style.display = 'none'; continue; }
    h.el.style.display = 'flex';
    h.el.style.transform = 'translate(' + (h.left ? x - h.el.offsetWidth + 8 : x - 8) + 'px,' + (y - 8) + 'px)';
  }
}

// ---------------- framing / views ----------------
function band() {
  const top = $('top').getBoundingClientRect(), pan = $('panel').getBoundingClientRect();
  const W_ = innerWidth, H_ = innerHeight;
  if (W_ >= 900) return { l: 0, r: pan.left - 10, t: top.bottom * 0.6, b: H_ };
  const t = top.bottom + 4, b = Math.max(t + 100, pan.top + 18);
  return { l: 0, r: W_, t, b };
}
let curBand = null;
function applyFraming() {
  const bd = curBand = band(); const W_ = innerWidth, H_ = innerHeight;
  camera.aspect = W_ / H_;
  const cx = (bd.l + bd.r) / 2, cy = (bd.t + bd.b) / 2;
  camera.setViewOffset(W_, H_, W_ / 2 - cx, H_ / 2 - cy, W_, H_);
  camera.updateProjectionMatrix();
}
function fitDist(fh, fw) {
  const bd = curBand || band(); const th = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const bh = (bd.b - bd.t) / innerHeight, bw = (bd.r - bd.l) / innerWidth;
  const dH = fh / (2 * th * bh), dW = fw / (2 * th * camera.aspect * bw);
  return Math.max(dH, dW);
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
};
let tween = null, curView = 'hero';
function setView(name, instant = false) {
  const v = V[name]; if (!v) return; curView = name;
  setDuo(!!v.duo);
  const d = fitDist(v.fh, v.fw);
  const dir = new THREE.Vector3(...v.dir).normalize();
  const tgt = new THREE.Vector3(...v.tgt);
  const pos = tgt.clone().addScaledVector(dir, d);
  document.querySelectorAll('#views .b').forEach(b => b.classList.toggle('on', b.dataset.view === name));
  if (instant) { camera.position.copy(pos); controls.target.copy(tgt); controls.update(); tween = null; return; }
  tween = { t: 0, p0: camera.position.clone(), p1: pos, q0: controls.target.clone(), q1: tgt };
}
function setDuo(on) {
  if (on) {
    buildDuo(); duo.visible = true;
    phone.position.set(-38, 0, 0); phone.rotation.set(0, Math.PI - 0.32, 0);
    duo.position.set(38, 0, 0); duo.rotation.set(0, -0.3, 0);
    duo.traverse(o => { if (o.name === 'internals') o.visible = false; });
  } else {
    if (duo) duo.visible = false;
    phone.position.set(0, 0, 0); phone.rotation.set(0, 0, 0);
  }
  rebuildReflection();
}

// ---------------- UI ----------------
const sw = $('swatches');
FINISHES.forEach(f => { const b = document.createElement('button'); b.className = 'sw'; b.dataset.id = f.id; b.innerHTML = '<i style="background:' + f.sw + '"></i>' + f.name; b.onclick = () => { setFinish(f.id); if (duo) { scene.remove(duo); duo = null; if (curView === 'duo') setDuo(true); } rebuildReflection(); toast(f.name); }; sw.appendChild(b); });
document.querySelectorAll('#views .b').forEach(b => b.onclick = () => { if (explodeTarget) toggleExplode(false); setView(b.dataset.view); });
let toastT; function toast(s) { const t = $('toast'); t.textContent = s; t.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => t.style.opacity = 0, 1400); }
$('tRotate').onclick = e => { controls.autoRotate = !controls.autoRotate; e.currentTarget.classList.toggle('on', controls.autoRotate); if (controls.autoRotate && (curView === 'duo')) setView('hero'); };
function toggleExplode(on) {
  explodeTarget = on ? 1 : 0; $('tExplode').classList.toggle('on', on); $('explodeRow').style.display = on ? 'flex' : 'none'; $('explodeSlider').value = 100;
  if (on) { setDuo(false); setView('exploded'); } else if (curView === 'exploded') setView('hero');
}
$('tExplode').onclick = () => toggleExplode(!explodeTarget);
$('explodeSlider').oninput = e => { explodeTarget = e.target.value / 100; };
$('tLabels').onclick = e => { showHot = !showHot; e.currentTarget.classList.toggle('on', showHot); if (!showHot) $('info').style.display = 'none'; };
const MODES = ['lock', 'wall', 'off'], MODE_LBL = { lock: 'Screen: lock', wall: 'Screen: wallpaper', off: 'Screen: off' };
function setScreen(m) { screenMode = m; drawScreen(); $('tScreen').textContent = MODE_LBL[m]; $('tScreen').classList.toggle('on', m !== 'lock'); }
$('tScreen').onclick = () => setScreen(MODES[(MODES.indexOf(screenMode) + 1) % 3]);
let dark = false;
$('tLight').onclick = e => {
  dark = !dark; document.body.classList.toggle('dark', dark); e.currentTarget.textContent = dark ? 'Studio: dark' : 'Studio: light';
  scene.environment = dark ? envDark : envLight; scene.background = (dark ? bgDark : bgLight).clone(); fade.material.color.copy(dark ? bgDark : bgLight);
  shadowFloor.material.opacity = dark ? 0.5 : 0.22; key.intensity = dark ? 1.2 : 1.7; renderer.toneMappingExposure = dark ? 1.05 : 1.0;
};
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('.sheetwrap').classList.remove('on'));
document.querySelectorAll('.sheetwrap').forEach(s => s.addEventListener('click', e => { if (e.target === s) s.classList.remove('on'); }));
$('btnNotes').onclick = () => $('notes').classList.add('on');
$('btnSpecs').onclick = () => $('specs').classList.add('on');

// compare
let compareOpen = false;
const CMP = [
  { id: 'hero', name: 'Front + back', img: 'ref-hero.jpg', view: 'duo' },
  { id: 'back', name: 'Back close-up', img: 'ref-back.jpg', view: 'render' },
  { id: 'rum', name: 'Edges', img: 'ref-rumored.jpg', view: 'corner' },
];
V.corner = { dir: [0.5, -0.25, 0.83], tgt: [0, -H / 2 + 34, 0], fh: 80, fw: 80 };
function snapshot(view) {
  const save = { p: camera.position.clone(), q: controls.target.clone(), v: curView, rot: controls.autoRotate, e: explodeTarget };
  controls.autoRotate = false; explodeT = 0; applyExplode(0);
  // square-ish offscreen framing: use full canvas, no panel offset
  const ow = innerWidth, oh = innerHeight;
  const sz = Math.min(ow, oh);
  curBand = { l: (ow - sz) / 2, r: (ow + sz) / 2, t: (oh - sz) / 2, b: (oh + sz) / 2 };
  camera.clearViewOffset(); camera.updateProjectionMatrix();
  setView(view, true); renderer.render(scene, camera);
  const src = canvas.toDataURL('image/jpeg', 0.9);
  // crop to the centred square
  const img = new Image(); img.src = src;
  const prev = save;
  applyFraming(); explodeT = prev.e; applyExplode(prev.e);
  setView(prev.v === 'duo' && view !== 'duo' ? 'hero' : prev.v, true); camera.position.copy(prev.p); controls.target.copy(prev.q); controls.update(); controls.autoRotate = prev.rot;
  return new Promise(res => img.onload = () => { const c = document.createElement('canvas'); const s = Math.min(img.width, img.height); c.width = c.height = Math.min(1100, s);
    c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.9)); });
}
async function showCompare(i) {
  const c = CMP[i];
  document.querySelectorAll('#cmpTabs .b').forEach((b, k) => b.classList.toggle('on', k === i));
  $('cmpRefImg').src = c.img;
  $('cmpModelImg').src = await snapshot(c.view);
}
CMP.forEach((c, i) => { const b = document.createElement('button'); b.className = 'b'; b.textContent = c.name; b.onclick = () => showCompare(i); $('cmpTabs').appendChild(b); });
$('tCompare').onclick = () => { compareOpen = true; $('compare').classList.add('on'); showCompare(0); };
$('cmpClose').onclick = () => { compareOpen = false; $('compare').classList.remove('on'); };
canvas.addEventListener('pointerdown', () => { tween = null; });

// ---------------- loop ----------------
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight, false); applyFraming(); });
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  if (tween) {
    tween.t = Math.min(1, tween.t + dt / 0.9); const k = 1 - Math.pow(1 - tween.t, 3);
    camera.position.lerpVectors(tween.p0, tween.p1, k); controls.target.lerpVectors(tween.q0, tween.q1, k);
    if (tween.t >= 1) tween = null;
  }
  if (Math.abs(explodeT - explodeTarget) > 0.001) {
    explodeT += (explodeTarget - explodeT) * Math.min(1, dt * 5); applyExplode(explodeT);
    if (reflGroup.children.length && explodeT > 0.01) reflGroup.clear();
    if (Math.abs(explodeT - explodeTarget) <= 0.001 && explodeTarget === 0) { explodeT = 0; applyExplode(0); rebuildReflection(); }
  }
  controls.update();
  const below = camera.position.y < floorY + 2;
  floorGroup.visible = !below; reflGroup.visible = !below;
  renderer.render(scene, camera);
  updateHotspots();
  requestAnimationFrame(frame);
}
setFinish('green');
applyFraming();
setView('hero', true);
rebuildReflection();
const q = new URLSearchParams(location.search);
if (q.get('view')) setView(q.get('view'), true);
frame();
setTimeout(() => { $('load').classList.add('hide'); window.__ready = true; }, 300);
window.__iphone = { setView, setFinish, setScreen, toggleExplode, showCompare, setExplode: e => { explodeTarget = explodeT = e; applyExplode(e); }, openInfo: id => openInfo(HOT.find(h => h.id === id)), camera, controls, scene };
