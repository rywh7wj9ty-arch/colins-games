import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { LOGO } from './logo.js';

const $ = id => document.getElementById(id);
const canvas = $('c');
const params = new URLSearchParams(location.search);
if (params.has('clean')) document.body.classList.add('clean');
const isMobile = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 600;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isMobile ? 2 : 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const maxAniso = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, innerWidth / innerHeight, 2, 8000);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.minDistance = 40; controls.maxDistance = 1600;
controls.autoRotateSpeed = 1.4; controls.enablePan = true;

// ---------------------------------------------------------------------------
// Specs. Sources: Apple UK tech specs for iPhone 16 Pro (support.apple.com/en-gb/121031)
// and iPhone Air (apple.com/iphone-air/specs). £1 coin: Royal Mint (23.43 mm, 2.80 mm, 8.75 g).
// Model details that Apple does not publish (corner radii, camera sizes and positions,
// button positions, plateau and bump heights) are measured from reference drawings and
// photos and are marked as estimates in the About panel.
// ---------------------------------------------------------------------------
const COIN = { d: 23.43, t: 2.80, g: 8.75 };

const PRO_FINISHES = [
  { id: 'natural', name: 'Natural Titanium', frame: 0xb9b2a8, back: 0xc3bcb1, ring: 0xd8d2c8, logo: 0xa39c92, sw: 'linear-gradient(135deg,#e2dcd3,#a9a298)' },
  { id: 'desert', name: 'Desert Titanium', frame: 0xc9ad90, back: 0xd2b99c, ring: 0xe2cdb4, logo: 0xb59a7e, sw: 'linear-gradient(135deg,#ecd3b8,#b8936f)' },
  { id: 'black', name: 'Black Titanium', frame: 0x3e3d3f, back: 0x3a3837, ring: 0x555457, logo: 0x262527, sw: 'linear-gradient(135deg,#5d5c5f,#232224)' },
  { id: 'white', name: 'White Titanium', frame: 0xe3e1dc, back: 0xeceae5, ring: 0xf4f3f0, logo: 0xc9c7c2, sw: 'linear-gradient(135deg,#ffffff,#d3d1cc)' },
];
const AIR_FINISHES = [
  { id: 'sky', name: 'Sky Blue', frame: 0x8fa3b8, back: 0xa9b8c8, plat: 0xb2c0cf, ring: 0xc9d5e2, logo: 0x8b9bad, sw: 'linear-gradient(135deg,#d6e4f1,#8ea6bd)' },
  { id: 'cloud', name: 'Cloud White', frame: 0xd9dbe0, back: 0xe6e6e8, plat: 0xe9e9eb, ring: 0xf2f2f4, logo: 0xc8c8cc, sw: 'linear-gradient(135deg,#ffffff,#d5d6da)' },
  { id: 'gold', name: 'Light Gold', frame: 0xd8c39c, back: 0xe3d3b4, plat: 0xe6d7ba, ring: 0xefe2c8, logo: 0xc4b08c, sw: 'linear-gradient(135deg,#f6e8cc,#cdb488)' },
  { id: 'black', name: 'Space Black', frame: 0x3a3b3f, back: 0x2b2b2e, plat: 0x1d1d20, ring: 0x4a4b50, logo: 0x1a1a1c, sw: 'linear-gradient(135deg,#55565b,#141416)' },
];

// Button positions measured from the front-view reference drawings (distance from the top edge, mm). Estimates.
const MODELS = {
  pro: {
    id: 'pro', name: 'iPhone 16 Pro', short: '16 Pro', W: 71.5, H: 149.6, T: 8.25, R: 12.0, weight: 199,
    screenInset: 2.7, finishes: PRO_FINISHES,
    island: { w: 20.9, h: 6.2, top: 4.5 },
    buttons: { action: [28.8, 6.4], volUp: [40.3, 10.7], volDown: [54.7, 10.7], side: [47.8, 17.8], camCtrl: [104.5, 19.0] },
    bump: 3.6, // estimated camera bump height above the back glass
  },
  air: {
    id: 'air', name: 'iPhone Air', short: 'Air', W: 74.7, H: 156.2, T: 5.64, R: 13.2, weight: 165,
    screenInset: 2.75, finishes: AIR_FINISHES,
    island: { w: 20.4, h: 5.6, top: 6.2 },
    buttons: { action: [30.6, 7.0], volUp: [42.6, 11.2], volDown: [56.8, 11.2], side: [46.4, 17.6], camCtrl: [104.0, 19.0] },
    plateau: { margin: 3.2, top: 3.4, h: 27.2, depth: 4.0 }, // estimated from photos
  },
};

// ---------------- helpers ----------------
function rrShape(w, h, r, path = new THREE.Shape()) {
  const x = -w / 2, y = -h / 2; r = Math.min(r, w / 2 - 0.01, h / 2 - 0.01);
  path.moveTo(x + r, y); path.lineTo(x + w - r, y); path.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  path.lineTo(x + w, y + h - r); path.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  path.lineTo(x + r, y + h); path.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(x, y + r); path.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return path;
}
// rounded rectangle plate, centred on z, with rounded (bevelled) edges
function plate(w, h, r, thick, bevel, cseg = 24) {
  bevel = Math.min(bevel, thick / 2 - 0.01);
  const g = new THREE.ExtrudeGeometry(rrShape(w - 2 * bevel, h - 2 * bevel, Math.max(0.2, r - bevel)), {
    depth: Math.max(0.01, thick - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: cseg });
  g.translate(0, 0, -(thick - 2 * bevel) / 2); g.computeVertexNormals(); return g;
}
function rrFlat(w, h, r) { return new THREE.ShapeGeometry(rrShape(w, h, r), 24); }
const latheZ = (pts, seg = 72) => { const g = new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), seg); g.rotateX(-Math.PI / 2); return g; };
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t;
}
const logoPath = new Path2D(LOGO);
function drawLogo(g, cx, cy, hgt, col) { const s = hgt / 1000; g.save(); g.translate(cx - 407 * s, cy - 500 * s); g.scale(s, s); g.fillStyle = col; g.fill(logoPath); g.restore(); }
const FONT = '-apple-system, "SF Pro Display", "Helvetica Neue", Helvetica, Arial, sans-serif';
const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

