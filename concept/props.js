// Wood for the river gorge: an arched footbridge, a fallen tree and driftwood.
import * as THREE from 'three';
import { inkFill, inkLine, marks, shadow, SOLID } from '../src/client/view/ink';
import { block, fine, join, part, put } from '../src/client/view/shapes';
import { chance } from '../src/rules/forest';

const fill = inkFill(marks(SOLID)), line = inkLine(marks(SOLID));
const show = parts => { const shape = fine(join(parts)), group = new THREE.Group(); for (const paint of [fill, line, shadow]) { const mesh = new THREE.Mesh(shape, paint); mesh.frustumCulled = false; group.add(mesh); } return group; };
const DECK = [0xa9805c, 0x9a7252, 0xb48b64], RAIL = 0x8a6148, BEAM = 0xc9bd9e, BEAM_DARK = 0xa99c84;

/** From one place to another, both on the ground at height y. It rises gently, and an arch of pale beams carries it. */
export function bridge({ from, to, y, wide = 1.15, rise = .55, deep = 1.5 }) {
  const long = Math.hypot(to.x - from.x, to.z - from.z), n = Math.round(long / .3), parts = [], h = s => rise * Math.sin(Math.PI * s), beam = (a, b, thick, tall, z, color) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); parts.push(put(part(block(l + .04, tall, thick, .015), color), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z], [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])])); };
  for (let i = 0; i < n; i++) { const s = (i + .5) / n; parts.push(put(part(block(long / n - .035, .07, wide + .06 * chance(i, 1, 9), .012), DECK[i * 7 % 3]), [(s - .5) * long, h(s), 0], [0, 0, Math.atan2(h(s + .01) - h(s - .01), .02 * long)])); }
  const bays = Math.round(long / 1.25), arch = s => h(s) - .16 - deep * (2 * Math.abs(s - .5)) ** 2;
  for (const side of [-1, 1]) { const z = side * wide * .47;
    for (let i = 0; i < 26; i++) { const a = i / 26, b = (i + 1) / 26; beam([(a - .5) * long, h(a) - .1], [(b - .5) * long, h(b) - .1], .09, .1, z, BEAM); beam([(a - .5) * long * .96, arch(a)], [(b - .5) * long * .96, arch(b)], .11, .15, z, BEAM); for (const up of [.3, .56]) beam([(a - .5) * long, h(a) + up], [(b - .5) * long, h(b) + up], .06, .07, z, RAIL); }
    for (let i = 0; i <= bays; i++) { const s = i / bays, x = (s - .5) * long; beam([x, h(s) - .05], [x, h(s) + .66], .1, .09, z, RAIL); if (i && i < bays) beam([x * .98, arch(s)], [x, h(s) - .1], .07, .07, z, BEAM_DARK); } }
  const group = show(parts); group.position.set((from.x + to.x) / 2, y, (from.z + to.z) / 2); group.rotation.y = -Math.atan2(to.z - from.z, to.x - from.x); return group;
}

/** A trunk or branch between two points in the world, a little crooked, with stubs. */
export function log(a, b, r, { color = 0xcdb796, end = 0xe2cfa8, seed = 1, stubs = 3 } = {}) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), way = B.clone().sub(A), long = way.length(), n = 7, parts = [], q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize());
  const geo = new THREE.CylinderGeometry(r * .72, r, long, 10, n), p = geo.getAttribute('position'); for (let i = 0; i < p.count; i++) { const k = p.getY(i) / long + .5, bend = Math.sin(k * 3.1 + seed) * r * .5; p.setXYZ(i, p.getX(i) + bend, p.getY(i), p.getZ(i) + Math.cos(k * 4.3 + seed) * r * .3); }
  parts.push(part(geo, color), part(new THREE.CylinderGeometry(r * .5, r * .5, .02, 10), end, Math.sin(seed) * r * .5, -long / 2 - .008, Math.cos(seed) * r * .3));
  for (let i = 0; i < stubs; i++) { const k = .25 + .6 * (i + chance(i, seed, 5)) / stubs, a_ = chance(i, seed, 6) * 6.28, l = r * (2 + 3 * chance(i, seed, 7)); parts.push(put(part(new THREE.CylinderGeometry(r * .16, r * .32, l, 7), color), [Math.cos(a_) * (r + l * .3), (k - .5) * long, Math.sin(a_) * (r + l * .3)], [Math.sin(a_) * .9, 0, -Math.cos(a_) * .9])); }
  const group = show(parts); group.quaternion.copy(q); group.position.copy(A).add(B).multiplyScalar(.5); return group;
}
