import * as THREE from 'three';
export const easeOut = (t) => 1 - (1 - t) ** 4;
export const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
export const shake = (t, s) => [[1, .7], [2, 1.3], [3, 2.9]].reduce((a, [k, f]) => a + Math.sin(t * f * 6.283 + s * k) / k, 0) / 1.8;

// 0 = wide, 1 = macro. Dips below 0 for the wind-up and passes 1 for the overshoot.
export function snapBlend(t, snap, windup = .13, move = .30, settle = .22, over = .03) {
  if (t < snap) return -.035 * smooth((t - snap + windup) / windup);
  if (t < snap + move) return -.035 + (1.035 + over) * easeOut((t - snap) / move);
  return 1 + over * (1 - smooth((t - snap - move) / settle));
}

export function snapZoom(t, target, snap) {
  const b = snapBlend(t, snap), c = Math.min(1, Math.max(0, b)), v = (x, y, z) => new THREE.Vector3(x, y, z);
  const macro = target.clone().add(v(-.6, -1.75, 1.6));
  const pos = v(.5, -4.9, 5.2).lerp(macro, b).add(v(.1 * t * (1 - c), .04 * t, -.02 * t));
  pos.lerp(target, .022 * Math.max(0, t - snap - .5));
  pos.add(v(shake(t, 1.3), shake(t, 2.1), shake(t, 3.7)).multiplyScalar(.014 - .009 * c));
  const aim = v(0, .85, .3).lerp(target, b);
  return { pos, aim, lens: 27 + 27 * b, aperture: .028, roll: .02 * shake(t * .4, 5) + .05 * c };
}
