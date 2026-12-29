import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat } from './materials.js';

// Tileable noise, made once: R = broad clouds of tone, G = fine grain.
let noiseTex;
export function noise() {
  if (noiseTex) return noiseTex;
  const N = 512, d = new Uint8Array(N * N * 4), h = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  const layer = (x, y, n, s) => { const u = x / N * n, v = y / N * n, i = Math.floor(u), j = Math.floor(v); let f = u - i, g = v - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
    const a = h(i % n, j % n, s), b = h((i + 1) % n, j % n, s), c = h(i % n, (j + 1) % n, s), e = h((i + 1) % n, (j + 1) % n, s); return (a + (b - a) * f) * (1 - g) + (c + (e - c) * f) * g; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let r = 0, g = 0, a = .5; for (let o = 0; o < 6; o++) { r += a * layer(x, y, 4 << o, o); a *= .5; }
    a = .5; for (let o = 0; o < 3; o++) { g += a * layer(x, y, 64 << o, o + 9); a *= .5; }
    const k = (y * N + x) * 4; d[k] = r * 259; d[k + 1] = g * 291; d[k + 3] = 255;
  }
  noiseTex = new THREE.DataTexture(d, N, N); noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.generateMipmaps = true; noiseTex.minFilter = THREE.LinearMipmapLinearFilter; noiseTex.magFilter = THREE.LinearFilter; noiseTex.anisotropy = 8; noiseTex.needsUpdate = true;
  return noiseTex;
}

