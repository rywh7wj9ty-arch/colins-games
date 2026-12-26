import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { LOGO } from './logo.js';

const $ = id => document.getElementById(id);
const canvas = $('c');
const params = new URLSearchParams(location.search);
if (params.has('clean')) document.body.classList.add('clean');
const isMobile = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const maxAniso = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(24, innerWidth / innerHeight, 8, 12000);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.minDistance = 25; controls.maxDistance = 1400;
controls.maxPolarAngle = Math.PI * 0.495;
controls.autoRotateSpeed = 1.6; controls.zoomSpeed = 0.9; controls.enablePan = true;

// ---------------- dimensions (mm). iPhone Air footprint 156.2 x 74.7 x 5.64 ----------------
const W = 74.7, H = 156.2, T = 5.64, R = 11.8;
const RIM = 1.5;                 // frame wall
const GW = W - 2.0, GH = H - 2.0, GR = R - 1.0; // glass size (1 mm of polished frame shows round it, as in the video)
const BZ = 1.4;                  // display bezel
const SW = GW - 2 * BZ, SH = GH - 2 * BZ, SR = GR - BZ;
const PM = 1.8, PW = W - 2 * PM, PH = 30.5, PR = R - PM, PD = 2.3; // camera plateau, measured from the video's back shots
const PCY = H / 2 - PM - PH / 2;
const ZB = -T / 2 - 0.02;        // back glass outer face
const ZP = ZB - PD + 0.1;        // plateau outer face
const LY = H / 2 - 16.6;
const LENS = [{ x: 22.65, y: LY, id: 'fusion' }, { x: 3.95, y: LY, id: 'ultra' }];
const MIC = { x: -13.7, y: LY }, FLASH = { x: -21.0, y: LY };

// ---------------- helpers ----------------
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const ease = t => { t = Math.min(1, Math.max(0, t)); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
function rrShape(w, h, r, path = new THREE.Shape()) {
  const x = -w / 2, y = -h / 2; r = Math.min(r, w / 2, h / 2);
  path.moveTo(x + r, y); path.lineTo(x + w - r, y); path.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  path.lineTo(x + w, y + h - r); path.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  path.lineTo(x + r, y + h); path.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(x, y + r); path.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return path;
}
function plate(w, h, r, thick, bevel, seg = 5, cseg = 28) {
  const g = new THREE.ExtrudeGeometry(rrShape(w - 2 * bevel, h - 2 * bevel, Math.max(0.15, r - bevel)), {
    depth: Math.max(0.01, thick - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: seg, curveSegments: cseg });
  g.translate(0, 0, -(thick - 2 * bevel) / 2); g.computeVertexNormals(); return g;
}
const latheB = (pts, seg = 64) => { const g = new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), seg); g.rotateX(-Math.PI / 2); return g; };
function canvasTex(w, h, draw, srgb = true, repeat = null) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.userData = { canvas: c }; return t;
}
function rrPath(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
const FONT = '-apple-system, "SF Pro Display", "Helvetica Neue", Helvetica, Arial, sans-serif';
const logoPath = new Path2D(LOGO); // viewBox 814 x 1000
function drawLogo(g, cx, cy, hgt, col) { const s = hgt / 1000; g.save(); g.translate(cx - 407 * s, cy - 500 * s); g.scale(s, s); g.fillStyle = col; g.fill(logoPath); g.restore(); }

// ---------------- textures sampled from the video ----------------
const texLoader = new THREE.TextureLoader();
let pending = 1; const onTex = () => { if (--pending === 0) assetsReady(); };
function ltex(url) { const t = texLoader.load(url, onTex, undefined, onTex); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t; }

// background: the video's own out-of-focus room, mapped by viewing angle at the video's focal length
// (720 px of the 9:16 frame = 13.6 degrees; desk edge at row 618)
const bgP = ltex('bgP.jpg');
bgP.wrapS = THREE.RepeatWrapping;
// each tile is a real frame of the video, projected from the camera that shot it (direction, focal length, horizon row);
// between tiles: the room's colour (bgP) plus procedural bokeh, so wide screens never see a repeat
const bgMat = new THREE.ShaderMaterial({
  uniforms: { tP: { value: bgP }, gain: { value: 1.0 } },
  vertexShader: 'varying vec3 vDir; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vDir = wp.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * wp; }',
  fragmentShader: 'uniform sampler2D tP; uniform float gain; varying vec3 vDir;\n' +
    'float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }\n' +
    'vec3 bokeh(float ph, float el){ vec3 acc = vec3(0.0); vec2 q = vec2(ph, el) / 1.35; vec2 cell = floor(q);\n' +
    '  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 cc = cell + vec2(float(i), float(j)); float r0 = h21(cc); if (r0 > 0.42) continue;\n' +
    '    vec2 ctr = cc + vec2(h21(cc + 3.1), h21(cc + 7.7)); float ce = ctr.y * 1.35; if (ce < 0.6 || ce > 26.0) continue; float rad = 0.17 + 0.2 * h21(cc + 11.3);\n' +
    '    float dd = length((q - ctr) * 1.35); float a = smoothstep(rad, rad * 0.82, dd); float rim = 1.0 + 0.25 * smoothstep(rad * 0.6, rad * 0.95, dd);\n' +
    '    float k = (0.35 + 0.65 * h21(cc + 5.5)) * (1.0 - smoothstep(14.0, 26.0, ce)); acc += a * rim * k * mix(vec3(1.0, 0.62, 0.32), vec3(1.0, 0.75, 0.5), h21(cc + 9.9)); }\n' +
    '  return acc; }\n' +
    'void main(){ vec3 dn = normalize(vDir); float hl = max(length(dn.xz), 1e-4); vec3 d = vec3(dn.x / hl, dn.y / hl, dn.z / hl);\n' +
    ' float ph = atan(dn.x, -dn.z); float el = asin(clamp(dn.y, -1.0, 1.0));\n' +
    ' vec3 col = texture(tP, vec2(ph / 6.2831853 + 0.5, clamp((degrees(el) + 12.0) / 52.0, 0.0, 1.0))).rgb;\n' +
    ' col += bokeh(degrees(ph), degrees(el)) * 0.85;\n' +
    ' vec4 t;\n' +
    ' gl_FragColor = vec4(col * gain, 1.0);\n #include <colorspace_fragment>\n}',
  side: THREE.BackSide, depthWrite: false, depthTest: false });
const bgSphere = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 24), bgMat); bgSphere.renderOrder = -10; bgSphere.frustumCulled = false; scene.add(bgSphere);
scene.background = new THREE.Color(0x3a3532);

// environment for reflections: the same room wrapped round, warm practical lights and soft boxes
const pmrem = new THREE.PMREMGenerator(renderer);
function buildEnv() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d');
  g.fillStyle = '#3b3632'; g.fillRect(0, 0, 2048, 1024);
  if (bgP.image) g.drawImage(bgP.image, 0, 120, 2048, 420);
  const gr = g.createLinearGradient(0, 500, 0, 1024); gr.addColorStop(0, '#80604a'); gr.addColorStop(1, '#4a3528'); g.fillStyle = gr; g.fillRect(0, 512, 2048, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping;
  const s = new THREE.Scene(); const sph = new THREE.Mesh(new THREE.SphereGeometry(50, 64, 32), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide })); s.add(sph);
  const box = (w, h, x, y, z, inten, col) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })); m.material.color.multiplyScalar(inten); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  box(14, 30, -26, 12, 22, LOOK.softA, 0xffe4c8); box(10, 26, 30, 10, 14, LOOK.softB, 0xfff0e0); box(30, 8, 0, 36, 0, LOOK.softC, 0xfff4ea); box(30, 16, 0, 34, -24, LOOK.softD * 1.2, 0xf2f0fa); box(8, 30, 36, 6, -6, LOOK.softB * 0.9, 0xfff2e6);
  const env = pmrem.fromScene(s, 0.035).texture; scene.environment = env; t.dispose();
}
// tunable look (matched against video frames)
const LOOK = { softA: 3.2, softB: 2.2, softC: 1.6, softD: 1.6, envI: 0.85, key: 1.5, exposure: 1.0, dofK: 10.0 };
scene.environmentIntensity = LOOK.envI;

// wooden desk: colour, grain and gloss matched to the video, with depth-of-field blur by distance
const woodTex = canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#7e6551'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { const y0 = rnd() * h, dark = rnd() < 0.55, a = 0.02 + rnd() * 0.06, lw = 0.6 + rnd() * 3.2, ph = rnd() * 6.28, amp = 0.6 + rnd() * 3, k = 1 + Math.floor(rnd() * 2);
    g.strokeStyle = dark ? 'rgba(70,42,24,' + a + ')' : 'rgba(178,134,96,' + a + ')'; g.lineWidth = lw;
    for (const dy of [0, -h, h]) { g.beginPath(); for (let x = 0; x <= w; x += 32) { const y = y0 + dy + Math.sin(x / w * 6.2832 * k + ph) * amp; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } }
  for (let i = 0; i < 40; i++) { const y0 = rnd() * h; const gr = g.createLinearGradient(0, y0 - 20, 0, y0 + 20); const c = rnd() < .5 ? '60,36,20' : '190,150,110'; gr.addColorStop(0, 'rgba(' + c + ',0)'); gr.addColorStop(0.5, 'rgba(' + c + ',' + (0.05 + rnd() * 0.07) + ')'); gr.addColorStop(1, 'rgba(' + c + ',0)'); g.fillStyle = gr; g.fillRect(0, y0 - 20, w, 40); }
}, true, [10, 10]);
woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping; woodTex.repeat.set(26, 26);
const focusU = { value: 700 }, dofKU = { value: LOOK.dofK }, avgU = { value: new THREE.Color('#746157') };
const deskMat = new THREE.MeshStandardMaterial({ map: woodTex, color: new THREE.Color(0.84, 0.86, 0.98), roughness: 0.42, metalness: 0, envMapIntensity: 0.75 });
deskMat.onBeforeCompile = sh => {
  sh.uniforms.uFocus = focusU; sh.uniforms.uDofK = dofKU; sh.uniforms.uAvg = avgU;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vCamDist;').replace('#include <project_vertex>', '#include <project_vertex>\nvCamDist = -mvPosition.z;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCamDist; uniform float uFocus; uniform float uDofK; uniform vec3 uAvg;')
    .replace('#include <map_fragment>', 'float dofB = clamp(log2(1.0 + uDofK * 12.0 * abs(vCamDist - uFocus) / vCamDist), 0.0, 9.0); vec4 sampledDiffuseColor = texture(map, vMapUv, dofB); sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, texture(map, vMapUv, 12.0).rgb, 0.55 * smoothstep(0.5, 6.0, dofB)); diffuseColor *= sampledDiffuseColor;')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = min(1.0, roughnessFactor + 0.12);')
    .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= 1.0 - smoothstep(1700.0, 3600.0, vCamDist); gl_FragColor.rgb *= mix(0.8, 1.0, smoothstep(0.4, 1.0, vCamDist / uFocus));');
};
deskMat.transparent = true;
const desk = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), deskMat);
desk.rotation.x = -Math.PI / 2; desk.receiveShadow = true; desk.renderOrder = -1; scene.add(desk);
// soft contact shadow right under the phone
const contactTex = canvasTex(256, 64, (g) => { const gr = g.createRadialGradient(128, 32, 2, 128, 32, 128); gr.addColorStop(0, 'rgba(0,0,0,.8)'); gr.addColorStop(0.35, 'rgba(0,0,0,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.setTransform(1, 0, 0, 0.25, 0, 24); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }, false);
const contact = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.45, 22), new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, opacity: 0.75 }));
contact.rotation.x = -Math.PI / 2; contact.position.y = 0.08; contact.renderOrder = 2; scene.add(contact);

