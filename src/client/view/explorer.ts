// The shape of a player: a hooded cloak with bell sleeves that grow out of it, two short scarf ends on the back, and a plain face.
// Everything is in the figure's own units, 42 tall. people.ts joins the parts and moves them, and cloth.ts sways the hood, the skirt and the scarf.
import * as THREE from 'three';
import { onEgg } from './face';
import { hoodShape, type HoodId } from './hoods';
import { COLORS } from './palette';
import { bare, fine, join, part, put } from './shapes';
import { between as smooth } from '../../rules/numbers';

export const PARTS = ['left', 'right', 'body', 'tail', 'armL', 'armR', 'head'] as const;
export type Part = (typeof PARTS)[number];
/** Where each part is joined on, before the figure is shrunk to size. Things turn around this point. */
export const JOINTS: Record<Part, [number, number, number]> = { left: [-3.2, 0, 0], right: [3.2, 0, 0], body: [0, 0, 0], tail: [2.4, 25.5, -4.6], armL: [-7, 21, 1.5], armR: [7, 21, 1.5], head: [0, 34, 0] };
/** The middle of a fist, on an arm that hangs down. The left one has `x` the other way round. */
export const FIST = [0.4, -8.4, 3.4] as const;
/** The two ends of the scarf: where each starts, how long it is and which way it leans. They start inside of the part around the neck, so that they come out from under it. */
export const ENDS = [{ at: [-1.7, 24.1, -4.2], long: 10.9, lean: -1 }, { at: [1.9, 24.1, -4.1], long: 8.9, lean: 1 }] as const;
/** How far apart the two ends lie in their shape until cloth.ts hangs them on the back. */
export const APART = 50;

/** Everything about a player that has a color of its own. `ends`: the two ends of the scarf on the back. */
export interface Paints { cloak: number; rim: number; scarf: number; ends: number; skin: number; eye: number; blush: number; nose: number }
export interface Outfit extends Paints { hood: HoodId }
/** A rim that goes with a cloak: its own color, mixed with gold. */
export const blended = (cloak: number) => mixed(cloak, COLORS.golds[2], 0.42);
/** What someone wears who hasn't chosen anything. */
export function outfitOf(cloak: number): Outfit {
  const { h } = new THREE.Color(cloak).getHSL({ h: 0, s: 0, l: 0 }), cool = h > 0.35 && h < 0.6; // a teal cloak gets a gold scarf
  const [scarf, ends] = cool ? [COLORS.golds[1], COLORS.golds[0]] : [COLORS.teals[2], COLORS.teals[1]];
  return { cloak, rim: blended(cloak), scarf, ends, skin: COLORS.skin, eye: 0x5f3537, blush: 0xd4775c, nose: 0xb06a48, hood: 'pointed' };
}

export type Three = [number, number, number];
export type Outline = readonly (readonly [number, number])[];
export const ball = (r: number, a = 24, b = 18) => new THREE.SphereGeometry(r, a, b);
export const lathe = (points: Outline, round = 56) => new THREE.LatheGeometry(points.map(p => new THREE.Vector2(...p)), round);
export const mixed = (a: number, b: number, share: number) => new THREE.Color(a).lerp(new THREE.Color(b), share).getHex();
/** How far an outline reaches out at a height. */
export function along(points: Outline, y: number): number {
  for (let i = 1; i < points.length; i++) { const b = points[i]!; if (y > b[1]) continue; const a = points[i - 1]!; return b[1] === a[1] ? b[0] : a[0] + (b[0] - a[0]) * Math.max(0, (y - a[1]) / (b[1] - a[1])); } // no lists taken apart: sleeves ask this thousands of times a picture
  return 0;
}
/** The ink line of a player is a little finer than the world's. */
export const lined = (shape: THREE.BufferGeometry) => fine(shape, 0.75);

