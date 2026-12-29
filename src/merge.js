import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// Joins meshes that share a material into one, so a detailed model still draws quickly.
// Groups marked userData.moves are merged on their own and stay movable.
export function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), sets = new Map(), movers = [];
  const walk = (o) => {
    for (const c of [...o.children]) {
      if (c.userData.moves) { movers.push(c); continue; }
      walk(c);
      if (!c.isMesh || c.isInstancedMesh || c.userData.keep || c.children.length) continue;
      const key = c.material.uuid + c.castShadow + c.receiveShadow;
      if (!sets.has(key)) sets.set(key, []); sets.get(key).push(c);
    }
  };
  walk(root);
  for (const list of sets.values()) {
    if (list.length < 2) continue;
    const gs = list.map((o) => {
      let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed();
      for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      const m = inv.clone().multiply(o.matrixWorld); g.applyMatrix4(m);
      if (m.determinant() < 0) { // mirrored parts need their triangles turned round
        for (const a of Object.values(g.attributes)) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) { const x = a.array[(i + 1) * a.itemSize + k]; a.array[(i + 1) * a.itemSize + k] = a.array[(i + 2) * a.itemSize + k]; a.array[(i + 2) * a.itemSize + k] = x; }
      }
      g.morphAttributes = {}; o.removeFromParent(); return g;
    });
    const o = new THREE.Mesh(mergeGeometries(gs), list[0].material); o.castShadow = list[0].castShadow; o.receiveShadow = list[0].receiveShadow; root.add(o);
  }
  for (const m of movers) mergeStatic(m);
}