// lights: warm room light, soft key from front-left, cool-ish rim
const key = new THREE.DirectionalLight(0xffe3c6, LOOK.key);
key.position.set(-90, 520, 160); key.shadow.intensity = 0.32; key.castShadow = true;
key.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
Object.assign(key.shadow.camera, { left: -200, right: 200, top: 200, bottom: -200, near: 50, far: 1000 });
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.4; key.shadow.radius = 10;
scene.add(key);
const rim = new THREE.DirectionalLight(0xffe9d6, 0.5); rim.position.set(240, 160, -280); scene.add(rim);
const hemi = new THREE.HemisphereLight(0xfff0e2, 0x5a3e2a, 0.25); scene.add(hemi);

// ---------------- finishes (the four shown in the video) ----------------
const FINISHES = [
  { id: 'blue', name: 'Sky Blue', frame: 0xa9b8c8, back: 0x9ea7b4, plat: 0xa9b3c0, logo: 0x88909c, ring: 0xd5dde6, sw: 'linear-gradient(135deg,#dfe9f3,#99acc1)' },
  { id: 'white', name: 'Cloud White', frame: 0xc8c2bc, back: 0xbcb3ae, plat: 0xc4bab4, logo: 0xa0958e, ring: 0xe6e4e0, sw: 'linear-gradient(135deg,#ffffff,#d8d2ca)' },
  { id: 'gold', name: 'Light Gold', frame: 0xd2bc98, back: 0xc0ac98, plat: 0xc8b6a2, logo: 0xa08a6e, ring: 0xead6b8, sw: 'linear-gradient(135deg,#f6e3c8,#c9a77a)' },
  { id: 'black', name: 'Space Black', frame: 0x3d3c3e, back: 0x35302d, plat: 0x39332f, logo: 0x18171a, ring: 0x4a4a4e, sw: 'linear-gradient(135deg,#55565a,#141416)' },
];
let finish = FINISHES[0];
const mFrame = new THREE.MeshPhysicalMaterial({ color: finish.frame, metalness: 1, roughness: 0.07, clearcoat: 0.6, clearcoatRoughness: 0.05, envMapIntensity: 2.4 });
const mBack = new THREE.MeshPhysicalMaterial({ color: finish.back, metalness: 0, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.55, envMapIntensity: 1.0 });
const mPlat = new THREE.MeshPhysicalMaterial({ color: finish.plat, metalness: 0.15, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.25, envMapIntensity: 1.1 });
const mLogo = new THREE.MeshPhysicalMaterial({ color: finish.logo, metalness: 0, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.6 });
const mRing = new THREE.MeshPhysicalMaterial({ color: finish.ring, metalness: 1, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.0, emissive: 0x24272b });
const mLensBlack = new THREE.MeshPhysicalMaterial({ color: 0x0a0a0c, metalness: 0.3, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.4 });
const GLASS_DARK = new THREE.Color(0x030304), GLASS_CLEAR = new THREE.Color(0xb9c2c8);
const mBlackGlass = new THREE.MeshPhysicalMaterial({ color: 0x030304, metalness: 0, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 1 });
const mSapphire = new THREE.MeshPhysicalMaterial({ color: 0x080c0e, metalness: 0.2, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 0.35 });
const mLensEl = new THREE.MeshPhysicalMaterial({ color: 0x0a0a14, metalness: 0.4, roughness: 0.05, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [250, 650] });
const mDarkMetal = new THREE.MeshStandardMaterial({ color: 0x1c1c20, metalness: 0.8, roughness: 0.35 });
const mBlack = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.6 });
const mSilver = new THREE.MeshStandardMaterial({ color: 0xc9cbcf, metalness: 1, roughness: 0.28 });
const mGold = new THREE.MeshStandardMaterial({ color: 0xd8b25a, metalness: 1, roughness: 0.3 });
const mPlastic = new THREE.MeshStandardMaterial({ color: 0x8e9297, roughness: 0.5 });
// the video's back is lit by a big soft source overhead: brighter near the cameras, falling off down the glass
// upward-facing bevels catch the overhead softbox as a bright rim (the video's top edges and plateau lip glow)
function topLit(m, yOff, glow = 0) {
  m.onBeforeCompile = sh => {
    let fr = glow ? 'vec3 wUp = normalize((vec4(normal, 0.0) * viewMatrix).xyz); gl_FragColor.rgb += ' + glow.toFixed(2) + ' * smoothstep(0.35, 0.9, wUp.y) * vec3(1.0, 0.97, 0.93);\n' : '';
    if (yOff !== null) {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLY = position.y + ' + yOff.toFixed(2) + ';');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLY;');
      fr = 'gl_FragColor.rgb *= mix(1.06, 1.3, smoothstep(-30.0, 78.0, vLY)) * vec3(0.95, 1.01, 1.07);\n' + fr;
    }
    sh.fragmentShader = sh.fragmentShader.replace('#include <tonemapping_fragment>', fr + '#include <tonemapping_fragment>');
  };
}
topLit(mBack, 0); topLit(mPlat, PCY, 0.55); topLit(mFrame, null, 0.5);
const colourTargets = { frame: mFrame, back: mBack, plat: mPlat, logo: mLogo, ring: mRing };
const colTarget = {}; for (const k in colourTargets) colTarget[k] = colourTargets[k].color.clone();

// ---------------- the phone ----------------
const phone = new THREE.Group(); phone.position.y = H / 2; scene.add(phone);
const ORDER = ['back', 'magsafe', 'cams', 'battery', 'board', 'frame', 'truedepth', 'display', 'glass'];
const PART = {
  glass: { name: 'Front glass', off: 72, anchor: [0, -40, 1] },
  display: { name: 'Display', off: 54, anchor: [0, 20, 1] },
  truedepth: { name: 'Face ID + camera', off: 36, anchor: [-10, H / 2 - 9, 0] },
  frame: { name: 'Titanium frame', off: 0, anchor: [-W / 2, 0, 0] },
  board: { name: 'Logic board', off: -18, anchor: [-15, H / 2 - 22, -1] },
  battery: { name: 'Battery', off: -32, anchor: [0, -30, -1] },
  cams: { name: 'Cameras', off: -48, anchor: [14, PCY, -4] },
  magsafe: { name: 'MagSafe', off: -112, anchor: [0, -14, -2] },
  back: { name: 'Back + plateau', off: -88, anchor: [0, -50, -3] },
};
const G = {}; for (const k in PART) { G[k] = new THREE.Group(); G[k].userData.part = k; phone.add(G[k]); }
const ex = {}, exT = {}, sc = {}, scT = {}, scatter = {};
for (const k in PART) { ex[k] = exT[k] = 0; sc[k] = scT[k] = 0; scatter[k] = { p: new THREE.Vector3(), r: new THREE.Euler() }; }
const sub = { fusion: 0, ultra: 0 }, subT = { fusion: 0, ultra: 0 };
const internals = [];
function add(parent, geo, mat, { pos, rot, internal = false, shadow = true, name } = {}) {
  const m = new THREE.Mesh(geo, mat); if (pos) m.position.set(...pos); if (rot) m.rotation.set(...rot);
  m.castShadow = shadow; m.receiveShadow = true; if (internal) internals.push(m); if (name) m.name = name; parent.add(m); return m;
}