/** The cloak from its hem to the neck: how far out, and how high. */
const CLOAK: Outline = [[9, 6.6], [8.95, 6.8], [7.5, 13], [6.4, 18], [5.5, 22], [4.4, 25], [3.2, 27], [0, 28]];
function folded(): THREE.BufferGeometry {
  const shape = lathe(CLOAK.flatMap(([r, y], i): Outline => { const next = CLOAK[i + 1]; return next && next[1] - y > 2 ? [0, 1, 2].map(k => [r + (next[0] - r) * k / 3, y + (next[1] - y) * k / 3] as const) : [[r, y]]; })), p = shape.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i)), k = Math.max(0, 1 - (y - 5) / 16);
    p.setXYZ(i, p.getX(i) * (1 + Math.sin(a * 6) * 0.07 * k), y + Math.cos(a * 6) * 0.6 * k, p.getZ(i) * (0.88 + Math.sin(a * 6) * 0.07 * k) - k * 1.2);
  }
  return shape;
}
/** A sleeve through these points, as wide as `radii` there, and closed at its end. */
export function sleeve(points: Three[], radii: number[]): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), rows = 20, round = 24, at: number[] = [], index: number[] = [], n = new THREE.Vector3(), s = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, c = curve.getPoint(t), way = curve.getTangent(t), k = t * (radii.length - 1), j = Math.min(radii.length - 2, Math.floor(k)), r = radii[j]! + (radii[j + 1]! - radii[j]!) * smooth(0, 1, k - j);
    s.set(1, 0, 0).addScaledVector(way, -way.x).normalize(); n.crossVectors(way, s);
    for (let q = 0; q < round; q++) { const a = q / round * Math.PI * 2; v.copy(c).addScaledVector(s, Math.cos(a) * r).addScaledVector(n, Math.sin(a) * r); at.push(v.x, v.y, v.z); }
  }
  for (let i = 0; i < rows; i++) for (let q = 0; q < round; q++) { const a = i * round + q, b = i * round + (q + 1) % round; index.push(a, b, a + round, b, b + round, a + round); }
  const end = curve.getPoint(1), m = at.length / 3;
  at.push(end.x, end.y, end.z);
  for (let q = 0; q < round; q++) index.push(m, rows * round + q, rows * round + (q + 1) % round);
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); shape.setIndex(index);
  return shape;
}
/** Where a sleeve comes out of the cloak it takes on the cloak's own light and has no line, so that the two look like one piece of cloth. `at` is seen from the body, `light` changes, and it gives how much of a line there is. `reach`: how far from the cloak that ends. */
export function melts(at: THREE.Vector3, light: THREE.Vector3, cloak = CLOAK, reach = 3.6): number {
  const { x, y } = at, z = at.z / 0.88, out = Math.sqrt(x * x + z * z), far = out - along(cloak, y), k = 1 - smooth(0.2, reach, far);
  if (k > 0) {
    const up = (along(cloak, y - 1) - along(cloak, y + 1)) / 2, l = 1 / Math.sqrt((out ? 1 : 0) + up * up || 1), flat = out ? l / out : 0;
    light.set(light.x + (x * flat - light.x) * k, light.y + (up * l - light.y) * k, light.z + (z * flat - light.z) * k);
  }
  light.normalize();
  return smooth(0.6, 2.1, far);
}
/** The same for a whole arm that hangs from its shoulder. */
export function melt(shape: THREE.BufferGeometry, side: number, cloak = CLOAK, reach = 3.6): THREE.BufferGeometry {
  const p = shape.getAttribute('position'), n = shape.getAttribute('normal'), out = shape.getAttribute('aOut'), a = new THREE.Vector3(), b = new THREE.Vector3(), [sx, sy, sz] = JOINTS.armR;
  for (let i = 0; i < p.count; i++) {
    const k = melts(b.set(p.getX(i) + side * sx, p.getY(i) + sy, p.getZ(i) + sz), a.fromBufferAttribute(n, i), cloak, reach);
    n.setXYZ(i, a.x, a.y, a.z); out.setXYZ(i, out.getX(i) * k, out.getY(i) * k, out.getZ(i) * k);
  }
  return shape;
}

const FACE: { at: Three; size: Three } = { at: [0, -1, 3.4], size: [6.1, 6.2, 5.4] }, EYE = { x: 2.5, y: 0.5 };
const mark = (shape: THREE.BufferGeometry, color: number, size: Three = [1, 1, 1], turn: Three = [0, 0, 0], at: Three = [0, 0, 0]) => bare(part(put(shape, at, turn, size), color));
/** The face catches the light evenly, whichever way it looks, so that no hard edge of shade runs across it. */
function calm(parts: THREE.BufferGeometry[]): THREE.BufferGeometry[] {
  const v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), { at, size } = FACE;
  for (const shape of parts) {
    const p = shape.getAttribute('position'), n = shape.getAttribute('normal');
    for (let i = 0; i < p.count; i++) { v.set((p.getX(i) - at[0]) / size[0] ** 2, (p.getY(i) - at[1]) / size[1] ** 2, (p.getZ(i) - at[2]) / size[2] ** 2).normalize().lerp(up, 0.78).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  }
  return parts;
}
/** Eyes, cheeks and a little nose, drawn flat on the skin. */
export const face = ({ skin, eye, blush, nose }: Outfit) => calm([
  bare(part(put(ball(1, 32, 24), FACE.at, [0, 0, 0], FACE.size), skin)), ...onEgg(FACE, 0, -0.5, 0, [mark(ball(1), nose, [0.6, 0.42, 0.25])]),
  ...[-1, 1].flatMap(s => [...onEgg(FACE, s * EYE.x, EYE.y, 0, [mark(ball(1), eye, [0.82, 0.95, 0.25])]), ...onEgg(FACE, s * 3.8, -1.1, -0.1, [mark(ball(1), blush, [0.95, 0.6, 0.2])])]),
]);
/** Closed eyes, for over the open ones: skin, and a curved line with round ends. */
export const closedEyes = ({ skin, eye }: Outfit) => join(calm([-1, 1].flatMap(s => {
  const wide = Math.PI * 0.8, r = 0.85, start = -Math.PI / 2 - wide / 2, y = 0.3, z = 0.3;
  return onEgg(FACE, s * EYE.x, EYE.y, 0.06, [mark(ball(1), skin, [1.05, 1.2, 0.3]), mark(new THREE.TorusGeometry(r, 0.18, 8, 20, wide), eye, [1, 1, 1], [0, 0, start], [0, y, z]),
    ...[start, start + wide].map(a => mark(ball(0.18, 10, 8), eye, [1, 1, 1], [0, 0, 0], [Math.cos(a) * r, y + Math.sin(a) * r, z]))]);
})));

