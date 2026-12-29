import * as THREE from 'three';
import { mat } from './materials.js';
import { add, box, lathe } from './parts.js';
import { buildEngine } from './turbofan.js';
import { mergeStatic } from './merge.js';

// An original twin-jet airliner. Units: metres. +Y is forward, main wheels stand on z = 0 at y = 0.
const D = THREE.DoubleSide, V = (x, y, z) => new THREE.Vector3(x, y, z), rad = THREE.MathUtils.degToRad, NOSE = 17.7, LEN = 37.6;
const bodyR = (d) => d < 6.2 ? 1.98 * Math.sqrt(Math.max(0, 1 - (1 - d / 6.2) ** 2.25)) : d < 24.5 ? 1.98 : 1.98 * (1 - .90 * ((d - 24.5) / (LEN - 24.5)) ** 1.65);
const bodyZ = (d) => d < 6.2 ? 3.6 - .62 * (1 - d / 6.2) ** 1.7 : d < 24.5 ? 3.6 : 3.6 + 1.25 * ((d - 24.5) / (LEN - 24.5)) ** 1.5;

function fuselage() {
  const N = 110, M = 72, pos = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const q = i / N, d = q < .4 ? 6.4 * (q / .4) ** 2 : 6.4 + (LEN - 6.4) * (q - .4) / .6, r = Math.max(.002, bodyR(d)), z = bodyZ(d);
    for (let k = 0; k <= M; k++) { const a = k / M * Math.PI * 2; pos.push(r * Math.sin(a), NOSE - d, z + r * 1.03 * Math.cos(a)); }
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) { const a = i * (M + 1) + k, b = a + 1, c = a + M + 1, e = c + 1; idx.push(a, b, c, b, e, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal; // close the seam
  for (let i = 0; i <= N; i++) { const a = i * (M + 1), b = a + M, v = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); }
  return g;
}
const LIVERY = `
  float px = abs(vObj.x), py = vObj.y, pz = vObj.z, aw = fwidth(py) + fwidth(pz) + .004;
  vec3 navy = vec3(.006,.030,.105), teal = vec3(.0,.29,.33);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.52,.55,.58), smoothstep(aw,-aw,pz-2.55));
  float sweep = py + 9.2 + (pz-3.6)*1.05 + .9*sin(pz*.7); float sw2 = sweep - 1.15;
  diffuseColor.rgb = mix(diffuseColor.rgb, teal, smoothstep(aw,-aw,sw2)); diffuseColor.rgb = mix(diffuseColor.rgb, navy, smoothstep(aw,-aw,sweep));
  float seam = min(abs(fract(py/2.66+.31)-.5)*2.66, 9.); diffuseColor.rgb *= 1.-.14*smoothstep(.012+aw*.5,.0,seam);
  vec2 wq = vec2(mod(py+.265,.53)-.265, pz-4.12); float wd = length(max(abs(wq)-vec2(.055,.105),0.))-.06;
  float inRow = step(-12.4,py)*step(py,11.4)*step(1.2,px);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62,.64,.66), inRow*smoothstep(aw,-aw,wd-.035)*.8);
  float win = inRow*smoothstep(aw*.6,-aw*.6,wd);
  for (int i = 0; i < 2; i++) { vec2 dq = abs(vec2(py-(i==0?12.75:-13.6), pz-3.85))-vec2(.30,.80); float dd = length(max(dq,0.))+min(max(dq.x,dq.y),0.)-.12;
    diffuseColor.rgb *= 1.-.6*smoothstep(.016+aw,.0,abs(dd))*step(1.,px); }
  for (int i = 0; i < 2; i++) { vec2 dq = abs(vec2(py-(i==0?1.2:.1), pz-4.0))-vec2(.16,.40); float dd = length(max(dq,0.))+min(max(dq.x,dq.y),0.)-.1; diffuseColor.rgb *= 1.-.5*smoothstep(.014+aw,.0,abs(dd))*step(1.,px); }
  // flight deck glass
  float zb = 3.98 - .05*(px), zt = 4.63 + .03*px; float band = min(pz-zb, zt-pz);
  float back = py - 13.72 - (pz-4.)*.35; float g = min(band, back)*8.;
  float bars = min(min(abs(px-.0)-.035, abs(px-1.02+.10*(pz-4.))-.045), px > 1.1 ? abs(py-14.62-(pz-4.)*.25)-.045 : 9.);
  float cg = smoothstep(-aw,aw,min(g/8., 9.)) * smoothstep(-aw*.6,aw*.6,bars); win = max(win, cg);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.010,.014,.018), win); if (win > .5) gloss = .06;`;