// ---------------- studio ----------------
const pmrem = new THREE.PMREMGenerator(renderer);
{
  const s = new THREE.Scene(); s.background = new THREE.Color(0x15161c);
  const box = (w, h, x, y, z, inten, col) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })); m.material.color.multiplyScalar(inten); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  box(18, 36, -30, 14, 24, 4.0, 0xfff1e2);   // big soft key, front left
  box(10, 30, 32, 8, 16, 2.4, 0xdfe8ff);     // cool fill, right
  box(40, 10, 0, 40, 4, 3.0, 0xffffff);      // top strip
  box(36, 18, 0, 20, -34, 2.2, 0xffe8d2);    // back light
  box(6, 40, -40, 0, -10, 1.6, 0xffffff);    // edge strip for metal highlights
  box(6, 40, 40, 0, -6, 1.4, 0xe8f0ff);
  scene.environment = pmrem.fromScene(s, 0.04).texture;
  scene.environmentIntensity = 0.95;
}
// backdrop: deep studio gradient with a soft glow behind the phones
const bgTex = canvasTex(16, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1b1d26'); gr.addColorStop(0.45, '#101118'); gr.addColorStop(1, '#06070a'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
scene.background = bgTex;
const glowTex = canvasTex(512, 512, g => { const gr = g.createRadialGradient(256, 256, 10, 256, 256, 256); gr.addColorStop(0, 'rgba(120,130,170,.34)'); gr.addColorStop(0.5, 'rgba(70,76,110,.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 512, 512); });
const glow = new THREE.Mesh(new THREE.PlaneGeometry(900, 700), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false }));
glow.position.set(0, 90, -400); scene.add(glow);

// floor: dark glossy studio floor
const floorMat = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.55, metalness: 0.2, envMapIntensity: 0.06 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), floorMat);
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const shadowTex = canvasTex(256, 256, g => { const gr = g.createRadialGradient(128, 128, 4, 128, 128, 126); gr.addColorStop(0, 'rgba(0,0,0,.75)'); gr.addColorStop(0.55, 'rgba(0,0,0,.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); });

const key = new THREE.DirectionalLight(0xfff0e0, 1.6);
key.position.set(-120, 420, 220); key.castShadow = true; key.shadow.intensity = 0.6;
key.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
Object.assign(key.shadow.camera, { left: -220, right: 220, top: 220, bottom: -220, near: 50, far: 1200 });
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.4; key.shadow.radius = 8;
scene.add(key);
const rim = new THREE.DirectionalLight(0xdfe8ff, 0.7); rim.position.set(260, 180, -260); scene.add(rim);
scene.add(new THREE.HemisphereLight(0xdfe4f0, 0x202028, 0.35));

// ---------------- textures for screens, backs ----------------
function screenTexture(M) {
  const px = 9, w = Math.round(M.W * px), h = Math.round(M.H * px);
  return canvasTex(w, h, (g) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    if (M.id === 'pro') { gr.addColorStop(0, '#3b2a4a'); gr.addColorStop(0.45, '#8a4a5a'); gr.addColorStop(1, '#e0a060'); }
    else { gr.addColorStop(0, '#0f2a4a'); gr.addColorStop(0.5, '#2d6a9a'); gr.addColorStop(1, '#9fd0ea'); }
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // soft flowing shapes
    for (let i = 0; i < 5; i++) { g.beginPath(); const cx = w * (0.2 + 0.15 * i), cy = h * (0.35 + 0.1 * Math.sin(i * 1.7));
      const rg = g.createRadialGradient(cx, cy, 5, cx, cy, w * 0.55); rg.addColorStop(0, 'rgba(255,255,255,.16)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.arc(cx, cy, w * 0.55, 0, 7); g.fill(); }
    g.fillStyle = '#fff'; g.textAlign = 'center';
    g.font = '500 ' + Math.round(w * 0.07) + 'px ' + FONT; g.fillText('Friday 26 December', w / 2, h * 0.13);
    g.font = '600 ' + Math.round(w * 0.25) + 'px ' + FONT; g.fillText('9:41', w / 2, h * 0.245);
    // Dynamic Island
    const I = M.island, iw = I.w * px, ih = I.h * px, iy = (I.top + M.screenInset * 0.0) * px - M.screenInset * px + 0;
    const top = I.top * px - (M.screenInset) * px + 1.0 * px;
    g.fillStyle = '#000'; g.beginPath(); g.roundRect(w / 2 - iw / 2, top, iw, ih, ih / 2); g.fill();
    // front camera lens in the island (right side)
    g.fillStyle = '#0b0f1a'; g.beginPath(); g.arc(w / 2 + iw / 2 - ih * 0.5, top + ih / 2, ih * 0.27, 0, 7); g.fill();
    g.fillStyle = '#1d2c55'; g.beginPath(); g.arc(w / 2 + iw / 2 - ih * 0.5, top + ih / 2, ih * 0.13, 0, 7); g.fill();
    // home indicator
    g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.roundRect(w / 2 - w * 0.17, h - 3.2 * px, w * 0.34, 0.9 * px, 0.45 * px); g.fill();
    // bottom shortcuts
    for (const x of [w * 0.17, w * 0.83]) { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(x, h - 9 * px, 3.6 * px, 0, 7); g.fill(); }
  });
}
function backTexture(M, logoCol) {
  const px = 9, w = Math.round(M.W * px), h = Math.round(M.H * px);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.clearRect(0, 0, w, h);
  drawLogo(g, w / 2, h * 0.47, 17 * px, logoCol);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
  return { tex: t, canvas: c, ctx: g, px };
}

// ---------------- phone builder ----------------
const pickables = [];
function buildPhone(M) {
  const P = { M, group: new THREE.Group(), mats: [], finish: M.finishes[0] };
  const g = P.group; scene.add(g);
  const { W, H, T, R } = M;
  const F = P.finish;
  const mFrame = new THREE.MeshPhysicalMaterial({ color: F.frame, metalness: 1, roughness: M.id === 'pro' ? 0.32 : 0.2, clearcoat: 0.3, clearcoatRoughness: 0.2, envMapIntensity: 1.3 });
  const mBack = new THREE.MeshPhysicalMaterial({ color: F.back, metalness: 0, roughness: M.id === 'pro' ? 0.55 : 0.32, clearcoat: M.id === 'pro' ? 0.2 : 0.8, clearcoatRoughness: 0.3, envMapIntensity: 0.8 });
  const mPlat = new THREE.MeshPhysicalMaterial({ color: F.plat || F.back, metalness: 0.05, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2, envMapIntensity: 0.9 });
  const mRing = new THREE.MeshPhysicalMaterial({ color: F.ring, metalness: 1, roughness: 0.2, clearcoat: 0.6, envMapIntensity: 1.4 });
  const mGlass = new THREE.MeshPhysicalMaterial({ color: 0x020203, metalness: 0, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.2 });
  const mScreen = new THREE.MeshBasicMaterial({ map: screenTexture(M), toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const mLensGlass = new THREE.MeshPhysicalMaterial({ color: 0x05070c, metalness: 0.1, roughness: 0.02, clearcoat: 1, envMapIntensity: 1.4 });
  const mLensEl = new THREE.MeshPhysicalMaterial({ color: 0x0a0c1a, metalness: 0.3, roughness: 0.04, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [200, 600] });
  const mLensRing = new THREE.MeshPhysicalMaterial({ color: 0x1a1a1e, metalness: 0.9, roughness: 0.25 });
  const mDark = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.5, metalness: 0.3 });
  const mFlash = new THREE.MeshPhysicalMaterial({ color: 0xf3ecd8, roughness: 0.25, clearcoat: 1 });
  Object.assign(P, { mFrame, mBack, mPlat, mRing, mGlass, mScreen });

  const add = (geo, mat, o = {}) => { const m = new THREE.Mesh(geo, mat); if (o.pos) m.position.set(...o.pos); if (o.rot) m.rotation.set(...o.rot); m.castShadow = o.shadow !== false; m.receiveShadow = true; if (o.order) m.renderOrder = o.order; (o.parent || g).add(m); if (o.part) { m.userData = { phone: M.id, part: o.part }; pickables.push(m); } return m; };

  // titanium frame (body). Bevel gives the polished rounded edge.
  add(plate(W, H, R, T, Math.min(1.6, T * 0.28)), mFrame, { part: 'frame' });
  // antenna bands: thin lines across the frame near top and bottom (seen on the sides)
  const mBand = new THREE.MeshStandardMaterial({ color: new THREE.Color(F.frame).multiplyScalar(0.55), roughness: 0.5, metalness: 0.4 });
  P.mBand = mBand;
  for (const yy of [H / 2 - 16, -H / 2 + 16]) for (const sx of [-1, 1]) {
    add(new THREE.BoxGeometry(0.5, 0.9, T * 0.62), mBand, { pos: [sx * (W / 2 + 0.01), yy, 0], shadow: false });
  }

  // front: black glass border + display
  const gi = 0.55; // metal rim visible around the glass
  const GW = W - 2 * gi, GH = H - 2 * gi, GR = R - gi;
  add(rrFlat(GW, GH, GR), mGlass, { pos: [0, 0, T / 2 + 0.03], shadow: false, part: 'front' });
  const si = M.screenInset;
  const SW = W - 2 * si, SH = H - 2 * si, SR = R - si;
  const scr = add(rrFlat(SW, SH, SR), mScreen, { pos: [0, 0, T / 2 + 0.06], shadow: false, part: 'screen', order: 1 });
  // shape geometry uvs are in shape units; remap to 0..1
  { const uv = scr.geometry.attributes.uv, pos = scr.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / SW + 0.5, pos.getY(i) / SH + 0.5); }

  // back glass
  const backMesh = add(rrFlat(GW, GH, GR), mBack, { pos: [0, 0, -T / 2 - 0.2], rot: [0, Math.PI, 0], shadow: false, part: "back" });
  P.backLogo = backTexture(M, '#999');
  const logoMat = new THREE.MeshPhysicalMaterial({ map: P.backLogo.tex, transparent: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, roughness: 0.25, metalness: 0.1, clearcoat: 1, depthWrite: false });
  P.logoMat = logoMat;
  // logo is painted into the back-glass texture (no separate plane, which caused dotted depth artefacts)
  {
    const bg = rrFlat(GW, GH, GR);
    const uv = bg.attributes.uv, pos = bg.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 - pos.getX(i) / GW, pos.getY(i) / GH + 0.5);
    backMesh.geometry = bg;
  }

  // buttons. Left side (looking at the front, -x): Action button, volume up, volume down. Right side: side button, Camera Control.
  const btn = (side, [fromTop, len], part, recessed = false) => {
    const y = H / 2 - fromTop - len / 2;
    const across = Math.min(T * 0.46, 3.0);      // button width across the frame thickness
    const proud = recessed ? 0.12 : 0.7;          // how far it stands out from the frame
    const b = add(plate(len, across, across / 2 - 0.05, proud + 0.5, 0.1, 8), recessed ? mDark : mFrame, { part });
    // plate: len along X, across along Y, thickness along Z -> rotate so len -> Y, thickness -> X
    b.geometry.rotateZ(Math.PI / 2); b.geometry.rotateY(Math.PI / 2);
    b.position.set(side * (W / 2 + proud - (proud + 0.5) / 2), y, 0);
    return b;
  };
  const B = M.buttons;
  btn(-1, B.action, 'action'); btn(-1, B.volUp, 'volume'); btn(-1, B.volDown, 'volume');
  btn(1, B.side, 'side'); btn(1, B.camCtrl, 'camctrl', true);

  // bottom edge: USB-C and speaker holes
  const usb = add(plate(9, 3.0, 1.5, 1.2, 0.1, 8), mDark, { pos: [0, -H / 2 + 0.3, 0], part: 'usb' });
  usb.rotation.set(0, 0, 0); usb.scale.set(1, 1, 1);
  // orient usb opening: make a dark slot on the bottom face
  usb.rotation.x = Math.PI / 2; usb.position.set(0, -H / 2 - 0.02, 0); usb.scale.set(1, 0.6, 1);
  for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) { const hx = sx * (11 + i * 2.3); if (M.id === 'air' && sx === -1) continue; add(new THREE.CylinderGeometry(0.55, 0.55, 0.6, 10), mDark, { pos: [hx, -H / 2 - 0.05, 0], shadow: false }); }

  // cameras
  const zb = -T / 2;
  const lens = (parent, x, y, rOuter, rGlass, hgt, part, baseZ) => {
    const grp = new THREE.Group(); grp.position.set(x, y, baseZ); parent.add(grp);
    const ring = new THREE.Mesh(latheZ([[rGlass, 0], [rOuter - 0.3, 0], [rOuter, 0.3], [rOuter, hgt - 0.5], [rOuter - 0.5, hgt], [rGlass + 0.2, hgt], [rGlass, hgt - 0.4]]), mRing);
    ring.castShadow = true; grp.add(ring);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(rGlass, rGlass, hgt * 0.8, 48), mLensRing); inner.rotation.x = Math.PI / 2; inner.position.z = -hgt * 0.45; grp.add(inner);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(rGlass, 48), mLensGlass); glass.position.z = -hgt + 0.35; glass.rotation.y = Math.PI; grp.add(glass);
    const el = new THREE.Mesh(new THREE.CircleGeometry(rGlass * 0.55, 40), mLensEl); el.position.z = -hgt + 0.3; el.rotation.y = Math.PI; grp.add(el);
    const pupil = new THREE.Mesh(new THREE.CircleGeometry(rGlass * 0.3, 32), mDark); pupil.position.z = -hgt + 0.25; pupil.rotation.y = Math.PI; grp.add(pupil);
    for (const m of [ring, glass, el]) { m.userData = { phone: M.id, part }; pickables.push(m); }
    return grp;
  };

  if (M.id === 'pro') {
    // square camera bump, top-left when looking at the back (= +x in model space, since back view mirrors x)
    const S = 38.5, m = 3.2, cr = 9.5;
    const cx = W / 2 - m - S / 2, cy = H / 2 - m - S / 2;
    const bh = M.bump;
    const bump = add(plate(S, S, cr, bh + 0.6, 1.0), mBack, { pos: [cx, cy, zb - bh / 2 + 0.3], part: 'bump' });
    // raised ring plate on top of bump (slightly lighter rim)
    const lh = 1.3;
    const d = 8.6; // half spacing of lens centres
    lens(g, cx + d, cy + d, 7.6, 5.9, 1.5, 'fusion', zb - bh);
    lens(g, cx + d, cy - d, 7.6, 5.9, 1.5, 'ultra', zb - bh);
    lens(g, cx - d, cy, 7.6, 5.9, 1.5, 'tele', zb - bh);
    const fx = cx - d, fy1 = cy + d, fy2 = cy - d;
    const flash = add(new THREE.CylinderGeometry(2.3, 2.3, 0.5, 32), mFlash, { pos: [fx, fy1, zb - bh - 0.2], rot: [Math.PI / 2, 0, 0], part: 'flash' });
    add(new THREE.TorusGeometry(2.5, 0.25, 8, 32), mRing, { pos: [fx, fy1, zb - bh - 0.05], part: 'flash' });
    add(new THREE.CylinderGeometry(2.4, 2.4, 0.5, 32), mLensGlass, { pos: [fx, fy2, zb - bh - 0.2], rot: [Math.PI / 2, 0, 0], part: 'lidar' });
    add(new THREE.TorusGeometry(2.6, 0.25, 8, 32), mRing, { pos: [fx, fy2, zb - bh - 0.05] });
    // mic hole
    add(new THREE.CylinderGeometry(0.45, 0.45, 0.4, 12), mDark, { pos: [cx - d + 4.6, cy - d + 4.2, zb - bh - 0.1], rot: [Math.PI / 2, 0, 0], shadow: false });
    P.rearExtent = bh + lh;
  } else {
    // full-width plateau with rounded ends
    const PL = M.plateau;
    const pw = W - 2 * PL.margin, ph = PL.h, pcy = H / 2 - PL.top - ph / 2;
    const pd = PL.depth;
    add(plate(pw, ph, ph / 2, pd + 0.6, 1.4), mPlat, { pos: [0, pcy, zb - pd / 2 + 0.3], part: 'plateau' });
    // lens on the left of the plateau when looking at the back => +x
    const lx = W / 2 - 13.6, ly = H / 2 - 15.6;
    lens(g, lx, ly, 8.1, 6.3, 1.3, 'fusion', zb - pd);
    // flash and mic on the right of the plateau (back view) => -x
    add(new THREE.CylinderGeometry(2.6, 2.6, 0.4, 32), mFlash, { pos: [-(W / 2 - 13.5), ly, zb - pd - 0.15], rot: [Math.PI / 2, 0, 0], part: 'flash' });
    add(new THREE.CylinderGeometry(0.7, 0.7, 0.4, 16), mDark, { pos: [-(W / 2 - 21.5), ly, zb - pd - 0.1], rot: [Math.PI / 2, 0, 0], part: 'flash' });
    P.rearExtent = pd + 1.2;
    P.plateauCY = pcy;
  }
  P.meshes = []; g.traverse(o => { if (o.isMesh) P.meshes.push(o); });
  P.origMats = new Map(P.meshes.map(m => [m, m.material]));
  return P;
}

