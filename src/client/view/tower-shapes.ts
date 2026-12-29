// The old lantern tower in the ruined market, and the old people whose spirits come back to its light. Both stand at 0,0 and face +z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COLORS } from './palette';
import { boulder, creased, join, leaf, part, put } from './shapes';

const { stones, golds } = COLORS;
const drum = (top: number, foot: number, tall: number, y: number, color: number, turn = 0, sides = 8) => part(creased(new THREE.CylinderGeometry(top, foot, tall, sides).rotateY(Math.PI / sides + turn)), color, 0, y + tall / 2, 0);
/** How far it stands above the ground at its middle, because the paving in front of it is higher, and how high the middle of its big crystal is in the shape. */
export const RAISED = 0.24, CRYSTAL = 4.05;
const gem = (wide: number, tall: number) => creased(new THREE.LatheGeometry([[0, -tall / 2], [wide, -tall * 0.14], [wide, tall * 0.14], [0, tall / 2]].map(([x, y]) => new THREE.Vector2(x, y)), 6));

/** lit: its crystals shine. */
export function towerShape(lit: boolean): { solid: THREE.BufferGeometry; glow?: THREE.BufferGeometry } {
  const parts = [
    // The ground around it is uneven, so its foot goes down into it.
    drum(1.12, 1.18, 0.5, -0.5, stones[1]!), drum(1.02, 1.12, 0.26, 0, stones[1]!), drum(0.82, 0.88, 0.26, 0.26, stones[2]!, 0.1), drum(0.62, 0.7, 0.3, 0.52, stones[3]!),
    drum(0.33, 0.46, 2.1, 0.82, stones[3]!), drum(0.5, 0.52, 0.16, 0.86, golds[0]!), drum(0.43, 0.43, 0.13, 1.85, golds[0]!), drum(0.56, 0.36, 0.26, 2.86, stones[4]!), drum(0.62, 0.62, 0.12, 3.1, golds[0]!),
    // The roof over the crystal.
    drum(0.05, 0.46, 0.36, 5.02, stones[2]!), drum(0.5, 0.5, 0.1, 4.94, golds[0]!), part(new THREE.SphereGeometry(0.1, 10, 8), golds[1]!, 0, 5.45, 0),
  ];
  // Four arms hold it, like the ribs of a lantern.
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * Math.PI / 2, way = new THREE.CatmullRomCurve3([[0.5, 3.18], [0.78, 3.65], [0.8, 4.3], [0.44, 4.96]].map(([r, y]) => new THREE.Vector3(Math.sin(a) * r!, y, Math.cos(a) * r!)));
    parts.push(part(new THREE.TubeGeometry(way, 14, 0.055, 6), golds[0]!));
  }
  // Moss on the steps, a few leaves, and a stone that has come loose.
  for (const [x, z, size, seed] of [[0.72, 0.62, 0.2, 1], [-0.86, 0.36, 0.17, 2], [0.2, -0.95, 0.22, 3], [-0.3, 0.92, 0.13, 4]] as const) parts.push(part(put(boulder(size, seed), [x, 0.27, z], [0, 0, 0], [1.2, 0.4, 1.2]), 0x7fa650));
  for (const [x, z, turn] of [[-1.0, 0.7, 0.4], [-0.82, 0.86, -0.3], [1.05, 0.5, 1]] as const) parts.push(part(put(leaf(0.55, 0.2), [x, 0, z], [0.1, turn, 0]), 0x5d9048));
  parts.push(part(put(boulder(0.2, 7), [1.18, 0.1, 0.72]), stones[2]!));
  const big = gem(0.42, 1.45).translate(0, CRYSTAL, 0), small = [0, 1, 2, 3].map(i => { const a = i * Math.PI / 2 + Math.PI / 4; return gem(0.09, 0.34).translate(Math.sin(a) * 0.66, 0.98, Math.cos(a) * 0.66); });
  const up = (shape: THREE.BufferGeometry) => shape.translate(0, RAISED, 0);
  if (!lit) return { solid: up(join([...parts, part(big, 0x8f9fc0), ...small.map(g => part(g, 0x8f9fc0))])) };
  return { solid: up(join(parts)), glow: up(join([part(big, 0xffe39a), ...small.map(g => part(g, 0xffd36e))])) };
}