// Lofts an aerofoil between sections. Each: p = leading edge, c = chord, th = thickness, n = [x, z] thickness direction.
const air = (u, th) => { const t = 5 * th * (.2969 * Math.sqrt(u) - .126 * u - .3516 * u * u + .2843 * u ** 3 - .1036 * u ** 4), cam = .055 * u * (1 - u); return [cam + t, cam - t]; };
function loft(secs, u0 = 0, u1 = 1, { nose = 0, lift = 0, thin = 0 } = {}) {
  const K = 18, ring = [], pos = [], idx = [];
  for (let i = 0; i <= K; i++) { const q = i / K; ring.push([u0 + (u1 - u0) * (u0 === 0 ? q * q : q), 0]); }
  for (let i = K; i >= 0; i--) ring.push([ring[i][0], 1]);
  const n = ring.length;
  for (const s of secs) for (const [u, low] of ring) {
    let [a, b] = air(u, s.th); if (thin) { a += lift; b = a - thin / s.c; }
    let z = (low ? b : a) * s.c;
    if (nose) { const m = (a + b) / 2 * s.c, r = Math.min(1, (u - u0) / nose); z = m + (z - m) * Math.sqrt(Math.max(0, 1 - (1 - r) ** 2)); }
    pos.push(s.p[0] + z * (s.n?.[0] ?? 0), s.p[1] - u * s.c, s.p[2] + z * (s.n?.[1] ?? 1));
  }
  for (let i = 0; i + 1 < secs.length; i++) for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + (k + 1) % n, c = a + n, d = b + n; idx.push(a, b, c, b, d, c); }
  for (const [o, f] of [[0, 0], [(secs.length - 1) * n, 1]]) for (let k = 1; k <= K; k++) { const a = o + k - 1, b = o + k, c = o + n - k, d = o + n - 1 - k; f ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.computeVertexNormals(); return g;
}
const WING = [{ p: [1.2, 5.45, 2.62], c: 7.15, th: .14 }, { p: [6.2, 2.75, 2.98], c: 4.15, th: .12 }, { p: [16.5, -2.85, 3.85], c: 1.65, th: .10 }];
function at(x) { const i = x < WING[1].p[0] ? 0 : 1, a = WING[i], b = WING[i + 1], q = (x - a.p[0]) / (b.p[0] - a.p[0]), m = (u, v) => u + (v - u) * q; return { p: [x, m(a.p[1], b.p[1]), m(a.p[2], b.p[2])], c: m(a.c, b.c), th: m(a.th, b.th) }; }
const hinge = (x, u) => { const s = at(x), [a, b] = air(u, s.th); return V(x, s.p[1] - u * s.c, s.p[2] + (a + b) / 2 * s.c); };