const pro = buildPhone(MODELS.pro);
const air = buildPhone(MODELS.air);
const phones = { pro, air };

function applyFinish(P, id) {
  const F = P.M.finishes.find(f => f.id === id) || P.M.finishes[0];
  P.finish = F;
  P.mFrame.color.setHex(F.frame); P.mBack.color.setHex(F.back); P.mRing.color.setHex(F.ring);
  if (F.plat) P.mPlat.color.setHex(F.plat);
  P.mBand.color.setHex(F.frame).multiplyScalar(0.55);
  const dark = (F.back & 0xff) < 0x60;
  const col = dark ? 'rgba(255,255,255,.16)' : '#' + new THREE.Color(F.logo).getHexString();
  const L = P.backLogo; L.ctx.fillStyle = '#' + P.mBack.color.getHexString(); L.ctx.fillRect(0, 0, L.canvas.width, L.canvas.height);
  drawLogo(L.ctx, L.canvas.width / 2, L.canvas.height * 0.47, 17 * L.px, col); L.tex.needsUpdate = true;
  if (P.mBack.map !== L.tex) { P.mBack.map = L.tex; P.mBack.needsUpdate = true; }
  P.mBack.color.setHex(0xffffff);
}
applyFinish(pro, 'natural'); applyFinish(air, 'sky');

