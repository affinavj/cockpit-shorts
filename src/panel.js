import * as THREE from 'three';
import { library, skyMaterial, mat } from './materials.js';
import { buildPanel, buildDisplay, box } from './parts.js';
import { smooth, snapZoom } from './camera.js';
import { concrete } from './turbofan.js';

// Bright window shapes in a dark cabin: this is what the metal and glass reflect.
function cabinEnv(renderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.BoxGeometry(20, 20, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(.045, .05, .058), side: THREE.BackSide })));
  const win = (w, h, x, y, z, c) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), side: THREE.DoubleSide })); o.position.set(x, y, z); o.lookAt(0, 0, 0); s.add(o); };
  win(5, 3.4, -3.2, 9, 3, [2.2, 2.7, 3.5]); win(5, 3.4, 3.2, 9, 3, [2.8, 2.9, 3.2]);
  win(5, 3, 9, 2, 3.4, [7, 5.6, 4.2]); win(5, 3, -9, 2, 3.4, [1.5, 2.0, 2.9]);
  win(4, 1, 0, 0, 5.8, [.5, .5, .5]);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .015).texture; return t;
}

export function panelShot(renderer, spec) {
  const scene = new THREE.Scene(), lib = library(), shot = spec.shot;
  scene.environment = cabinEnv(renderer); scene.environmentIntensity = .85;
  const sunDir = new THREE.Vector3(.86, .22, .5).normalize();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), skyMaterial(sunDir, { gain: 1.0 })); scene.add(dome);
  const tarmac = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), concrete()); // seen through the windscreen
  tarmac.scale.setScalar(10); tarmac.position.z = -38; scene.add(tarmac);
  scene.fog = new THREE.Fog(new THREE.Color(.72, .74, .74), 300, 5000);
  const controls = buildPanel(scene, spec, lib), draw = buildDisplay(scene, spec, lib), { width: W, height: H } = spec.panel;
  for (const s of [-1, 1]) {
    box(scene, [1.7, H + 2.4, .6], [s * (W / 2 + 1.08), 0, -.3], lib.frame, .14);
    box(scene, [.7, H + 6, 3.2], [s * (W / 2 + 3.2), 0, .2], lib.frame, .2);
  }
  box(scene, [11, .5, 3], [0, H / 2 + 1.8, .3], lib.frame, .15);
  box(scene, [11, 1.9, .2], [0, H / 2 + 1.15, 2.05], lib.rubber, .09);
  box(scene, [40, 40, .2], [0, 0, -2.4], lib.rubber, .01);
  for (const x of [-3.4, 3.4]) box(scene, [.32, .4, 7], [x, H / 2 + 2.4, 5], lib.frame, .1).rotation.y = -x * .06;
  for (const y of [2.1, -1.9]) box(scene, [.3, .55, 7], [6, y, 4], lib.frame, .1); // shapes the sunlight

  const c = controls[shot.control], base = c.m.color.clone(), tint = base.clone().lerp(c.color, .9);
  c.m.emissive.copy(c.color);
  const glow = new THREE.PointLight(c.color, 0, 2.4, 2); glow.position.copy(c.target).add(new THREE.Vector3(.15, .3, .25)); scene.add(glow);
  const hl = shot.snap + .42;
  return {
    scene, center: new THREE.Vector3(0, .3, .2), radius: 4.6, sunDir, sunSize: .018,
    sunColor: new THREE.Color(1, .83, .64), skyColor: new THREE.Color(.72, .86, 1), exposure: 1.75,
    level: (t) => { const d = 1 - .33 * smooth((t - hl) / .3); return { sun: 6.5 * d, sky: 2.0 * d }; },
    skyDir: (u, v) => { const a = (u - .5) * Math.PI * 1.5, e = .25 + 1.0 * v; return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)); },
    fast: (t) => t > shot.snap - .06 && t < shot.snap + .3, // the zoom itself needs more samples for smooth blur
    frame(t) { const n = 60 * smooth((t - shot.act - .3) / 1.6); draw([22.4, Math.max(.01, n * .38), 31 + n * .2]); },
    update(t) {
      const h = smooth((t - hl) / .22); c.m.color.lerpColors(base, tint, h); c.m.emissiveIntensity = .07 * h; glow.intensity = .05 * h;
      const k = (t - shot.act) / .11, d = c.active - c.rest;
      const q = k < 0 ? 0 : k < 1 ? k * k : 1 + .07 * Math.sin((k - 1) * 3.4) * Math.exp(-(k - 1) * 1.5);
      c.mover[c.prop[0]][c.prop[1]] = c.rest + d * q;
      if (c.lamp) c.lamp.emissiveIntensity = k >= 1 ? 5 : .02;
      return snapZoom(t, c.target, shot.snap);
    },
  };
}