// frame: titanium ring with flat sides and softened edges
{
  const b = 0.7;
  const sh = rrShape(W - 2 * b, H - 2 * b, R - b); sh.holes.push(rrShape(W - 2 * RIM + 2 * b, H - 2 * RIM + 2 * b, R - RIM + b, new THREE.Path()));
  const g = new THREE.ExtrudeGeometry(sh, { depth: T - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 6, curveSegments: 40 });
  g.translate(0, 0, -(T - 2 * b) / 2); g.computeVertexNormals();
  add(G.frame, g, mFrame, { name: 'frame' });
  // antenna bands
  const mBand = new THREE.MeshStandardMaterial({ color: 0x9a9ea4, roughness: 0.6 });
  for (const sx of [-1, 1]) for (const yy of [H / 2 - 17, -H / 2 + 17]) add(G.frame, new THREE.BoxGeometry(0.4, 0.9, T - 1.6), mBand, { pos: [sx * (W / 2 - 0.12), yy, 0], shadow: false });
  for (const sy of [-1, 1]) for (const xx of [-W / 2 + 18, W / 2 - 18]) add(G.frame, new THREE.BoxGeometry(0.9, 0.4, T - 1.6), mBand, { pos: [xx, sy * (H / 2 - 0.12), 0], shadow: false });
  // side buttons. Viewer's left (-x): Action, volume up, volume down. Right (+x): side button, Camera Control
  const btn = (sx, yc, len, mat = mFrame, prot = 0.55, wide = 2.4) => { const m = add(G.frame, plate(wide, len, wide / 2, prot, 0.2, 3, 12), mat, { pos: [sx * (W / 2 + prot / 2 - 0.08), yc, 0], rot: [0, Math.PI / 2, 0] }); return m; };
  btn(-1, H / 2 - 30, 7.5); btn(-1, H / 2 - 46, 10.5); btn(-1, H / 2 - 60, 10.5);
  add(G.frame, plate(3.1, 16.8, 1.55, 0.06, 0.02, 1, 12), mBlack, { pos: [W / 2 + 0.01, H / 2 - 50, 0], rot: [0, Math.PI / 2, 0], shadow: false }); btn(1, H / 2 - 50, 16, mFrame, 0.18, 2.3);
  // Camera Control: sapphire crystal in a polished surround, near flush
  add(G.frame, plate(3.2, 16.4, 1.6, 0.06, 0.02, 1, 12), mBlack, { pos: [W / 2 + 0.01, -H / 2 + 52, 0], rot: [0, Math.PI / 2, 0], shadow: false }); btn(1, -H / 2 + 52, 15.2, mFrame, 0.14, 2.5);
  add(G.frame, plate(2.0, 13.4, 1.0, 0.1, 0.03, 2, 12), mSapphire, { pos: [W / 2 + 0.16, -H / 2 + 52, 0], rot: [0, Math.PI / 2, 0], name: 'cameracontrol' });
  // USB-C + mic holes on the bottom edge
  add(G.frame, plate(8.6, 2.6, 1.3, 0.3, 0.1, 2, 12), mBlack, { pos: [0, -H / 2 + 0.06, 0], rot: [Math.PI / 2, 0, 0], shadow: false });
  for (const xx of [-12, -14, 12, 14]) add(G.frame, new THREE.CylinderGeometry(0.45, 0.45, 0.3, 12), mBlack, { pos: [xx, -H / 2 + 0.06, 0], shadow: false });
}

// front glass (black Ceramic Shield 2, bezel) + display + screen image
const frontGlass = add(G.glass, plate(GW, GH, GR, 0.7, 0.32, 5, 32), mBlackGlass, { pos: [0, 0, T / 2 - 0.3], name: 'glass' });
add(G.display, plate(SW + 1, SH + 1, SR + 0.5, 0.35, 0.05, 1, 24), new THREE.MeshPhysicalMaterial({ color: 0x0a0b12, metalness: 0.3, roughness: 0.25, iridescence: 0.6, iridescenceThicknessRange: [300, 500] }), { pos: [0, 0, T / 2 - 0.85], internal: true });
add(G.display, new THREE.BoxGeometry(18, 10, 0.2), new THREE.MeshStandardMaterial({ color: 0xc78a2c, metalness: 0.5, roughness: 0.4 }), { pos: [0, -H / 2 + 12, T / 2 - 1.15], internal: true });
// lock screen texture
const SPX = 900 / SW; const SHP = Math.round(SH * SPX);
const screenTex = canvasTex(900, SHP, () => {});
function drawWall(g, w, h) {
  const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#2a2017'); bg.addColorStop(0.5, '#4a3826'); bg.addColorStop(1, '#17110c'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  // silky ribbons like the wallpaper in the video
  const rib = (pts, c0, c1, a) => { const gr = g.createLinearGradient(0, pts[1] * h, w, pts[7] * h); gr.addColorStop(0, c0); gr.addColorStop(1, c1); g.globalAlpha = a; g.fillStyle = gr; g.beginPath();
    g.moveTo(pts[0] * w, pts[1] * h); g.bezierCurveTo(pts[2] * w, pts[3] * h, pts[4] * w, pts[5] * h, pts[6] * w, pts[7] * h); g.lineTo(pts[6] * w, pts[7] * h + pts[8] * h);
    g.bezierCurveTo(pts[4] * w, pts[5] * h + pts[9] * h, pts[2] * w, pts[3] * h + pts[9] * h, pts[0] * w, pts[1] * h + pts[8] * h); g.closePath(); g.fill(); g.globalAlpha = 1; };
  rib([-0.1, 0.30, 0.5, 0.1, 0.7, 0.75, 1.1, 0.52, 0.22, 0.12], '#f6e8cf', '#b38b55', 0.85);
  rib([-0.1, 0.62, 0.3, 0.42, 0.8, 0.95, 1.1, 0.7, 0.16, 0.2], '#e8d2ad', '#6b4b2c', 0.9);
  rib([-0.1, 0.82, 0.4, 0.68, 0.7, 1.05, 1.1, 0.88, 0.2, 0.1], '#fff3de', '#a07a48', 0.75);
  rib([0.2, 0.05, 0.4, 0.3, 0.9, 0.2, 1.1, 0.4, 0.08, 0.15], '#cbb08a', '#2f2318', 0.6);
  const sh = g.createLinearGradient(0, 0, 0, h); sh.addColorStop(0, 'rgba(0,0,0,.35)'); sh.addColorStop(0.35, 'rgba(0,0,0,0)'); sh.addColorStop(0.8, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = sh; g.fillRect(0, 0, w, h);
}
let screenOn = true;
function drawScreen() {
  const c = screenTex.userData.canvas, g = c.getContext('2d'), w = c.width, h = c.height, s = SPX, now = new Date();
  g.save(); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); rrPath(g, 0, 0, w, h, SR * s); g.clip();
  drawWall(g, w, h);
  g.fillStyle = '#fff'; g.textAlign = 'center';
  g.font = '600 ' + 2.9 * s + 'px ' + FONT; g.fillText(now.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long' }), w / 2, 17.5 * s);
  const hh = now.getHours() % 12 || 12, mm = String(now.getMinutes()).padStart(2, '0');
  g.save(); g.translate(w / 2, 52 * s); g.scale(1, 1.85); g.font = '100 ' + 25 * s + 'px ' + FONT; g.fillStyle = 'rgba(255,250,240,.72)'; g.fillText(hh + ':' + mm, 0, 0); g.restore();
  // status bar
  const sy = 4.2 * s; g.font = '600 ' + 2.6 * s + 'px ' + FONT; g.textAlign = 'left'; g.fillText('EE', 6 * s, sy + 1.5 * s);
  for (let i = 0; i < 4; i++) { const bh = (0.7 + i * 0.45) * s; g.fillRect(w - 17 * s + i * 0.95 * s, sy + 1.3 * s - bh, 0.6 * s, bh); }
  g.strokeStyle = '#fff'; g.lineWidth = 0.4 * s; rrPath(g, w - 11.5 * s, sy - 1.2 * s, 4.4 * s, 2.1 * s, 0.6 * s); g.stroke(); g.fillRect(w - 11.1 * s, sy - 0.8 * s, 3.2 * s, 1.3 * s);
  // Dynamic Island (smaller: Face ID moved under the display)
  g.fillStyle = '#000'; rrPath(g, w / 2 - 7 * s, 1.6 * s, 14 * s, 4.4 * s, 2.2 * s); g.fill();
  // widgets + bottom buttons
  g.fillStyle = 'rgba(255,255,255,.9)'; g.font = '600 ' + 2.4 * s + 'px ' + FONT; g.textAlign = 'left'; g.fillText('Air 2', 7 * s, 116 * s);
  g.font = '500 ' + 2.0 * s + 'px ' + FONT; g.fillStyle = 'rgba(255,255,255,.7)'; g.fillText('3D concept', 7 * s, 119.3 * s);
  for (const [x, glyph] of [[11, 'torch'], [SW - 11, 'cam']]) { g.fillStyle = 'rgba(30,24,18,.55)'; g.beginPath(); g.arc(x * s, (SH - 13) * s, 4.6 * s, 0, 7); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 0.45 * s; g.beginPath();
    if (glyph === 'torch') { rrPath(g, (x - 1) * s, (SH - 15.5) * s, 2 * s, 5 * s, 0.5 * s); } else { rrPath(g, (x - 2.2) * s, (SH - 14.4) * s, 4.4 * s, 3 * s, 0.6 * s); g.moveTo((x + 0.8) * s, (SH - 13) * s); g.arc(x * s, (SH - 13) * s, 0.8 * s, 0, 7); }
    g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,.85)'; rrPath(g, w / 2 - 12 * s, (SH - 2.6) * s, 24 * s, 1 * s, 0.5 * s); g.fill();
  g.restore(); screenTex.needsUpdate = true;
}
drawScreen(); setInterval(() => { if (screenOn) drawScreen(); }, 20000);
const mScreen = new THREE.MeshStandardMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, color: 0x000000, emissive: 0xffffff, emissiveMap: screenTex, emissiveIntensity: 1.0, roughness: 0.06, metalness: 0, envMapIntensity: 0.25, toneMapped: false });
const screen = add(G.display, new THREE.PlaneGeometry(SW, SH), mScreen, { pos: [0, 0, T / 2 + 0.12], shadow: false, name: 'screen' });
screen.castShadow = false;

// TrueDepth / front camera module (under the top of the display)
{
  const y0 = H / 2 - 8.5, z0 = T / 2 - 1.5;
  add(G.truedepth, new THREE.BoxGeometry(40, 6, 0.8), new THREE.MeshStandardMaterial({ color: 0x23262b, metalness: 0.6, roughness: 0.4 }), { pos: [3, y0, z0], internal: true });
  const cyl = (r, h, x, mat) => add(G.truedepth, new THREE.CylinderGeometry(r, r, h, 32), mat, { pos: [x, y0, z0 + h / 2 + 0.3], rot: [Math.PI / 2, 0, 0], internal: true });
  cyl(2.6, 1.6, 2, mSilver); add(G.truedepth, new THREE.CircleGeometry(1.7, 32), mLensEl, { pos: [2, y0, z0 + 1.95], internal: true });
  add(G.truedepth, new THREE.BoxGeometry(3.6, 3.6, 1.6), mSilver, { pos: [10, y0, z0 + 1.1], internal: true });
  add(G.truedepth, new THREE.PlaneGeometry(2.8, 2.8), new THREE.MeshPhysicalMaterial({ color: 0x40205a, roughness: 0.1, iridescence: 1, iridescenceThicknessRange: [200, 700] }), { pos: [10, y0, z0 + 1.92], internal: true });
  add(G.truedepth, new THREE.BoxGeometry(2.6, 2.6, 1.2), mSilver, { pos: [16, y0, z0 + 0.9], internal: true });
  add(G.truedepth, new THREE.PlaneGeometry(2, 2), new THREE.MeshStandardMaterial({ color: 0x302018, roughness: 0.3 }), { pos: [16, y0, z0 + 1.52], internal: true });
  // infrared camera in the corner
  add(G.truedepth, new THREE.BoxGeometry(9, 4, 0.6), new THREE.MeshStandardMaterial({ color: 0x23262b, metalness: 0.6, roughness: 0.4 }), { pos: [-W / 2 + 13, H / 2 - 10, z0], internal: true });
  add(G.truedepth, new THREE.CylinderGeometry(1.6, 1.6, 1.3, 24), mDarkMetal, { pos: [-W / 2 + 11, H / 2 - 10, z0 + 0.9], rot: [Math.PI / 2, 0, 0], internal: true });
  add(G.truedepth, new THREE.CircleGeometry(1.0, 24), mLensEl, { pos: [-W / 2 + 11, H / 2 - 10, z0 + 1.57], internal: true });
}