// ---------------- £1 coins ----------------
function coinTexture(side) {
  return canvasTex(512, 512, (g, w) => {
    const gr = g.createRadialGradient(230, 210, 20, 256, 256, 256); gr.addColorStop(0, '#f1dc8e'); gr.addColorStop(0.7, '#d4b45a'); gr.addColorStop(1, '#b08f3e');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(120,90,30,.55)'; g.lineWidth = 6; g.beginPath(); g.arc(256, 256, 236, 0, 7); g.stroke();
    g.fillStyle = '#7a5c1e'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (side === 'tails') { g.font = '700 190px ' + FONT; g.fillText('£1', 256, 250); g.font = '600 40px ' + FONT; g.fillText('ONE POUND', 256, 380); }
    else { g.font = '600 44px ' + FONT; g.fillText('ELIZABETH II', 256, 110); g.beginPath(); g.arc(256, 270, 110, 0, 7); g.fillStyle = 'rgba(122,92,30,.35)'; g.fill(); }
  });
}
const coinSide = new THREE.MeshStandardMaterial({ color: 0xd8bc66, metalness: 1, roughness: 0.32 });
const coinTails = new THREE.MeshStandardMaterial({ map: coinTexture('tails'), metalness: 0.85, roughness: 0.34 });
const coinHeads = new THREE.MeshStandardMaterial({ map: coinTexture('heads'), metalness: 0.85, roughness: 0.34 });
const coins = new THREE.Group(); scene.add(coins); coins.visible = false;
function makeCoin() { const m = new THREE.Mesh(new THREE.CylinderGeometry(COIN.d / 2, COIN.d / 2, COIN.t, 64), [coinSide, coinTails, coinHeads]); m.castShadow = true; m.receiveShadow = true; return m; }
// stacks: coins lying flat, stacked, standing on the floor
const stacks = {};
for (const [id, n] of [['pro', 3], ['air', 2]]) { const s = new THREE.Group(); for (let i = 0; i < n; i++) { const c = makeCoin(); c.position.y = COIN.t / 2 + i * COIN.t; s.add(c); } coins.add(s); stacks[id] = s; }

// ---------------- illustrative hand (flat, stylised, not a measured hand size) ----------------
const hand = new THREE.Group(); scene.add(hand); hand.visible = false;
{
  const tex = canvasTex(1024, 1024, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const skin = g.createLinearGradient(0, 0, w, h); skin.addColorStop(0, '#e8b89a'); skin.addColorStop(1, '#c98f72');
    g.fillStyle = skin; g.strokeStyle = 'rgba(120,70,50,.35)'; g.lineWidth = 6; g.lineJoin = 'round';
    const cap = (x, y, ww, hh, r) => { g.beginPath(); g.roundRect(x, y, ww, hh, r); g.fill(); g.stroke(); };
    // wrist and palm
    cap(372, 560, 280, 460, 90);
    cap(300, 380, 430, 420, 150);
    // fingers (pointing up), middle longest
    cap(318, 190, 92, 330, 46);
    cap(420, 110, 96, 400, 48);
    cap(526, 150, 94, 370, 47);
    cap(628, 250, 86, 290, 43);
    // thumb to the left
    g.save(); g.translate(300, 640); g.rotate(-0.75); g.beginPath(); g.roundRect(-50, -300, 100, 320, 50); g.fill(); g.stroke(); g.restore();
    // palm creases
    g.strokeStyle = 'rgba(130,75,55,.28)'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(340, 560); g.quadraticCurveTo(500, 620, 700, 540); g.stroke();
    g.beginPath(); g.moveTo(360, 700); g.quadraticCurveTo(520, 760, 690, 690); g.stroke();
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(250, 250), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.position.set(0, 92, -30); m.scale.setScalar(1.25); m.renderOrder = -2; hand.add(m);
}

// ---------------- contact shadows ----------------
const contacts = {};
for (const id of ['pro', 'air']) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.8 })); m.rotation.x = -Math.PI / 2; m.position.y = 0.05; scene.add(m); contacts[id] = m; }

