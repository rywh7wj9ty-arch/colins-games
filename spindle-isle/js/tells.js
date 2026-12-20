// Small arrows and glows that show what each mechanism is about to do.
// Hidden entirely when the v1.2 tells switch is off.
import * as THREE from '../vendor/three.module.js';
import { LEVEL } from './level.js';

export function createTells(world, enabled) {
  const root = new THREE.Group();
  root.visible = false;
  world.add(root);

  const glow = new THREE.MeshBasicMaterial({
    color: 0xffe7a4, transparent: true, opacity: 0.85, fog: false, depthWrite: false,
  });
  const cool = new THREE.MeshBasicMaterial({
    color: 0xd8f6ff, transparent: true, opacity: 0.8, fog: false, depthWrite: false,
  });

  function arrow(mat) {
    const g = new THREE.Group();
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 8), mat);
    head.rotation.x = Math.PI / 2;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.18), mat);
    tail.position.z = -0.14;
    g.add(head, tail);
    return g;
  }

  const see = arrow(glow);
  see.position.set(LEVEL.seesaw.x, LEVEL.top + 0.42, LEVEL.seesaw.pivotZ);
  root.add(see);

  const gearHint = arrow(glow);
  gearHint.position.set(0, LEVEL.top + 0.38, LEVEL.props.gear.z);
  gearHint.rotation.y = 0;
  root.add(gearHint);

  const flows = [];
  const basin = LEVEL.slabs.find((s) => s.id === 'basin');
  for (let i = 0; i < 3; i++) {
    const a = arrow(cool);
    a.position.set(basin.pos[0], LEVEL.waterTop + 0.22, basin.pos[2] + (i - 1) * 0.45);
    root.add(a);
    flows.push(a);
  }

  const gusts = [];
  for (let i = 0; i < 4; i++) {
    const a = arrow(glow);
    a.position.set(LEVEL.wind.x + (i - 1.5) * 0.28, 1.35 + (i % 2) * 0.25, LEVEL.wind.z);
    a.rotation.x = -0.7;
    root.add(a);
    gusts.push(a);
  }

  const petal = LEVEL.ramps.find((r) => r.id === 'petal');
  const petalHint = arrow(glow);
  petalHint.position.set(petal.pos[0], petal.pos[1] + 0.28, petal.pos[2]);
  root.add(petalHint);

  const rails = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0xe0b15a, roughness: 0.55, fog: false });
  for (const r of LEVEL.rails) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(r.half[0] * 2, r.half[1] * 2, r.half[2] * 2), wood);
    mesh.position.fromArray(r.pos);
    const m = new THREE.Matrix4().makeBasis(
      new THREE.Vector3().fromArray(r.ax),
      new THREE.Vector3().fromArray(r.ay),
      new THREE.Vector3().fromArray(r.az)
    );
    mesh.quaternion.setFromRotationMatrix(m);
    rails.add(mesh);
  }
  root.add(rails);

  let shown = false;

  function update(dt, state, yaw) {
    const on = !!enabled() && !!state;
    root.visible = on;
    shown = on;
    if (!on) return;
    const t = state.t || 0;
    see.rotation.x = state.seeAngle;
    see.position.y = LEVEL.top + 0.46 + Math.sin(t * 3) * 0.03;
    const wantBridge = state.yawIndex !== LEVEL.bridge.yaw;
    gearHint.visible = wantBridge;
    gearHint.rotation.y = Math.PI / 2;
    gearHint.position.y = LEVEL.top + 0.4 + Math.sin(t * 2.4) * 0.04;

    const currents = LEVEL.currents[state.yawIndex] || [];
    const flow = currents[0];
    flows.forEach((a, i) => {
      a.visible = !!flow;
      if (!flow) return;
      a.rotation.y = Math.atan2(flow.ax, flow.az);
      a.position.z = basin.pos[2] + (i - 1) * 0.42 + Math.sin(t * 2 + i) * 0.05;
    });

    const ready = state.yawIndex === LEVEL.wind.yaw && state.windCharge > 0.45;
    gusts.forEach((a, i) => {
      a.visible = state.checkpoint >= 3;
      a.material = ready ? glow : cool;
      a.position.y = 1.25 + (i % 2) * 0.28 + Math.sin(t * 3 + i) * 0.06;
      a.position.z = LEVEL.wind.z + Math.sin(t * 2.2 + i) * 0.08;
    });

    petalHint.visible = state.checkpoint >= 4;
    petalHint.rotation.y = Math.atan2(LEVEL.goal.x - petal.pos[0], LEVEL.goal.z - petal.pos[2]);
    void yaw;
    void dt;
  }

  return {
    update,
    look: () => ({ tells: shown, rails: rails.children.length }),
  };
}