// logic board with A20 Pro + C2 (sits under the plateau)
function chipTex(kind) {
  return canvasTex(256, 256, (g, w, h) => {
    if (kind === 'a20') { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#d9dadc'); gr.addColorStop(0.5, '#a7a9ad'); gr.addColorStop(1, '#c9cacd'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 160; i++) { g.fillStyle = 'rgba(255,255,255,' + rnd() * 0.08 + ')'; g.fillRect(0, rnd() * h, w, 1); }
      drawLogo(g, 70, 118, 64, '#2b2c2f'); g.fillStyle = '#2b2c2f'; g.font = '600 66px ' + FONT; g.textAlign = 'left'; g.fillText('A20', 104, 142); g.font = '600 26px ' + FONT; g.fillText('PRO', 150, 182); }
    else { g.fillStyle = '#141416'; g.fillRect(0, 0, w, h); drawLogo(g, 80, 128, 70, '#8a8b90'); g.fillStyle = '#8a8b90'; g.font = '600 80px ' + FONT; g.textAlign = 'left'; g.fillText('C2', 118, 158); }
  });
}
{
  const z0 = -0.3, y0 = H / 2 - 21;
  const pcb = new THREE.Shape(); rrShape(W - 7, 31, 6, pcb);
  const g = new THREE.ExtrudeGeometry(pcb, { depth: 0.8, bevelEnabled: false, curveSegments: 12 }); g.translate(0, 0, -0.4);
  add(G.board, g, new THREE.MeshStandardMaterial({ color: 0x141815, roughness: 0.55, metalness: 0.2 }), { pos: [0, y0, z0], internal: true });
  const chip = (w, x, y, tex, th = 0.9) => { const mats = [mSilver, mSilver, mSilver, mSilver, mSilver, new THREE.MeshStandardMaterial({ map: tex, metalness: tex ? 0.8 : 0.2, roughness: 0.32 })]; return add(G.board, new THREE.BoxGeometry(w, w, th), mats, { pos: [x, y, z0 - 0.4 - th / 2], internal: true, name: 'chip' }); };
  chip(13, -12, y0 + 1, chipTex('a20'));
  chip(9, -28.5, y0 + 2, chipTex('c2'));
  // passives, RAM and connectors
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.5, roughness: 0.4 }), 90);
  const m4 = new THREE.Matrix4(), col = new THREE.Color(); let n = 0;
  while (n < 90) { const x = (rnd() - 0.5) * (W - 12), y = y0 + (rnd() - 0.5) * 26; if (x < -2 && x > -34 && Math.abs(y - y0) < 9) continue; if (Math.hypot(x - 23, y - PCY) < 6 || Math.hypot(x - 4, y - PCY) < 6) continue;
    const sx = 0.6 + rnd() * 2.2, sy = 0.5 + rnd() * 1.4, sz = 0.3 + rnd() * 0.6;
    m4.compose(new THREE.Vector3(x, y, z0 - 0.4 - sz / 2), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz)); inst.setMatrixAt(n, m4);
    col.set(rnd() < 0.3 ? 0xc89b4a : rnd() < 0.5 ? 0x2a2a2e : 0x8c8f94); inst.setColorAt(n, col); n++; }
  inst.castShadow = true; G.board.add(inst); internals.push(inst);
}

// battery: dark cell with its capacity printed, as in the video
{
  const lab = canvasTex(512, 1024, (g, w, h) => { g.fillStyle = '#1c1c1e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 200; i++) { g.fillStyle = 'rgba(255,255,255,' + rnd() * 0.025 + ')'; g.fillRect(0, rnd() * h, w, 2); }
    g.fillStyle = '#8d8d92'; g.textAlign = 'left'; g.font = '500 40px ' + FONT; g.fillText('3149 mAh', 70, 250); g.font = '400 20px ' + FONT; g.fillText('Li-ion · 3.89 V', 70, 284); drawLogo(g, w / 2, h * 0.8, 46, '#5a5a5e'); });
  const mBat = new THREE.MeshStandardMaterial({ color: 0x2a2a2d, roughness: 0.55, metalness: 0.3 });
  const mats = [mBat, mBat, mBat, mBat, mBat, new THREE.MeshStandardMaterial({ map: lab, metalness: 0.3, roughness: 0.5 })];
  add(G.battery, new THREE.BoxGeometry(W - 12, 96, 2.4), mats, { pos: [0, -24, -0.7], internal: true, name: 'battery' });
  add(G.battery, new THREE.BoxGeometry(12, 6, 0.4), mGold, { pos: [8, 26.5, -0.7], internal: true });
  // lower board with the USB-C connector
  add(G.battery, new THREE.BoxGeometry(22, 9, 1), new THREE.MeshStandardMaterial({ color: 0x141815, roughness: 0.55 }), { pos: [0, -H / 2 + 7, -0.2], internal: true });
  add(G.battery, new THREE.BoxGeometry(9.4, 4, 3.2), mSilver, { pos: [0, -H / 2 + 3, 0], internal: true });
}
// MagSafe plate's soft shadow on the back glass (the video shows it once the plate lifts off)
const msShadowTex = canvasTex(256, 320, (g, w, h) => { for (let i = 0; i < 24; i++) { const k = i / 24, ins = 6 + k * 70; g.fillStyle = 'rgba(0,0,0,0.075)'; g.beginPath(); g.roundRect(ins, ins, w - 2 * ins, h - 2 * ins, 60 * (1 - k) + 12); g.fill(); } });
const msShadow = add(G.back, new THREE.PlaneGeometry(W + 4, 126), new THREE.MeshBasicMaterial({ map: msShadowTex, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2 }), { pos: [15, -28, -T / 2 - 0.06], rot: [0, Math.PI, 0], shadow: false });
msShadow.castShadow = false; msShadow.receiveShadow = false;
// MagSafe: charcoal module on the inside of the back glass, copper coil, 18 magnets, alignment magnet (as in the video)
{
  const z0 = -T / 2 + 1.25, y0 = -16;
  const mPlate = new THREE.MeshStandardMaterial({ color: 0x29292b, roughness: 0.7, metalness: 0.15 });
  add(G.magsafe, plate(W - 9, 104, 9, 0.6, 0.15, 2, 20), mPlate, { pos: [0, y0 - 4, z0], internal: true, name: 'magsafe' });
  const coilTex = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#3a1f10'; g.fillRect(0, 0, w, h); g.translate(w / 2, h / 2);
    for (let r = 175; r < 505; r += 11) { g.strokeStyle = 'rgb(' + (226 + rnd() * 25) + ',' + (146 + rnd() * 22) + ',' + (88 + rnd() * 16) + ')'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, r, 0.15, 6.2832 + 0.12); g.stroke(); } });
  const mCoil = new THREE.MeshStandardMaterial({ map: coilTex, metalness: 0.55, roughness: 0.32, side: THREE.DoubleSide });
  const mMag = new THREE.MeshStandardMaterial({ color: 0xb9b8b4, metalness: 0.6, roughness: 0.45 });
  for (const sd of [-1, 1]) {
    const zf = z0 + sd * 0.4;
    add(G.magsafe, new THREE.CircleGeometry(19, 72), new THREE.MeshStandardMaterial({ color: 0x1b1b1c, roughness: 0.6 }), { pos: [0, y0, zf + sd * 0.01], rot: [0, sd < 0 ? Math.PI : 0, 0], internal: true });
    add(G.magsafe, new THREE.RingGeometry(7.8, 16.9, 96, 1), mCoil, { pos: [0, y0, zf + sd * 0.04], rot: [0, sd < 0 ? Math.PI : 0, 0], internal: true, name: 'coil' });
    for (let i = 0; i < 18; i++) { const a0 = i / 18 * Math.PI * 2 + 0.035, a1 = (i + 1) / 18 * Math.PI * 2 - 0.035; const sh = new THREE.Shape();
      sh.absarc(0, 0, 23.2, a0, a1, false); sh.absarc(0, 0, 19.6, a1, a0, true); sh.closePath();
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.25, bevelEnabled: false, curveSegments: 6 }); if (sd < 0) g.translate(0, 0, -0.25);
      add(G.magsafe, g, mMag, { pos: [0, y0, zf], internal: true }); }
    add(G.magsafe, plate(8, 3, 1, 0.25, 0.05, 1, 8), mMag, { pos: [0, y0 - 28, zf + sd * 0.12], internal: true });
  }
}
// camera modules (pop out of the plateau, as in the video)
const camMods = {};
for (const L of LENS) {
  const grp = new THREE.Group(); grp.position.set(L.x, L.y, ZB - 0.6); G.cams.add(grp);
  const parts = [];
  const sensorTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#1a1208'; g.fillRect(0, 0, w, h); const gr = g.createLinearGradient(30, 30, 226, 226); gr.addColorStop(0, '#2a7a3a'); gr.addColorStop(0.4, '#1f2f8a'); gr.addColorStop(0.7, '#7a1f6a'); gr.addColorStop(1, '#a03a20'); g.fillStyle = gr; g.fillRect(40, 40, 176, 176); g.strokeStyle = '#c9a044'; g.lineWidth = 8; g.strokeRect(24, 24, 208, 208); });
  const housing = new THREE.Group(); housing.userData.sub = -5; housing.userData.grow = 0.45;
  add(housing, new THREE.BoxGeometry(10, 10, 4.5), mSilver, { pos: [0, 0, 2.2], internal: true });
  const sensor = add(housing, new THREE.BoxGeometry(7.6, 7.6, 0.4), [mGold, mGold, mGold, mGold, mGold, new THREE.MeshStandardMaterial({ map: sensorTex, roughness: 0.15, metalness: 0.3 })], { pos: [0, 0, -0.2], internal: true });
  const actuator = new THREE.Group(); actuator.userData.sub = -12; actuator.userData.lat = [-1.5, -4]; actuator.userData.grow = 0.5;
  add(actuator, new THREE.BoxGeometry(10.4, 10.4, 0.9), new THREE.MeshStandardMaterial({ color: 0x2a1c12, metalness: 0.4, roughness: 0.5 }), { pos: [0, 0, 0], internal: true });
  add(actuator, new THREE.TorusGeometry(3.9, 0.55, 10, 40), mGold, { pos: [0, 0, -0.5], internal: true });
  const barrel = new THREE.Group(); barrel.userData.sub = -26; barrel.userData.lat = [-4, -9]; barrel.userData.grow = 0.5;
  add(barrel, new THREE.CylinderGeometry(3.3, 3.5, 4.5, 40), mBlack, { rot: [Math.PI / 2, 0, 0], internal: true });
  for (let i = 0; i < 3; i++) add(barrel, new THREE.TorusGeometry(3.42, 0.18, 6, 40), mDarkMetal, { pos: [0, 0, -1.6 + i * 1.3], internal: true });
  add(barrel, new THREE.CircleGeometry(2.6, 32), mLensEl, { pos: [0, 0, -2.27], rot: [0, Math.PI, 0], internal: true });
  const cover = new THREE.Group(); cover.userData.sub = -36; cover.userData.lat = [-3, -15]; cover.userData.grow = 0.3;
  add(cover, latheB([[5.4, 0], [6.8, 0], [7.0, 0.2], [7.0, 0.7], [6.8, 0.9], [5.6, 0.92], [5.4, 0.8]]), mRing, { internal: true });
  add(cover, new THREE.CircleGeometry(5.5, 40), mSapphire, { pos: [0, 0, -0.75], rot: [0, Math.PI, 0], internal: true });
  for (const p of [housing, actuator, barrel, cover]) { p.userData.base = p.position.z; grp.add(p); parts.push(p); }
  actuator.position.z = -1.0; barrel.position.z = -3.2; cover.position.z = -5.6;
  for (const p of parts) p.userData.base = p.position.z;
  camMods[L.id] = { grp, parts, sensor };
}

