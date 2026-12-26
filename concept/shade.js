// A little more shading for a whole outfit: every place that something else on the figure covers gets darker, softly, such as under a collar, below the hood, beneath each leaf and at the hem.
// It is worked out once from the shapes themselves and kept in their colors, so it costs nothing while the game draws. `FORM` adds one more tone to the light on round parts.
import * as THREE from 'three';
import { COLORS } from '../src/client/view/palette';

/** How dark a fully covered place gets, how far something still covers, and the size of the small cubes that the figure is measured in. */
export const SHADE = { deep: 0.95, reach: 8, cube: 0.6 };
const JOINTS = { left: [-3.2, 0, 0], right: [3.2, 0, 0], body: [0, 0, 0], tail: [2.4, 25.5, -4.6], armL: [-7, 21, 1.5], armR: [7, 21, 1.5], head: [0, 34, 0] };
const WAYS = Array.from({ length: 110 }, (_, i) => { const y = 1 - (i + 0.5) / 55, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
/** The skin, cheeks, eyes and nose stay plain. */
const PLAIN = [COLORS.skin, 0xd4775c, 0x5f3537, 0xb06a48].map(c => new THREE.Color(c));

export function shaded(look) {
  const all = Object.keys(JOINTS).flatMap(name => [[look[name], JOINTS[name], true], ...(look.glow?.[name] ? [[look.glow[name], JOINTS[name], false]] : [])]), box = new THREE.Box3(), { cube, reach, deep } = SHADE;
  for (const [g, j] of all) { g.computeBoundingBox(); box.union(g.boundingBox.clone().translate(new THREE.Vector3(...j))); }
  const lo = box.min.subScalar(2), n = box.max.clone().sub(lo).divideScalar(cube).ceil().addScalar(4), [w, h, d] = [n.x, n.y, n.z], full = new Uint8Array(w * h * d), cell = (x, y, z) => Math.floor((x - lo.x) / cube) + w * (Math.floor((y - lo.y) / cube) + h * Math.floor((z - lo.z) / cube));
  const inside = (x, y, z) => x > lo.x && y > lo.y && z > lo.z && x < lo.x + w * cube && y < lo.y + h * cube && z < lo.z + d * cube;
  for (const [g, j] of all) { const p = g.getAttribute('position').array, idx = g.index?.array, count = idx ? idx.length : p.length / 3, at = i => { const k = (idx ? idx[i] : i) * 3; return [p[k] + j[0], p[k + 1] + j[1], p[k + 2] + j[2]]; };
    for (let i = 0; i < count; i += 3) { const a = at(i), b = at(i + 1), c = at(i + 2), m = Math.max(1, Math.ceil(Math.max(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]), Math.hypot(b[0] - c[0], b[1] - c[1], b[2] - c[2])) / cube * 1.3));
      for (let u = 0; u <= m; u++) for (let v = 0; v <= m - u; v++) { const s = u / m, t = v / m, r = 1 - s - t; full[cell(a[0] * r + b[0] * s + c[0] * t, a[1] * r + b[1] * s + c[1] * t, a[2] * r + b[2] * s + c[2] * t)] = 1; } } }
  for (const [g, j, lit] of all) { if (!lit) continue;
    const p = g.getAttribute('position').array, q = g.getAttribute('normal').array, color = g.getAttribute('color').array, known = new Map();
    for (let i = 0; i < p.length; i += 3) {
      if (PLAIN.some(c => Math.abs(color[i] - c.r) + Math.abs(color[i + 1] - c.g) + Math.abs(color[i + 2] - c.b) < 0.01)) continue;
      const key = `${p[i].toFixed(2)},${p[i + 1].toFixed(2)},${p[i + 2].toFixed(2)},${q[i].toFixed(1)},${q[i + 1].toFixed(1)},${q[i + 2].toFixed(1)}`; let k = known.get(key);
      if (k === undefined) { let sum = 0, most = 0; const x = p[i] + j[0] + q[i] * cube * 1.5, y = p[i + 1] + j[1] + q[i + 1] * cube * 1.5, z = p[i + 2] + j[2] + q[i + 2] * cube * 1.5;
        for (const [a, b, c] of WAYS) { const facing = a * q[i] + b * q[i + 1] + c * q[i + 2]; if (facing < 0.15) continue; most += facing;
          for (let s = cube; s < reach; s += cube) { const X = x + a * s, Y = y + b * s, Z = z + c * s; if (Y < 0) { sum += facing * 0.5 * (1 - s / reach); break; } if (!inside(X, Y, Z)) break; if (full[cell(X, Y, Z)]) { sum += facing * (1 - s / reach); break; } } }
        k = Math.min(1, Math.max(0, sum / most - 0.06) * 1.25); known.set(key, k); }
      color[i] *= 1 - deep * 0.82 * k; color[i + 1] *= 1 - deep * 0.8 * k; color[i + 2] *= 1 - deep * 0.68 * k; } }
  return look;
}
/** The light on round parts, with a tone more on the side away from the sun and softer steps. For the fragment shader of the figure's paint. */
export const FORM = shader => { const from = '(.12 + .55*smoothstep(-.02, .06, d) + .33*smoothstep(.5, .6, d))'; if (!shader.includes(from)) throw new Error('The light in ink.ts has changed'); return shader.replace(from, '(.01 + .13*smoothstep(-.62, -.3, d) + .5*smoothstep(-.06, .14, d) + .36*smoothstep(.42, .74, d))'); };
