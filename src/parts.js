import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mat } from './materials.js';

// Units: 1 = 10 cm. Panels lie flat, +Y is forward, +Z is up.
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function add(parent, geo, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o;
}
export const box = (p, [w, h, d], [x, y, z], m, r = .02) =>
  add(p, new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m, x, y, z);
export function lathe(p, profile, m, [x, y, z] = [0, 0, 0], seg = 64) {
  const g = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), seg);
  g.rotateX(Math.PI / 2); return add(p, g, m, x, y, z);
}
// Rounded cylinder outline: [radius, height] steps with small rounded corners.
export function turned(p, steps, m, at, seg = 56, r = .008) {
  const pts = [[0, steps[0][1]]];
  steps.forEach(([rad, h], i) => {
    const prev = steps[i - 1] ?? [0, h], next = steps[i + 1] ?? [0, h];
    const a = V(rad, h, 0), from = V(prev[0], prev[1], 0).sub(a), to = V(next[0], next[1], 0).sub(a);
    const q = Math.min(r, from.length() * .45, to.length() * .45);
    const s = a.clone().add(from.setLength(q)), e = a.clone().add(to.setLength(q));
    for (let k = 0; k <= 4; k++) { const t = k / 4;
      pts.push([(1 - t) ** 2 * s.x + 2 * t * (1 - t) * a.x + t * t * e.x, (1 - t) ** 2 * s.y + 2 * t * (1 - t) * a.y + t * t * e.y]); }
  });
  pts.push([0, steps.at(-1)[1]]);
  return lathe(p, pts.map(([x, y]) => [Math.max(x, 0), y]), m, at, seg);
}

// All printed text shares one texture, so hundreds of labels cost only a few draws.
const atlas = (() => { const c = document.createElement('canvas'); c.width = 4096; c.height = 2048; const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return { g: c.getContext('2d'), t, x: 0, y: 0, mats: {} }; })();
export function label(p, str, size, [x, y, z], { color = '#f1f4f5', glow = .12, rot = 0 } = {}) {
  const A = atlas, px = 104, g = A.g; g.font = `600 ${px}px Panel, Arial`; g.textBaseline = 'middle'; g.fillStyle = '#fff';
  const w = Math.ceil(g.measureText(str).width) + 24, h = Math.round(px * 1.3);
  if (A.x + w > 4096) { A.x = 0; A.y += h + 8; }
  const u = A.x, v = A.y; g.fillText(str, u + 12, v + h / 2); A.x += w + 8; A.t.needsUpdate = true;
  const m = A.mats[color + glow] ??= new THREE.MeshStandardMaterial({ color, alphaMap: A.t, transparent: true, roughness: .55, emissive: color, emissiveIntensity: glow, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
  const geo = new THREE.PlaneGeometry(size * w / px, size * 1.3), uv = geo.attributes.uv;
  for (let i = 0; i < 4; i++) uv.setXY(i, (u + uv.getX(i) * w) / 4096, 1 - (v + (1 - uv.getY(i)) * h) / 2048);
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z); o.rotation.z = rot; o.receiveShadow = true; p.add(o); return o;
}

const pivot = (p, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); g.userData.moves = true; p.add(g); return g; };
const hex = (p, r, h, m, x, y, z) => {
  const s = new THREE.Shape(); for (let i = 0; i < 6; i++) s[i ? 'lineTo' : 'moveTo'](r * Math.cos(i * Math.PI / 3), r * Math.sin(i * Math.PI / 3));
  return add(p, new THREE.ExtrudeGeometry(s, { depth: h, bevelSize: .01, bevelThickness: .012, bevelSegments: 3 }), m, x, y, z);
};
function screw(p, lib, x, y, z) {
  turned(p, [[.045, 0], [.045, .016]], lib.steel, [x, y, z], 28, .006);
  box(p, [.062, .011, .004], [x, y, z + .0155], lib.black, .001).rotation.z = x * 7 + y * 3;
}
const accent = (o = {}) => mat({ color: '#24282d', rough: .34, grain: .1, scale: 110, coat: .2, ...o });
const rad = THREE.MathUtils.degToRad;