/** How one of the old people looks: how tall in tiles (the player is 1.26), how broad, and what is on the head. */
export interface Elder { tall: number; broad: number; wears: 'hood' | 'bun' | 'hat' | 'braids' | 'beard' }
/** Where the raised arm turns, for a figure of size 1. */
export const SHOULDER = { x: 0.27, y: 1.5 } as const;
const turned = (points: readonly (readonly [number, number])[], sides = 22) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), sides);
/** All in one shape whose color is only how light each part is. */
function toned(parts: readonly (readonly [THREE.BufferGeometry, number])[]) {
  return mergeGeometries(parts.map(([shape, tone]) => { const g = shape.index ? shape.toNonIndexed() : shape, n = g.getAttribute('position').count; for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name); g.setAttribute('aTone', new THREE.Float32BufferAttribute(new Float32Array(n).fill(tone), 1)); return g; }));
}
const sleeve = (from: THREE.Vector3, to: THREE.Vector3, thin: number, wide: number) => {
  const way = to.clone().sub(from), g = new THREE.CylinderGeometry(thin, wide, way.length(), 14).rotateX(Math.PI);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize())).translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
};
const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), ball = (r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 18, 14).scale(sx, sy, sz).translate(x, y, z);
/** A long robe, one hand at the heart, and the other arm by itself, so that it can wave. It is made about 2 high. */
export function elderShape({ broad, wears }: Elder): { body: THREE.BufferGeometry; arm: THREE.BufferGeometry } {
  const b = broad, robe = turned([[0.5 * b, 0], [0.47 * b, 0.12], [0.36 * b, 0.6], [0.28 * b, 1.02], [0.3 * b, 1.3], [0.29 * b, 1.48], [0.2 * b, 1.6], [0.09, 1.66], [0.08, 1.74]]);
  const parts: [THREE.BufferGeometry, number][] = [
    [robe, 0.5], [turned([[0.3 * b, 1.0], [0.315 * b, 1.04], [0.3 * b, 1.1]]), 0.9],
    // A shawl over the shoulders.
    [turned([[0.4 * b, 1.3], [0.37 * b, 1.42], [0.24 * b, 1.58], [0.1, 1.68]]), 0.75],
    [sleeve(at(-0.25 * b, 1.48, 0.04), at(-0.02, 1.24, 0.33 * b), 0.09, 0.14), 0.62], [ball(0.06, 0.02, 1.25, 0.36 * b), 0.95],
    [ball(0.2, 0, 1.9, 0.02, 0.94, 1.06, 0.95), 0.95],
    // Eyes, and nothing else, as on everyone in the Hollow.
    [ball(0.026, -0.075, 1.9, 0.2, 1, 1.5, 0.5), 0], [ball(0.026, 0.075, 1.9, 0.2, 1, 1.5, 0.5), 0],
  ];
  const hair = (g: THREE.BufferGeometry) => parts.push([g, 0.35]), cap = () => hair(ball(0.215, 0, 1.94, -0.035, 1, 1.04, 0.95));
  if (wears === 'hood') parts.push([ball(0.25, 0, 1.93, -0.07, 1, 1.1, 1), 0.6], [new THREE.ConeGeometry(0.13, 0.3, 14).rotateX(-0.9).translate(0, 2.12, -0.24), 0.6]);
  if (wears === 'bun') { cap(); hair(ball(0.11, 0, 2.2, -0.1)); }
  if (wears === 'braids') { cap(); for (const side of [-1, 1]) for (let i = 0; i < 5; i++) hair(ball(0.062 - i * 0.004, side * (0.19 + i * 0.008), 1.82 - i * 0.1, 0.06 + i * 0.02)); }
  if (wears === 'hat') { cap(); parts.push([turned([[0.4, 2.0], [0.42, 2.03], [0.2, 2.07], [0.17, 2.26], [0, 2.3]]), 0.7]); }
  if (wears === 'beard') { hair(ball(0.205, 0, 1.96, -0.05, 1, 1, 0.92)); parts.push([ball(0.14, 0, 1.72, 0.13, 0.95, 1.5, 0.6), 0.85]); }
  const arm = toned([[sleeve(at(0, 0, 0), at(0.16, -0.46, 0.06), 0.09, 0.16), 0.62], [ball(0.065, 0.185, -0.53, 0.07), 0.95]]);
  return { body: toned(parts), arm };
}