// ---------------- ghost / outline ----------------
const ghostMats = {};
function setGhost(P, on) {
  for (const m of P.meshes) {
    if (on) {
      const o = P.origMats.get(m);
      if (!ghostMats[m.uuid]) { const gm = new THREE.MeshPhysicalMaterial({ color: P.M.id === 'pro' ? 0xd8c3a5 : 0x9ec3e6, transparent: true, opacity: 0.22, roughness: 0.3, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide }); ghostMats[m.uuid] = gm; }
      m.material = ghostMats[m.uuid]; m.castShadow = false;
    } else { m.material = P.origMats.get(m); m.castShadow = true; }
  }
  P.ghost = on;
}
const outlines = {};
function makeOutline(P) {
  const M = P.M; const pts = [];
  const sh = rrShape(M.W, M.H, M.R); const p2 = sh.getPoints(28);
  const zf = M.T / 2 + 0.2, zbk = -M.T / 2 - 0.2 - (P.rearExtent || 0);
  for (const z of [zf, zbk]) for (let i = 0; i < p2.length; i++) { const a = p2[i], b = p2[(i + 1) % p2.length]; pts.push(a.x, a.y, z, b.x, b.y, z); }
  for (let i = 0; i < p2.length; i += 6) pts.push(p2[i].x, p2[i].y, zf, p2[i].x, p2[i].y, zbk);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: P.M.id === 'pro' ? 0xf0d9b5 : 0xbfe0ff, transparent: true, opacity: 0.95 }));
  l.visible = false; P.group.add(l); outlines[P.M.id] = l;
}
makeOutline(pro); makeOutline(air);

// ---------------- labels (HTML projected from 3D) ----------------
const labelsEl = $('labels');
const labels = [];
function label(id, cls) { const d = document.createElement('div'); d.className = 'lbl ' + cls; d.id = 'lb_' + id; labelsEl.appendChild(d); const L = { el: d, pos: new THREE.Vector3(), visible: false }; labels.push(L); return L; }
const LB = { pro: label('pro', 'pro'), air: label('air', 'air'), coinPro: label('cp', ''), coinAir: label('ca', ''), extra: label('ex', '') };
const v3 = new THREE.Vector3();
function updateLabels() {
  for (const L of labels) {
    if (!L.visible) { L.el.style.display = 'none'; continue; }
    v3.copy(L.pos).project(camera);
    if (v3.z > 1) { L.el.style.display = 'none'; continue; }
    L.el.style.display = 'block';
    L.el.style.left = ((v3.x * 0.5 + 0.5) * innerWidth) + 'px';
    let top = (-v3.y * 0.5 + 0.5) * innerHeight;
    // keep labels clear of the mode buttons and dock
    const modesTop = $('modes').getBoundingClientRect().top;
    const maxTop = modesTop - L.el.offsetHeight / 2 - 8;
    if (top > maxTop) top = maxTop;
    L.el.style.top = top + 'px';
  }
}

// ---------------- layout / modes ----------------
const state = { mode: 'side', face: 'front', overlayStyle: 'ghost', ghostWhich: 'air', quizFace: null };
const pose = { pro: { p: new THREE.Vector3(), r: new THREE.Euler() }, air: { p: new THREE.Vector3(), r: new THREE.Euler() } };
const goal = { pro: { p: new THREE.Vector3(), r: new THREE.Euler() }, air: { p: new THREE.Vector3(), r: new THREE.Euler() } };
const camGoal = { pos: new THREE.Vector3(0, 80, 420), tgt: new THREE.Vector3(0, 75, 0) };
let camTween = 0;

const isPortrait = () => innerHeight > innerWidth * 1.05;
function faceRot() { return state.face === 'back' ? Math.PI : 0; }

function setCam(px, py, pz, tx, ty, tz) { camGoal.pos.set(px, py, pz); camGoal.tgt.set(tx, ty, tz); camTween = 1; }

// fit distance so a box of size (w,h) fits the view, leaving room for UI
function fitDist(w, h, margin = 1.0) {
  const vfov = THREE.MathUtils.degToRad(camera.fov);
  const uiFrac = isPortrait() ? 0.62 : 0.74;
  const dv = (h * margin) / (2 * Math.tan(vfov / 2) * uiFrac);
  const dh = (w * margin) / (2 * Math.tan(vfov / 2) * camera.aspect * 0.92);
  return Math.max(dv, dh);
}

function layout(animateCam = true) {
  const m = state.mode;
  const gp = goal.pro, ga = goal.air;
  coins.visible = m === 'coins'; hand.visible = m === 'hand';
  setGhost(pro, false); setGhost(air, false);
  outlines.pro.visible = outlines.air.visible = false;
  for (const k in LB) LB[k].visible = false;
  const fy = faceRot();
  const standY = id => MODELS[id].H / 2;

  if (m === 'side' || m === 'hand' || (m === 'quiz')) {
    const portrait = isPortrait() && m !== 'hand' ? false : false;
    const gap = 12;
    const total = MODELS.pro.W + MODELS.air.W + gap;
    gp.p.set(-(total / 2) + MODELS.pro.W / 2, standY('pro'), 0); ga.p.set(total / 2 - MODELS.air.W / 2, standY('air'), 0);
    gp.r.set(0, fy, 0); ga.r.set(0, fy, 0);
    if (m === 'hand') { gp.r.set(-0.0, fy, 0); ga.r.set(0, fy, 0); }
    const d = fitDist(total + (m === 'hand' ? 70 : 16), 160 + (m === 'hand' ? 70 : 0), 1.05);
    if (animateCam) setCam(0, 80, d, 0, m === 'hand' ? 66 : 76, 0);
    LB.pro.visible = LB.air.visible = true;
  } else if (m === 'overlay') {
    gp.p.set(0, standY('pro'), 0); ga.p.set(0, standY('air'), 0);
    gp.r.set(0, fy, 0); ga.r.set(0, fy, 0);
    // align tops so the height difference is easy to see: shift each so tops meet
    const topAlign = true;
    if (topAlign) { gp.p.y = MODELS.air.H - MODELS.pro.H / 2; ga.p.y = MODELS.air.H / 2; }
    if (state.overlayStyle === 'ghost') { setGhost(state.ghostWhich === 'air' ? air : pro, true); }
    else { outlines.pro.visible = outlines.air.visible = true; }
    // the ghost phone sits slightly in front so both silhouettes read
    if (state.ghostWhich === 'air') ga.p.z = 0.0; 
    const d = fitDist(MODELS.air.W + 30, MODELS.air.H + 20, 1.05);
    if (animateCam) setCam(0, 80, d, 0, 78, 0);
    LB.pro.visible = LB.air.visible = true;
  } else if (m === 'edge' || m === 'coins') {
    // phones lying on their long edge? No: stand them upright, turned so the side faces the camera... edge-on = look at the side profile showing thickness.
    // Turn each phone 90° about Y so its thickness runs left-right on screen.
    const sep = m === 'coins' ? 62 : 34;
    gp.p.set(-sep / 2 - 4, standY('pro'), 0); ga.p.set(sep / 2 + 4, standY('air'), 0);
    gp.r.set(0, Math.PI / 2 + (state.face === 'back' ? Math.PI : 0), 0); ga.r.set(0, Math.PI / 2 + (state.face === 'back' ? Math.PI : 0), 0);
    if (m === 'coins') {
      const co = isPortrait() ? 27 : 40; stacks.pro.position.set(gp.p.x - co, 0, 30); stacks.air.position.set(ga.p.x + co, 0, 30);
      LB.coinPro.visible = LB.coinAir.visible = true;
    }
    const w = m === 'coins' ? (isPortrait() ? 150 : 215) : 110;
    const d = fitDist(w, 175, 1.05);
    if (animateCam) { if (m === 'coins') setCam(0, 78 + d * 0.34, d * 0.94, 0, 66, 8); else setCam(0, 78, d, 0, 76, 0); }
    LB.pro.visible = LB.air.visible = true;
  }
  updateBanner(); updateOptions();
}