// back glass + plateau + lenses + flash + logo
add(G.back, plate(GW, GH, GR, 0.6, 0.25, 4, 32), mBack, { pos: [0, 0, -T / 2 + 0.28], name: 'backglass' });
const plateau = add(G.back, plate(PW, PH, PR, PD, 0.75, 6, 32), mPlat, { pos: [0, PCY, ZB - PD / 2 + 0.1], name: 'plateau' });
const lensRingGeo = latheB([[6.5, 0], [7.5, 0], [7.75, 0.22], [7.75, 0.78], [7.5, 1.0], [7.05, 1.05], [6.72, 0.96], [6.6, 0.82]]);
for (const L of LENS) {
  add(G.back, lensRingGeo, mRing, { pos: [L.x, L.y, ZP], name: 'lens_' + L.id });
  add(G.back, new THREE.CircleGeometry(6.65, 48), mSapphire, { pos: [L.x, L.y, ZP - 0.84], rot: [0, Math.PI, 0], shadow: false, name: 'lens_' + L.id });
  add(G.back, new THREE.RingGeometry(3.4, 4.5, 48), mLensBlack, { pos: [L.x, L.y, ZP - 0.86], rot: [0, Math.PI, 0], shadow: false, name: 'lens_' + L.id });
  add(G.back, new THREE.CircleGeometry(3.0, 40), mLensEl, { pos: [L.x, L.y, ZP - 0.87], rot: [0, Math.PI, 0], shadow: false, name: 'lens_' + L.id });
  add(G.back, new THREE.CircleGeometry(1.0, 24), new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.02, clearcoat: 1 }), { pos: [L.x, L.y, ZP - 0.88], rot: [0, Math.PI, 0], shadow: false, name: 'lens_' + L.id });
}
add(G.back, latheB([[2.6, 0], [3.2, 0], [3.25, 0.15], [3.1, 0.3], [2.6, 0.3]], 40), mRing, { pos: [FLASH.x, FLASH.y, ZP], name: 'flash' });
add(G.back, new THREE.CircleGeometry(2.62, 40), new THREE.MeshPhysicalMaterial({ color: 0xefe6cf, roughness: 0.35, emissive: 0xfff2d0, emissiveIntensity: 0, clearcoat: 1 }), { pos: [FLASH.x, FLASH.y, ZP - 0.22], rot: [0, Math.PI, 0], shadow: false, name: 'flash' });
const flashMat = G.back.children[G.back.children.length - 1].material;
add(G.back, new THREE.CircleGeometry(0.7, 20), mBlack, { pos: [MIC.x, MIC.y, ZP - 0.01], rot: [0, Math.PI, 0], shadow: false });
{
  const data = new SVGLoader().parse('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 814 1000"><path d="' + LOGO + '"/></svg>');
  const shapes = []; data.paths.forEach(p => SVGLoader.createShapes(p).forEach(s => shapes.push(s)));
  const g = new THREE.ExtrudeGeometry(shapes, { depth: 3, bevelEnabled: true, bevelThickness: 2, bevelSize: 2, bevelSegments: 2, curveSegments: 24 });
  const s = 18.7 / 1000; g.scale(s, -s, 0.01); g.computeBoundingBox(); const bb = g.boundingBox;
  g.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -bb.min.z);
  const idx = g.index ? g.index.array : null;
  if (idx) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } }
  else { const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < p.count; i += 3) for (const a of [p, n, uv]) { if (!a) continue; const k = a.itemSize; for (let j = 0; j < k; j++) { const t = a.array[i * k + j]; a.array[i * k + j] = a.array[(i + 1) * k + j]; a.array[(i + 1) * k + j] = t; } } }
  g.computeVertexNormals();
  add(G.back, g, mLogo, { pos: [0, -0.9, ZB - 0.005], rot: [0, Math.PI, 0], shadow: false, name: 'logo' });
}
phone.traverse(o => { if (o.isMesh && !o.userData.partId) { let p = o; while (p && !p.userData.part) p = p.parent; if (p) o.userData.partId = p.userData.part; } });

// £1 coins, stood on edge beside the phone (2 x 2.8 mm = 5.6 mm)
const coins = new THREE.Group(); coins.visible = false; scene.add(coins);
{
  const mG = new THREE.MeshStandardMaterial({ color: 0xd9b45c, metalness: 1, roughness: 0.32 }), mS = new THREE.MeshStandardMaterial({ color: 0xcfd2d6, metalness: 1, roughness: 0.3 });
  for (const zz of [-1.4, 1.4]) { const c = new THREE.Group();
    add(c, new THREE.CylinderGeometry(11.9, 11.9, 2.8, 12), mG, { rot: [Math.PI / 2, 0, Math.PI / 12] });
    add(c, new THREE.CylinderGeometry(7.6, 7.6, 2.84, 48), mS, { rot: [Math.PI / 2, 0, 0] });
    c.position.set(-W / 2 - 12.6, 11.5, zz); coins.add(c); }
}

// ---------------- info for each part (captions follow the video) ----------------
const INFO = {
  glass: { k: 'Front', t: 'Ceramic Shield 2', l: ['3× better scratch resistance', 'Covers the 6.5″ display edge to edge'] },
  display: { k: 'Display', t: '6.5″ Super Retina XDR', l: ['2736 × 1260 · 460 ppi', 'ProMotion up to 120 Hz', '3000 nits peak outdoors', 'Tap the screen to wake or sleep it'] },
  truedepth: { k: 'Face ID · under the display', t: 'TrueDepth system', l: ['Out through the screen', 'Infrared camera, in the corner', 'Dot projector + flood illuminator', '18 MP Center Stage front camera'] },
  frame: { k: 'Design', t: 'Titanium frame', l: ['5.6 mm thin', 'Left: Action button, volume up / down', 'Right: side button and Camera Control (press · light press · swipe)'] },
  board: { k: 'Chip + modem', t: 'A20 Pro and Apple C2', l: ['A20 Pro: 2 nm · 6-core CPU · 5-core GPU · 12 GB RAM', 'Neural Accelerators in every GPU core', 'C2: Apple-designed 5G modem, mmWave and sub-6 GHz', 'Less power, longer battery life'] },
  battery: { k: 'Power', t: 'Battery', l: ['A large, flat cell fills the body below the plateau', 'Capacity not given in the video'] },
  cams: { k: 'Cameras', t: 'Dual 48 MP', l: ['48 MP Fusion: ƒ/1.6 · six-element lens · 2× optical-quality Telephoto · 4K 120 fps Dolby Vision', 'Sensor-shift OIS: the sensor moves, not the lens', '48 MP Ultra Wide: ƒ/2.2 · 120° field of view · spatial video with the Fusion camera'] },
  magsafe: { k: 'Wireless charging', t: 'MagSafe', l: ['Copper charging coil', '18 magnets snap accessories in place', 'Up to 25 W · Qi2.2'] },
  back: { k: 'Back', t: 'Ceramic Shield + camera plateau', l: ['Camera plateau 10% taller than iPhone Air', 'Two 48 MP cameras, mic and flash', 'Four finishes: Sky Blue, Light Gold, Cloud White, Space Black'] },
};

