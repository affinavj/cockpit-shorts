import * as THREE from 'three';
import { library, bakedSky, mat } from './materials.js';
import { buildPanel, controls, box, turned, lathe, label, add } from './parts.js';
import { cabinEnv } from './panel.js';
import { buildWorld } from './world.js';
import { mergeStatic } from './merge.js';
import { smooth, snapBlend, shake } from './camera.js';
import { controlValue } from './timeline.js';

// Flight deck. 1 unit = 10 cm. The left pilot's eyes are near (-5.3, 0, 0). +Y forward, +Z up.
const V = (x, y, z) => new THREE.Vector3(x, y, z), rad = THREE.MathUtils.degToRad, C = (c) => new THREE.Color(c);
const accent = (o = {}) => mat({ color: '#24282d', rough: .34, grain: .1, scale: 110, coat: .2, ...o });
const pivot = (p, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); g.userData.moves = true; p.add(g); return g; };

// Extra controls, same contract as parts.js.
Object.assign(controls, {
  korry(p, c, x, y, z, lib) { // square push button with a lit bar
    const s = c.size ?? .5, m = accent({ color: '#23272c', rough: .6, coat: 0 }), lamp = mat({ color: c.color ?? '#9fe8ff', rough: .3, emit: .02, vary: 0 });
    box(p, [s + .09, s + .09, .05], [x, y, z + .012], lib.black, .016);
    const g = pivot(p, x, y, z); box(g, [s, s, .12], [0, 0, .07], m, .03);
    box(g, [s * .74, s * .16, .02], [0, -s * .26, .128], lamp, .006); label(g, c.legend ?? 'ON', s * .28, [0, s * .14, .1315], { glow: .5 });
    return { target: V(x, y, z + .12), mover: g, set: (v, press) => { g.position.z = z - .05 * press; lamp.emissiveIntensity = .03 + 4.5 * v; }, m, lamp, press: true };
  },
  fcu(p, c, x, y, z, lib) { // ribbed selector knob
    const m = accent({ color: '#2a2f35' }); turned(p, [[.27, 0], [.27, .04]], lib.darkSteel, [x, y, z], 64);
    const g = pivot(p, x, y, z + .04); turned(g, [[.2, 0], [.2, .26], [.17, .32]], m, [0, 0, 0], 64, .03);
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.2832; box(g, [.018, .03, .22], [.203 * Math.cos(a), .203 * Math.sin(a), .14], m, .006).rotation.z = a; }
    box(g, [.02, .12, .006], [0, .09, .321], mat({ color: '#f3f5f6', rough: .5 }), .002);
    return { target: V(x, y, z + .25), mover: g, set: (v, press, pull) => { g.rotation.z = -v * 2.2; g.position.z = z + .04 + .11 * pull; }, m };
  },
  gear(p, c, x, y, z, lib) {
    box(p, [.13, 1.5, .02], [x, y, z], lib.rubber, .005); for (const s of [-1, 1]) box(p, [.03, 1.56, .05], [x + s * .1, y, z + .015], lib.darkSteel, .01);
    const g = pivot(p, x, y, z), m = accent({ color: '#1d2024', rough: .55 }), hubm = accent({ color: '#cfd4d8', rough: .3 });
    box(g, [.09, .12, .8], [0, 0, .4], lib.steel, .03);
    const w = new THREE.Group(); w.position.z = .92; w.rotation.y = Math.PI / 2; g.add(w); // little wheel
    turned(w, [[.25, -.13], [.31, -.09], [.31, .09], [.25, .13]], m, [0, 0, 0], 72, .04); for (const s of [-1, 1]) turned(w, s < 0 ? [[.15, -.145], [.15, -.1]] : [[.15, .1], [.15, .145]], hubm, [0, 0, 0], 48);
    return { target: V(x, y + .1, z + .75), mover: g, set: (v) => { g.position.y = y + .5 - v * 1.0; }, m };
  },
  tiller(p, c, x, y, z, lib) {
    turned(p, [[.62, 0], [.62, .06], [.55, .1]], lib.darkSteel, [x, y, z], 80);
    const g = pivot(p, x, y, z + .1), m = accent(); turned(g, [[.16, 0], [.13, .35]], lib.darkSteel, [0, 0, 0]);
    const ring = add(g, new THREE.TorusGeometry(.5, .075, 24, 96), m, 0, 0, .4); ring.castShadow = true;
    for (let i = 0; i < 3; i++) { const o = box(g, [.5, .13, .06], [.25 * Math.cos(i * 2.094 + .5), .25 * Math.sin(i * 2.094 + .5), .38], m, .025); o.rotation.z = i * 2.094 + .5; }
    turned(g, [[.09, 0], [.12, .2], [.1, .3]], m, [.36, .36, .42], 40, .04);
    return { target: V(x, y, z + .45), mover: g, set: (v) => { g.rotation.z = v * .9; }, m };
  },
  stick(p, c, x, y, z, lib) {
    turned(p, [[.62, 0], [.62, .05]], lib.darkSteel, [x, y, z], 72);
    const g = pivot(p, x, y, z + .05), m = accent({ color: '#1c1f23', rough: .45, grain: .22, scale: 70 });
    for (let i = 0; i < 6; i++) turned(g, [[.5 - i * .055, i * .07], [.52 - i * .055, i * .07 + .035], [.46 - i * .055, i * .07 + .07]], lib.rubber, [0, 0, 0], 48, .02);
    const c2 = new THREE.CatmullRomCurve3([V(0, 0, .3), V(0, -.02, .7), V(0, .02, 1.1), V(0, .08, 1.5), V(0, .13, 1.74)]), N = 60, M = 40, pos = [], idx = [];
    for (let i = 0; i <= N; i++) { const q = i / N, o = c2.getPoint(q), f = .025 * Math.max(0, Math.sin(q * 25)) * (q > .25 && q < .72), r = .17 + .05 * Math.sin(q * 3.1) + .07 * smooth((q - .72) / .15), e = Math.sqrt(Math.max(0, 1 - Math.max(0, (q - .9) / .1) ** 2));
      for (let k = 0; k <= M; k++) { const a = k / M * 6.28319; pos.push(o.x + (r * .86) * e * Math.sin(a), o.y + (r * 1.12 - f * Math.max(0, Math.cos(a))) * e * Math.cos(a), o.z); } }
    for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) { const a = i * (M + 1) + k, b = a + 1, c3 = a + M + 1, d = c3 + 1; idx.push(a, b, c3, b, d, c3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); m.side = THREE.DoubleSide; add(g, geo, m);
    turned(g, [[.07, 0], [.075, .05], [.06, .075]], mat({ color: '#c2201a', rough: .3, coat: .6 }), [.05, .06, 1.73], 32, .015);
    turned(g, [[.05, 0], [.05, .05]], lib.steel, [-.1, .12, 1.7], 28, .01);
    return { target: V(x, y, z + 1.25), mover: g, set: () => {}, xy: (a, b) => { g.rotation.x = a; g.rotation.y = b; }, m };
  },
});