export function buildAircraft() {
  const g = new THREE.Group(), white = mat({ color: '#f1f3f5', rough: .2, coat: 1, vary: .012, side: D }), body = mat({ color: '#f1f3f5', rough: .2, coat: 1, vary: .01, paint: LIVERY, side: D });
  const tailM = mat({ color: '#f1f3f5', rough: .2, coat: 1, vary: .01, side: D, paint: `float aw = fwidth(vObj.y)+fwidth(vObj.z); float r = vObj.z*.9 + vObj.y*.42; diffuseColor.rgb = mix(vec3(.006,.030,.105), vec3(0.,.29,.33), smoothstep(-aw,aw,abs(r-1.6)-.0)*smoothstep(aw,-aw,abs(r-2.25)-.55)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8), smoothstep(aw,-aw,abs(r-3.15)-.16)); float ru = abs(vObj.y+16.15+(vObj.z-5.2)*.60); diffuseColor.rgb *= 1.-.5*smoothstep(.02+aw,.0,ru);` });
  const grey = mat({ color: '#c3c9ce', rough: .3, coat: .5, vary: .02, side: D, paint: `float aw = fwidth(vObj.x)+fwidth(vObj.y)+.003; diffuseColor.rgb *= 1.-.16*smoothstep(.012+aw,.0,abs(fract(vObj.x/1.7)-.5)*1.7);` });
  const flapM = mat({ color: '#b4bbc1', rough: .32, coat: .4, side: D }), slatM = mat({ color: '#dfe3e6', rough: .16, metal: .9, side: D });
  const lip = mat({ color: '#e2e5e8', rough: .1, metal: 1, vary: .015, side: D }), duct = mat({ color: '#7d858c', rough: .4, metal: .3, side: D }), ti = mat({ color: '#a9b0b8', rough: .24, metal: 1, vary: .03 });
  const dark = mat({ color: '#0d0e10', rough: .5 }), blue = mat({ color: '#0f4a94', rough: .2, coat: 1, side: D }), steel = mat({ color: '#d5d9dc', rough: .25, metal: .9 }), hot = mat({ color: '#6d655e', rough: .35, metal: 1, side: D }), tyre = mat({ color: '#131416', rough: .75 }), leg = mat({ color: '#e4e7e9', rough: .3, coat: .6 });
  const lamp = (c, k) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) }); m.userData.base = m.color.clone(); return m; };
  const ball = (p, m, x, y, z, r) => { const o = add(p, new THREE.SphereGeometry(r, 16, 12), m, x, y, z); o.castShadow = false; return o; };

  add(g, fuselage(), body);
  const fair = add(g, new THREE.SphereGeometry(1, 48, 32), grey, 0, 1.2, 2.45); fair.scale.set(2.12, 6.4, 1.12);
  lathe(g, [[.21, 0], [.17, .5], [.0, .45]], hot, [0, NOSE - LEN + .2, 4.85], 32).rotation.x = Math.PI / 2;
  const flaps = [], slats = [], spoil = [], rotors = [], gears = [];
  for (const side of [1, -1]) {
    const w = new THREE.Group(); w.scale.x = side; g.add(w);
    const mid = [1.2, 2.6, 4.4, 6.2, 8.8, 12.4, 16.5].map(at); add(w, loft(mid, .07, .745), grey);
    add(w, loft([at(1.2), at(2.45)], 0, .1), grey);
    add(w, loft([at(12.55), at(16.1)], .735, 1), flapM);
    const tip = at(16.5); add(w, loft([tip, { p: [17.05, -3.2, 4.0], c: 1.42, th: .1, n: [-.38, .92] }, { p: [17.42, -3.62, 4.5], c: 1.2, th: .09, n: [-.8, .6] }, { p: [17.62, -4.2, 5.2], c: .95, th: .08, n: [-.97, .24] }, { p: [17.8, -5.0, 6.35], c: .55, th: .08, n: [-.99, .12] }]), white);
    const part = (list, secs, u0, u1, m, o) => { // a surface that swings about its own front edge
      const a = hinge(secs[0].p[0], u0), b = hinge(secs.at(-1).p[0], u0), p = new THREE.Group(); p.userData.moves = true; p.position.copy(a); w.add(p);
      const q = add(p, loft(secs, u0, u1, o), m); q.position.copy(a).negate();
      list.push({ g: p, home: a.clone(), axis: b.clone().sub(a).normalize(), c: secs[0].c });
    };
    part(flaps, [at(2.1), at(6.15)], .70, 1, flapM, { nose: .07 }); part(flaps, [at(6.3), at(12.4)], .70, 1, flapM, { nose: .07 });
    for (const [a, b] of [[2.6, 4.9], [6.6, 9.8], [9.9, 13.1], [13.2, 16.3]]) part(slats, [at(a), at(b)], 0, .13, slatM);
    for (const [a, b] of [[3.4, 5.6], [6.5, 8.1], [8.15, 9.75], [9.8, 11.4]]) part(spoil, [at(a), at(b)], .55, .735, flapM, { thin: .035, lift: .0025 });
    for (const x of [4.1, 7.9, 11]) { const h = hinge(x, .78), o = add(w, new THREE.SphereGeometry(1, 24, 16), grey, x, h.y - .1, h.z - .3); o.scale.set(.15, 1.45, .2); o.rotation.x = .1; }
    const e = new THREE.Group(); e.position.set(5.75, 5.35, 1.83); e.scale.setScalar(.66); e.rotation.z = Math.PI; w.add(e);
    const r = buildEngine(e, { white, lip, duct, ti, dark, blue }); r.userData.moves = true; rotors.push(r);
    const core = new THREE.Group(); core.rotation.x = Math.PI / 2; e.add(core);
    lathe(core, [[1.36, -2.2], [1.12, -3.2], [.86, -4.35], [.80, -4.3], [.8, -3.2]], hot, [0, 0, 0], 72); lathe(core, [[.62, -3.6], [.5, -4.4], [.05, -5.3], [0, -5.3]], hot, [0, 0, 0], 48);
    lathe(core, [[1.6, -2.4], [.1, -2.4]], dark, [0, 0, 0], 48).material.side = D;
    const pylon = add(w, loft([{ p: [5.75, 5.1, 2.75], c: 6.4, th: .07, n: [1, 0] }, { p: [5.75, 3.3, 3.35], c: 4.6, th: .08, n: [1, 0] }]), white); pylon.position.x = -.0;
    add(w, loft([{ p: [.1, -14.3, 4.25], c: 4.1, th: .1 }, { p: [6.2, -18.0, 4.85], c: 1.35, th: .09 }]), white);
    // main landing gear
    const m = new THREE.Group(); m.userData.moves = true; m.position.set(3.8, 0, 2.55); w.add(m); gears.push({ g: m, main: true });
    const cyl = (p, r0, h, mm, x, y, z, rx = 0, ry = 0) => { const o = add(p, new THREE.CylinderGeometry(r0, r0, h, 28), mm, x, y, z); o.rotation.set(rx, 0, ry); return o; };
    cyl(m, .15, 1.3, leg, 0, 0, -.6, Math.PI / 2); cyl(m, .095, .9, steel, 0, 0, -1.55, Math.PI / 2); cyl(m, .07, 1.25, steel, 0, 0, -1.98, 0, Math.PI / 2);
    const br = cyl(m, .06, 1.7, leg, -.62, 0, -.72, Math.PI / 2); br.rotation.set(0, 0, 0); br.lookAt(br.getWorldPosition(V(0, 0, 0))); br.rotation.set(Math.PI / 2, 0, -.82);
    box(m, [.05, 1.0, 1.35], [.33, 0, -.62], white, .04);
    for (const x of [-.47, .47]) { const tw = add(m, new THREE.TorusGeometry(.40, .175, 20, 48), tyre, x, 0, -1.975); tw.rotation.y = Math.PI / 2; cyl(m, .30, .26, steel, x, 0, -1.975, 0, Math.PI / 2); cyl(m, .13, .32, dark, x, 0, -1.975, 0, Math.PI / 2); }
  }
  add(g, loft([{ p: [0, -10.2, 5.25], c: 6.8, th: .085, n: [1, 0] }, { p: [0, -11.9, 6.0], c: 5.4, th: .09, n: [1, 0] }, { p: [0, -16.6, 11.6], c: 2.0, th: .09, n: [1, 0] }]), tailM);
  const n = new THREE.Group(); n.userData.moves = true; n.position.set(0, 12.6, 1.95); g.add(n); gears.push({ g: n });
  const nc = (r, h, m, x, y, z, a) => { const o = add(n, new THREE.CylinderGeometry(r, r, h, 24), m, x, y, z); a === 'x' ? o.rotation.z = Math.PI / 2 : o.rotation.x = Math.PI / 2; return o; };
  nc(.1, 1.0, leg, 0, 0, -.4); nc(.065, .8, steel, 0, 0, -1.2); nc(.05, .6, steel, 0, 0, -1.57, 'x');
  for (const x of [-.25, .25]) { const o = add(n, new THREE.TorusGeometry(.265, .11, 16, 40), tyre, x, 0, -1.57); o.rotation.y = Math.PI / 2; nc(.2, .17, steel, x, 0, -1.57, 'x'); }
  for (const x of [-.45, .45]) box(n, [.04, 1.7, .55], [x, .2, -.2], white, .03);
  const beacon = lamp('#ff1c10', 30), strobe = lamp('#ffffff', 60), land = lamp('#fff3dc', 60);
  for (const [z, y] of [[5.68, 1], [1.28, 2.5]]) ball(g, beacon, 0, y, z, .09).userData.keep = true;
  for (const s of [-1, 1]) { ball(g, lamp(s < 0 ? '#ff2010' : '#20ff60', 9), s * 17.2, -3.0, 4.08, .07); ball(g, strobe, s * 17.25, -4.5, 4.1, .06); ball(g, land, s * 2.15, 4.75, 2.55, .13); ball(n, land, s * .16, .16, -.62, .085); }
  mergeStatic(g);
  const FL = [0, 9, 15, 22, 36], SL = [0, .55, .75, .85, 1];
  const mix = (a, v) => { const i = Math.min(3, Math.floor(v)); return a[i] + (a[i + 1] - a[i]) * (v - i); };
  return { group: g, rotors, set(s, T) {
    const f = Math.max(0, Math.min(4, s.flaps)), a = rad(mix(FL, f)), sl = mix(SL, f);
    for (const p of flaps) { p.g.quaternion.setFromAxisAngle(p.axis, a); p.g.position.copy(p.home).add(V(0, -.16 * p.c * Math.min(1, f / 2.5), -.028 * p.c * Math.min(1, f / 2))); }
    for (const p of slats) { p.g.quaternion.setFromAxisAngle(p.axis, rad(-20 * sl)); p.g.position.copy(p.home).add(V(0, .055 * p.c * sl, -.035 * p.c * sl)); }
    for (const p of spoil) p.g.quaternion.setFromAxisAngle(p.axis, rad(-48 * s.spoil));
    for (const p of gears) { const k = 1 - s.gear; if (p.main) p.g.rotation.y = -rad(-86) * k; else p.g.rotation.x = rad(95) * k; p.g.visible = k < .985; }
    rotors.forEach((r) => { r.rotation.z = s.spin; });
    beacon.color.copy(beacon.userData.base).multiplyScalar(T % 1.1 < .13 ? 1 : .004); strobe.color.copy(strobe.userData.base).multiplyScalar(s.air && T % 1.3 < .06 ? 1 : .004);
    land.color.copy(land.userData.base).multiplyScalar(s.lights ? 1 : .01);
  } };
}