function updateBanner() {
  const b = $('banner'); const m = state.mode;
  let t = '';
  if (m === 'edge') t = 'Edge-on: <b>16 Pro 8.25 mm</b> vs <b>Air 5.64 mm</b> body thickness. The Air is 2.61 mm thinner; camera bumps and the plateau stick out further.';
  if (m === 'coins') t = '£1 coins are <b>2.80 mm</b> thick. Three coins = 8.40 mm (16 Pro body 8.25 mm); two coins = 5.60 mm (Air body 5.64 mm).';
  if (m === 'overlay') t = 'Overlay, tops aligned: the Air is <b>6.6 mm taller</b> and <b>3.2 mm wider</b>, and much thinner.';
  if (m === 'hand') t = 'Both phones in front of an <b>illustrative</b> hand (not a measured hand size), to the same scale.';
  if (m === 'side') t = 'True relative scale · 16 Pro <b>199 g</b>, Air <b>165 g</b>. Tap a phone for details.';
  b.innerHTML = t; b.classList.toggle('hide', !t || document.body.classList.contains('clean'));
}

// ---------------- UI ----------------
function swatches(el, P) {
  el.innerHTML = P.M.finishes.map(f => '<button data-f="' + f.id + '" title="' + f.name + '" aria-label="' + P.M.short + ' ' + f.name + '" style="background:' + f.sw + '"></button>').join('');
  const sync = () => [...el.children].forEach(b => b.classList.toggle('on', b.dataset.f === P.finish.id));
  el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; applyFinish(P, b.dataset.f); sync(); toast(P.M.name + ' · ' + P.finish.name); });
  sync();
}
swatches($('swPro'), pro); swatches($('swAir'), air);

let toastT = 0;
function toast(t, ms = 2200) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), ms); }

function updateOptions() {
  const o = $('opts'); const m = state.mode;
  let h = '';
  if (m === 'overlay') h = '<button data-o="ghost" class="' + (state.overlayStyle === 'ghost' ? 'on' : '') + '">Ghost</button><button data-o="outline" class="' + (state.overlayStyle === 'outline' ? 'on' : '') + '">Outline</button><button data-o="swap">Ghost: ' + (state.ghostWhich === 'air' ? 'Air' : '16 Pro') + '</button>';
  if (m === 'side' || m === 'edge' || m === 'coins' || m === 'hand') h = '<button data-o="face">' + (state.face === 'front' ? 'Show backs' : 'Show fronts') + '</button>';
  o.innerHTML = h;
}
$('opts').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const o = b.dataset.o;
  if (o === 'ghost' || o === 'outline') state.overlayStyle = o;
  if (o === 'swap') state.ghostWhich = state.ghostWhich === 'air' ? 'pro' : 'air';
  if (o === 'face') state.face = state.face === 'front' ? 'back' : 'front';
  layout(false);
});
$('bFlip').onclick = () => { state.face = state.face === 'front' ? 'back' : 'front'; layout(false); };
$('bSpin').onclick = () => { controls.autoRotate = !controls.autoRotate; $('bSpin').classList.toggle('on', controls.autoRotate); };

function setMode(m) {
  state.mode = m;
  [...$('modes').children].forEach(b => b.classList.toggle('on', b.dataset.m === m));
  $('specs').classList.toggle('hide', m !== 'specs');
  $('quiz').classList.toggle('hide', m !== 'quiz');
  $('card').classList.add('hide');
  if (m === 'quiz') { layout(true); startQuiz(); return; }
  if (m === 'specs') { layout(true); return; }
  layout(true);
}
$('modes').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setMode(b.dataset.m); });
$('sClose').onclick = () => setMode('side');
$('qClose').onclick = () => setMode('side');

// ---------------- specs table ----------------
const SPECS = [
  ['Height', '149.6 mm', '156.2 mm'],
  ['Width', '71.5 mm', '74.7 mm'],
  ['Depth (body)', '8.25 mm', '5.64 mm'],
  ['Weight', '199 g', '165 g'],
  ['Display', '6.3″ Super Retina XDR OLED', '6.5″ Super Retina XDR OLED'],
  ['Resolution', '2622 × 1206, 460 ppi', '2736 × 1260, 460 ppi'],
  ['Refresh rate', 'ProMotion up to 120 Hz', 'ProMotion up to 120 Hz'],
  ['Always-On display', 'Yes', 'Yes'],
  ['Peak outdoor brightness', '2,000 nits', '3,000 nits'],
  ['Dynamic Island', 'Yes', 'Yes'],
  ['Chip', 'A18 Pro', 'A19 Pro'],
  ['Rear cameras', '48 MP Fusion, 48 MP Ultra Wide, 12 MP 5x Telephoto, LiDAR', '48 MP Fusion (single camera)'],
  ['Front camera', '12 MP TrueDepth', '18 MP Center Stage'],
  ['Frame', 'Titanium', 'Titanium'],
  ['Front', 'Latest-generation Ceramic Shield', 'Ceramic Shield 2'],
  ['Back', 'Textured matt glass', 'Ceramic Shield'],
  ['Finishes', 'Black, White, Natural and Desert Titanium', 'Space Black, Cloud White, Light Gold, Sky Blue'],
  ['Buttons', 'Action button, Camera Control', 'Action button, Camera Control'],
  ['Storage', '128 GB, 256 GB, 512 GB, 1 TB', '256 GB, 512 GB, 1 TB'],
  ['MagSafe', 'Up to 25 W', 'Up to 20 W'],
  ['USB-C', 'USB 3 (up to 10 Gb/s)', 'USB 2 (up to 480 Mb/s)'],
  ['SIM', 'Dual SIM (nano-SIM and eSIM)', 'Dual eSIM only'],
  ['Video playback', 'Up to 27 hours', 'Up to 27 hours'],
  ['Resistance', 'IP68 (6 m, up to 30 min)', 'IP68 (6 m, up to 30 min)'],
  ['Year introduced', '2024', '2025'],
];
$('specBody').innerHTML = '<table><thead><tr><th></th><th class="pro">iPhone 16 Pro</th><th class="air">iPhone Air</th></tr></thead><tbody>' +
  SPECS.map(([k, a, b]) => '<tr class="' + (a !== b ? 'diff' : '') + '"><td class="k">' + k + '</td><td class="pro">' + a + '</td><td class="air">' + b + '</td></tr>').join('') +
  '</tbody></table><p class="legend">Rows marked <b>≠</b> and tinted are different. Source: Apple tech specs. Not financial advice; prices are not shown.</p>';