// Airport: runway along +Y from y = 0 to 3000, taxiway at x = -180, apron further left. Units: metres.
function groundMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: .9, envMapIntensity: .55 });
  m.onBeforeCompile = (s) => {
    s.uniforms.nz = { value: noise() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position.xy;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vW; uniform sampler2D nz;
      float hh(vec2 p){ p=fract(p*vec2(.12334,.45621)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float box(vec2 p, vec2 a, vec2 b, float w){ vec2 d = min(p-a, b-p); return smoothstep(-w,w,min(d.x,d.y)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 p = vW; float w = .5*(fwidth(p.x)+fwidth(p.y))+.004, ax = abs(p.x);
      float n1 = texture2D(nz,p/900.).r, n2 = texture2D(nz,p/61.).r, n3 = texture2D(nz,p/9.).g, n4 = texture2D(nz,p/1.7).g;
      // grass, then farmland further out
      vec3 c = mix(vec3(.060,.088,.026), vec3(.125,.125,.048), smoothstep(.3,.7,n2*.6+n1*.4)) * (.72+.55*n3) * (.8+.4*n4);
      vec2 q = mat2(.93,.37,-.37,.93)*p + 90.*(vec2(n1, texture2D(nz,p.yx/1100.).r)-.5);
      vec2 cell = floor(q/vec2(330.,240.)), fc = abs(fract(q/vec2(330.,240.))-.5); float id = hh(floor(cell/vec2(2.,1.)+hh(cell.yy+3.1))+7.3);
      vec3 fld = id<.3 ? vec3(.070,.105,.030) : id<.55 ? vec3(.21,.17,.075) : id<.78 ? vec3(.10,.13,.045) : vec3(.15,.105,.062);
      fld *= .8+.4*n2 + .12*sin(q.x*(1.2+id))*smoothstep(1.2,.2,w);
      fld = mix(vec3(.028,.045,.018), fld, smoothstep(.0,.010+w/300.,.490-max(fc.x,fc.y))*.8+.2);
      fld = mix(fld, vec3(.105,.112,.050)*(.7+.6*n1), .50*smoothstep(.6,5.,w)+.12);
      float woods = smoothstep(.56,.62,texture2D(nz,p/3700.+.3).r); fld = mix(fld, vec3(.022,.040,.016)*(.6+.8*n3), woods);
      float far = max(max(ax-420.-300.*step(p.x,0.), -p.y-900.), p.y-3500.); c = mix(c, fld, smoothstep(0.,30.,far));
      // concrete: apron and taxiways with slab joints
      float conc = max(max(box(p,vec2(-191.5,-60.),vec2(-168.5,3060.),w), box(p,vec2(-180.,8.),vec2(0.,34.),w)), max(box(p,vec2(-520.,80.),vec2(-191.,1000.),w), box(p,vec2(-180.,2950.),vec2(0.,2976.),w)));
      vec2 g = 3.-abs(fract(p/6.)-.5)*6.; float joint = (1.-smoothstep(.02,.05+w,min(g.x,g.y)))*smoothstep(.6,.1,w);
      vec3 cc = vec3(.25,.245,.235)*(.80+.24*n2+.10*hh(floor(p/6.))+.16*(n4-.5)); cc *= 1.-.55*joint;
      float yl = smoothstep(.09+w,.09,abs(p.x+180.)); yl = max(yl, smoothstep(.09+w,.09,abs(p.y-21.))*step(-180.,p.x)*step(p.x,-24.));
      yl = max(yl, smoothstep(.07+w,.07,abs(abs(p.x+180.)-10.9)));
      yl = max(yl, smoothstep(.09+w,.09,abs(mod(p.y,60.)-30.))*step(p.x,-200.)*step(-500.,p.x)*step(80.,p.y)*step(p.y,1000.));
      cc = mix(cc, vec3(.62,.42,.05), yl*.9); c = mix(c, cc, conc);
      // runway
      float rw = box(p,vec2(-30.,-60.),vec2(30.,3060.),w);
      vec3 as = vec3(.082,.083,.086)*(.78+.30*n2+.35*(n4-.4)); as *= .92+.08*step(.5,fract(p.x/7.5));
      float rub = (exp(-pow((ax-3.8)/1.5,2.))+.4*exp(-pow(ax/6.,2.)))*smoothstep(180.,420.,p.y)*smoothstep(1100.,650.,p.y); as *= 1.-.62*rub*(.7+.5*n3);
      float wh = box(vec2(ax,p.y),vec2(21.4,0.),vec2(22.3,3000.),w);
      wh = max(wh, box(p,vec2(-22.3,-.6),vec2(22.3,.6),w));
      wh = max(wh, box(vec2(mod(ax-1.6,3.6),p.y),vec2(0.,6.),vec2(1.8,36.),w)*step(1.6,ax)*step(ax,21.4));
      wh = max(wh, box(vec2(p.x,mod(p.y,50.)),vec2(-.45,0.),vec2(.45,30.),w)*step(95.,p.y)*step(p.y,2900.));
      wh = max(wh, box(vec2(ax,p.y),vec2(5.,400.),vec2(14.,455.),w));
      wh = max(wh, box(vec2(ax,mod(p.y,150.)),vec2(9.,0.),vec2(12.,22.),w)*step(140.,p.y)*step(p.y,930.)*(1.-step(290.,p.y)*step(p.y,460.)));
      as = mix(as, vec3(.70,.70,.68)*(.9+.2*n3), wh*(1.-.45*rub)*(.86+.2*n4)); c = mix(c, as, rw);
      diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(.95, .82, rw);');
  };
  return m;
}

function cloudDeck(z) {
  const g = new THREE.Group(), L = 9;
  for (let i = 0; i < L; i++) {
    const h = i / (L - 1), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), nz: { value: noise() }, h: { value: h } },
      vertexShader: 'varying vec2 p;\n#include <fog_pars_vertex>\nvoid main(){ p = position.xy; vec4 mvPosition = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: `varying vec2 p; uniform sampler2D nz; uniform float h;\n#include <fog_pars_fragment>
        void main(){ float big = texture2D(nz,p/21000.).r, k = big*.55 + texture2D(nz,p/5200.+.2).r*.55 + (texture2D(nz,p/900.).r-.5)*.16; float sh = texture2D(nz,(p+vec2(-150.,-160.))/5200.+.2).r - texture2D(nz,p/5200.+.2).r;
        float a = smoothstep(.50+.15*h, .60+.15*h, k); if (a < .01) discard;
        gl_FragColor = vec4(mix(vec3(.50,.56,.66), vec3(1.18,1.10,1.0), clamp(.35+.55*h-2.2*sh,0.,1.)), a*.62);\n#include <fog_fragment>\n}` });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000), m); o.position.z = z + h * 330; o.renderOrder = 2 + i; g.add(o);
  }
  return g;
}

export function buildWorld() {
  const w = new THREE.Group(), ground = new THREE.Mesh(new THREE.PlaneGeometry(120000, 120000), groundMaterial()); ground.receiveShadow = true; w.add(ground);
  const m4 = new THREE.Matrix4(), dots = (list, color, k, r = .22) => {
    const o = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) }), list.length);
    list.forEach((p, i) => o.setMatrixAt(i, m4.makeTranslation(...p))); o.frustumCulled = false; w.add(o);
  };
  const edge = [], app = [], blue = [];
  for (let y = 0; y <= 3000; y += 60) for (const s of [-1, 1]) edge.push([s * 24, y, .4]);
  for (let y = -30; y > -870; y -= 30) for (let i = -2; i <= 2; i++) app.push([i * 1.1, y, 1]);
  for (let i = -8; i <= 8; i++) app.push([i * 1.9, -300, 1]);
  for (let y = 60; y <= 3000; y += 45) for (const s of [-1, 1]) blue.push([-180 + s * 13.5, y, .35]);
  dots(edge, '#fff2d8', 7); dots(app, '#fff4e0', 9, .3); dots(blue, '#2c5cff', 5, .16);
  dots([[-46, 400, .8], [-55, 400, .8]], '#ff2a18', 14, .5); dots([[-64, 400, .8], [-73, 400, .8]], '#fff', 14, .5);
  const wall = mat({ color: '#aab4bb', rough: .5, metal: .2 }), glass = mat({ color: '#101a22', rough: .08, coat: 1 }), roof = mat({ color: '#d5d9db', rough: .6 });
  const bx = (sx, sy, sz, x, y, z) => new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z), put = (gs, m) => { const o = new THREE.Mesh(mergeGeometries(gs), m); w.add(o); };
  const a = [], b = [], c = [];
  b.push(bx(26, 520, 9, -560, 520, 6)); c.push(bx(40, 540, 1.2, -560, 520, 14.5), bx(44, 545, .8, -558, 520, 3)); for (let y = 270; y < 780; y += 13) a.push(bx(.6, .7, 12, -546.6, y, 7));
  a.push(bx(9, 9, 42, -640, 900, 21)); b.push(bx(13, 13, 5, -640, 900, 44)); c.push(bx(15, 15, 1, -640, 900, 47));
  for (let i = 0; i < 5; i++) { a.push(bx(70, 62, 19, -600, 1180 + i * 78, 9.5)); c.push(bx(72, 64, 1.5, -600, 1180 + i * 78, 19.7)); }
  put(a, wall); put(b, glass); put(c, roof);
  const tree = new THREE.IcosahedronGeometry(1, 1), pos = tree.attributes.position; for (let i = 0; i < pos.count; i++) { const k = .85 + .3 * Math.abs(Math.sin(pos.getX(i) * 9 + pos.getY(i) * 7 + pos.getZ(i) * 5)); pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k); } tree.computeVertexNormals();
  let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, T = 2600, trees = new THREE.InstancedMesh(tree, mat({ color: '#2b3d1b', rough: .95, vary: 0 }), T), col = new THREE.Color();
  for (let i = 0; i < T; i++) { const right = i % 2, y = -2600 + 7400 * rnd(), s = 5 + 5 * rnd(); m4.makeScale(s * .9, s * .9, s * 1.15).setPosition(right ? 380 + 90 * Math.sin(y / 300) + 150 * rnd() ** 2 : -760 + 60 * Math.sin(y / 410) - 170 * rnd() ** 2, y, s * .8); trees.setMatrixAt(i, m4); trees.setColorAt(i, col.setScalar(.7 + .6 * rnd())); }
  trees.frustumCulled = false; w.add(trees);
  const deck = cloudDeck(2100); w.add(deck);
  return { group: w, deck };
}