const PEDESTAL = { panel: { width: 4.6, height: 7.6 }, sections: [
  { title: 'THRUST', x: 0, y: 2.3, w: 4.6, h: 2.9, controls: [
    { id: 'spd', type: 'lever', label: 'SPEED BRAKE', x: -1.62, y: -.05, label_dy: -.98, length: .5, width: .34, color: '#8f7bff', marks: [{ text: 'IN', dx: .36, dy: .5 }, { text: 'HALF', dx: .36, dy: 0 }, { text: 'FULL', dx: .36, dy: -.5 }] },
    { id: 'thr1', type: 'lever', label: 'ENG 1', x: -.36, y: -.05, label_dy: -.98, width: .5, color: '#ff5a3c' },
    { id: 'thr2', type: 'lever', label: 'ENG 2', x: .36, y: -.05, label_dy: -.98, width: .5, color: '#ff5a3c', marks: [{ text: 'TOGA', dx: .42, dy: .52 }, { text: 'CLB', dx: .42, dy: .2 }, { text: '0', dx: .42, dy: -.5 }] },
    { id: 'flaps', type: 'lever', label: 'FLAPS', x: 1.62, y: -.05, label_dy: -.98, length: .5, width: .42, color: '#ffd23f', marks: [['0', .52], ['1', .27], ['2', .02], ['3', -.24], ['FULL', -.5]].map(([text, dy]) => ({ text, dx: .36, dy })) }] },
  { title: 'ENGINES', x: 0, y: -.1, w: 4.6, h: 1.9, controls: [
    { id: 'eng1', type: 'toggle', label: 'MASTER 1', x: -1.4, y: -.05, label_dy: -.48, color: '#2fe07f', marks: [{ text: 'ON', dx: -.45, dy: .16 }, { text: 'OFF', dx: -.45, dy: -.16 }] },
    { id: 'mode', type: 'knob', label: 'MODE', x: 0, y: -.05, label_dy: -.48, color: '#d86bff', marks: [{ text: 'NORM', dx: 0, dy: .40 }, { text: 'CRANK', dx: -.45, dy: .2 }, { text: 'START', dx: .45, dy: .2 }] },
    { id: 'eng2', type: 'toggle', label: 'MASTER 2', x: 1.4, y: -.05, label_dy: -.48, color: '#2fe07f', marks: [{ text: 'ON', dx: -.45, dy: .16 }, { text: 'OFF', dx: -.45, dy: -.16 }] }] },
  { title: 'PARKING BRAKE', x: -1.15, y: -2.42, w: 2.3, h: 2.72, controls: [
    { id: 'park', type: 'knob', label: 'PULL & TURN', x: 0, y: 0, label_dy: -.52, color: '#ff4433', marks: [{ text: 'OFF', dx: 0, dy: .44 }, { text: 'ON', dx: .46, dy: 0 }] }] },
  { title: 'RADIO', x: 1.15, y: -2.42, w: 2.3, h: 2.72, controls: [0, 1, 2, 3, 4, 5].map((i) => ({ id: 'r' + i, type: 'button', label: ['VHF 1', 'VHF 2', 'VHF 3', 'INT', 'CAB', 'PA'][i], x: -.62 + (i % 3) * .62, y: i < 3 ? .25 : -.35 })) }] };
