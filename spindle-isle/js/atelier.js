// v1.2 picture. Each piece stays hidden while its switch is off, so the isle
// matches v1.1. Pip is never drawn through this pass.
import * as THREE from '../vendor/three.module.js';
import { LEVEL } from './level.js';

function rand(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTex(draw, size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 2;
  return t;
}

function stoneTex() {
  return canvasTex((g, s) => {
    g.fillStyle = '#e4d2b2';
    g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(118, 148, 78, 0.16)';
    for (let i = 0; i < 10; i++) {
      g.beginPath();
      g.ellipse(Math.random() * s, Math.random() * s, 22 + Math.random() * 24, 12 + Math.random() * 14, Math.random(), 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 280; i++) {
      const x = Math.random() * s, y = Math.random() * s;
      g.fillStyle = `rgba(${168 + Math.random() * 28},${142 + Math.random() * 22},${104 + Math.random() * 18},${0.06 + Math.random() * 0.08})`;
      g.beginPath();
      g.ellipse(x, y, 3 + Math.random() * 6, 2 + Math.random() * 3, Math.random(), 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(150, 122, 86, 0.10)';
    for (let i = 0; i < 8; i++) {
      g.beginPath();
      g.moveTo(Math.random() * s, Math.random() * s);
      g.lineTo(Math.random() * s, Math.random() * s);
      g.stroke();
    }
  });
}

function woodTex() {
  return canvasTex((g, s) => {
    g.fillStyle = '#e2b56a';
    g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y++) {
      const wobble = Math.sin(y * 0.08) * 8 + Math.sin(y * 0.021) * 14;
      g.strokeStyle = `rgba(140, 88, 36, ${0.08 + (y % 7) * 0.012})`;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(s * 0.3, y + wobble * 0.2, s * 0.7, y - wobble * 0.15, s, y + wobble * 0.05);
      g.stroke();
    }
    for (let i = 0; i < 7; i++) {
      g.strokeStyle = 'rgba(110, 70, 28, 0.22)';
      g.beginPath();
      g.ellipse(30 + i * 32, 40 + (i % 3) * 60, 10, 4, 0.2, 0, Math.PI * 2);
      g.stroke();
    }
  }, 256);
}

function grassTex() {
  return canvasTex((g, s) => {
    g.fillStyle = '#7ec85a';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 700; i++) {
      g.fillStyle = `rgba(${70 + Math.random() * 50},${140 + Math.random() * 70},${40 + Math.random() * 30},${0.2 + Math.random() * 0.35})`;
      g.fillRect(Math.random() * s, Math.random() * s, 2 + Math.random() * 5, 3 + Math.random() * 8);
    }
  });
}

function deckGeo(w, d, h) {
  const shape = new THREE.Shape();
  const hw = w / 2, hd = d / 2;
  const rr = Math.min(0.34, hw * 0.38, hd * 0.38);
  shape.moveTo(-hw + rr, -hd);
  shape.lineTo(hw - rr, -hd);
  shape.absarc(hw - rr, -hd + rr, rr, -Math.PI / 2, 0, false);
  shape.lineTo(hw, hd - rr);
  shape.absarc(hw - rr, hd - rr, rr, 0, Math.PI / 2, false);
  shape.lineTo(-hw + rr, hd);
  shape.absarc(-hw + rr, hd - rr, rr, Math.PI / 2, Math.PI, false);
  shape.lineTo(-hw, -hd + rr);
  shape.absarc(-hw + rr, -hd + rr, rr, Math.PI, Math.PI * 1.5, false);
  const depth = Math.max(0.2, h - 0.08);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.07,
    bevelSegments: 3, curveSegments: 5,
  });
  geo.translate(0, 0, -depth / 2);
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

const SKY_FRAG = `
  varying vec3 vDir;
  uniform float uTime;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p){
    vec2 i = floor(p); vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p){
    float v = 0.0; float a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
    return v;
  }
  void main(){
    vec3 dir = normalize(vDir - cameraPosition);
    float h = dir.y * 0.5 + 0.5;
    vec3 top = vec3(0.46, 0.72, 0.98);
    vec3 mid = vec3(1.0, 0.82, 0.52);
    vec3 hor = vec3(1.0, 0.95, 0.82);
    vec3 col = mix(hor, mid, smoothstep(0.0, 0.36, h));
    col = mix(col, top, smoothstep(0.24, 0.86, h));
    vec3 sunDir = normalize(vec3(-0.12, 0.22, 0.97));
    float sun = max(dot(dir, sunDir), 0.0);
    col += vec3(1.0, 0.94, 0.74) * pow(sun, 4.0) * 0.2;
    col += vec3(1.0, 0.98, 0.92) * pow(sun, 180.0) * 0.55;
    float ang = atan(dir.x - sunDir.x, dir.z - sunDir.z);
    float rays = pow(sun, 1.8) * (0.55 + 0.45 * sin(ang * 9.0 + uTime * 0.15));
    col += vec3(1.0, 0.93, 0.7) * rays * 0.045 * smoothstep(0.0, 0.28, dir.y);
    vec2 uv = dir.xz / max(0.28, dir.y * 0.7 + 0.22);
    float n1 = fbm(uv * 0.7 + vec2(uTime * 0.01, 0.0));
    float n2 = fbm(uv * 1.35 + vec2(4.0, -uTime * 0.008));
    float cloud = smoothstep(0.28, 0.58, n1) * 0.95 + smoothstep(0.38, 0.68, n2) * 0.55;
    cloud *= smoothstep(-0.02, 0.22, dir.y);
    vec3 cloudCol = mix(vec3(1.0, 0.96, 0.88), vec3(1.0, 0.99, 0.97), smoothstep(0.35, 0.75, n2));
    col = mix(col, cloudCol, clamp(cloud, 0.0, 0.92));
    col += vec3(1.0, 0.94, 0.74) * rays * 0.09 * smoothstep(0.0, 0.35, dir.y);
    gl_FragColor = vec4(col, 1.0);
  }`;

const WATER_FRAG = `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vPos;
  varying vec3 vN;
  void main(){
    vec3 V = normalize(cameraPosition - vPos);
    vec3 N = normalize(vN);
    float fres = pow(1.0 - max(dot(N, V), 0.0), 2.2);
    float c1 = sin(vPos.x * 7.0 + uTime * 1.6) * sin(vPos.z * 6.4 - uTime * 1.3);
    float c2 = sin((vPos.x + vPos.z) * 9.0 - uTime * 2.1);
    float caustic = pow(max(c1, 0.0), 3.0) * 0.55 + pow(max(c2, 0.0), 6.0) * 0.35;
    float spark = pow(max(sin(vPos.x * 12.0 + uTime * 2.4) * sin(vPos.z * 11.0 - uTime), 0.0), 12.0);
    vec3 deep = vec3(0.12, 0.52, 0.58);
    vec3 midc = vec3(0.38, 0.86, 0.82);
    vec3 col = mix(deep, midc, 0.4 + fres * 0.55);
    col += vec3(0.95, 0.98, 0.82) * caustic * 0.45;
    col += vec3(1.0, 0.97, 0.82) * spark * 0.7;
    col += vec3(0.86, 0.97, 0.95) * fres * 0.2;
    float edge = smoothstep(0.1, 0.0, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));
    col = mix(col, vec3(0.95, 0.99, 0.97), edge * 0.35);
    gl_FragColor = vec4(col, 0.78);
  }`;

const WATER_VERT = `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vPos;
  varying vec3 vN;
  void main(){
    vUv = uv;
    vec3 p = position;
    float w = sin(p.x * 3.1 + uTime * 1.7) * 0.03 + cos(p.y * 3.5 + uTime * 1.25) * 0.022;
    p.z += w;
    vec3 n = normalize(vec3(-cos(p.x * 3.1 + uTime * 1.7) * 0.1, -sin(p.y * 3.5 + uTime * 1.25) * 0.08, 1.0));
    vec4 wpos = modelMatrix * vec4(p, 1.0);
    vPos = wpos.xyz;
    vN = normalize(mat3(modelMatrix) * n);
    gl_Position = projectionMatrix * viewMatrix * wpos;
  }`;

const TIER = [
  { grass: 420, flowers: 48, roots: 1 },
  { grass: 240, flowers: 28, roots: 0.7 },
  { grass: 120, flowers: 16, roots: 0.45 },
  { grass: 56, flowers: 8, roots: 0.25 },
];

export function createAtelier(ctx) {
  const { scene, world, camera, timeU, feat, getTier, sky, waters, gear, mill, bloom, pipMats } = ctx;
  const rng = rand(77);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  const stoneMap = stoneTex();
  const woodMap = woodTex();
  const grassMap = grassTex();
  stoneMap.repeat.set(2.2, 2.2);
  woodMap.repeat.set(1.6, 2.4);
  grassMap.repeat.set(2.4, 2.4);

  const mats = {
    grass: new THREE.MeshStandardMaterial({ map: grassMap, color: 0xd8f0b0, roughness: 0.86 }),
    stone: new THREE.MeshStandardMaterial({ map: stoneMap, color: 0xfff4e4, roughness: 0.82 }),
    petal: new THREE.MeshStandardMaterial({ map: grassMap, color: 0xffe7b0, roughness: 0.7 }),
    wood: new THREE.MeshStandardMaterial({ map: woodMap, color: 0xfff1d2, roughness: 0.58 }),
  };

  const craft = new THREE.Group();
  world.add(craft);
  const plainDecks = [];
  const plainRocks = [];
  world.traverse((o) => {
    if (o.userData && o.userData.deck) plainDecks.push(o);
    if (o.userData && o.userData.rock) plainRocks.push(o);
  });

  let craftStop = null;
  function addCraftDeck(entry, palette) {
    const geo = deckGeo(entry.half[0] * 2, entry.half[2] * 2, entry.half[1] * 2);
    const mesh = new THREE.Mesh(geo, mats[palette] || mats.grass);
    mesh.position.set(entry.pos[0], entry.pos[1], entry.pos[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    craft.add(mesh);
    if (entry.id === 'gearstop') craftStop = mesh;
  }
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x8fbf62, roughness: 0.86 });
  for (const s of LEVEL.slabs) {
    const kind = s.mat === 'stone' ? 'stone' : s.mat === 'petal' ? 'petal' : 'grass';
    addCraftDeck(s, kind);
    if (kind === 'stone') {
      const moss = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), mossMat);
      moss.scale.set(s.half[0] * 0.92, 0.045, s.half[2] * 0.92);
      moss.position.set(s.pos[0], s.pos[1] + s.half[1] + 0.01, s.pos[2]);
      moss.receiveShadow = true;
      craft.add(moss);
    }
  }
  for (const s of LEVEL.curbs) {
    const kind = s.mat === 'stone' ? 'stone' : s.mat === 'wood' ? 'wood' : s.mat === 'petal' ? 'petal' : 'grass';
    addCraftDeck(s, kind);
  }
  for (const s of LEVEL.ramps) {
    const geo = new THREE.BoxGeometry(s.half[0] * 2, s.half[1] * 2, s.half[2] * 2);
    const mesh = new THREE.Mesh(geo, s.mat === 'stone' ? mats.stone : mats.wood);
    mesh.position.set(s.pos[0], s.pos[1], s.pos[2]);
    const basis = new THREE.Matrix4().makeBasis(
      new THREE.Vector3().fromArray(s.ax),
      new THREE.Vector3().fromArray(s.ay),
      new THREE.Vector3().fromArray(s.az)
    );
    mesh.quaternion.setFromRotationMatrix(basis);
    mesh.castShadow = true;
    craft.add(mesh);
  }

  const cliff = new THREE.Group();
  craft.add(cliff);
  const rootMat = new THREE.MeshStandardMaterial({ color: 0xc4a06a, roughness: 0.9 });
  const vineMat = new THREE.MeshStandardMaterial({ color: 0x6aaa48, roughness: 0.8 });
  const underMat = new THREE.MeshStandardMaterial({ map: stoneMap, color: 0xe6c898, roughness: 0.92 });
  for (const s of LEVEL.slabs) {
    if (s.half[0] < 0.8) continue;
    const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), underMat);
    belly.scale.set(s.half[0] * 0.98, 0.72, s.half[2] * 0.98);
    belly.position.set(s.pos[0], s.top - 1.05, s.pos[2]);
    belly.castShadow = true;
    cliff.add(belly);
    const n = 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rng();
      const root = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.035, 0.55 + rng() * 0.35, 5), rootMat);
      root.position.set(
        s.pos[0] + Math.cos(a) * s.half[0] * 0.78,
        s.top - 1.35,
        s.pos[2] + Math.sin(a) * s.half[2] * 0.78
      );
      root.rotation.z = (rng() - 0.5) * 0.5;
      root.rotation.x = (rng() - 0.5) * 0.4;
      cliff.add(root);
      if (i % 2 === 0) {
        const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.7, 5), vineMat);
        vine.position.copy(root.position);
        vine.position.y -= 0.15;
        vine.rotation.z = 0.3;
        cliff.add(vine);
      }
    }
  }

  const garden = new THREE.Group();
  world.add(garden);
  const spots = [];
  const blooms = [];
  for (const s of LEVEL.slabs) {
    if (s.mat === 'stone') continue;
    const n = Math.round(s.half[0] * s.half[2] * 18);
    for (let i = 0; i < n; i++) {
      spots.push({
        x: s.pos[0] + (rng() - 0.5) * s.half[0] * 1.7,
        y: s.top,
        z: s.pos[2] + (rng() - 0.5) * s.half[2] * 1.7,
        h: 0.24 + rng() * 0.34,
        phase: rng() * 6.28,
      });
      if (rng() > 0.8) blooms.push({
        x: s.pos[0] + (rng() - 0.5) * s.half[0] * 1.55,
        y: s.top,
        z: s.pos[2] + (rng() - 0.5) * s.half[2] * 1.55,
        kind: Math.floor(rng() * 4),
      });
    }
  }
  const blade = new THREE.ConeGeometry(0.028, 1, 4, 1);
  blade.translate(0, 0.5, 0);
  const grass = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), spots.length);
  spots.forEach((p, i) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.scale.set(0.8, p.h, 0.8);
    dummy.rotation.set(0, p.phase, (p.phase - 3) * 0.08);
    dummy.updateMatrix();
    grass.setMatrixAt(i, dummy.matrix);
    col.setHSL(0.25 + (i % 8) * 0.012, 0.58, 0.42 + (i % 5) * 0.02);
    grass.setColorAt(i, col);
  });
  garden.add(grass);

  const species = [
    new THREE.SphereGeometry(0.07, 8, 6),
    new THREE.ConeGeometry(0.06, 0.12, 6),
    new THREE.SphereGeometry(0.055, 7, 6),
    new THREE.CylinderGeometry(0.02, 0.05, 0.1, 6),
  ];
  const hues = [0xfff4b0, 0xffd0e6, 0xd8ccff, 0xffe0b0, 0xf7fff4, 0xfff0d8];
  const flowerMeshes = species.map((geo, k) => {
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 }), Math.max(1, blooms.length));
    let n = 0;
    blooms.forEach((p, i) => {
      if (p.kind !== k) return;
      dummy.position.set(p.x, p.y + 0.16, p.z);
      dummy.scale.set(1, k === 2 ? 0.7 : 1, 1);
      dummy.rotation.set(0, i, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(n, dummy.matrix);
      mesh.setColorAt(n, col.set(hues[i % hues.length]));
      n++;
    });
    mesh.count = n;
    mesh.userData.full = n;
    garden.add(mesh);
    return mesh;
  });

  const sky12 = new THREE.ShaderMaterial({
    side: THREE.BackSide, fog: false, toneMapped: false,
    uniforms: { uTime: timeU },
    vertexShader: `varying vec3 vDir; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vDir = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: SKY_FRAG,
  });
  const cTex = canvasTex((g, s) => {
    const puff = (x, y, r, a) => {
      const grd = g.createRadialGradient(x, y, r * 0.12, x, y, r);
      grd.addColorStop(0, `rgba(255,252,246,${a})`);
      grd.addColorStop(0.55, `rgba(255,246,232,${a * 0.45})`);
      grd.addColorStop(1, 'rgba(255,246,232,0)');
      g.fillStyle = grd;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    };
    puff(s * 0.38, s * 0.58, s * 0.28, 0.95);
    puff(s * 0.58, s * 0.5, s * 0.32, 0.9);
    puff(s * 0.72, s * 0.6, s * 0.24, 0.82);
  }, 256);
  const playClouds = [];
  const playCloudMat = new THREE.MeshBasicMaterial({
    map: cTex, color: 0xfff8ee, transparent: true, opacity: 0.82, depthWrite: false, fog: false, toneMapped: false,
  });
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(12 + i * 1.6, 4.8), playCloudMat);
    m.position.set(-8 + i * 6.2, 6.6 + (i % 2) * 0.55, 2 + (i % 3) * 1.4);
    m.userData.speed = 0.18 + i * 0.04;
    scene.add(m);
    playClouds.push(m);
  }
  const sunBloom = new THREE.Sprite(new THREE.SpriteMaterial({
    color: 0xfff6d2, transparent: true, opacity: 0.28, depthWrite: false, fog: false,
    blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  sunBloom.scale.set(9.5, 9.5, 1);
  sunBloom.material.opacity = 0.34;
  sunBloom.position.set(-5, 7.6, 22);
  scene.add(sunBloom);

  const water12 = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: timeU },
    vertexShader: WATER_VERT,
    fragmentShader: WATER_FRAG,
  });
  const caustics = [];
  const causticMat = new THREE.MeshBasicMaterial({
    color: 0xfff6d0, transparent: true, opacity: 0.22, depthWrite: false, fog: false,
  });
  for (const id of ['basin', 'pool', 'channel']) {
    const s = LEVEL.slabs.find((sl) => sl.id === id);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s.half[0] * 1.6, s.half[2] * 1.6), causticMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(s.pos[0], s.top + 0.02, s.pos[2]);
    world.add(m);
    caustics.push(m);
  }

  const millFancy = new THREE.Group();
  millFancy.position.copy(mill.position);
  const timber = new THREE.MeshStandardMaterial({ map: woodMap, color: 0xfff4dc, roughness: 0.62 });
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.4, 1.28, 12), timber);
  tower.position.y = 0.64;
  tower.castShadow = true;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.32, 10), mats.stone);
  cap.position.y = 1.4;
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.04), mats.wood);
  door.position.set(0, 0.28, 0.34);
  const sails = new THREE.Group();
  sails.position.set(0, 1.12, 0.28);
  const cloth = new THREE.MeshStandardMaterial({ map: woodMap, color: 0xfff8ea, roughness: 0.7, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i / 4) * Math.PI * 2;
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.05, 0.045), timber);
    spar.position.y = 0.55;
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.78), cloth);
    sail.position.set(0.12, 0.58, 0.02);
    arm.add(spar, sail);
    sails.add(arm);
  }
  millFancy.add(tower, cap, door, sails);
  world.add(millFancy);

  const gearFancy = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: 0xf0d48a, roughness: 0.34, metalness: 0.7 });
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.2, 16), brass);
  hub.rotation.x = Math.PI / 2;
  gearFancy.add(hub);
  for (let i = 0; i < 10; i++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.16), brass);
    const a = (i / 10) * Math.PI * 2;
    tooth.position.set(Math.cos(a) * 0.78, Math.sin(a) * 0.78, 0);
    tooth.rotation.z = a;
    gearFancy.add(tooth);
  }
  gearFancy.position.copy(gear.position);
  world.add(gearFancy);

  const bloomFancy = new THREE.Group();
  bloom.add(bloomFancy);
  function petalShape() {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.bezierCurveTo(0.16, 0.08, 0.2, 0.42, 0.02, 0.62);
    shape.bezierCurveTo(-0.04, 0.7, -0.12, 0.62, -0.16, 0.4);
    shape.bezierCurveTo(-0.2, 0.16, -0.1, 0.04, 0, 0);
    const geo = new THREE.ShapeGeometry(shape, 8);
    geo.translate(0, 0.02, 0);
    return geo;
  }
  const petalGeo = petalShape();
  const outerMat = new THREE.MeshStandardMaterial({
    color: 0xd9b4f0, roughness: 0.4, side: THREE.DoubleSide,
    emissive: 0xc9a0e4, emissiveIntensity: 0.16,
  });
  const midMat = new THREE.MeshStandardMaterial({
    color: 0xffc98a, roughness: 0.38, side: THREE.DoubleSide,
    emissive: 0xffb86a, emissiveIntensity: 0.14,
  });
  const innerMat = new THREE.MeshStandardMaterial({
    color: 0xffe7c2, roughness: 0.38, side: THREE.DoubleSide,
    emissive: 0xffd9a0, emissiveIntensity: 0.16,
  });
  const fancyPetals = [];
  function addRing(count, mat, scale, y, phase) {
    for (let i = 0; i < count; i++) {
      const hinge = new THREE.Group();
      hinge.rotation.y = (i / count) * Math.PI * 2 + phase;
      hinge.position.y = y;
      const bit = new THREE.Mesh(petalGeo, mat);
      bit.scale.set(scale, scale * 1.15, 1);
      bit.rotation.x = 0.15;
      hinge.add(bit);
      bloomFancy.add(hinge);
      fancyPetals.push({ hinge, ring: scale });
    }
  }
  addRing(9, outerMat, 1.15, 0.7, 0);
  addRing(7, midMat, 0.86, 0.78, 0.35);
  addRing(5, innerMat, 0.58, 0.86, 0.15);
  const bloomHeart = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xffe6a8, roughness: 0.35, emissive: 0xffd27a, emissiveIntensity: 0.35 })
  );
  bloomHeart.position.y = 0.92;
  bloomFancy.add(bloomHeart);
  const bloomLight = new THREE.PointLight(0xffe2b0, 0, 4.5, 2);
  bloomLight.position.y = 1.05;
  bloomFancy.add(bloomLight);
  const confetti = [];
  const confettiCols = [0xf0d4f6, 0xffe0b8, 0xfff3d6, 0xe4d2ff];
  for (let i = 0; i < 18; i++) {
    const bit = new THREE.Mesh(
      new THREE.CircleGeometry(0.045, 8),
      new THREE.MeshBasicMaterial({ color: confettiCols[i % confettiCols.length], side: THREE.DoubleSide, transparent: true, opacity: 0.9, fog: false })
    );
    bit.userData.a = (i / 18) * Math.PI * 2;
    bit.userData.spin = 0.6 + (i % 5) * 0.15;
    bloomFancy.add(bit);
    confetti.push(bit);
  }
  const pollen = [];
  for (let i = 0; i < 12; i++) {
    const p = new THREE.Mesh(
      new THREE.SphereGeometry(0.025, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xfff6d0, fog: false })
    );
    p.userData.a = (i / 12) * Math.PI * 2;
    bloomFancy.add(p);
    pollen.push(p);
  }

  let bloomT = 0;

  function sync() {
    const tier = TIER[Math.max(0, Math.min(3, getTier()))];
    const craftOn = !!feat('craft');
    craft.visible = craftOn;
    for (const m of plainDecks) m.visible = !craftOn;
    for (const m of plainRocks) m.visible = !craftOn;
    cliff.children.forEach((c, i) => { c.visible = craftOn && (i % 3 !== 0 || tier.roots > 0.4); });

    const gardenOn = !!feat('garden');
    garden.visible = gardenOn;
    if (gardenOn) {
      grass.count = Math.min(spots.length, tier.grass);
      flowerMeshes.forEach((m) => { m.count = Math.min(m.userData.full, tier.flowers); });
    }

    const skyOn = !!feat('sky12');
    if (skyOn) sky.material = sky12;
    sunBloom.visible = skyOn;
    playClouds.forEach((m) => { m.visible = skyOn; });
    if (skyOn) {
      scene.fog.density = Math.min(scene.fog.density, 0.0054);
    }

    const waterOn = !!feat('water12');
    if (waterOn) for (const mesh of waters) mesh.material = water12;
    caustics.forEach((m) => { m.visible = waterOn; });

    const millOn = !!feat('mill');
    mill.visible = !millOn;
    millFancy.visible = millOn;
    gear.visible = !millOn;
    gearFancy.visible = millOn;

    bloomFancy.visible = !!feat('bloom12');
    for (const child of bloom.children) {
      if (child === bloomFancy) continue;
      if (child.isMesh && child.geometry && child.geometry.type === 'SphereGeometry') {
        child.visible = !feat('bloom12');
        continue;
      }
      if (!child.isMesh) child.visible = !feat('bloom12');
    }

    // Keep Pip readable: no fog, and no extra glow on the marble.
    for (const m of pipMats) {
      if (feat('craft') || feat('sky12') || feat('garden') || feat('water12') || feat('bloom12')) m.fog = false;
    }
  }

  function animate(dt, state, pose, extra) {
    sync();
    const t = timeU.value;
    if (craftStop && state) craftStop.visible = !!feat('craft') && !state.bridge;
    if (feat('mill')) {
      sails.rotation.z += dt * (0.45 + ((state && state.windCharge) || 0.2) * 6.2);
      gearFancy.rotation.z = gear.rotation.y;
      gearFancy.rotation.y = Math.PI / 2;
    }
    if (feat('water12')) {
      causticMat.opacity = 0.14 + Math.sin(t * 1.7) * 0.06;
      caustics.forEach((m, i) => {
        m.rotation.z = Math.sin(t * 0.4 + i) * 0.08;
      });
    }
    if (feat('sky12')) {
      sunBloom.material.opacity = 0.22 + Math.sin(t * 0.4) * 0.04;
      playClouds.forEach((m) => {
        m.position.x += dt * m.userData.speed;
        if (m.position.x > 18) m.position.x = -16;
        m.lookAt(camera.position);
      });
    }
    if (state && state.won) bloomT = Math.min(1, bloomT + dt / 2.4);
    else if (!state || !state.won) bloomT = 0;
    if (feat('bloom12')) {
      fancyPetals.forEach((item, i) => {
        const open = 0.18 + bloomT * (item.ring > 1 ? 1.15 : 0.95);
        item.hinge.children[0].rotation.x = open;
        const s = item.ring * (0.55 + bloomT * 0.55);
        item.hinge.children[0].scale.set(s, s * 1.2, 1);
        item.hinge.rotation.z = Math.sin(t * 0.8 + i) * 0.03 * bloomT;
      });
      bloomHeart.scale.setScalar(0.85 + bloomT * 0.35);
      bloomLight.intensity = bloomT * 0.55;
      pollen.forEach((p) => {
        const a = p.userData.a + t * 0.7;
        const r = 0.28 + bloomT * 0.42;
        p.position.set(Math.cos(a) * r, 0.95 + bloomT * 0.28 + Math.sin(t * 2 + a) * 0.06, Math.sin(a) * r);
        p.visible = bloomT > 0.04;
      });
      confetti.forEach((bit, i) => {
        const a = bit.userData.a + t * bit.userData.spin;
        const r = 0.2 + bloomT * (0.55 + (i % 4) * 0.12);
        bit.position.set(Math.cos(a) * r, 0.7 + bloomT * 0.7 + Math.sin(t * 1.4 + i) * 0.12, Math.sin(a) * r);
        bit.rotation.z = t * bit.userData.spin;
        bit.visible = bloomT > 0.08;
        bit.material.opacity = Math.min(0.9, bloomT);
      });
    }
    void pose;
  }

  function reset() { bloomT = 0; }

  function look() {
    return {
      craft: craft.visible,
      garden: garden.visible,
      sky12: sky.material === sky12,
      water12: waters[0].material === water12,
      mill: millFancy.visible,
      bloom12: bloomFancy.visible,
    };
  }

  sync();
  return { animate, reset, look };
}