// ---------------- poses matched to frames of the video (9:16, 720 x 1280) ----------------
const REFS = {
  front: { t: 96, pos: [0, 78, 708], tg: [0, 78, 0], fov: 24 },
  back: { t: 106, pos: [3.4, 80, -700], tg: [3.4, 80, 0], fov: 24, finish: 'blue' },
  white: { t: 107.8, pos: [3.4, 80, -700], tg: [3.4, 80, 0], fov: 24, finish: 'white' },
  gold: { t: 110.3, pos: [309, 85, -618], tg: [-20, 85, 0], fov: 24, finish: 'gold' },
  black: { t: 112, pos: [288, 82, -634], tg: [-8, 80, 0], fov: 24, finish: 'black' },
  side: { t: 85, pos: [350, 86, 5], tg: [0, 80, 0], fov: 24 },
  back34: { t: 48, pos: [262, 177, -353], tg: [15, 116, 0], fov: 34, ex: { cams: 0.12 }, sub: { fusion: 0.5, ultra: 0 } },
  fusion: { t: 39, pos: [226, 226, -220], tg: [16, 122, -10], fov: 24, ex: { cams: 0.32 }, sub: { fusion: 1 } },
  magsafe: { t: 73, pos: [130, 64, -440], tg: [-8, 66, -112], fov: 24, ex: { magsafe: 1, back: 1, cams: 1 } },
  exploded: { t: 1, pos: [980, 125, -490], tg: [0, 75, -20], fov: 24, ex: { glass: 1, display: 1, truedepth: 1, frame: 1, board: 1, battery: 1, cams: 1, magsafe: 1, back: 1 } },
};
let refFocus = 0;
function applyRef(name) {
  const r = REFS[name]; if (!r) return; if (film) stopFilm(); if (game) endGame(); tween = null; controls.autoRotate = false;
  camera.fov = r.fov; camera.position.set(...r.pos); controls.target.set(...r.tg); camera.updateProjectionMatrix();
  for (const k in PART) { exT[k] = ex[k] = (r.ex && r.ex[k]) || 0; sc[k] = scT[k] = 0; }
  subT.fusion = sub.fusion = (r.sub && r.sub.fusion) || 0; subT.ultra = sub.ultra = (r.sub && r.sub.ultra) || 0;
  setFinish(r.finish || 'blue'); for (const k in colTarget) colourTargets[k].color.copy(colTarget[k]);
  refFocus = 0; layout(); controls.update();
}

// ---------------- views ----------------
const VIEWS = {
  hero: { target: [0, 80, 0], dir: [0.5, 0.1, 0.86], frame: [115, 175] },
  front: { target: [0, 80, 0], dir: [0, 0.06, 1], frame: [95, 178] },
  back: { target: [0, 80, 0], dir: [0, 0.06, -1], frame: [95, 178] },
  side: { target: [0, 80, 0], dir: [-1, 0.08, 0.06], frame: [50, 178] },
  plateau: { target: [4, H / 2 + PCY, -4], dir: [-0.38, 0.32, -0.87], frame: [92, 62] },
  buttons: { target: [-W / 2, 112, 0], dir: [-0.88, 0.2, 0.42], frame: [60, 100] },
  exploded: { target: [0, 80, -8], dir: [0.88, 0.24, -0.4], frame: [230, 200], ex: 1 },
  coins: { target: [-W / 2 - 4, 16, 0], dir: [-1, 0.16, 0.12], frame: [80, 56] },
  art: { target: [0, 78, 0], dir: [-0.5, 0.1, -0.86], frame: [100, 178] },
  icon: { target: [8, H / 2 + PCY - 4, -4], dir: [-0.42, 0.2, -0.88], frame: [70, 70] },
  game: { target: [0, 80, -8], dir: [0.82, 0.3, -0.48], frame: [300, 230] },
};
let padTop = 0, padBot = 0;
function layout() {
  camera.aspect = innerWidth / innerHeight;
  const film = document.body.classList.contains('film') || document.body.classList.contains('game');
  padTop = document.body.classList.contains('clean') ? 0 : 56;
  padBot = document.body.classList.contains('clean') ? 0 : film ? (innerWidth < 600 ? 120 : 60) : ($('sheet').offsetHeight + 14);
  camera.setViewOffset(innerWidth, innerHeight, 0, (padBot - padTop) / 2, innerWidth, innerHeight);
  camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight, false);
}
function fitDist(fw, fh) {
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); const vis = Math.max(0.45, (innerHeight - padTop - padBot) / innerHeight);
  return Math.max(fh / 2 / (t * vis), fw / 2 / (t * camera.aspect)) * 1.06;
}
function poseFor(v) { const tg = new THREE.Vector3(...v.target); const dir = new THREE.Vector3(...v.dir).normalize(); return { tg, pos: tg.clone().addScaledVector(dir, fitDist(...v.frame)) }; }
const sphA = new THREE.Spherical(), sphB = new THREE.Spherical();
function interpPose(fromP, fromT, toP, toT, s, out) {
  const tg = fromT.clone().lerp(toT, s);
  sphA.setFromVector3(fromP.clone().sub(fromT)); sphB.setFromVector3(toP.clone().sub(toT));
  let dth = sphB.theta - sphA.theta; while (dth > Math.PI) dth -= 2 * Math.PI; while (dth < -Math.PI) dth += 2 * Math.PI;
  const sp = new THREE.Spherical(THREE.MathUtils.lerp(sphA.radius, sphB.radius, s), THREE.MathUtils.lerp(sphA.phi, sphB.phi, s), sphA.theta + dth * s);
  out.pos.setFromSpherical(sp).add(tg); out.tg.copy(tg);
}
let tween = null, curView = 'hero';
function flyTo(name, dur = 1.5) {
  const v = VIEWS[name]; if (!v) return; curView = name; if (camera.fov !== 24) { camera.fov = 24; camera.updateProjectionMatrix(); } const p = poseFor(v);
  tween = { t0: performance.now(), dur: dur * 1000, fromP: camera.position.clone(), fromT: controls.target.clone(), toP: p.pos, toT: p.tg };
  if (v.ex !== undefined) setExplodeAll(v.ex);
  document.querySelectorAll('#views button').forEach(b => b.classList.toggle('on', b.dataset.v === name));
}
const tmpPose = { pos: new THREE.Vector3(), tg: new THREE.Vector3() };
function stepTween(now) {
  if (!tween) return; const k = Math.min(1, (now - tween.t0) / tween.dur);
  interpPose(tween.fromP, tween.fromT, tween.toP, tween.toT, ease(k), tmpPose); camera.position.copy(tmpPose.pos); controls.target.copy(tmpPose.tg);
  if (k >= 1) tween = null;
}
controls.addEventListener('start', () => { tween = null; idleT = performance.now(); if (film) stopFilm(); });

// ---------------- explode ----------------
function setExplodeAll(v) { for (const k in PART) exT[k] = v; subT.fusion = subT.ultra = v > 0.5 ? 0.35 : 0; $('ex').value = v; }
$('ex').addEventListener('input', e => { if (game) return; setExplodeAll(+e.target.value); });
function stepParts(dt) {
  const a = 1 - Math.exp(-dt * 5);
  let maxEx = 0;
  for (const k in PART) {
    ex[k] += (exT[k] - ex[k]) * a; sc[k] += (scT[k] - sc[k]) * a; maxEx = Math.max(maxEx, ex[k], sc[k]);
    const g = G[k], s = scatter[k];
    g.position.set(s.p.x * sc[k], s.p.y * sc[k], PART[k].off * ex[k] + s.p.z * sc[k]);
    g.rotation.set(s.r.x * sc[k], s.r.y * sc[k], s.r.z * sc[k]);
  }
  for (const id in sub) sub[id] += (subT[id] - sub[id]) * a;
  for (const id in camMods) { const m = camMods[id]; for (const p of m.parts) { const k = sub[id], L = p.userData.lat; p.position.z = p.userData.base + p.userData.sub * k; if (L) { p.position.x = L[0] * k; p.position.y = L[1] * k; } if (p.userData.sub) p.scale.setScalar(1 + (p.userData.grow || 0) * k); }
    m.sensor.position.x = oisJitter ? Math.sin(clock * 37) * 0.35 : 0; m.sensor.position.y = oisJitter ? Math.cos(clock * 29) * 0.3 : 0; }
  const showInternal = maxEx > 0.015 || sub.fusion > 0.015 || sub.ultra > 0.015;
  for (const m of internals) { const p = m.userData.partId; m.visible = p === 'cams' ? (ex.cams > 0.01 || sub.fusion > 0.015 || sub.ultra > 0.015) : (ex[p] > 0.01 || sc[p] > 0.01); }
  { const k = smooth(Math.min(1, ex.magsafe * 2.5)) * smooth(Math.min(1, ex.back * 2.5)); msShadow.material.opacity = 0.85 * k; msShadow.visible = k > 0.01; }
  // glass turns see-through once it lifts away
  const gk = smooth(ex.glass * 4 + sc.glass * 4), go = 1 - 0.62 * gk; mBlackGlass.opacity = go; mBlackGlass.depthWrite = go > 0.98; mBlackGlass.color.copy(GLASS_DARK).lerp(GLASS_CLEAR, gk * (gk < 0.999 || ex.glass > 0.3 ? 1 : 0));
  return maxEx;
}

// ---------------- finishes UI ----------------
function setFinish(id) {
  finish = FINISHES.find(f => f.id === id) || FINISHES[0];
  for (const k in colTarget) colTarget[k].set(finish[k]);
  mRing.emissive.setHex(finish.id === 'black' ? 0x070708 : 0x24272b);
  document.querySelectorAll('#sw button').forEach(b => b.classList.toggle('on', b.dataset.f === finish.id));
  $('swName').textContent = finish.name;
}
$('sw').innerHTML = FINISHES.map(f => '<button data-f="' + f.id + '" aria-label="' + f.name + '" style="background:' + f.sw + '"></button>').join('') + '<span id="swName"></span>';
$('sw').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setFinish(b.dataset.f); });
setFinish(params.get('finish') || 'blue'); for (const k in colTarget) colourTargets[k].color.copy(colTarget[k]);