// ---------------- quiz ----------------
const QUESTIONS = [
  { q: 'Which iPhone is thinner?', a: 'air', why: 'The iPhone Air is 5.64 mm deep; the 16 Pro is 8.25 mm. The Air is 2.61 mm thinner.' },
  { q: 'Which iPhone is heavier?', a: 'pro', why: 'The 16 Pro weighs 199 g; the Air weighs 165 g. The 16 Pro is 34 g heavier.' },
  { q: 'Which iPhone is taller?', a: 'air', why: 'The Air is 156.2 mm tall; the 16 Pro is 149.6 mm.' },
  { q: 'Which has the larger display?', a: 'air', why: 'The Air has a 6.5″ display; the 16 Pro has 6.3″.' },
  { q: 'Which is wider?', a: 'air', why: 'The Air is 74.7 mm wide; the 16 Pro is 71.5 mm.' },
  { q: 'Which has more rear cameras?', a: 'pro', why: 'The 16 Pro has three rear cameras (Fusion, Ultra Wide, 5x Telephoto) plus LiDAR; the Air has one 48 MP Fusion camera.' },
  { q: 'Which is closer in thickness to two stacked £1 coins (5.6 mm)?', a: 'air', why: 'Two £1 coins are 5.60 mm. The Air body is 5.64 mm; the 16 Pro is 8.25 mm.' },
  { q: 'Which is lighter?', a: 'air', why: 'The Air weighs 165 g; the 16 Pro weighs 199 g.' },
];
let quiz = null;
function startQuiz() { quiz = { order: QUESTIONS.map((_, i) => i).sort(() => Math.random() - 0.5), i: 0, score: 0, answered: false }; showQ(); }
function showQ() {
  const Q = QUESTIONS[quiz.order[quiz.i]];
  $('qProg').textContent = 'Question ' + (quiz.i + 1) + ' of ' + QUESTIONS.length;
  $('qScore').textContent = 'Score ' + quiz.score;
  $('qText').textContent = Q.q;
  const opts = Math.random() < 0.5 ? ['pro', 'air'] : ['air', 'pro'];
  $('qOpts').innerHTML = opts.map(o => '<button class="' + o + '" data-a="' + o + '">' + MODELS[o].name + '</button>').join('');
  $('qWhy').classList.add('hide'); $('qNext').classList.add('hide');
  quiz.answered = false;
  // show backs for camera question, edge for thickness
  state.face = /camera/.test(Q.q) ? 'back' : 'front';
  layout(false);
}
$('qOpts').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !quiz || quiz.answered) return;
  quiz.answered = true;
  const Q = QUESTIONS[quiz.order[quiz.i]];
  const ok = b.dataset.a === Q.a; if (ok) quiz.score++;
  [...$('qOpts').children].forEach(x => { x.disabled = true; if (x.dataset.a === Q.a) x.classList.add('right'); else if (x === b) x.classList.add('wrong'); });
  $('qWhy').textContent = (ok ? 'Correct. ' : 'Not quite. ') + Q.why; $('qWhy').classList.remove('hide');
  $('qScore').textContent = 'Score ' + quiz.score;
  $('qNext').textContent = quiz.i + 1 < QUESTIONS.length ? 'Next' : 'See result';
  $('qNext').classList.remove('hide');
});
$('qNext').onclick = () => {
  if (quiz.i + 1 < QUESTIONS.length) { quiz.i++; showQ(); return; }
  $('qProg').textContent = 'Finished'; $('qText').textContent = 'You scored ' + quiz.score + ' out of ' + QUESTIONS.length;
  $('qOpts').innerHTML = ''; $('qWhy').classList.add('hide'); $('qNext').textContent = 'Play again';
  $('qNext').onclick = () => { $('qNext').onclick = nextHandler; startQuiz(); };
};
const nextHandler = $('qNext').onclick;

// ---------------- part details ----------------
const PARTS = {
  pro: {
    frame: ['Titanium frame', 'Grade 5 titanium frame. Body 149.6 × 71.5 × 8.25 mm, 199 g.'],
    front: ['Ceramic Shield front', 'Latest-generation Ceramic Shield front.'],
    screen: ['6.3″ display', 'Super Retina XDR OLED, 2622 × 1206, 460 ppi, ProMotion up to 120 Hz, 2,000 nits peak outdoor. Dynamic Island.'],
    back: ['Textured matt glass back', 'Available in Black, White, Natural and Desert Titanium.'],
    action: ['Action button', 'Customisable: Silent mode, Focus, Camera, Torch and more.'],
    volume: ['Volume buttons', 'Volume up and down.'],
    side: ['Side button', 'Wake, Siri and power options.'],
    camctrl: ['Camera Control', 'A recessed, touch-sensitive control for the camera.'],
    usb: ['USB-C', 'Charging, DisplayPort, USB 3 (up to 10 Gb/s).'],
    bump: ['Camera bump', 'Square raised camera island with three lenses, flash and LiDAR.'],
    fusion: ['48 MP Fusion', '24 mm, ƒ/1.78, sensor-shift OIS. Also gives a 12 MP 2x Telephoto.'],
    ultra: ['48 MP Ultra Wide', '13 mm, ƒ/2.2, 120° field of view.'],
    tele: ['12 MP 5x Telephoto', '120 mm, ƒ/2.8, tetraprism design.'],
    flash: ['Adaptive True Tone flash', ''],
    lidar: ['LiDAR scanner', 'Helps night mode portraits and autofocus in low light.'],
  },
  air: {
    frame: ['Titanium frame', 'Titanium frame. Body 156.2 × 74.7 × 5.64 mm, 165 g.'],
    front: ['Ceramic Shield 2 front', ''],
    screen: ['6.5″ display', 'Super Retina XDR OLED, 2736 × 1260, 460 ppi, ProMotion up to 120 Hz, 3,000 nits peak outdoor. Dynamic Island.'],
    back: ['Ceramic Shield back', 'Available in Space Black, Cloud White, Light Gold and Sky Blue.'],
    plateau: ['Camera plateau', 'Raised plateau across the top of the back, housing the single camera, flash and mic.'],
    action: ['Action button', 'Customisable: Silent Mode, Focus, Camera, Visual Intelligence and more.'],
    volume: ['Volume buttons', 'Volume up and down.'],
    side: ['Side button', ''],
    camctrl: ['Camera Control', ''],
    usb: ['USB-C', 'Charging, USB 2 (up to 480 Mb/s).'],
    fusion: ['48 MP Fusion', '26 mm, ƒ/1.6, sensor-shift OIS. Also gives a 12 MP optical-quality 2x Telephoto.'],
    flash: ['True Tone flash', ''],
  },
};
function showCard(pid, part) {
  const d = PARTS[pid][part]; if (!d) return;
  const c = $('card'); c.querySelector('.k').textContent = MODELS[pid].name; c.querySelector('h3').textContent = d[0]; c.querySelector('.l').textContent = d[1];
  c.classList.remove('hide');
}
$('card').querySelector('.x').onclick = () => $('card').classList.add('hide');