export const controls = {
  toggle(p, c, x, y, z, lib) {
    const m = accent();
    turned(p, [[.18, 0], [.18, .018]], lib.darkSteel, [x, y, z], 48, .006);
    hex(p, .13, .05, lib.steel, x, y, z + .03);
    turned(p, [[.086, 0], [.086, .06], [.066, .09]], lib.steel, [x, y, z + .09]);
    for (const s of [-1, 1]) box(p, [.04, .46, .22], [x + s * .26, y, z + .11], lib.black, .018);
    const g = pivot(p, x, y, z + .13);
    turned(g, [[.03, 0], [.036, .15], [.05, .30]], lib.steel, [0, 0, 0]);
    turned(g, [[.054, 0], [.07, .05], [.076, .16], [.066, .225]], m, [0, 0, .24], 56, .03);
    const lamp = mat({ color: c.color, rough: .15, coat: 1, emit: .02, vary: 0 });
    turned(p, [[.062, 0], [.062, .02]], lib.steel, [x, y + .37, z], 40, .006);
    lathe(p, [[.046, .015], [.044, .035], [.032, .052], [.015, .06], [0, .062]], lamp, [x, y + .37, z], 32);
    return { target: V(x, y, z + .25), mover: g, prop: ['rotation', 'x'], rest: rad(27), active: rad(-27), m, lamp };
  },
  knob(p, c, x, y, z, lib) {
    const m = accent();
    turned(p, [[.235, 0], [.235, .03], [.2, .05]], lib.darkSteel, [x, y, z], 72);
    const g = pivot(p, x, y, z + .05);
    turned(g, [[.172, 0], [.165, .15]], m, [0, 0, 0], 72, .02);
    box(g, [.1, .36, .16], [0, 0, .2], m, .035);
    box(g, [.02, .15, .006], [0, .09, .281], mat({ color: '#f3f5f6', rough: .5 }), .002);
    return { target: V(x, y, z + .2), mover: g, prop: ['rotation', 'z'], rest: rad(c.rest ?? 45), active: rad(c.active ?? 0), m };
  },
  button(p, c, x, y, z, lib) {
    const m = accent({ color: '#2b3036', rough: .42 }), s = c.size ?? .42;
    box(p, [s + .07, s * .72 + .07, .04], [x, y, z + .01], lib.black, .014);
    const g = pivot(p, x, y, z);
    box(g, [s, s * .72, .1], [0, 0, .06], m, .026);
    label(g, c.label, s * .28, [0, -.01, .1115]);
    return { target: V(x, y, z + .1), mover: g, prop: ['position', 'z'], rest: z, active: z - .04, m };
  },
  lever(p, c, x, y, z, lib) {
    const m = accent({ rough: .3 }), L = c.length ?? 1, w = c.width ?? .36;
    box(p, [.12, 1.25, .02], [x, y, z], lib.rubber, .005);
    for (const s of [-1, 1]) box(p, [.026, 1.32, .045], [x + s * .085, y, z + .015], lib.darkSteel, .009);
    const g = pivot(p, x, y, z - .35);
    box(g, [.08, .16, L], [0, 0, L / 2 + .1], lib.darkSteel, .025);
    box(g, [w, .32, .28], [0, 0, L + .18], m, .085);
    for (let i = -1; i < 2; i++) box(g, [w * .66, .022, .02], [0, i * .06, L + .318], lib.black, .008);
    return { target: V(x, y, z + L - .15), mover: g, prop: ['rotation', 'x'], rest: rad(c.rest ?? 22), active: rad(c.active ?? -14), m };
  },
};

export function buildPanel(scene, spec, lib) {
  const out = {}, { width: W, height: H } = spec.panel;
  box(scene, [W + .24, H + .24, .3], [0, 0, -.2], lib.frame, .07);
  for (const s of spec.sections) {
    box(scene, [s.w - .035, s.h - .035, .08], [s.x, s.y, 0], lib.paint, .02);
    const z = .04;
    for (const a of [-1, 1]) for (const b of [-1, 1]) screw(scene, lib, s.x + a * (s.w / 2 - .11), s.y + b * (s.h / 2 - .11), z);
    if (s.title) label(scene, s.title, .13, [s.x, s.y + s.h / 2 - .15, z + .002], { color: '#ffc46b', glow: .25 });
    for (const c of s.controls) {
      const x = s.x + c.x, y = s.y + c.y;
      out[c.id] = { ...controls[c.type](scene, c, x, y, z, lib), color: new THREE.Color(c.color ?? '#36d17c') };
      const o = out[c.id]; // every control starts in a real position
      if (o.prop) o.mover[o.prop[0]][o.prop[1]] = c.on ? o.active : o.rest;
      if (o.lamp && c.on) o.lamp.emissiveIntensity = 3;
      if (c.type !== 'button' && c.label) label(scene, c.label, .11, [x, y + (c.label_dy ?? -.4), z + .002]);
      for (const t of c.marks ?? []) label(scene, t.text, .08, [x + t.dx, y + t.dy, z + .002]);
    }
  }
  return out;
}

export function buildDisplay(scene, spec, lib) {
  const d = spec.display, g = new THREE.Group();
  g.position.set(d.x, spec.panel.height / 2 + .5, .85); g.rotation.x = rad(62); scene.add(g);
  box(g, [d.w + .3, d.h + .3, .18], [0, 0, -.1], lib.black, .06);
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1080 * d.h / d.w;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.MeshPhysicalMaterial({ color: '#010203', roughness: .07, clearcoat: 1, clearcoatRoughness: .02, emissive: '#fff', emissiveMap: t, emissiveIntensity: 1.5 });
  add(g, new THREE.PlaneGeometry(d.w, d.h), m, 0, 0, .001);
  return (values) => {
    const x = c.getContext('2d'), W = c.width, H = c.height, n = d.gauges.length;
    x.fillStyle = '#02070b'; x.fillRect(0, 0, W, H); x.textAlign = 'center';
    x.fillStyle = '#e9f3fb'; x.font = '600 40px Panel, Arial'; x.fillText(d.title, W / 2, 52);
    x.strokeStyle = '#27424f'; x.lineWidth = 3; x.beginPath(); x.moveTo(40, 74); x.lineTo(W - 40, 74); x.stroke();
    d.gauges.forEach((name, i) => {
      const cx = W * (i + .5) / n, cy = H * .55, r = 108, a0 = Math.PI * .8, a = a0 + Math.PI * 1.3 * values[i] / 100;
      x.lineWidth = 12; x.strokeStyle = '#1d3540'; x.beginPath(); x.arc(cx, cy, r, a0, a0 + Math.PI * 1.3); x.stroke();
      x.strokeStyle = '#58f0b4'; x.beginPath(); x.arc(cx, cy, r, a0, a); x.stroke();
      x.strokeStyle = '#fff'; x.lineWidth = 6; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + (r - 8) * Math.cos(a), cy + (r - 8) * Math.sin(a)); x.stroke();
      x.fillStyle = '#fff'; x.font = '600 52px Panel, Arial'; x.fillText(values[i].toFixed(1), cx + 44, cy + 66);
      x.fillStyle = '#58f0b4'; x.font = '600 32px Panel, Arial'; x.fillText(name, cx, H - 28);
    });
    t.needsUpdate = true;
  };
}
