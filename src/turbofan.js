import * as THREE from 'three';
import { mat, skyMaterial, bakedSky } from './materials.js';
import { add, box, lathe } from './parts.js';
import { easeOut, shake } from './camera.js';

// A clean, original high-bypass engine under a wing. Units: 1 = 1 m. Engine axis runs along Y.
function bladeGeometry() {
  const R = 16, C = 10, pos = [], idx = [];
  for (const side of [1, -1]) for (let i = 0; i <= R; i++) for (let k = 0; k <= C; k++) {
    const q = i / R, r = .34 + 1.035 * q, tw = .5 + .6 * q, chord = .30 + .24 * Math.sin(q * 2.2), s = k / C - .5, f = 1 - (2 * s) ** 2;
    const u = s * chord, w = .05 * f + .011 * f * side, x = u * Math.cos(tw) - w * Math.sin(tw), a = x / r + .22 * q * q - .1 * q;
    pos.push(r * Math.sin(a), r * Math.cos(a), u * Math.sin(tw) + w * Math.cos(tw) + .07 * Math.sin(q * 3.1));
  }
  const n = (R + 1) * (C + 1);
  for (const o of [0, n]) for (let i = 0; i < R; i++) for (let k = 0; k < C; k++) {
    const a = o + i * (C + 1) + k, b = a + 1, c = a + C + 1, d = c + 1; o ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export function concrete() {
  const m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: .82, envMapIntensity: .5 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position.xy;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vW; float hh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float nn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }
      float ff(vec2 p){ return .5*nn(p)+.27*nn(p*2.3)+.15*nn(p*5.1)+.08*nn(p*11.); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 g = abs(fract(vW/6.)-.5)*6.; float e = 3.-max(g.x,g.y), w = fwidth(vW.x)+fwidth(vW.y);
      float joint = 1.-smoothstep(.025,.04+w,e); vec2 cell = floor(vW/6.);
      float fine = mix(nn(vW*38.), .5, smoothstep(.01,.05,w));
      vec3 cc = vec3(.265,.26,.25)*(.72+.42*ff(vW*.45)+.10*hh(cell)+.16*(fine-.5));
      float ln = 1.-smoothstep(.09,.1+w,abs(vW.x-.3)); cc = mix(cc, vec3(.62,.43,.06)*(.9+.2*fine), ln*.92);
      diffuseColor.rgb = mix(cc, vec3(.05), joint*.75*(1.-ln*.6));`);
  };
  return m;
}

// One engine: intake faces -Y, axis through the origin of `parent`. Returns the spinning part.
export function buildEngine(parent, { white, lip, duct, ti, dark, blue }) {
  const D = THREE.DoubleSide;
  const hub = new THREE.Group(); hub.rotation.x = Math.PI / 2; parent.add(hub);
  const arc = []; for (let i = 0; i <= 28; i++) { const a = Math.PI * (i / 28); arc.push([1.6 - .185 * Math.cos(a), .72 + .3 * Math.sin(a)]); }
  lathe(hub, arc, lip, [0, 0, 0], 160);
  const skin = new THREE.SplineCurve([[1.785, .72], [1.86, .3], [1.9, -.3], [1.89, -1], [1.8, -2], [1.62, -2.9], [1.44, -3.6]].map((p) => new THREE.Vector2(...p))).getPoints(48).map((p) => [p.x, p.y]);
  white.side = D; lathe(hub, skin, white, [0, 0, 0], 160);
  lathe(hub, [[1.905, -.62], [1.9, -.86]], Object.assign(blue, { side: D }), [0, 0, 0], 160);
  lathe(hub, [[1.415, .72], [1.39, .35], [1.385, -.6], [1.3, -1.4]], duct, [0, 0, 0], 160);
  for (const h of [.30, -.55]) lathe(hub, [[1.391, h], [1.389, h - .018]], dark, [0, 0, 0], 120).material.side = D;
  lathe(hub, [[1.38, -.75], [0, -.75]], dark, [0, 0, 0], 64);
  for (let i = 0; i < 44; i++) { const a = i / 44 * Math.PI * 2, o = box(hub, [.022, 1, .22], [.88 * Math.sin(a), .88 * Math.cos(a), -.45], duct, .008); o.rotation.z = -a; }
  const rotor = new THREE.Group(); hub.add(rotor);
  const geo = bladeGeometry(); for (let i = 0; i < 22; i++) add(rotor, geo, ti).rotation.z = i / 22 * Math.PI * 2;
  const cone = new THREE.SplineCurve([[.4, -.1], [.385, .1], [.31, .3], [.19, .47], [.08, .565], [0, .59]].map((p) => new THREE.Vector2(...p)));
  lathe(rotor, cone.getPoints(40).map((p) => [Math.max(0, p.x), p.y]), mat({ color: '#17191c', rough: .3, coat: .8 }), [0, 0, 0], 96);
  const sp = [], si = [];
  for (let i = 0; i <= 60; i++) { const q = i / 60, a = q * 5; for (const e of [0, .055]) { const p = cone.getPoint(.93 - .4 * q - e), n = 1.012; sp.push(p.x * n * Math.cos(a), p.x * n * Math.sin(a), p.y + .006); } if (i) si.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setIndex(si); sg.computeVertexNormals();
  add(rotor, sg, mat({ color: '#f5f5f5', rough: .35, side: D }));
  return rotor;
}

export function turbofanShot(renderer) {
  const scene = new THREE.Scene(), D = THREE.DoubleSide, sunDir = new THREE.Vector3(-.62, -.66, .42).normalize();
  const sky = () => new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), skyMaterial(sunDir, { gain: 1.0, clouds: .52 }));
  const envScene = new THREE.Scene(); envScene.add(sky());
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(envScene, 0, .1, 2000).texture; scene.environmentIntensity = .5;
  scene.background = bakedSky(renderer, sunDir, { gain: 1.0, clouds: .52 }); scene.fog = new THREE.Fog(new THREE.Color(.72, .72, .7), 60, 700);

  const white = mat({ color: '#f1f3f5', rough: .2, coat: 1, vary: .015 }), lip = mat({ color: '#e2e5e8', rough: .1, metal: 1, vary: .015, side: D });
  const duct = mat({ color: '#7d858c', rough: .4, metal: .3, side: D }), ti = mat({ color: '#a9b0b8', rough: .24, metal: 1, vary: .03 });
  const dark = mat({ color: '#0d0e10', rough: .5 }), blue = mat({ color: '#0f4a94', rough: .2, coat: 1 }), grey = mat({ color: '#ccd1d6', rough: .28, coat: .6 });
  const at = new THREE.Group(); at.position.z = 2.35; scene.add(at);
  const rotor = buildEngine(at, { white, lip, duct, ti, dark, blue });

  const foil = new THREE.Shape(); foil.moveTo(0, 0); foil.bezierCurveTo(-.05, .5, 1.4, .95, 3.4, .75); foil.bezierCurveTo(5.4, .55, 7.4, .2, 8.4, 0); foil.bezierCurveTo(5.6, -.1, 2, -.42, .7, -.36); foil.bezierCurveTo(.2, -.3, 0, -.15, 0, 0);
  const wg = new THREE.ExtrudeGeometry(foil, { depth: 34, bevelEnabled: false, steps: 1, curveSegments: 24 }); // section in YZ, span along X
  wg.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
  const wing = add(scene, wg, grey, -19, 4.4, 5.75); wing.rotation.set(0, .055, -.2);
  box(scene, [.46, 5.4, 1.5], [0, 4.1, 4.55], white, .16);
  const fus = add(scene, new THREE.CylinderGeometry(2.9, 2.9, 80, 96), white, 15, 6, 5.3);
  for (let i = 0; i < 40; i++) box(scene, [.06, .27, .4], [12.17, -30 + i * .62, 5.95], dark, .02);
  add(scene, new THREE.PlaneGeometry(1600, 1600), concrete()).castShadow = false;
  const hall = mat({ color: '#93a0aa', rough: .5, metal: .2 });
  for (let i = 0; i < 7; i++) { box(scene, [36, 22, 12], [-150 + i * 44, 210, 6], hall, .3); box(scene, [26, .5, 9], [-150 + i * 44, 198.8, 4.5], duct, .1); }

  const p0 = new THREE.Vector3();
  return {
    scene, center: new THREE.Vector3(0, 1, 2), radius: 9, sunDir, sunSize: .008, sunColor: new THREE.Color(1, .84, .66), skyColor: new THREE.Color(.62, .78, 1), exposure: .95,
    level: () => ({ sun: 5.2, sky: .9 }),
    skyDir: (u, v) => { const a = u * Math.PI * 2, e = Math.asin(.12 + .88 * v); return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)); },
    frame() {},
    update(t) {
      rotor.rotation.z = 1.6 * t + 3.4 * t ** 2.2;
      const q = easeOut(Math.min(1, t / .42));
      const pos = p0.clone().set(-3.7 + .25 * t, -9.4 + 2.2 * q + .3 * t, 1.5 + .03 * t).add(new THREE.Vector3(shake(t, 1), shake(t, 2), shake(t, 3)).multiplyScalar(.014));
      return { pos, aim: new THREE.Vector3(.12, -.6, 2.5), lens: 33 + 6 * q, aperture: .02, roll: -.03 };
    },
  };
}
