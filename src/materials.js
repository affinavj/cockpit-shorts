import * as THREE from 'three';

// Clean, well-kept surfaces: fine moulded grain and a very small roughness variation. No dirt or wear.
export function mat({ color = '#888', rough = .5, metal = 0, grain = 0, scale = 60, coat = 0, emit = 0, vary = .05, env = 1, side = THREE.FrontSide, paint = '' }) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: metal, clearcoat: coat, clearcoatRoughness: .05, envMapIntensity: env, side });
  if (emit) { m.emissive.set(color); m.emissiveIntensity = emit; }
  m.customProgramCacheKey = () => 'mat' + paint; // paint: optional GLSL that edits diffuseColor and gloss using vObj
  m.onBeforeCompile = (s) => {
    s.uniforms.uGrain = { value: grain }; s.uniforms.uScale = { value: scale }; s.uniforms.uVary = { value: vary };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vObj; uniform float uGrain, uScale, uVary;
      float h3(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n float gloss = -1.; ${paint}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (gloss >= 0.) roughnessFactor = gloss;\nroughnessFactor = clamp(roughnessFactor + (n3(vObj*3.7+9.)-.5)*2.*uVary, .03, 1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (uGrain > 0.) { vec3 q = vObj*uScale + 50.; float n0 = n3(q);
        vec3 g = vec3(n3(q+vec3(.4,0,0)), n3(q+vec3(0,.4,0)), n3(q+vec3(0,0,.4))) - n0;
        float fade = 1. - smoothstep(.4, 1.6, length(fwidth(q)));
        normal = normalize(normal - uGrain * fade * mat3(viewMatrix) * g); }`);
  };
  return m;
}

export const library = () => ({
  paint: mat({ color: '#56626c', rough: .5, grain: .13, scale: 120 }),
  frame: mat({ color: '#24292e', rough: .55, grain: .2, scale: 90 }),
  black: mat({ color: '#14161a', rough: .4, grain: .15, scale: 90 }),
  rubber: mat({ color: '#0e0f11', rough: .8, grain: .3, scale: 40 }),
  steel: mat({ color: '#d5d8dc', rough: .2, metal: 1 }),
  darkSteel: mat({ color: '#686d74', rough: .32, metal: 1 }),
});

// Sky dome with soft clouds. Used as the background, for reflections, and for window light. Z is up.
export function skyMaterial(sunDir, { gain = 1, clouds = .55 } = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sun: { value: sunDir.clone().normalize() }, gain: { value: gain }, amount: { value: clouds } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 sun; uniform float gain, amount;
      float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
      void main(){ vec3 v = normalize(d); float e = max(v.z, 0.); float s = max(dot(v, sun), 0.);
        vec3 c = mix(vec3(.80,.74,.66), vec3(.30,.50,.80), smoothstep(0.,.22,e)); c = mix(c, vec3(.07,.18,.45), smoothstep(.15,.95,e));
        c += vec3(1.,.72,.42) * (.35*pow(s,5.) + 1.1*pow(s,60.));
        vec2 u = v.xy / (e + .16) * 1.15; float k = fbm(u + 3.1);
        float cover = smoothstep(1. - amount, 1.28 - amount, k) * smoothstep(.015, .14, e);
        float lit = clamp(.62 + 1.6*(k - fbm(u + 3.1 + sun.xy*.18)), .35, 1.25);
        c = mix(c, vec3(1.25,1.16,1.05)*lit + vec3(.5,.35,.2)*pow(s,8.), cover*.92);
        if (v.z < 0.) c = mix(c, vec3(.33,.32,.30), smoothstep(0.,-.03,v.z));
        gl_FragColor = vec4(c*gain, 1.); }`,
  });
}

// The clouds are expensive to compute, so draw them once into a cube map and reuse it for every sample.
export function bakedSky(renderer, sunDir, options) {
  const scene = new THREE.Scene(); scene.add(new THREE.Mesh(new THREE.SphereGeometry(500, 48, 32), skyMaterial(sunDir, options)));
  const target = new THREE.WebGLCubeRenderTarget(1536, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  new THREE.CubeCamera(1, 1000, target).update(renderer, scene);
  return target.texture;
}