/** The ends of the scarf, straight and beside each other. */
const ribbons = (color: number) => join(ENDS.map(({ long }, i) => {
  const shape = new THREE.BoxGeometry(1, long, 0.8, 4, 14, 1).translate(0, -long / 2, 0), p = shape.getAttribute('position');
  for (let k = 0; k < p.count; k++) { const t = -p.getY(k) / long, x = p.getX(k); p.setX(k, x * (2.5 + 1.1 * smooth(0, 1, t))); if (t > 0.99) p.setY(k, p.getY(k) - Math.sqrt(Math.max(0, 0.25 - x * x)) * 1.1); }
  return put(lined(part(shape, color)), [(i ? 1 : -1) * APART, 0, 0]);
}));

/** The hooded explorer in the colors of one person. `armSword` takes the place of `armL` while a sword is drawn. */
export function explorer(outfit: Outfit): Record<Part | 'armSword', THREE.BufferGeometry> {
  const { cloak: red, rim: trim, scarf, ends, skin } = outfit;
  const boot = () => join([part(put(ball(1), [0, 1.9, 1.2], [0, 0, 0], [2.9, 2.5, 4]), COLORS.iron), part(new THREE.CylinderGeometry(2, 2.2, 4, 12), COLORS.iron, 0, 4)].map(lined));
  // `back`: the sleeve has slid up the arm, so that a sword's grip and the hand around it are outside the cuff.
  const arm = (s: number, back = false) => join([
    melt(lined(part(sleeve([[-s * 3.8, 3, -1.4], [-s * 1.4, 0.8, -0.6], ...(back ? [[s * 0.1, -2, 0.3], [s * 0.4, -5, 1.6]] : [[s * 0.2, -3.2, 0.6], [s * 0.7, -8, 2.6]]) as Three[]], [1.9, 2.6, 2.9, back ? 3.2 : 3.5]), red)), s),
    lined(part(put(new THREE.TorusGeometry(back ? 2.9 : 3.2, 0.8, 8, 24), back ? [s * 0.4, -4.8, 1.5] : [s * 0.68, -7.8, 2.5], [Math.PI / 2 - 0.42, 0, s * 0.1]), trim)),
    ...(back ? [lined(part(put(new THREE.CylinderGeometry(1.15, 1.3, 4.4, 12), [s * 0.4, -6.4, 2.4], [-0.42, 0, 0]), skin))] : []),
    lined(part(put(ball(back ? 2 : 1.6), [s * FIST[0], FIST[1], FIST[2]]), skin))]);
  const hem = lathe([[9.5, 5.2], [9.9, 5.4], [9.3, 7.3], [8, 7]]).scale(1.03, 1, 0.92);
  return {
    left: boot(), right: boot(), armL: arm(-1), armSword: arm(-1, true), armR: arm(1), tail: ribbons(ends),
    body: join([part(folded(), red), part(put(hem, [0, -0.2, -1]), trim), part(put(new THREE.TorusGeometry(4.4, 2, 12, 32), [0, 25.4, 0.4], [Math.PI / 2 - 0.12, 0, 0], [1, 1, 0.95]), scarf)].map(lined)),
    head: headIn(outfit),
  };
}
/** Only the head, with its hood and face. */
export const headIn = (outfit: Outfit) => join([...hoodShape(outfit.hood).map(shape => lined(part(shape, outfit.cloak))), lined(part(new THREE.TorusGeometry(6.3, 1.1, 10, 40), outfit.rim, 0, -0.6, 4.6)), ...face(outfit)]);