// ---------------- UI ----------------
const toastEl = $('toast'); let toastT = 0;
function toast(msg, ms = 2200) { toastEl.textContent = msg; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), ms); }
const card = $('card');
function openInfo(k) { const i = INFO[k]; if (!i) return; card.querySelector('.k').textContent = i.k; card.querySelector('h3').textContent = i.t; card.querySelector('.l').innerHTML = i.l.map(x => '<div>' + x + '</div>').join(''); card.classList.remove('hide'); }
card.querySelector('.x').onclick = () => card.classList.add('hide');
$('views').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.v !== 'exploded' && curView === 'exploded') setExplodeAll(0); if (coins.visible && b.dataset.v !== 'coins') toggleCoins(false); flyTo(b.dataset.v); });
function setScreen(on) { screenOn = on; if (on) drawScreen(); screenTarget = on ? 1.0 : 0; $('bScreen').classList.toggle('on', on); }
let screenTarget = 1.0;
$('bScreen').onclick = () => setScreen(!screenOn); $('bScreen').classList.add('on');
$('bSpin').onclick = () => { controls.autoRotate = !controls.autoRotate; $('bSpin').classList.toggle('on', controls.autoRotate); };
function toggleCoins(on = !coins.visible) { if (on && film) stopFilm(); if (on && game) endGame(); coins.visible = on; $('bCoin').classList.toggle('on', on); if (on) { setExplodeAll(0); flyTo('coins'); toast('Two £1 coins = 5.6 mm, the same as the Air 2 body', 3500); } else flyTo('side'); }
$('bCoin').onclick = () => toggleCoins();
const modal = $('modal');
function openModal(html) { $('mbody').innerHTML = html; modal.classList.remove('hide'); }
modal.addEventListener('click', e => { if (e.target === modal || e.target.classList.contains('x')) modal.classList.add('hide'); });
$('bSpecs').onclick = () => openModal('<h2>iPhone Air 2 concept specs</h2><p class="note">As claimed in the concept post and video by @dhaveedsc3. This is a fan concept, not an Apple product or announcement.</p>' +
  '<ul><li>5.6 mm titanium frame</li><li>Camera plateau 10% taller than the iPhone Air</li><li>Under-display Face ID (infrared camera in the corner, dot projector + flood illuminator)</li><li>6.5″ Super Retina XDR, 2736 × 1260, 460 ppi, ProMotion up to 120 Hz, 3000 nits peak outdoors</li><li>Ceramic Shield 2 front, Ceramic Shield back</li><li>48 MP Fusion (ƒ/1.6, six-element, sensor-shift OIS, 2× optical-quality Telephoto, 4K 120 fps Dolby Vision)</li><li>48 MP Ultra Wide (ƒ/2.2, 120° field of view, spatial video)</li><li>18 MP Center Stage front camera</li><li>A20 Pro: 2 nm, 6-core CPU, 5-core GPU, 12 GB RAM</li><li>Apple C2 5G modem, mmWave and sub-6 GHz</li><li>MagSafe: copper coil, 18 magnets, up to 25 W, Qi2.2</li><li>Action button, Camera Control, four finishes</li></ul>' +
  '<h4>Model size</h4><p>Built to the real iPhone Air footprint: 156.2 × 74.7 × 5.64 mm. The plateau height (35 mm), lens sizes and button positions are measured from the video frames, so they are close estimates.</p>');
$('bInfo').onclick = () => openModal('<h2>About this model</h2><p>A 3D replica of the <b>iPhone Air 2 concept</b> from <a href="https://x.com/dhaveedsc3/status/2136761956287873494" target="_blank" rel="noopener">@dhaveedsc3\'s video on X</a> (26 Dec 2026). Every part was modelled from scratch from the video frames and the real iPhone Air dimensions.</p>' +
  '<h4>How to use</h4><ul><li>Drag to orbit, pinch or scroll to zoom, two fingers to pan.</li><li>Tap any part for its details. Tap the screen to wake or sleep it.</li><li><b>Play film</b> replays the video\'s tour: Face ID, both cameras, the chip, MagSafe, the thin frame and the four finishes.</li><li><b>Build it</b>: tap the scattered parts in the order they go together, against the clock.</li><li><b>£1 coins</b>: two stacked coins are exactly 5.6 mm.</li></ul>' +
  '<h4>Credits</h4><ul><li>Concept design and specs: @dhaveedsc3 (video on X).</li><li>3D model, textures and lock screen: made for Colin by Grok Bot. No third-party models used.</li><li>three.js r170, MIT licence (vendored in /vendor).</li></ul><p class="note">Apple, iPhone, MagSafe and Ceramic Shield are trademarks of Apple Inc. This is an unofficial fan concept, not an Apple product.</p>');

// ---------------- tags (exploded labels) ----------------
const tagEls = {}; for (const k in PART) { const d = document.createElement('div'); d.className = 'tag'; d.textContent = PART[k].name; d.style.opacity = 0; $('tags').appendChild(d); tagEls[k] = d; }
const v3 = new THREE.Vector3();
function updateTags() {
  for (const k in PART) {
    const e = Math.max(ex[k], sc[k]); const show = !film && (game ? game.left.includes(k) : e > 0.4 && Math.abs(PART[k].off) > 0.1 || (e > 0.4 && k === 'frame'));
    const el = tagEls[k]; el.style.opacity = show ? 1 : 0; if (!show) continue;
    v3.set(...PART[k].anchor); G[k].localToWorld(v3); v3.project(camera);
    el.style.left = ((v3.x + 1) / 2 * innerWidth) + 'px'; el.style.top = ((1 - v3.y) / 2 * innerHeight) + 'px';
    el.classList.toggle('next', !!game && game.left[0] === k && game.hint);
  }
}

// ---------------- picking ----------------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let downAt = null;
canvas.addEventListener('pointerdown', e => { downAt = [e.clientX, e.clientY, performance.now()]; });
canvas.addEventListener('pointerup', e => {
  if (!downAt) return; const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]); downAt = null; if (moved > 8) return;
  ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObject(phone, true).filter(h => h.object.visible && (h.object.material.opacity === undefined || h.object.material.opacity > 0.5 || h.object.userData.partId !== 'glass'));
  if (!hits.length) { card.classList.add('hide'); return; }
  const o = hits[0].object, part = o.userData.partId;
  if (game) { gameTap(part); return; }
  if (film) return;
  if (o.name === 'screen' && ex.display < 0.05) { setScreen(!screenOn); return; }
  if (o.name === 'flash') { flashOn = !flashOn; toast(flashOn ? 'Flash on' : 'Flash off'); return; }
  openInfo(part);
});
let flashOn = false;

// ---------------- Build-it game ----------------
let game = null;
function startGame() {
  if (film) stopFilm(); card.classList.add('hide'); toggleCoins(false);
  document.body.classList.add('game'); $('game').classList.remove('hide'); layout();
  for (const k in PART) { const s = scatter[k]; s.p.set((rnd() - 0.5) * 220, (rnd() - 0.3) * 70, (rnd() - 0.5) * 80); s.r.set((rnd() - 0.5) * 0.7, (rnd() - 0.5) * 1.2, (rnd() - 0.5) * 0.6); exT[k] = 1; scT[k] = 1; }
  subT.fusion = subT.ultra = 0;
  game = { left: ORDER.slice(), t0: performance.now(), miss: 0, hint: false, done: false, lastOk: performance.now() };
  flyTo('game', 1.4); updGame();
}
function updGame() {
  const n = ORDER.length - game.left.length; $('gStep').textContent = 'Part ' + Math.min(n + 1, ORDER.length) + ' of ' + ORDER.length;
  $('gNext').textContent = game.left.length ? PART[game.left[0]].name : 'Done!';
  $('gMiss').textContent = game.miss + (game.miss === 1 ? ' miss' : ' misses');
  const best = +localStorage.getItem('air2best') || 0; $('gBest').textContent = best ? 'Best ' + best.toFixed(1) + ' s' : 'No best yet';
}
function gameTap(part) {
  if (!game || game.done) return;
  if (part === game.left[0]) {
    game.left.shift(); exT[part] = 0; scT[part] = 0; game.hint = false; game.lastOk = performance.now();
    if (!game.left.length) { game.done = true; const t = (performance.now() - game.t0) / 1000 + game.miss * 3; const best = +localStorage.getItem('air2best') || 0;
      if (!best || t < best) localStorage.setItem('air2best', t.toFixed(1));
      $('gNext').textContent = (!best || t < best ? 'New best! ' : 'Assembled! ') + t.toFixed(1) + ' s'; setTimeout(() => flyTo('hero', 1.6), 600); updGame(); $('gNext').textContent = (!best || t < best ? 'New best! ' : 'Assembled in ') + t.toFixed(1) + ' s'; return; }
  } else { game.miss++; const el = $('game'); el.classList.remove('bad'); void el.offsetWidth; el.classList.add('bad'); toast('That\'s the ' + PART[part].name + '. +3 s'); }
  updGame();
}
function endGame() { game = null; $('game').classList.add('hide'); document.body.classList.remove('game'); for (const k in PART) { scT[k] = 0; exT[k] = 0; } layout(); flyTo('hero'); }
$('bGame').onclick = startGame; $('gQuit').onclick = endGame;