const ray = new THREE.Raycaster();
let downXY = null;
canvas.addEventListener('pointerdown', e => { downXY = [e.clientX, e.clientY, performance.now()]; });
canvas.addEventListener('pointerup', e => {
  if (!downXY) return; const [x, y, t] = downXY; downXY = null;
  if (Math.hypot(e.clientX - x, e.clientY - y) > 8 || performance.now() - t > 500) return;
  const ndc = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(pickables, false).filter(h => h.object.visible && h.object.parent.visible !== false && isVisibleChain(h.object));
  if (hits.length) { const u = hits[0].object.userData; showCard(u.phone, u.part); }
});
function isVisibleChain(o) { while (o) { if (!o.visible) return false; o = o.parent; } return true; }

// ---------------- about ----------------
$('bInfo').onclick = () => {
  $('mbody').innerHTML = '<h2>iPhone 16 Pro vs iPhone Air</h2><p>Two real Apple phones modelled in 3D at true relative scale, so you can compare their size, thickness, weight and design.</p>' +
    '<h4>Controls</h4><ul><li>Drag to orbit, pinch or scroll to zoom, two fingers to pan.</li><li><b>Flip</b> turns both phones to show fronts or backs.</li><li>Pick a finish for each phone with the colour dots.</li><li>Tap any part of a phone for its details.</li></ul>' +
    '<h4>Modes</h4><ul><li><b>Side by side</b>: both phones upright, same scale.</li><li><b>Overlay</b>: one phone over the other, as a ghost or an outline, tops aligned.</li><li><b>Edge-on</b>: side profile showing the thickness.</li><li><b>£1 coins</b>: stacks of £1 coins (2.80 mm each) beside each edge.</li><li><b>In hand</b>: both phones with an illustrative hand.</li><li><b>Quiz</b>: guess which is thinner, heavier, taller and more.</li><li><b>Specs</b>: table with differences highlighted.</li></ul>' +
    '<h4>Sources</h4><ul><li><a href="https://support.apple.com/en-gb/121031" target="_blank" rel="noopener">Apple: iPhone 16 Pro tech specs</a></li><li><a href="https://www.apple.com/iphone-air/specs/" target="_blank" rel="noopener">Apple: iPhone Air tech specs</a></li><li><a href="https://www.royalmint.com/discover/uk-coins/coin-design-and-specifications/one-pound-coin/" target="_blank" rel="noopener">The Royal Mint: £1 coin</a> (23.43 mm diameter, 2.80 mm thick)</li></ul>' +
    '<h4>Estimates</h4><p class="note">Apple publishes the height, width, depth and weight, which are modelled exactly. Apple does not publish corner radii, camera, lens and button sizes or positions, or how far the camera bump and plateau stick out. Those details are measured from reference drawings and photos and are estimates. The hand is illustrative, not a measured hand size. Apple logos are shown for identification only.</p>';
  $('modal').classList.remove('hide');
};
$('modal').querySelector('.x').onclick = () => $('modal').classList.add('hide');
$('modal').addEventListener('click', e => { if (e.target === $('modal')) $('modal').classList.add('hide'); });

// ---------------- resize / loop ----------------
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  layout(true);
}
addEventListener('resize', resize);

const clock = new THREE.Clock();
function placeLabels() {
  const m = state.mode;
  const put = (L, P, html, dy) => { L.el.innerHTML = html; P.group.getWorldPosition(L.pos); L.pos.y = dy; };
  const ldy = m === 'coins' ? 14 : -9;
  if (LB.pro.visible) { put(LB.pro, pro, '<b>iPhone 16 Pro</b><small>' + MODELS.pro.weight + ' g · ' + MODELS.pro.T + ' mm</small>', ldy); }
  if (LB.air.visible) { put(LB.air, air, '<b>iPhone Air</b><small>' + MODELS.air.weight + ' g · ' + MODELS.air.T + ' mm</small>', ldy); }
  if (m === 'overlay') { LB.pro.pos.x -= 42; LB.air.pos.x += 42; LB.pro.pos.y = -10; LB.air.pos.y = -10; }
  if (LB.coinPro.visible) { LB.coinPro.el.innerHTML = '<b>3 × £1</b><small>8.40 mm</small>'; LB.coinPro.pos.copy(stacks.pro.position); LB.coinPro.pos.y = 3 * COIN.t + 16; LB.coinPro.pos.z += 6; }
  if (LB.coinAir.visible) { LB.coinAir.el.innerHTML = '<b>2 × £1</b><small>5.60 mm</small>'; LB.coinAir.pos.copy(stacks.air.position); LB.coinAir.pos.y = 2 * COIN.t + 16; LB.coinAir.pos.z += 6; }
  updateLabels();
}
function updateContacts() {
  for (const [id, P] of Object.entries(phones)) {
    const c = contacts[id]; const M = P.M;
    c.visible = state.mode !== 'overlay' || id === 'pro';
    const edge = Math.abs(Math.abs(P.group.rotation.y) - Math.PI / 2) < 0.3 || Math.abs(Math.abs(P.group.rotation.y) - 3 * Math.PI / 2) < 0.3;
    const depth = edge ? M.W : (M.T + P.rearExtent);
    c.scale.set(edge ? M.T * 3 + 20 : M.W * 1.35, depth * 2.2 + 14, 1);
    c.position.x = P.group.position.x; c.position.z = P.group.position.z;
    if (state.mode === 'overlay' && id === 'pro') { c.scale.set(MODELS.air.W * 1.35, 40, 1); }
  }
}

let ready = false;
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const k = 1 - Math.pow(0.002, dt);
  for (const id of ['pro', 'air']) {
    const P = phones[id], G = goal[id];
    P.group.position.lerp(G.p, k);
    P.group.rotation.x += (G.r.x - P.group.rotation.x) * k;
    // shortest rotation on y
    let dy = G.r.y - P.group.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); P.group.rotation.y += dy * k;
    P.group.rotation.z += (G.r.z - P.group.rotation.z) * k;
  }
  if (camTween) { camera.position.lerp(camGoal.pos, k); controls.target.lerp(camGoal.tgt, k); if (camera.position.distanceTo(camGoal.pos) < 0.5) camTween = 0; }
  controls.update();
  updateContacts();
  placeLabels();
  renderer.render(scene, camera);
  if (!ready) { ready = true; setTimeout(() => $('loader').classList.add('done'), 250); }
}

// initial placement
resize();
for (const id of ['pro', 'air']) { phones[id].group.position.copy(goal[id].p); phones[id].group.rotation.copy(goal[id].r); }
camera.position.copy(camGoal.pos); controls.target.copy(camGoal.tgt);
if (params.get('mode')) setMode(params.get('mode'));
animate();

window.__cmp = { setMode, state, phones, camera, controls, renderer, scene, applyFinish };
