import * as THREE from 'three';
import { panelShot } from './panel.js';
import { turbofanShot } from './turbofan.js';

const q = new URLSearchParams(location.search), FPS = 30;
const W = +(q.get('w') ?? 1080), H = Math.round(W * 16 / 9), SAMPLES = +(q.get('samples') ?? 24);
const spec = await (await fetch(`vehicles/${q.get('vehicle') ?? 'airliner'}.json`)).json();
await Promise.all([document.fonts.load('600 20px Panel'), document.fonts.load('800 20px Caption')]);

const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setSize(W, H, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.AgXToneMapping; renderer.autoClear = false;

const outside = { turbofan: turbofanShot }[spec.exterior];
const shots = [{ start: 0, end: spec.shot.seconds, ...panelShot(renderer, spec) }];
if (outside) shots.push({ start: spec.shot.seconds, end: spec.shot.seconds + spec.exterior_seconds, ...outside(renderer) });
const FRAMES = Math.round(shots.at(-1).end * FPS);

for (const s of shots) {
  for (const k of ['sun', 'sky']) {
    const l = s[k] = new THREE.DirectionalLight(s[k + 'Color']);
    l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.0004; l.shadow.normalBias = s.radius * .0022;
    Object.assign(l.shadow.camera, { left: -s.radius, right: s.radius, top: s.radius, bottom: -s.radius, near: s.radius * .2, far: s.radius * 6 });
    l.target.position.copy(s.center); s.scene.add(l, l.target);
  }
}

const cam = new THREE.PerspectiveCamera(40, W / H, .05, 3000); cam.up.set(0, 0, 1);
const rt = (o = {}) => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, ...o });
const one = rt(), sum = rt({ depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), post = new THREE.Scene(); post.add(quad);
const vs = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const addMat = new THREE.ShaderMaterial({ vertexShader: vs, uniforms: { t: { value: one.texture }, k: { value: 1 / SAMPLES } }, depthTest: false, depthWrite: false, transparent: true, toneMapped: false,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform float k; void main(){ gl_FragColor = vec4(min(texture2D(t,u).rgb, vec3(24.))*k, 1.); }' });
// Lens finish: soft bloom from the blurred mip levels, vignette, light grain, then AgX.
const endMat = new THREE.ShaderMaterial({ vertexShader: vs, uniforms: { t: { value: sum.texture }, seed: { value: 0 } }, depthTest: false, depthWrite: false,
  fragmentShader: `varying vec2 u; uniform sampler2D t; uniform float seed;
    float h(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33+seed); return fract((q.x+q.y)*q.z); }
    vec3 lod(float l){ vec3 s = vec3(0.); vec2 o = exp2(l)*.6/vec2(textureSize(t,0)); for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) s += textureLod(t,u+vec2(x,y)*o,l).rgb; return s/9.; }
    void main(){ vec3 c = texture2D(t,u).rgb; vec3 b = (lod(3.)+lod(4.5)+lod(6.))/3.; c = mix(c, b, .055);
      vec2 d = u-.5; c *= 1.-.55*dot(d,d); c = pow(c*1.12, vec3(1.1)); gl_FragColor = vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb += (h(gl_FragCoord.xy)-.5)*.022; }` });

const halton = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const R = new THREE.Vector3(), U = new THREE.Vector3(), X = new THREE.Vector3();
const out = document.getElementById('out'); out.width = W; out.height = H; const ctx = out.getContext('2d');

function aimLight(l, center, dir, radius) { l.position.copy(center).addScaledVector(dir, radius * 3); }

window.info = { frames: FRAMES, fps: FPS };
window.renderFrame = (f, base = SAMPLES) => {
  const T = f / FPS, s = shots.find((x) => T < x.end - 1e-6) ?? shots.at(-1);
  const samples = s.fast?.(T - s.start) ? base * 3 : base;
  s.frame(T - s.start); addMat.uniforms.k.value = 1 / samples;
  renderer.setRenderTarget(sum); renderer.setClearColor(0, 0); renderer.clear();
  for (let i = 0; i < samples; i++) {
    const n = i + 1, t = T - s.start + (i + .5) / samples * .5 / FPS; // 180-degree shutter
    const v = s.update(t), lv = s.level(t);
    cam.position.copy(v.pos); cam.lookAt(v.aim); cam.updateMatrixWorld();
    cam.matrixWorld.extractBasis(R, U, X);
    const a = halton(n, 2) * Math.PI * 2, r = Math.sqrt(halton(n, 3)) * v.aperture; // lens disc
    cam.position.addScaledVector(R, Math.cos(a) * r).addScaledVector(U, Math.sin(a) * r);
    cam.lookAt(v.aim); cam.rotateZ(v.roll);
    cam.fov = 2 * Math.atan(18 / v.lens) * 180 / Math.PI;
    cam.setViewOffset(W, H, halton(n, 5) - .5, halton(n, 7) - .5, W, H);
    const la = halton(n, 3) * 6.283, lr = Math.sqrt(halton(n, 5)) * s.sunSize;
    X.copy(s.sunDir); R.set(-X.y, X.x, 0).normalize(); U.crossVectors(X, R);
    X.addScaledVector(R, Math.cos(la) * lr).addScaledVector(U, Math.sin(la) * lr).normalize();
    aimLight(s.sun, s.center, X, s.radius); s.sun.intensity = lv.sun;
    aimLight(s.sky, s.center, s.skyDir((i + .5) / samples, halton(n, 2)), s.radius); s.sky.intensity = lv.sky;
    renderer.setRenderTarget(one); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(s.scene, cam);
    quad.material = addMat; renderer.setRenderTarget(sum); renderer.render(post, flat);
  }
  quad.material = endMat; endMat.uniforms.seed.value = (f * .618) % 1; renderer.toneMappingExposure = s.exposure;
  renderer.setRenderTarget(null); renderer.clear(); renderer.render(post, flat);
  ctx.drawImage(renderer.domElement, 0, 0);
  const word = (spec.captions ?? []).filter(([at]) => at <= T).at(-1);
  if (word && T - word[0] < .9) {
    const pop = 1 + .12 * Math.max(0, 1 - (T - word[0]) / .1), z = W * .085 * pop;
    ctx.font = `800 ${z}px Caption, Arial`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    ctx.shadowColor = 'rgba(0,0,0,.75)'; ctx.shadowBlur = W * .02; ctx.shadowOffsetY = W * .004;
    ctx.fillText(word[1].toUpperCase(), W / 2, H * .77); ctx.shadowColor = 'transparent';
  }
  return f;
};
if (q.has('frame')) window.renderFrame(+q.get('frame'));
// ?save=1 renders the whole video on this PC's graphics chip and saves the frames to out/<vehicle>.
if (q.has('save')) (async () => {
  const name = q.get('vehicle') ?? 'airliner';
  for (let f = +(q.get('from') ?? 0); f < FRAMES; f++) {
    window.renderFrame(f);
    const blob = await new Promise((ok) => out.toBlob(ok, 'image/jpeg', .96));
    const r = await fetch(`/save/${name}/${String(f).padStart(5, '0')}`, { method: 'POST', body: blob });
    if (!r.ok) throw new Error(`Saving frame ${f} failed: ${r.status}`);
    document.title = `Rendered ${window.done = f + 1} of ${FRAMES}`;
  }
})();
window.ready = true;
