import * as THREE from 'three';
import { bakedSky, skyMaterial } from './materials.js';
import { buildWorld } from './world.js';
import { buildAircraft } from './aircraft.js';
import { easeOut, shake } from './camera.js';

// Outside cameras. The aircraft stays near the origin and the world slides past. a = altitude, t = seconds into the shot.
const V = (x, y, z) => new THREE.Vector3(x, y, z), rad = THREE.MathUtils.degToRad;
const CAMS = {
  hero: (t, a) => ({ pos: V(-13 + 2.0 * t, 66 - 5 * t, a - 7 + .8 * t), aim: V(1.5, 2, a + 2.6), lens: 74 }),
  tail: (t, a) => ({ pos: V(-9.5 + .4 * t, -27.5 + .3 * t, a + 6.2), aim: V(0, -17.4, a + 5.3), lens: 44 + 1.5 * t }),
  engine: (t, a) => ({ pos: V(8.9 - .25 * t, 11.4 - .25 * t, a + 1.35), aim: V(5.75, 5.6, a + 1.85), lens: 42 }),
  taxi: (t, a) => ({ pos: V(5.8 + .3 * t, 33 - .5 * t, a + .9), aim: V(.4, 8, a + 3.5), lens: 30 }),
  roll: (t, a) => ({ pos: V(-22, 27 - 4 * t, a + 1.4), aim: V(-1, 7.5, a + 3.2), lens: 30 }),
  liftoff: (t, a) => ({ pos: V(-27 + 1.2 * t, -46 - 1.5 * t, Math.max(1.6, a - 2)), aim: V(-1.5, -4, a + 4), lens: 44 }),
  belly: (t, a) => ({ pos: V(-9 + 1.1 * t, 27 - 1.2 * t, a - 9.5), aim: V(.6, 4.5, a + 2.2), lens: 36 }),
  cruise: (t, a) => ({ pos: V(-32 + 3 * t, -30 + 3.4 * t, a + 13), aim: V(0, .5, a + 3), lens: 40 }),
  flaps: (t, a) => ({ pos: V(12.4 - .3 * t, -17.5 + .4 * t, a + 7.6), aim: V(7.2, -.6, a + 2.4), lens: 33 }),
  approach: (t, a) => ({ pos: V(17 - 1.6 * t, -46 + 1.6 * t, a + 9.5), aim: V(0, 14, a - 1.5), lens: 42 }),
  touchdown: (t, a) => ({ pos: V(12.5 - .6 * t, -11.5 - .6 * t, 1.35), aim: V(.8, 2.5, a + 2.3), lens: 27 }),
  spoilers: (t, a) => ({ pos: V(3.1, -10.2 + .3 * t, a + 6.4), aim: V(8.2, .4, a + 3.0), lens: 27 }),
  enginedown: (t, a) => ({ pos: V(3.6 + .2 * t, 12.2 + .3 * t, a + 1.5), aim: V(5.7, 5.6, a + 1.85), lens: 42 }),
  parked: (t, a) => ({ pos: V(-22 + 1.4 * t, 47 + .5 * t, a + 2.3 + .3 * t), aim: V(1.2, 0, a + 4.2), lens: 45 }),
};

export function buildOutside(renderer, tl) {
  const scene = new THREE.Scene(), sunDir = V(-.60, .42, .40).normalize(), sky = { gain: 1, clouds: .52 };
  const e = new THREE.Scene(); e.add(new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), skyMaterial(sunDir, sky)));
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(e, 0, .1, 2000).texture; scene.environmentIntensity = .85;
  scene.background = bakedSky(renderer, sunDir, sky); scene.fog = new THREE.Fog(new THREE.Color(.74, .74, .72), 600, 12000);
  const world = buildWorld(), plane = buildAircraft(); scene.add(world.group, plane.group); plane.group.rotation.order = 'YXZ';
  let cur, centre = V(0, 0, 3); const lit = tl.events.lights?.[0][0] ?? 1e9;
  const spin = (s, T) => { const q = (T - s.start), d = s.end - s.start, [a, b] = s.fly.n1; return (a * q + (b - a) * q * q / (2 * d)) * .42; }; // blurred at power, readable at idle
  return {
    scene, center: centre, radius: 25, sunDir, sunSize: .008, sunColor: new THREE.Color(1, .84, .66), skyColor: new THREE.Color(.62, .78, 1), exposure: 1.05, near: .5, far: 60000,
    select(s) { cur = s; }, level: () => ({ sun: 5.8, sky: 1.1 }),
    skyDir: (u, v) => { const a = u * Math.PI * 2, el = Math.asin(.15 + .85 * v); return V(Math.sin(a) * Math.cos(el), Math.cos(a) * Math.cos(el), Math.sin(el)); },
    frame(T, s) { centre.set(0, 0, s.alt + 2.5); world.deck.visible = s.alt > 2300; scene.fog.near = 600 + s.alt * 2; scene.fog.far = 11000 + s.alt * 11; },
    update(T, s) {
      const t = T - cur.start, c = CAMS[cur.out](t, s.alt), hit = easeOut(Math.min(1, t / .45));
      world.group.position.set(-s.x, -s.y, 0);
      plane.group.position.z = s.alt; plane.group.rotation.set(rad(s.pitch), rad(s.roll), 0);
      plane.set({ ...s, spin: spin(cur, T), air: s.alt > 1, lights: T > lit && cur.out !== 'parked' && cur.out !== 'enginedown' || cur.out === 'hero' }, T);
      const rough = s.alt < 60 && s.spd > 40 ? 2.2 : 1;
      c.pos.lerp(c.aim, -.16 * (1 - hit)).add(V(shake(T, 1), shake(T, 2), shake(T, 3)).multiplyScalar(.02 * rough));
      return { ...c, aperture: .012, roll: .01 * shake(T * .5, 4) };
    },
  };
}