// ---------------- the film: replay of the video's tour ----------------
const SHOTS = [
  { d: 3.0, ref: 'exploded', from: { ex: 1 }, orbit: -3, cap: ['Concept', 'iPhone Air 2', 'Still super thin at 5.6 mm · camera plateau 10% taller'], finish: 'blue' },
  { d: 3.6, v: { target: [0, 80, 0], dir: [0.55, 0.22, 0.8], frame: [150, 190] }, ex: {}, orbit: -14, cap: null },
  { d: 3.8, ref: 'front', orbit: 2, cap: ['Display', '6.5″ Super Retina XDR', '2736 × 1260 · 460 ppi<br>ProMotion up to 120 Hz<br>3000 nits peak outdoors'] },
  { d: 3.6, v: { target: [-W / 2 + 14, H - 12, 2], dir: [0.15, 0.2, 1], frame: [34, 26] }, ex: {}, orbit: 5, cap: ['Face ID · under the display', 'Infrared camera, in the corner', 'The sensors sit beneath the screen'] },
  { d: 4.0, v: { target: [0, H - 10, 30], dir: [0.85, 0.3, 0.45], frame: [110, 70] }, ex: { glass: 0.7, display: 0.55, truedepth: 0.6 }, orbit: -10, cap: ['Front cameras', 'TrueDepth system', 'Out through the screen<br>Dot projector + flood illuminator<br>18 MP Center Stage'] },
  { d: 4.2, ref: 'fusion', orbit: 3, cap: ['Main camera', '48 MP Fusion', 'ƒ/1.6 · six-element lens<br>2× optical-quality Telephoto<br>4K 120 fps Dolby Vision'] },
  { d: 3.8, v: { target: [23, H / 2 + PCY, -17.5], dir: [-0.35, 0.18, -0.92], frame: [22, 17] }, ex: { cams: 0.32 }, sub: { fusion: 1 }, ois: true, orbit: 6, cap: ['Stabilisation', 'Sensor-shift OIS', 'The sensor moves, not the lens<br>Thousands of corrections a second'] },
  { d: 4.2, v: { target: [4, H / 2 + PCY, -18], dir: [0.5, 0.25, -0.82], frame: [62, 46] }, ex: { cams: 0.32 }, sub: { ultra: 1 }, orbit: -8, cap: ['Ultra Wide', '48 MP Ultra Wide', 'ƒ/2.2 · 120° field of view<br>Spatial video with the Fusion camera<br>Plateau 10% taller to make room for it'] },
  { d: 4.4, v: { target: [0, 80, -8], dir: [0.9, 0.22, -0.36], frame: [230, 200] }, ex: { glass: 1, display: 1, truedepth: 1, frame: 1, board: 1, battery: 1, cams: 1, magsafe: 1, back: 1 }, orbit: -12, cap: ['Inside', 'Every layer', 'Nine parts in a 5.6 mm body'] },
  { d: 3.8, v: { target: [-12, H - 20, -30], dir: [-0.35, 0.3, -0.89], frame: [52, 38] }, ex: { board: 0.75, battery: 1, cams: 1, magsafe: 1, back: 1 }, orbit: 8, cap: ['Chip', 'A20 Pro', '2 nm · 6-core CPU<br>5-core GPU · 12 GB RAM<br>Neural Accelerators in every GPU core'] },
  { d: 3.6, v: { target: [-28.5, H - 19, -30], dir: [-0.2, 0.25, -0.95], frame: [40, 30] }, ex: { board: 0.75, battery: 1, cams: 1, magsafe: 1, back: 1 }, orbit: -6, cap: ['Modem', 'Apple C2', 'Apple-designed 5G modem<br>mmWave and sub-6 GHz<br>Less power, longer battery life'] },
  { d: 4.0, ref: 'magsafe', orbit: 3, cap: ['Wireless charging', 'MagSafe', 'Copper charging coil<br>18 magnets snap accessories in place<br>Up to 25 W · Qi2.2'] },
  { d: 3.8, ref: 'side', orbit: 0, cap: ['Design', 'Titanium frame', '5.6 mm thin'] },
  { d: 3.4, v: { target: [W / 2, 30, 0], dir: [1, 0.12, 0.15], frame: [40, 52] }, ex: {}, orbit: -6, cap: ['Design', 'Camera Control', 'Press · light press · swipe'] },
  { d: 3.4, v: { target: [-W / 2, 112, 0], dir: [-1, 0.15, 0.2], frame: [40, 58] }, ex: {}, orbit: 6, cap: ['Design', 'Action button + volume', 'Up · down'] },
  { d: 3.4, ref: 'back34', orbit: 3, cap: ['Back', 'Ceramic Shield', 'Frosted glass with a polished Apple logo'] },
  { d: 2.2, ref: 'back', orbit: 1, finish: 'blue', cap: ['Four finishes', 'Sky Blue', ''] },
  { d: 2.2, ref: 'gold', orbit: -1, finish: 'gold', cap: ['Four finishes', 'Light Gold', ''] },
  { d: 2.2, ref: 'white', orbit: 1, finish: 'white', cap: ['Four finishes', 'Cloud White', ''] },
  { d: 2.2, ref: 'black', orbit: -1, finish: 'black', cap: ['Four finishes', 'Space Black', ''] },
  { d: 4.0, v: { target: [0, 80, 0], dir: [0.4, 0.15, 0.9], frame: [110, 180] }, ex: {}, orbit: -10, finish: 'blue', cap: ['Concept', 'iPhone Air 2', 'Based on @dhaveedsc3\'s video · not an Apple product'] },
];
// shots matched to the video use its exact camera (pose, focal length, explode state)
for (const sh of SHOTS) if (sh.ref) { const r = REFS[sh.ref]; sh.ex = { ...(r.ex || {}) }; if (r.sub) sh.sub = r.sub; if (r.finish && !sh.finish) sh.finish = r.finish; }
const FILM_LEN = SHOTS.reduce((a, s) => a + s.d, 0);
let film = null, oisJitter = false;
const capEl = $('cap');
function showCap(c) { capEl.classList.remove('on'); setTimeout(() => { if (!c) return; capEl.querySelector('.k').textContent = c[0]; capEl.querySelector('.t').textContent = c[1]; capEl.querySelector('.l').innerHTML = c[2]; capEl.classList.add('on'); }, 250); }
function startFilm() {
  if (game) endGame(); card.classList.add('hide'); toggleCoins(false); setScreen(true);
  document.body.classList.add('film'); layout(); controls.autoRotate = false;
  film = { t: 0, i: -1, last: performance.now() }; $('bFilm').innerHTML = '&#9632; Stop';
}
function stopFilm() {
  if (!film) return; film = null; oisJitter = false; document.body.classList.remove('film'); capEl.classList.remove('on'); $('bFilm').innerHTML = '&#9654; Play film';
  setExplodeAll(0); subT.fusion = subT.ultra = 0; layout(); flyTo('hero', 1.2);
}
$('bFilm').onclick = () => film ? stopFilm() : startFilm();
function stepFilm(dt) {
  film.t += dt; let acc = 0, i = 0; while (i < SHOTS.length && film.t > acc + SHOTS[i].d) { acc += SHOTS[i].d; i++; }
  if (i >= SHOTS.length) { stopFilm(); return; }
  const sh = SHOTS[i], lt = film.t - acc;
  if (i !== film.i) {
    film.i = i; film.fromP = camera.position.clone(); film.fromT = controls.target.clone(); if (sh.ref) { const r = REFS[sh.ref]; film.toT = new THREE.Vector3(...r.tg); const k = Math.max(1, (720 / 1280) / camera.aspect); film.toP = new THREE.Vector3(...r.pos).sub(film.toT).multiplyScalar(k).add(film.toT); } else { const p = poseFor(sh.v); film.toP = p.pos; film.toT = p.tg; }
    if (sh.from) for (const k in PART) { ex[k] = sh.from.ex; }
    for (const k in PART) exT[k] = sh.ex[k] || 0; subT.fusion = (sh.sub && sh.sub.fusion) || 0; subT.ultra = (sh.sub && sh.sub.ultra) || 0;
    oisJitter = !!sh.ois; if (sh.finish) setFinish(sh.finish); showCap(sh.cap);
    if (i === 0) { film.fromP = film.toP.clone(); film.fromT = film.toT.clone(); }
  }
  const tf = sh.ref ? REFS[sh.ref].fov : 24; if (Math.abs(camera.fov - tf) > 0.01) { camera.fov += (tf - camera.fov) * Math.min(1, dt * 5); camera.updateProjectionMatrix(); }
  const fly = Math.min(1.7, sh.d * 0.45);
  const drift = THREE.MathUtils.degToRad(sh.orbit || 0) * (lt / sh.d);
  const off = film.toP.clone().sub(film.toT).applyAxisAngle(new THREE.Vector3(0, 1, 0), drift); const toP = film.toT.clone().add(off);
  interpPose(film.fromP, film.fromT, toP, film.toT, ease(lt / fly), tmpPose); camera.position.copy(tmpPose.pos); controls.target.copy(tmpPose.tg);
}

// ---------------- loop ----------------
let clock = 0, last = performance.now(), idleT = performance.now(), frames = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt; frames++;
  if (film) stepFilm(dt); else stepTween(now);
  stepParts(dt);
  for (const k in colTarget) colourTargets[k].color.lerp(colTarget[k], 1 - Math.exp(-dt * 6));
  mScreen.emissiveIntensity += (screenTarget - mScreen.emissiveIntensity) * (1 - Math.exp(-dt * 8));
  flashMat.emissiveIntensity += ((flashOn ? 2.5 : 0) - flashMat.emissiveIntensity) * 0.2;
  if (game && !game.done) { $('gTime').textContent = ((now - game.t0) / 1000).toFixed(1) + ' s'; if (now - game.lastOk > 7000) game.hint = true; }
  if (!film && !game && !tween && !controls.autoRotate && now - idleT > 14000 && curView === 'hero') { controls.autoRotate = true; }
  controls.update();
  bgSphere.position.copy(camera.position);
  focusU.value = refFocus || camera.position.distanceTo(controls.target);
  renderer.render(scene, camera);
  updateTags();
  requestAnimationFrame(frame);
}
canvas.addEventListener('pointerdown', () => { idleT = performance.now(); if (controls.autoRotate && !$('bSpin').classList.contains('on')) controls.autoRotate = false; });
addEventListener('resize', () => { layout(); });
layout();
{ const p = poseFor(VIEWS.hero); camera.position.copy(p.pos); controls.target.copy(p.tg); }
requestAnimationFrame(t => { last = t; frame(t); });
function assetsReady() { buildEnv(); setTimeout(() => { $('loader').classList.add('done'); window.__ready = true; }, 200); }
setTimeout(() => { if (!window.__ready) { $('loader').classList.add('done'); window.__ready = true; } }, 15000);

// test hooks
window.AIR = {
  view: n => flyTo(n, 0.01), explode: v => { setExplodeAll(v); for (const k in PART) ex[k] = v; }, finish: setFinish, film: startFilm, stop: stopFilm,
  seek: t => { if (!film) startFilm(); film.t = t; film.i = -1; }, game: startGame, coins: toggleCoins, info: openInfo,
  snap: () => { if (tween) { tween.t0 = -1e9; stepTween(performance.now()); } for (const k in PART) { ex[k] = exT[k]; sc[k] = scT[k]; } sub.fusion = subT.fusion; sub.ultra = subT.ultra; for (const k in colTarget) colourTargets[k].color.copy(colTarget[k]); },
  frames: () => frames,
  ref: applyRef, look: (k, v) => { LOOK[k] = v; if (k === 'envI') scene.environmentIntensity = v; else if (k === 'key') key.intensity = v; else if (k === 'exposure') renderer.toneMappingExposure = v; else if (k === 'dofK') dofKU.value = v; else buildEnv(); }, LOOK, mats: { mFrame, mBack, mPlat, mLogo, mRing, deskMat },
  seekHard: t => { if (!film) startFilm(); film.t = t; film.i = -1; stepFilm(0); film.fromP = film.toP.clone(); film.fromT = film.toT.clone(); stepFilm(0); for (const k in PART) ex[k] = exT[k]; sub.fusion = subT.fusion; sub.ultra = subT.ultra; for (const k in colTarget) colourTargets[k].color.copy(colTarget[k]); },
};