const k = (id, label, x, y, o = {}) => ({ id, type: 'korry', label, x, y, label_dy: .44, ...o });
const OVERHEAD = { panel: { width: 7, height: 6.6 }, sections: [
  { title: 'FUEL', x: 0, y: 2.2, w: 7, h: 1.9, controls: [['L TANK 1', -2.6], ['L TANK 2', -1.75], ['CTR 1', -.42], ['CTR 2', .42], ['R TANK 1', 1.75], ['R TANK 2', 2.6]].map(([t, x], i) => k('fuel' + i, t, x, -.32, { color: '#58f0b4' })) },
  { title: 'ELECTRICAL', x: -1.75, y: .35, w: 3.5, h: 1.75, controls: [k('bat1', 'BAT 1', -.6, -.3, { color: '#ffd23f' }), k('bat2', 'BAT 2', .6, -.3, { color: '#ffd23f' })] },
  { title: 'AIR', x: 1.75, y: .35, w: 3.5, h: 1.75, controls: [k('pk1', 'PACK 1', -1.1, -.3, { color: '#58f0b4' }), k('bleed', 'APU BLEED', 0, -.3, { color: '#36c5ff' }), k('pk2', 'PACK 2', 1.1, -.3, { color: '#58f0b4' })] },
  { title: 'APU', x: -1.75, y: -1.9, w: 3.5, h: 2.6, controls: [k('apu_m', 'MASTER SW', -.6, -.1, { size: .62, label_dy: .52, color: '#36c5ff' }), k('apu_s', 'START', .6, -.1, { size: .62, label_dy: .52, color: '#58f0b4' })] },
  { title: 'EXTERIOR LIGHTS', x: 1.75, y: -1.9, w: 3.5, h: 2.6, controls: [
    { id: 'beacon', type: 'toggle', label: 'BEACON', x: -1.05, y: 0, label_dy: -.5, color: '#ff4433' }, { id: 'strobe', type: 'toggle', label: 'STROBE', x: 0, y: 0, label_dy: -.5, color: '#ffffff' }, { id: 'lights', type: 'toggle', label: 'LAND', x: 1.05, y: 0, label_dy: -.5, color: '#fff0c8' }] }] };
const FCU = { panel: { width: 8.4, height: 1.9 }, sections: [{ title: '', x: 0, y: 0, w: 8.4, h: 1.9, controls: [
  { id: 'k_spd', type: 'fcu', label: 'SPD', x: -3.3, y: -.28, label_dy: -.45, color: '#36c5ff' }, { id: 'k_hdg', type: 'fcu', label: 'HDG', x: -1.7, y: -.28, label_dy: -.45, color: '#ffd23f' },
  k('ap1', '', -.42, -.3, { legend: 'AP 1', size: .46, color: '#58f0b4' }), k('ap2', '', .42, -.3, { legend: 'AP 2', size: .46, color: '#58f0b4' }),
  { id: 'k_alt', type: 'fcu', label: 'ALT', x: 1.7, y: -.28, label_dy: -.45, color: '#58f0b4' }, { id: 'k_vs', type: 'fcu', label: 'V/S', x: 3.3, y: -.28, label_dy: -.45, color: '#ff9f45' }] }] };
const GEAR = { panel: { width: 2.3, height: 4.3 }, sections: [
  { title: 'AUTO BRAKE', x: 0, y: 1.45, w: 2.3, h: 1.3, controls: [k('brk0', '', -.68, -.12, { legend: 'LO', size: .48 }), k('brk', '', 0, -.12, { legend: 'MED', size: .48, color: '#58f0b4' }), k('brk2', '', .68, -.12, { legend: 'MAX', size: .48 })] },
  { title: 'LANDING GEAR', x: 0, y: -.7, w: 2.3, h: 2.9, controls: [{ id: 'gear', type: 'gear', label: '', x: .45, y: -.1, color: '#36c5ff', marks: [{ text: 'UP', dx: -.38, dy: .6 }, { text: 'DOWN', dx: -.42, dy: -.65 }] }] }] };

// Resting state of every control that is not off.
const START = { spd: 0, flaps: 0, gear: 1, park: 1, pk1: 1, pk2: 1, eng1: 0, eng2: 0, strobe: 0 };
const GROUPS = { thr: ['thr1', 'thr2'], fuel: [0, 1, 2, 3, 4, 5].map((i) => 'fuel' + i) };

export function buildCockpit(renderer, tl) {
  const scene = new THREE.Scene(), deck = new THREE.Group(), lib = library(); scene.add(deck);
  scene.environment = cabinEnv(renderer); scene.environmentIntensity = .8;
  const sunDir = V(.80, .34, .50).normalize(); scene.background = bakedSky(renderer, sunDir, { gain: 1 });
  scene.fog = new THREE.Fog(C(0).setRGB(.74, .74, .72), 6000, 140000);
  const world = buildWorld(), rig = new THREE.Group(), all = {}; rig.add(world.group); world.group.scale.setScalar(10); scene.add(rig);
  world.group.traverse((o) => { o.castShadow = o.receiveShadow = false; });
  const mount = (spec, pos, rx) => { const g = new THREE.Group(); g.position.set(...pos); g.rotation.x = rad(rx); deck.add(g); g.updateMatrixWorld(true);
    for (const [id, c] of Object.entries(buildPanel(g, spec, lib))) all[id] = { ...c, id, group: g, world: g.localToWorld(c.target.clone()), up: V(0, 1, 0).applyQuaternion(g.quaternion), out: V(0, 0, 1).applyQuaternion(g.quaternion) };
    return g; };
  mount(PEDESTAL, [0, 1.2, -5.7], 7); const oh = mount(OVERHEAD, [0, 3.2, 6.1], 152); const fcu = mount(FCU, [0, 6.75, -2.35], 78); const gp = mount(GEAR, [2.62, 8.35, -5.2], 74);
  const con = { panel: { width: 2.7, height: 9 }, sections: [{ title: 'STEERING', x: 0, y: 2.9, w: 2.7, h: 3, controls: [{ id: 'tiller', type: 'tiller', label: '', x: 0, y: -.1, color: '#26d9c7' }] }, { title: 'SIDESTICK', x: 0, y: -.4, w: 2.7, h: 3.6, controls: [{ id: 'stick', type: 'stick', label: '', x: .1, y: 0, color: '#2f7dff' }] }] };
  mount(con, [-9.5, 2.1, -5.7], 4);
  const con2 = structuredClone(con); con2.sections[0].controls[0].id = 'tiller2'; con2.sections[1].controls[0].id = 'stick2'; mount(con2, [9.5, 2.1, -5.7], 4);

  // reverse levers sit on the front of the thrust levers
  const revs = ['thr1', 'thr2'].map((id) => { const g = pivot(all[id].mover, 0, .2, 1.05); box(g, [.42, .09, .5], [0, .05, .22], all[id].m, .035); box(g, [.44, .2, .1], [0, .08, .46], all[id].m, .04); return g; });
  // screens
  const screen = (px, w, h, x, y, group, z = .06) => { const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.MeshPhysicalMaterial({ color: '#010203', roughness: .09, clearcoat: 1, clearcoatRoughness: .03, emissive: '#fff', emissiveMap: t, emissiveIntensity: 1.35, envMapIntensity: .7 });
    add(group, new THREE.PlaneGeometry(w, h), m, x, y, z).castShadow = false; return { c, g: c.getContext('2d'), t, m }; };
  const mp = new THREE.Group(); mp.position.set(0, 8.35, -5.2); mp.rotation.x = rad(74); deck.add(mp);
  box(mp, [22, 5.2, .3], [0, 0, -.32], lib.paint, .1);
  const bezel = (x, y, s) => { box(mp, [s + .34, s + .34, .2], [x, y, -.08], lib.black, .07); };
  for (const [x, y, s] of [[-7.1, .45, 2.75], [-4.15, .45, 2.75], [7.1, .45, 2.75], [4.95 + .4, -30, 2.75], [0, 1.15, 2.3], [0, -1.35, 2.3]]) bezel(x, y, s);
  const pfd = screen(1024, 2.75, 2.75, -7.1, .45, mp, .03), nd = screen(768, 2.75, 2.75, -4.15, .45, mp, .03), ew = screen(768, 2.3, 2.3, 0, 1.15, mp, .03), sd = screen(512, 2.3, 2.3, 0, -1.35, mp, .03);
  add(mp, new THREE.PlaneGeometry(2.75, 2.75), mp.children.find((o) => o.material.emissiveMap === pfd.t).material, 7.1, .45, .03);
  const strip = screen(1536, 8, .52, 0, .56, fcu, .052), gl = screen(256, .8, .5, -.55, -.72, gp, .05); strip.m.roughness = .6; strip.m.clearcoat = 0;
  // structure
  const trim = mat({ color: '#3b434a', rough: .6, grain: .18, scale: 70 }), cloth = mat({ color: '#1d2733', rough: .92, grain: .5, scale: 26 }), leather = mat({ color: '#23262a', rough: .55, grain: .25, scale: 40 }), shell = mat({ color: '#59626a', rough: .55, grain: .1 });
  box(deck, [19.5, 3.6, .34], [0, 8.75, -1.28], leather, .16); box(deck, [19.5, .5, .5], [0, 6.95, -1.32], leather, .24);
  for (const s of [-1, 1]) box(deck, [5.4, 1.5, .3], [s * 7.0, 7.05, -2.3], lib.paint, .08).rotation.x = rad(78);
  box(deck, [24, 24, .3], [0, 0, -13], cloth, .02); box(deck, [4.9, 8.4, 6.8], [0, 1.2, -9.4], trim, .2); box(deck, [22, .4, 6], [0, 9.6, -9.4], trim, .1);
  const noShadow = (o) => { o.castShadow = false; return o; };
  for (const s of [-1, 1]) {
    box(deck, [3.1, 12.5, 6.5], [s * 9.6, 1.6, -9.35], trim, .25); noShadow(box(deck, [.5, 9.5, 7], [s * 11.4, -5, 1], shell, .3)); noShadow(box(deck, [.5, 20, 4.4], [s * 11.6, 2, -4.4], shell, .3));
    const post = (a, b, w) => { const d = b.clone().sub(a), o = box(deck, [w, w * .8, d.length()], [0, 0, 0], shell, .14); o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(V(0, 0, 1), d.normalize()); return o; };
    post(V(s * 6.6, 11.3, -1.9), V(s * 5.7, 6.6, 6.4), .62); post(V(s * 11.3, 4.6, -2.4), V(s * 9.2, 3.2, 6.4), .75); post(V(s * 11.3, -.6, -2.4), V(s * 9.4, -.6, 6.4), .75); post(V(s * 11.5, 5.5, -2.2), V(s * 6.6, 11.3, -1.9), .6);
    // seat
    const seat = new THREE.Group(); seat.position.set(s * 5.4, -1.6, -8.2); deck.add(seat); const sm = lib.black;
    box(seat, [4.6, 4.6, 1.1], [0, 0, 0], cloth, .42); const back = new THREE.Group(); back.position.set(0, -2.4, .5); back.rotation.x = rad(12); seat.add(back);
    box(back, [4.5, 1.1, 6.4], [0, 0, 3.1], cloth, .45); for (const q of [-1, 1]) { box(back, [.8, 1.35, 5.4], [q * 1.95, .2, 3], leather, .34); box(back, [.42, .12, 5.2], [q * .75, .6, 3.4], leather, .05); }
    box(back, [2.7, .95, 1.7], [0, .05, 7.1], leather, .4); for (const q of [-.6, .6]) box(back, [.16, .16, 1], [q, 0, 6.2], lib.steel, .05); box(back, [4.2, .3, 6.2], [0, -.62, 3.1], sm, .14);
    for (const q of [-1, 1]) box(seat, [.7, 3.2, .45], [q * 2.55, -.6, 2.6], leather, .2); box(seat, [1.6, 1.6, 4], [0, 0, -2.5], lib.darkSteel, .2);
  }
  box(deck, [.62, .55, 8.6], [0, 9.6, 2.1], shell, .16).rotation.x = rad(28);
  noShadow(box(deck, [24, 13, .5], [0, -4.2, 9.2], shell, .2)); box(deck, [13, .7, 1], [0, 7.3, 6.6], shell, .3); noShadow(box(deck, [24, .5, 21], [0, -11.5, -3], shell, .2));
  box(oh, [7.9, 7.5, .8], [0, 0, -.72], trim, .25);
  mergeStatic(deck); for (const c of Object.values(all)) c.mats = c.m;

  // control state at time T
  const LEV = { thr1: [22, -20], thr2: [22, -20], flaps: [-36, 40], spd: [-36, 40] }, MAX = { thr1: 3, thr2: 3, flaps: 4, spd: 1 };
  const ev = tl.events; for (const [g, ids] of Object.entries(GROUPS)) for (const id of ids) if (ev[g]) ev[id] = ev[g];
  const STICK = { back: [.30, 0], fwd: [-.26, 0], left: [0, -.26], 0: [0, 0] };
  const pulse = (list, T, len = .22) => { let p = 0; for (const [t] of list ?? []) if (T >= t && T < t + len) p = Math.sin((T - t) / len * Math.PI); return p; };
  const val = (id, T) => controlValue(ev[id]?.filter(([, v]) => typeof v === 'number'), T, START[id] ?? 0, id.startsWith('thr') || id === 'gear' || id === 'flaps' ? .34 : id.startsWith('k_') ? .7 : .14);
  function setControls(T) {
    for (const [id, c] of Object.entries(all)) {
      const v = val(id, T);
      if (c.xy) { let a = 0, b = 0; for (const [t, w] of id === 'stick' ? ev.stick ?? [] : []) { if (T < t) break; const q = smooth((T - t) / .4); a += (STICK[w][0] - a) * q; b += (STICK[w][1] - b) * q; } c.xy(a, b); }
      else if (LEV[id]) { const [a, b] = LEV[id]; c.mover.rotation.x = rad(a + (b - a) * v / MAX[id] * (id === 'spd' && v <= .5 ? 0 : 1)); if (id === 'spd') c.mover.position.z = (c.z0 ??= c.mover.position.z) + .14 * Math.sin(Math.min(1, v * 2) * Math.PI / 2) * (v < .75 ? 1 : 0); }
      else if (c.set) c.set(c.press && id === 'apu_s' ? v : v, pulse(ev[id], T), pulse(ev[id]?.filter(([, w]) => w === 'pull'), T, .9));
      else if (id === 'mode') c.mover.rotation.z = rad(-48 * v); else if (id === 'park') c.mover.rotation.z = rad(-90 * v);
      else if (c.lamp) { c.mover.rotation.x = rad(27 - 54 * v); c.lamp.emissiveIntensity = v > .9 ? 4 : .02; }
    }
    const r = val('rev', T); revs.forEach((g) => { g.rotation.x = rad(-112 + 118 * r); });
  }

  // screens, drawn once per frame
  const F = (g, px, col = '#fff', al = 'center') => { g.font = `600 ${px}px Panel, Arial`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'middle'; };
  function drawScreens(s, T) {
    const alive = val('bat1', T) > .5 || T < (ev.bat1?.[0][0] ?? 0) - .5 ? 1 : 0; // the tour shows a powered cockpit; the start-up scene begins dark
    const on = tl.shots.find((x) => x.at === 'bat1')?.start > T || alive; for (const x of [pfd, nd, ew, sd, strip, gl]) { x.g.setTransform(1, 0, 0, 1, 0, 0); x.g.fillStyle = '#020508'; x.g.fillRect(0, 0, x.c.width, x.c.height); }
    if (on) {
      let g = pfd.g; const ft = s.alt * 3.281; g.save(); g.beginPath(); g.roundRect(222, 190, 540, 610, 60); g.clip(); g.translate(492, 495); g.rotate(-rad(s.roll)); const pp = 15; g.translate(0, s.pitch * pp);
      let gr = g.createLinearGradient(0, -900, 0, 0); gr.addColorStop(0, '#0a56c4'); gr.addColorStop(1, '#2e93f2'); g.fillStyle = gr; g.fillRect(-900, -1500, 1800, 1500); g.fillStyle = '#7d4a1c'; g.fillRect(-900, 0, 1800, 1500); g.fillStyle = '#fff'; g.fillRect(-900, -2.5, 1800, 5);
      for (let p = -30; p <= 30; p += 2.5) { if (!p) continue; const w = p % 10 === 0 ? 105 : p % 5 === 0 ? 55 : 26; g.fillStyle = '#fff'; g.fillRect(-w, -p * pp - 2, w * 2, 4); if (p % 10 === 0) { F(g, 34); g.fillText(Math.abs(p), -w - 34, -p * pp); g.fillText(Math.abs(p), w + 34, -p * pp); } } g.restore();
      g.fillStyle = '#05080b'; g.strokeStyle = '#ffd84a'; g.lineWidth = 6; for (const q of [-1, 1]) { g.beginPath(); g.rect(492 + q * 175 - 62, 486, 124, 18); g.fill(); g.stroke(); } g.fillRect(482, 485, 20, 20); g.strokeRect(482, 485, 20, 20);
      const tape = (x, w, v, step, px, fmt, right) => { g.save(); g.fillStyle = '#4a535b'; g.fillRect(x, 170, w, 650); g.beginPath(); g.rect(x, 170, w, 650); g.clip(); F(g, 40); for (let q = Math.floor((v - 330 / px) / step) * step; q < v + 330 / px; q += step) { if (q < 0) continue; const y = 495 - (q - v) * px; g.fillStyle = '#fff'; g.fillRect(right ? x : x + w - 18, y - 2, 18, 4); if (Math.round(q / step) % 2 === 0) g.fillText(fmt(q), x + w / 2 + (right ? 10 : -8), y); } g.restore(); };
      const kt = Math.max(30, s.spd); tape(52, 128, kt, 10, 5.2, (q) => String(q).padStart(3, '0'), false); g.fillStyle = '#ffd84a'; g.beginPath(); g.moveTo(182, 495); g.lineTo(214, 478); g.lineTo(214, 512); g.fill();
      tape(806, 116, ft, 100, .62, (q) => String(q / 100).padStart(3, '0'), true); g.fillStyle = '#04070a'; g.strokeStyle = '#ffd84a'; g.lineWidth = 5; g.fillRect(806, 460, 166, 70); g.strokeRect(806, 460, 166, 70); F(g, 52, '#4df08c'); g.fillText(Math.round(ft / 20) * 20, 889, 497);
      F(g, 40, '#4df08c'); const thr = val('thr1', T); g.fillText(thr > 2.6 ? 'TOGA' : thr > 1.8 ? 'CLB' : s.spd > 60 ? 'SPEED' : '', 150, 60); g.fillText(s.alt > 60 ? 'NAV' : s.spd > 30 ? 'RWY' : '', 660, 60); F(g, 40, '#fff'); g.fillText(val('ap1', T) > .5 && s.alt > 200 ? 'AP1' : '', 900, 60); g.strokeStyle = '#6b757d'; g.lineWidth = 3; for (const x of [290, 520, 770]) { g.beginPath(); g.moveTo(x, 20); g.lineTo(x, 130); g.stroke(); }
      g.fillStyle = '#4a535b'; g.fillRect(222, 880, 540, 74); F(g, 40); for (let q = -3; q <= 3; q++) g.fillText(String((9 + q + 36) % 36).padStart(2, '0'), 492 + q * 86, 926); g.fillStyle = '#ffd84a'; g.fillRect(488, 858, 8, 40);
      // map
      g = nd.g; g.strokeStyle = '#e8eef2'; g.lineWidth = 3; for (const r of [300, 520]) { g.setLineDash(r === 300 ? [14, 14] : []); g.beginPath(); g.arc(384, 640, r, Math.PI * 1.14, Math.PI * 1.86); g.stroke(); } g.setLineDash([]);
      for (let a = -60; a <= 60; a += 5) { const r = a % 10 === 0 ? 24 : 12, w = rad(a - 90 + (T * .4) % 5); g.beginPath(); g.moveTo(384 + 520 * Math.cos(w), 640 + 520 * Math.sin(w)); g.lineTo(384 + (520 + r) * Math.cos(w), 640 + (520 + r) * Math.sin(w)); g.stroke(); }
      g.strokeStyle = '#4df08c'; g.lineWidth = 5; g.beginPath(); g.moveTo(384, 640); g.lineTo(384, 430); g.lineTo(520, 260); g.lineTo(480, 130); g.stroke(); F(g, 30, '#4df08c', 'left'); for (const [n, x, y] of [['RIVER', 384, 430], ['LAKES', 520, 260]]) { g.strokeRect(x - 8, y - 8, 16, 16); g.fillText(n, x + 22, y); }
      g.strokeStyle = '#ffd84a'; g.lineWidth = 7; g.beginPath(); g.moveTo(384, 610); g.lineTo(384, 690); g.moveTo(344, 640); g.lineTo(424, 640); g.moveTo(368, 680); g.lineTo(400, 680); g.stroke(); F(g, 34, '#fff', 'left'); g.fillText(`GS ${Math.round(s.spd)}`, 24, 40);
      // engines
      g = ew.g; const dial = (cx, cy, r, v, max, col, big) => { const a0 = Math.PI * .85, a1 = a0 + Math.PI * 1.15; g.lineWidth = 6; g.strokeStyle = '#dfe7ec'; g.beginPath(); g.arc(cx, cy, r, a0, a1); g.stroke(); g.strokeStyle = '#ff3b2a'; g.beginPath(); g.arc(cx, cy, r, a1 - .28, a1); g.stroke(); const a = a0 + (a1 - a0) * Math.min(1, v / max); g.strokeStyle = col; g.lineWidth = 9; g.beginPath(); g.moveTo(cx + r * .3 * Math.cos(a), cy + r * .3 * Math.sin(a)); g.lineTo(cx + r * 1.08 * Math.cos(a), cy + r * 1.08 * Math.sin(a)); g.stroke(); F(g, big ? 52 : 40, '#4df08c'); g.fillText(big ? v.toFixed(1) : Math.round(v), cx + 30, cy + 40); };
      const n = [val('eng1', T) > .5 ? s.n1 : 0, val('eng2', T) > .5 ? s.n1 : 0]; n.forEach((v, i) => { const x = i ? 580 : 190; dial(x, 160, 108, v, 105, '#4df08c', true); dial(x, 400, 82, v > 1 ? 380 + v * 3.6 : 40, 950, '#4df08c'); }); F(g, 38); g.fillText('N1', 385, 130); g.fillText('EGT', 385, 390); F(g, 28, '#49c4ff'); g.fillText('%', 385, 170); g.fillText('°C', 385, 430);
      g.strokeStyle = '#8a959c'; g.lineWidth = 3; g.beginPath(); g.moveTo(30, 530); g.lineTo(738, 530); g.stroke(); const fl = Math.round(val('flaps', T)); F(g, 36, '#fff', 'left'); g.fillText('FLAPS', 440, 590); F(g, 46, '#4df08c', 'left'); g.fillText(['0', '1', '2', '3', 'FULL'][fl], 590, 590); g.fillStyle = '#4df08c'; for (let i = 0; i < 5; i++) { g.globalAlpha = i <= fl ? 1 : .25; g.fillRect(440 + i * 56, 630, 44, 14); } g.globalAlpha = 1;
      const memo = []; if (val('park', T) > .5) memo.push('PARK BRK'); if (val('spd', T) > .3 && val('spd', T) < .8) memo.push('GND SPLRS ARMED'); if (val('apu_m', T) > .5 && n[0] < 1) memo.push('APU AVAIL'); if (val('lights', T) > .5) memo.push('LDG LT'); F(g, 34, '#4df08c', 'left'); memo.forEach((m, i) => g.fillText(m, 36, 590 + i * 46));
      g = sd.g; F(g, 34); g.fillText('WHEELS', 256, 40); g.strokeStyle = '#4df08c'; g.lineWidth = 5; for (const [x, y] of [[256, 130], [120, 290], [392, 290]]) { g.beginPath(); g.moveTo(x - 34, y - 20); g.lineTo(x + 34, y - 20); g.lineTo(x, y + 34); g.closePath(); val('gear', T) > .9 && g.stroke(); } F(g, 32, '#4df08c'); g.fillText('38 °C', 120, 390); g.fillText('41 °C', 392, 390);
      g = strip.g; const kn = (id, a, b, st) => Math.round((a + (b - a) * smooth(val(id, T))) / st) * st, amb = '#ffb23a'; F(g, 58, amb); const pos = (x) => 768 + x * 192;
      g.fillText(kn('k_spd', 250, 180, 1), pos(-3.3), 54); g.fillText(String(kn('k_hdg', 90, 145, 1)).padStart(3, '0'), pos(-1.7), 54); g.fillText(kn('k_alt', 12000, 3000, 100), pos(1.7), 54); g.fillText('- - - -', pos(3.3), 54); F(g, 24, amb); for (const [t, x] of [['SPD', -3.85], ['HDG', -2.2], ['ALT', 1.05], ['V/S', 2.75]]) g.fillText(t, pos(x), 26);
      const down = val('gear', T), sh = tl.shots.find((x) => x.start <= T && x.end > T), late = ev.gear?.filter(([t]) => t <= T).at(-1)?.[0] ?? -9; g = gl.g; for (let i = 0; i < 3; i++) { const lit = down > .9 && T - late > .45 + i * .13; g.strokeStyle = lit ? '#4dff8c' : '#142018'; g.lineWidth = 9; const x = 48 + i * 80; g.beginPath(); g.moveTo(x - 28, 50); g.lineTo(x + 28, 50); g.lineTo(x, 118); g.closePath(); g.stroke(); }
    }
    for (const x of [pfd, nd, ew, sd, strip, gl]) x.t.needsUpdate = true;
  }

  // cameras
  const mid = (...ids) => ids.reduce((a, id) => a.add(all[id].world), V(0, 0, 0)).divideScalar(ids.length);
  const near = (ids, dist, lens, side = -.35, tilt = .85) => { const t = mid(...ids), c = all[ids[0]]; return { pos: t.clone().addScaledVector(c.out, dist * .82).addScaledVector(c.up, -dist * tilt).add(V(side * dist * .5, 0, 0)), aim: t, lens, up: c.group === oh ? c.up : V(0, 0, 1) }; };
  const gearView = near(['gear'], 3.3, 31, -.3, -.12); gearView.aim.add(V(-.60, 0, -.36)); gearView.pos.add(V(-.60, 0, -.1)); gearView.aperture = .006; // the thrust levers pass close to the lens here
  const views = {
    wide: { pos: V(-.6, -8.4, 1.6), aim: V(0, 7, -1.9), lens: 21 }, seat: { pos: V(2.6, -7.2, 2.2), aim: V(-3.6, 5.5, -3.2), lens: 22 },
    window: { pos: V(-3.35, 1.3, 1.25), aim: V(-3.3, 20, -2.1), lens: 27 }, pfd: { pos: V(-6.1, 3.6, -3.3), aim: mp.localToWorld(V(-7.05, .3, 0)), lens: 35 },
    fuel: near(['fuel2', 'fuel3'], 4.4, 44, .1, .3), fcu: near(['k_spd', 'k_alt'], 13, 44, -.05, .02), thr: near(['thr1', 'thr2'], 3.6, 44, -.7, .9),
    stick: near(['stick'], 4.4, 44, .95, .75), tiller: near(['tiller'], 3.6, 44, .7, .8), gear: gearView, brk: near(['brk'], 2.9, 50, -.4, .2),
    flaps: near(['flaps'], 3.1, 46, .55, .85), spd: near(['spd'], 3.1, 46, -.55, .85), k_hdg: near(['k_hdg'], 2.7, 48, -.3, .15), ap1: near(['ap1'], 2.5, 50, .3, .15),
  };
  const view = (at) => views[at] ??= near([at], 2.7, 50, at.length % 2 ? -.4 : .4, all[at].group === oh ? .35 : all[at].group === fcu ? .15 : .8);
  const drift = (s, T) => { const v = view(s.at), t = T - s.start, big = ['wide', 'seat', 'window'].includes(s.at), q = Math.min(.12, t * .014), sg = s.first % 2 ? 1 : -1;
    const pos = v.pos.clone().lerp(v.aim, big ? (s.at === 'window' ? 0 : t * .012) : q).add(V(sg * t * (big ? .05 : .045), 0, 0)).add(V(shake(T, 1.3), shake(T, 2.1), shake(T, 3.7)).multiplyScalar(big ? .022 : .011)); return { pos, aim: v.aim.clone(), lens: v.lens, up: (v.up ?? V(0, 0, 1)).clone(), big }; };
  function camera(s, prev, T) {
    const v = drift(s, T); let b = 1, from;
    if (s.whip) { from = drift(prev, s.start); b = snapBlend(T, s.start, 0, .30, .22, .02); if (T < s.start) b = 0; else b = Math.max(0, b); }
    else if (!v.big) { from = { pos: v.pos.clone().sub(v.aim).multiplyScalar(1.9).add(v.aim).add(V(.5, 0, 0)), aim: v.aim.clone().add(V(-.35, .3, 0)), lens: v.lens * .82, up: v.up.clone() }; b = Math.max(0, snapBlend(T, s.start, 0, .28, .22, .02)); }
    if (from) { v.pos.lerpVectors(from.pos, v.pos, b); v.aim.lerpVectors(from.aim, v.aim, b); v.up.lerpVectors(from.up, v.up, Math.min(1, b)).normalize(); v.lens = from.lens + (v.lens - from.lens) * b; }
    return { ...v, aperture: views[s.at].aperture ?? (v.big ? .010 : .014), roll: .008 * shake(T * .4, 5) + (from ? .07 * Math.sin(Math.min(1, Math.max(0, b)) * Math.PI) : 0) };
  }

  // cabin floodlights: one under the glareshield, one behind the seats aimed at the roof panel
  for (const [c, k, x, y, z] of [['#ffe9cf', 9, -3.4, 4.6, -2.4], ['#ffe9cf', 9, 3.4, 4.6, -2.4], ['#fff1de', 26, 0, -1.6, .6]]) { const l = new THREE.PointLight(c, k, 0, 2); l.position.set(x, y, z); scene.add(l); }
  const glow = new THREE.PointLight('#fff', 0, 3, 2); scene.add(glow); const base = Object.fromEntries(Object.entries(all).map(([id, c]) => [id, c.m.color.clone()]));
  const members = (id) => GROUPS[id] ?? (id === 'rev' ? GROUPS.thr : all[id] ? [id] : []);
  let cur, prev, dim = 0;
  return {
    scene, center: V(0, 3, -1), radius: 13, sunDir, sunSize: .02, sunColor: new THREE.Color(1, .84, .66), skyColor: new THREE.Color(.74, .87, 1), exposure: 1.7, near: .15, far: 200000,
    select(s, p) { cur = s; prev = p; }, level: () => ({ sun: 5.6 * (1 - .28 * dim), sky: 2.1 * (1 - .28 * dim) }),
    skyDir: (u, v) => { const a = (u - .5) * Math.PI * 1.25, e = .22 + .85 * v; return V(Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)); },
    frame(T, s) { drawScreens(s, T); world.deck.visible = s.alt > 2300; const f = scene.fog; f.near = 6000; f.far = 110000 + s.alt * 40; },
    update(T, s) {
      setControls(T);
      for (const c of Object.values(all)) { c.m.color.copy(base[c.id]); c.m.emissiveIntensity = 0; } glow.intensity = 0; dim = 0;
      for (const [id, t] of cur.focus) { const next = cur.focus.find(([, u]) => u > t + .05)?.[1], h = smooth((T - t + .12) / .2) * (id === cur.focus.at(-1)[0] || !next ? 1 : 1 - .75 * smooth((T - next) / .25));
        for (const m of members(id)) { const c = all[m]; if (h <= 0) continue; c.m.color.lerpColors(base[m], c.color, .88 * h); c.m.emissive.copy(c.color); c.m.emissiveIntensity = Math.max(c.m.emissiveIntensity, .07 * h); if (h > .5) { glow.color.copy(c.color); glow.position.copy(c.world).addScaledVector(c.out, .35); glow.intensity = .06 * h; } dim = Math.max(dim, h); } }
      // move the world, not the cockpit: the eye point is about 5 m above the ground on the wheels
      world.group.position.set(-s.x * 10, -s.y * 10 - 160, -(s.alt + 4.9) * 10); rig.rotation.set(0, 0, 0); rig.rotateY(rad(-s.roll)); rig.rotateX(rad(-s.pitch));
      scene.backgroundRotation.set(-rad(s.pitch), -rad(s.roll), 0);
      return camera(cur, prev, T);
    },
  };
}
