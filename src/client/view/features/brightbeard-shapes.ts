// The shapes of Brightbeard, the old man who is half spirit: his head, his hair and beard for each stage, his body as a man and as light, and his five weapons of light.
// In tiles, each around the joint that it hangs on in knightshift-figure.ts, looking along +z.
import * as THREE from 'three';
import { even, eye, onEgg, type Egg } from '../face';
import { hairOf, strandOf } from '../flowing';
import { bare, fine, join, part, put } from '../shapes';
import { bar, blob, lerp as mix, tube as bent, type P } from './boss-figure';

type Shape = THREE.BufferGeometry;
type Points = readonly (readonly number[])[];
const TAU = Math.PI * 2, soft = (s: Shape) => fine(s, 0.8), flat = (p: readonly number[]) => new THREE.Vector2(p[0], p[1]);
const smooth = (a: number, b: number, at: number) => { const t = Math.min(1, Math.max(0, (at - a) / (b - a))); return t * t * (3 - 2 * t); };
const tube = (points: Points, thick: (t: number) => number, color: number, rows = 24, sides = 10) => bent(points as readonly P[], thick, color, rows, sides);
const RAY = 0xffc83d, RAY2 = 0xfff0a6, RAY3 = 0xf29a24, DEEP = 0xd9811c, IVORY = 0xfff7d6, EDGE = 0xd68a1e, LEATHER = 0x7a4f3a, STEEL = 0xb9bfcc, STEEL2 = 0x8b92a6, BLUE = 0x4666ad, BLUE2 = 0x33498a, TAN = 0xd19068, TAN2 = 0xb4704f, FOLD = 0xa2613f, SCAR = 0xf0b795, SNOW = 0xf7f3e8;
const lathe = (points: Points, color: number, at: P = [0, 0, 0]) => soft(part(put(new THREE.LatheGeometry(points.map(flat), 40), at), color));
const solid = (shape: Shape, color: number, at: P, turn: P = [0, 0, 0], size: P | number = 1) => soft(part(put(shape, at, turn, size), color));

// ---- His head ----
let strands = 0;
/** A lock of his beard or hair, with a thin one that lies on it. lit: how much of it is light. trail: how far it goes on past its last point. */
function strand(points: Points, thick: number, lit: number, { shade = 0, trail = 0.45, sway = 0.07, root = 0.55 } = {}): Shape[] {
  const a = points[points.length - 2]!, b = points[points.length - 1]!, d = [0, 1, 2].map(i => b[i]! - a[i]!), q = trail / Math.hypot(...d), all = [...points, [b[0]! + d[0]! * q, b[1]! + d[1]! * q + trail * 0.1, b[2]! + d[2]! * q]], how = { light: 1 - lit, fades: Math.max(0.26, 0.78 - lit * 0.5), sway, root };
  const beside = all.map(([x = 0, y = 0, z = 0], i): P => { const u = i / (all.length - 1); return [x + thick * (0.35 + u * 1.1), y + thick * 0.35 * u, z + thick * (0.55 - u * 0.2)]; });
  return [strandOf({ ...how, points: all as unknown as P[], thick, shade, sheds: strands++ % 5 < 2 }), strandOf({ ...how, points: beside, thick: thick * 0.42, shade: shade * 0.5 + 0.2 })];
}
const crease = (points: Points, r = 0.0075) => bare(tube(points, t => r * Math.sin(Math.PI * (0.12 + t * 0.76)), FOLD, 14, 6));
/** His face, and the hair and beard that he has in stage `s`. The middle of his head is at 0. */
function head(s: number): { skin: Shape; hair: Shape[] } {
  const S: Shape[] = [], hair: Shape[] = [], egg: Egg = { at: [0, 0, 0], size: [0.225, 0.26, 0.215] }, front = (x: number, y: number, out = 0.004): P => [x, y, 0.215 * Math.sqrt(Math.max(0.02, 1 - (x / 0.225) ** 2 - (y / 0.26) ** 2)) + out], lit = [0.5, 0.64, 0.84][s - 1]!;
  S.push(even(blob([0, 0, 0], egg.size, TAN), 0.5), even(blob([0, -0.13, 0.04], [0.2, 0.13, 0.17], TAN), 0.5));
  // A broad nose that was broken once.
  S.push(even(soft(tube([[0.004, 0.075, 0.205], [0.014, 0.02, 0.24], [0, -0.045, 0.262]], t => mix(0.028, 0.045, t), TAN, 12, 10)), 0.4), even(blob([0, -0.055, 0.25], [0.056, 0.04, 0.045], TAN2), 0.35));
  for (const q of [-1, 1]) {
    // Bright, amused eyes, one a little more open than the other. The cheeks push up under them.
    S.push(...onEgg(egg, q * 0.095, 0.03, 0, eye(q > 0 ? 0.08 : 0.08, q > 0 ? 0.074 : 0.056)), even(blob(front(q * 0.112, -0.05, -0.006), [0.066, 0.036, 0.034], 0xdc9a70, [0, 0, q * 0.12]), 0.4));
    // Brows high up and arched.
    const lift = q > 0 ? 0.036 : -0.016; hair.push(strandOf({ points: [[q * 0.034, 0.112 + lift, 0.224], [q * 0.085, 0.15 + lift, 0.21], [q * 0.15, 0.148 + lift, 0.178], [q * 0.215, 0.112 + lift, 0.15], [q * 0.275, 0.14 + lift, 0.125]], thick: 0.034, light: 1.05 - s * 0.12, fades: 0.9 - s * 0.06, sway: 0.012, root: 0.6 }));
    // His wrinkles: laughter around the eyes, cheeks and forehead.
    for (const [y, dy] of [[0.052, 0.03], [0.026, 0.0], [0.002, -0.028]] as const) S.push(crease([front(q * 0.162, y), front(q * 0.186, y + dy * 0.6), front(q * 0.206, y + dy)], 0.007));
    S.push(crease([front(q * 0.055, -0.022), front(q * 0.095, -0.034), front(q * 0.14, -0.016)]), crease([front(q * 0.064, -0.034), front(q * 0.118, -0.082), front(q * 0.158, -0.118)], 0.009));
    S.push(even(blob([q * 0.226, 0.0, -0.01], [0.036, 0.062, 0.045], TAN2), 0.4));
    // The moustache turns up at its ends.
    for (const [dx, up, y, r] of [[0.15, 0.1, -0.088, 0.044], [0.19, 0.02, -0.1, 0.036]] as const) hair.push(...strand([[q * 0.004, y + 0.01, 0.272], [q * dx * 0.5, y + 0.006, 0.276], [q * (dx + 0.02), y + 0.012 + up * 0.15, 0.24], [q * (dx + 0.12), y + up, 0.2]], r, 0.25 + s * 0.12, { trail: 0.13, sway: 0.03, root: 0.8 }));
    // Hair, combed back like a mane, in three rows.
    for (const [x, y, l, r, dy, sh] of [[0.13, 0.2, 0.5, 0.062, 0.06, 0], [0.175, 0.15, 0.56, 0.068, -0.06, 1], [0.2, 0.09, 0.6, 0.07, -0.2, 0], [0.2, 0.02, 0.6, 0.068, -0.34, 1], [0.185, -0.06, 0.58, 0.064, -0.5, 0]] as const) hair.push(...strand([[q * x, y - 0.008, 0.1 - (0.2 - y) * 0.35], [q * (x + 0.085), y + 0.05, -0.06], [q * (x + 0.12), y + dy * 0.45, -0.3], [q * (x + 0.13) + 0.08, y + dy, -0.28 - l]], r * 1.18, lit, { shade: sh, trail: 0.36 + s * 0.14, sway: 0.09, root: 0.3 }));
  }
  hair.push(hairOf(blob([0, 0.06, -0.075], [0.245, 0.25, 0.225], SNOW), 0.4));
  for (const y of [0.158, 0.192]) S.push(crease([front(-0.09, y - 0.004), front(-0.035, y + 0.006), front(0.035, y + 0.004), front(0.1, y - 0.002)], 0.007));
  // A scar through one brow and down the cheek.
  S.push(bare(tube([front(0.1, -0.024), front(0.12, -0.08)], () => 0.01, 0xf0b795, 8, 6)));
  for (const [x, l, r, h, sh] of [[-0.09, 0.62, 0.075, 0.07, 0], [-0.045, 0.7, 0.075, 0.09, 1], [0.0, 0.74, 0.08, 0.11, 0], [0.045, 0.7, 0.075, 0.08, 1], [0.09, 0.62, 0.075, 0.06, 0]] as const) hair.push(...strand([[x, 0.2, 0.112], [x * 1.3, 0.215 + h, 0.02], [x * 2.1, 0.17 + h * 0.8, -0.28], [x * 3 + 0.08, 0.04 + h, -0.22 - l]], r * 1.15, lit, { shade: sh, trail: 0.38 + s * 0.14, sway: 0.09, root: 0.32 }));
  // A smirk: small, higher at one end, where his teeth show, with a crease where the cheek pushes up.
  const smirk = (up: number, down: number, out: number, color: number, from = -1, to = 1) => { const at: number[] = [], idx: number[] = [], n = 22, m = 5; for (let i = 0; i <= n; i++) for (let k = 0; k <= m; k++) { const u = mix(from, to, i / n), v = k / m, x = u * 0.092 + 0.012, rise = -0.146 + 0.02 * u + 0.026 * smooth(0, 1, u) + 0.008 * u * u, deep = 0.012 + 0.05 * Math.max(0, 1 - ((u - 0.3) / (u > 0.3 ? 0.7 : 1.3)) ** 2) ** 0.7, y = rise - deep * mix(up, down, v); at.push(x, y, 0.312 - 1.9 * x * x + out); } for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = i * (m + 1) + k; idx.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(idx); g.computeVertexNormals(); return bare(even(part(g, color), 1)); };
  S.push(smirk(0, 1, 0, 0x5e2a33), smirk(0.1, 0.68, 0.006, 0xfffaf0, -0.62, 0.86), crease([[0.112, -0.078, 0.292], [0.13, -0.1, 0.284], [0.122, -0.126, 0.286]], 0.009));
  // The beard: as broad as his chest, down to his belt and past it, and it never stops flowing.
  const far = [1.0, 1.12, 1.25][s - 1]!, drift = [0.06, 0.14, 0.22][s - 1]!;
  hair.push(hairOf(blob([0, -0.34, 0.09], [0.235, 0.1, 0.165], SNOW)));
  for (const [x, z, l, r, spread, sh] of [[-0.215, 0.03, 0.6, 0.085, -0.3, 1], [0.215, 0.03, 0.6, 0.085, 0.3, 1], [-0.2, 0.09, 0.72, 0.09, -0.24, 0], [0.2, 0.09, 0.7, 0.09, 0.25, 0], [-0.06, 0.06, 0.98, 0.115, -0.08, 1], [0.08, 0.06, 0.95, 0.115, 0.1, 1], [-0.155, 0.15, 0.84, 0.09, -0.17, 1], [0.155, 0.15, 0.86, 0.09, 0.18, 1], [-0.1, 0.195, 0.95, 0.092, -0.11, 0], [0.105, 0.195, 0.92, 0.092, 0.12, 0], [-0.04, 0.215, 1.04, 0.088, -0.03, 1], [0.045, 0.215, 1.08, 0.09, 0.05, 0]] as const) { const len = l * far, w = Math.sin(x * 23 + z * 17) * drift;
    hair.push(...strand([[x * 0.92, -0.275 + Math.abs(x) * 0.62, z + 0.03], [x + spread * 0.3, -0.26 - len * 0.33, z + 0.12], [x + spread * 0.75 + w, -0.24 - len * 0.68, z + 0.13], [x + spread + w * 0.4 + drift * 0.8, -0.24 - len, z + 0.1 + drift * 0.6]], r * 1.12, [0.46, 0.6, 0.82][s - 1]!, { shade: sh * 0.8, trail: 0.36 + s * 0.12, sway: 0.075 + s * 0.02, root: 0.75 })); }
  return { skin: join(S), hair };
}

/** His head in each stage, made once. One takes as long as several pictures, so they can also be made one at a time. */
const STAGES = [1, 2, 3], headsMade = new Map<number, ReturnType<typeof head>>();
const headOf = (s: number) => { const h = headsMade.get(s) ?? head(s); headsMade.set(s, h); return h; };

// ---- His body ----
/** The finger that he points with, straight out of his right fist along +z. */
const finger = (light: boolean): Shape => { const skin = light ? 0xffdf7e : TAN, all = tube([[-0.07, 0.118, 0.03], [-0.062, 0.122, 0.19], [-0.05, 0.124, 0.36]], t => 0.056 - 0.012 * t, skin, 14, 14); return light ? all : even(all, 0.3); };
/** A closed fist around something along +y, with his arm behind it, toward -z. q: 1 for his left hand, -1 for his right one. */
function fist(q: number, light: boolean): Shape {
  const skin = light ? 0xffdf7e : TAN, f = (s: Shape) => (light ? s : even(s, 0.3)), out: Shape[] = [];
  // Four thick fingers close around what he holds, the knuckles stand out, and the thumb lies across them.
  for (let i = 0; i < 4; i++) {
    const h = (1.5 - i) * 0.078, r = [0.047, 0.05, 0.049, 0.043][i]!;
    out.push(f(tube([[q * 0.088, h, -0.03], [q * 0.108, h, 0.062], [q * 0.03, h, 0.122], [-q * 0.062, h, 0.1], [-q * 0.082, h, 0.022]], t => r * (1 - 0.12 * t), skin, 18, 12)), f(blob([q * 0.112, h, 0.066], [0.05, r * 1.02, 0.052], skin)));
    if (i < 3) out.push(bare(tube([[q * 0.155, h - 0.039, 0.05], [q * 0.105, h - 0.039, 0.118], [q * 0.02, h - 0.039, 0.158], [-q * 0.07, h - 0.039, 0.132]], () => (light ? 0.009 : 0.0065), light ? EDGE : FOLD, 14, 6)));
  }
  out.push(f(blob([q * 0.07, 0, -0.05], [0.082, 0.155, 0.1], skin)), f(blob([-q * 0.035, 0.05, -0.055], [0.085, 0.1, 0.085], skin)), f(tube([[-q * 0.05, 0.075, -0.06], [-q * 0.125, 0.105, 0], [-q * 0.128, 0.075, 0.09], [-q * 0.06, 0.05, 0.155]], t => 0.055 - 0.01 * t, skin, 16, 12)));
  return join(out);
}
/** Limbs go up from 0 and are one long in the end, because they get stretched between two points. `long` is how long they are then. */
const unit = (shapes: Shape[], long: number) => join(shapes.map(s => put(s, [0, 0, 0], [0, 0, 0], [1, 1 / long, 1])));
export const ARM = [0.46, 0.44] as const, LEG = [0.57, 0.57] as const;
const up = (long: number) => [[0, 0, 0], [0, long / 2, 0], [0, long, 0]];
const upperThick = (t: number) => 0.125 + 0.045 * Math.sin(Math.PI * Math.min(1, t * 1.15)) - 0.03 * t, foreThick = (t: number) => 0.105 + 0.034 * Math.sin(Math.PI * t * 0.8) - 0.022 * t;
const upper = (light: boolean) => unit(light ? [tube(up(ARM[0]), upperThick, RAY, 20, 16), blob([0, 0, 0], [0.19, 0.175, 0.19], RAY), blob([0, ARM[0], 0], [0.1, 0.1, 0.1], RAY)]
  : [soft(tube(up(ARM[0]), upperThick, TAN, 20, 16)), soft(blob([0, 0, 0], [0.19, 0.18, 0.19], TAN)), soft(blob([0, ARM[0], 0], [0.1, 0.1, 0.1], TAN)), bare(tube([[0.02, 0.16, 0.166], [-0.02, 0.3, 0.15]], () => 0.011, SCAR, 8, 6))], ARM[0]);
const fore = (light: boolean) => unit(light ? [tube(up(ARM[1]), foreThick, RAY, 18, 14)] : [soft(tube(up(ARM[1]), foreThick, TAN, 18, 14)), lathe([[0.145, 0.1], [0.156, 0.12], [0.158, 0.2], [0.15, 0.3], [0.132, 0.34]], LEATHER)], ARM[1]);
const thigh = (light: boolean) => unit(light ? [tube(up(LEG[0]), t => 0.165 - 0.04 * t, RAY, 18, 14), blob([0, LEG[0], 0], [0.125, 0.125, 0.125], RAY)] : [soft(tube(up(LEG[0]), t => 0.15 - 0.03 * t, BLUE2, 18, 14)), soft(blob([0, LEG[0], 0], [0.138, 0.13, 0.138], STEEL))], LEG[0]);
const shin = (light: boolean) => unit(light ? [tube(up(LEG[1]), t => 0.125 - 0.06 * t, RAY, 18, 14)] : [soft(tube(up(LEG[1]), () => 0.1, BLUE2, 10, 14)), lathe([[0.1, 0.1], [0.135, 0.1], [0.145, 0.16], [0.112, 0.42], [0.105, 0.57]], STEEL2)], LEG[1]);
const foot = (light: boolean) => (light ? blob([0, 0.075, 0.07], [0.09, 0.07, 0.17], RAY) : join([soft(blob([0, 0.075, 0.09], [0.115, 0.08, 0.2], STEEL2)), lathe([[0.1, 0.05], [0.112, 0.12], [0.105, 0.2]], STEEL2)]));
/** His chest from his belt up. */
const chest = (light: boolean) => {
  const f = light ? (s: Shape) => s : soft, color = light ? RAY : TAN, R = [0.235, 0.255, 0.315, 0.32, 0.2];
  return [f(tube([[0, -0.05, 0], [0, 0.16, 0.01], [0, 0.36, 0.02], [0, 0.52, 0], [0, 0.62, -0.01]], t => { const i = Math.min(3, Math.floor(t * 4)); return mix(R[i]!, R[i + 1]!, t * 4 - i); }, color, 4, 24)), f(blob([0, 0.36, 0], [0.4, 0.25, 0.235], color)), f(blob([0, 0.12, 0.01], [0.27, 0.24, 0.2], color)),
    ...[-1, 1].flatMap(q => [f(blob([q * 0.155, 0.385, 0.15], [0.17, 0.115, 0.1], color, [0, q * 0.25, 0])), f(blob([q * 0.2, 0.56, -0.04], [0.17, 0.1, 0.13], color, [0, 0, -q * 0.45]))])];
};
const strap = () => soft(tube([[-0.36, 0.52, 0.06], [-0.18, 0.42, 0.25], [0.06, 0.2, 0.245], [0.24, 0, 0.16]], () => 0.036, LEATHER, 20, 8));
const girdle = () => join([solid(new THREE.TorusGeometry(0.262, 0.055, 10, 40), LEATHER, [0, 0, 0], [Math.PI / 2, 0, 0], [1.08, 0.9, 1.25]), solid(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 24), RAY3, [0, 0, 0.255], [Math.PI / 2, 0, 0])]);
/** One big shoulder plate, with its joint at the shoulder. */
const plate = (q: number) => join([0, 1, 2].map(i => solid(new THREE.SphereGeometry(1, 28, 12, 0, TAU, 0, Math.PI * 0.5), i % 2 ? STEEL2 : STEEL, [q * (-0.01 + i * 0.065), 0.07 - i * 0.075, 0], [0, 0, -q * (0.42 + i * 0.3)], [0.25 - i * 0.02, 0.17, 0.25 - i * 0.02])));
/** What is light already in his second stage: one side of his chest, and cracks that run on from there. */
const cracks = () => join([blob([0.27, 0.42, 0.1], [0.16, 0.2, 0.18], RAY), ...[[[0.14, 0.5, 0.26], [0.02, 0.42, 0.275], [-0.1, 0.47, 0.265]], [[0.16, 0.33, 0.26], [0.04, 0.24, 0.25], [-0.02, 0.1, 0.22]], [[-0.24, 0.4, 0.26], [-0.3, 0.28, 0.22]]].map(p => bare(tube(p, t => 0.024 * (1 - t * 0.6), RAY, 14, 6)))]);
/** How far down from his belt his tail of light reaches. */
export const TAIL = 1.32;
const tail = () => join([tube([[0, 0, 0], [0.02, -0.38, 0], [0.1, -0.78, -0.1], [0.04, -1.08, -0.24], [0.26, -TAIL, -0.44]], t => 0.27 * (1 - t) ** 0.65 + 0.01, RAY, 34, 18), bare(tube([[0, -0.05, 0.13], [0.02, -0.4, 0.12], [0.09, -0.72, 0.02], [0.04, -0.98, -0.12]], t => 0.17 * (1 - t) ** 0.7 + 0.008, RAY2, 28, 16))]);
/** The cloth below his belt, torn at its hem. */
function kilt() {
  const rows = 14, cols = 90, spots: THREE.Vector3[] = [], at: number[] = [], index: number[] = [], row = cols + 1, all = (rows + 1) * row, thick = 0.03;
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const a = j / cols * TAU, y = i / rows * (0.82 + 0.18 * Math.abs(((j / cols * 9) % 1) * 2 - 1)), r = 0.21 + 0.26 * y; spots.push(new THREE.Vector3(Math.sin(a) * r, 0.1 - 0.62 * y, Math.cos(a) * r * 0.88 + Math.sin(a * 6) * 0.02 * y)); }
  const near = (i: number, j: number) => spots[Math.max(0, Math.min(rows, i)) * row + (j + cols) % cols]!, out = spots.map((_, k) => { const i = Math.floor(k / row), j = k % row; return near(i, j + 1).clone().sub(near(i, j - 1)).cross(near(i + 1, j).clone().sub(near(i - 1, j))).normalize(); });
  for (const s of [1, -1]) spots.forEach((p, k) => at.push(p.x - out[k]!.x * thick * s / 2, p.y - out[k]!.y * thick * s / 2, p.z - out[k]!.z * thick * s / 2));
  const id = (i: number, j: number) => i * row + j, quad = (a: number, b: number, c: number, d: number) => index.push(a, b, c, b, d, c);
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { quad(id(i, j + 1), id(i, j), id(i + 1, j + 1), id(i + 1, j)); quad(all + id(i, j), all + id(i, j + 1), all + id(i + 1, j), all + id(i + 1, j + 1)); }
  for (let j = 0; j < cols; j++) { quad(id(rows, j), all + id(rows, j), id(rows, j + 1), all + id(rows, j + 1)); quad(all + id(0, j), id(0, j), all + id(0, j + 1), id(0, j + 1)); }
  return soft(part(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setIndex(index), BLUE));
}

// ---- His weapons, all of light. They share the sun, the scrolls and the crown of rays ----
/** How far the head of the hammer is from his hand, and how high its middle is when it lies on the ground. */
export const HAMMER = 1.95, LIES = 0.68;
/** How much larger the bow is than its shape, and where its ends are, from his hand: up and down, and toward him. */
export const HUGE = 1.18, BOW = 1.42, BENT = 0.24;
/** A blade that stands on 0, along +y, with its flat sides to the front and the back. */
function blade(long: number, wide: number, bend: number, color: number, thick = 0.035, tip = 0.86) {
  const at: number[] = [], index: number[] = [], rows = 26;
  for (let i = 0; i <= rows; i++) { const t = i / rows, w = wide / 2 * (t < tip ? 1 : Math.max(0.02, 1 - (t - tip) / (1 - tip))), x = bend * t * t; at.push(x - w, t * long, 0, x, t * long, thick, x + w, t * long, 0, x, t * long, -thick); }
  for (let i = 0; i < rows; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4); index.push(a, b, a + 4, b, b + 4, a + 4); }
  index.push(0, 2, 1, 0, 3, 2);
  return part(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setIndex(index), color);
}
const turned = (pts: Points, color: number, n = 44) => { const g = new THREE.LatheGeometry(pts.map(([x = 0, r = 0]) => new THREE.Vector2(r, x)), n); return part(put(g, [0, 0, 0], [0, 0, -Math.PI / 2]), color); };
const wideAt = (pts: Points, x: number): number => { for (let i = 1; i < pts.length; i++) if (x <= pts[i]![0]!) { const [a = 0, ra = 0] = pts[i - 1]!, [b = 0, rb = 0] = pts[i]!; return mix(ra, rb, (x - a) / Math.max(1e-6, b - a)); } return pts[pts.length - 1]![1]!; };
const relief = (R: number, n = 12, deep = 0.03) => [part(put(new THREE.CylinderGeometry(R * 0.56, R * 0.62, deep * 1.6, 30), [0, 0, deep * 0.6], [Math.PI / 2, 0, 0]), DEEP), part(put(new THREE.CylinderGeometry(R * 0.4, R * 0.44, deep * 0.8, 30), [0, 0, deep * 1.6], [Math.PI / 2, 0, 0]), RAY2), ...Array.from({ length: n }, (_, i) => { const g = i / n * TAU, l = R * (i % 2 ? 0.36 : 0.56), w = R * (i % 2 ? 0.1 : 0.14), c = new THREE.ConeGeometry(w, l, 4); return part(put(put(c, [0, R * 0.66 + l / 2, 0], [0, 0, 0], [1, 1, deep / w]), [0, 0, deep * 0.3], [0, 0, -g]), i % 2 ? RAY3 : DEEP); })];
const crown = (from: number, to: number, n: number, tall: number, y: (x: number) => number, color = RAY3) => Array.from({ length: n }, (_, i) => { const u = n === 1 ? 0 : i / (n - 1) * 2 - 1, x = mix(from, to, (u + 1) / 2), l = tall * (1 - 0.55 * Math.abs(u)); return tube([[x, y(x) - 0.03, 0], [x + u * l * 0.12, y(x) + l * 0.45, 0], [x + u * l * 0.42, y(x) + l, 0]], t => 0.075 * (1 - t) ** 0.75 * (0.7 + tall) + 0.004, color, 12, 10); });
const twice = (shapes: () => Shape[]) => [0, Math.PI].flatMap(f => shapes().map(o => put(o, [0, 0, 0], [0, f, 0])));
const knot = (y: number, k = 1, color = RAY3) => part(put(new THREE.LatheGeometry([[0.05, -0.07], [0.09, -0.05], [0.115, 0], [0.09, 0.05], [0.05, 0.07]].map(p => flat([p[0]! * k, p[1]! * k])), 22), [0, y, 0]), color);
const wound = (from: number, to: number, r: number, turns: number) => bare(tube(Array.from({ length: 50 }, (_, i) => { const t = i / 49, g = t * TAU * turns; return [Math.cos(g) * r, mix(from, to, t), Math.sin(g) * r]; }), () => 0.018, RAY2, 130, 6));
const volute = (q: number, y: number, k = 1, w = 0.055) => tube([[0.02, 0], [0.2, -0.03], [0.42, 0.03], [0.56, 0.18], [0.5, 0.32], [0.37, 0.31], [0.35, 0.2], [0.43, 0.16]].map(([x = 0, h = 0]) => [q * x * k, y + h * k, 0]), t => (w - w * 0.45 * t) * k, RAY3, 44, 12);
const greatHammer = (long: number) => { const B: Points = [[-1.02, 0], [-1.02, 0.34], [-0.97, 0.5], [-0.86, 0.58], [-0.7, 0.58], [-0.66, 0.5], [-0.46, 0.4], [-0.27, 0.37], [0, 0.4], [0.27, 0.37], [0.46, 0.4], [0.66, 0.5], [0.7, 0.58], [0.86, 0.58], [0.97, 0.5], [1.02, 0.34], [1.02, 0]], G: Shape[] = [];
  // The barrel of light, its two heavy ends in gold, and rings around it.
  G.push(turned(B.map(([x = 0, q = 0]) => [x * 0.985, q * 0.985]), RAY), ...[-1, 1].flatMap(q => [turned((q > 0 ? [[0.69, 0.49], [0.7, 0.6], [0.735, 0.635], [0.78, 0.6], [0.84, 0.6], [0.875, 0.635], [0.91, 0.59], [0.93, 0.5]] : [[-0.93, 0.5], [-0.91, 0.59], [-0.875, 0.635], [-0.84, 0.6], [-0.78, 0.6], [-0.735, 0.635], [-0.7, 0.6], [-0.69, 0.49]]), RAY3), turned([[q * 0.29 - 0.045, 0.36], [q * 0.29 - 0.04, 0.42], [q * 0.29, 0.44], [q * 0.29 + 0.04, 0.42], [q * 0.29 + 0.045, 0.36]], DEEP)]));
  // Suns on the front and the back, held by scrolls, and one on each striking face.
  for (const f of [0, Math.PI]) { G.push(...relief(0.27, 16, 0.05).map(o => put(put(o, [0, 0, 0.37]), [0, 0, 0], [0, f, 0]))); }
  for (const q of [-1, 1]) G.push(...relief(0.33, 16, 0.045).map(o => put(put(o, [0, 0, 1.005]), [0, 0, 0], [0, q * Math.PI / 2, 0])));
  // The crown on top, and scrolls that hold the head below, where the shaft comes in.
  const top = (x: number) => wideAt(B, x) - 0.02; G.push(...crown(-0.44, 0.44, 7, 0.46, x => top(x)));
  for (const q of [-1, 1]) G.push(tube([[0.03, -0.74], [0.16, -0.74], [0.34, -0.68], [0.45, -0.55], [0.42, -0.43], [0.31, -0.42], [0.27, -0.51], [0.34, -0.56]].map(([x = 0, y = 0]) => [q * x, y, 0]), t => 0.066 - 0.028 * t, RAY3, 44, 12), blob([q * 0.345, -0.5, 0], [0.05, 0.05, 0.06], RAY));
  const head = G.map(o => put(o, [0, long, 0], [0, 0, 0], 1.18));
  // The shaft: wound with a band of light, with three knots and a small sun as its end.
  const low = -0.5, wind = Array.from({ length: 60 }, (_, i) => { const t = i / 59, g = t * TAU * 6; return [Math.cos(g) * 0.056, mix(0.24, long - 0.5, t), Math.sin(g) * 0.056]; });
  const shaft = [bar([0, low, 0], [0, long - 0.3, 0], 0.055, 0.06, DEEP, 14), bare(tube(wind, () => 0.02, RAY2, 160, 6)), ...[0.24, long - 0.62, low + 0.06].map(y => part(put(new THREE.LatheGeometry([[0.05, -0.07], [0.09, -0.05], [0.115, 0], [0.09, 0.05], [0.05, 0.07]].map(flat), 22), [0, y, 0]), RAY3)), blob([0, low - 0.09, 0], [0.12, 0.12, 0.12], RAY), ...Array.from({ length: 8 }, (_, i) => { const g = i / 8 * TAU; return part(put(put(new THREE.ConeGeometry(0.035, 0.12, 6), [0, 0.155, 0]), [0, low - 0.09, 0], [0, 0, g]), RAY3); })];
  return join([...head, ...shaft]); };
/** His sword, longer than he is tall: a straight blade out of a sun, with a guard that curls up. */
const raySword = (long: number) => { const G = [bar([0, -0.7, 0], [0, 0.24, 0], 0.05, 0.05, DEEP, 12), wound(-0.66, 0.2, 0.05, 7), knot(-0.72), ...twice(() => relief(0.15, 10, 0.035)).map(o => put(o, [0, -0.86, 0])), blob([0, -0.86, 0], [0.09, 0.09, 0.05], DEEP),
    put(blade(long, 0.4, 0, RAY, 0.055), [0, 0.34, 0]), put(bare(blade(long * 0.86, 0.13, 0, IVORY, 0.066)), [0, 0.46, 0]), volute(1, 0.24, 1.05), volute(-1, 0.24, 1.05), blob([0, 0.28, 0], [0.17, 0.15, 0.075], RAY3), ...twice(() => relief(0.2, 14, 0.04).map(o => put(o, [0, 0.29, 0.06]))),
    ...[-1, 1].flatMap(q => [0, 1].map(i => tube([[q * (0.07 + i * 0.07), 0.36, 0], [q * (0.12 + i * 0.09), 0.62 - i * 0.1, 0], [q * (0.09 + i * 0.13), 0.92 - i * 0.24, 0]], t => 0.052 * (1 - t) ** 0.7 + 0.004, i ? DEEP : RAY3, 14, 10)))];
  return join(G); };
/** His spear: a leaf of light in a sun, with two horns beside it. */
const raySpear = () => { const h = 1.35, G = [bar([0, -1.35, 0], [0, h, 0], 0.045, 0.05, DEEP, 12), wound(0.3, h - 0.2, 0.05, 6), knot(0.26), knot(-0.28), knot(h - 0.14, 1.15), knot(-1.2), put(blade(0.34, 0.12, 0, RAY, 0.05), [0, -1.3, 0], [0, 0, Math.PI]),
    part(put(new THREE.LatheGeometry([[0.001, 0], [0.1, 0.04], [0.21, 0.2], [0.29, 0.42], [0.28, 0.6], [0.2, 0.9], [0.1, 1.2], [0.001, 1.5]].map(flat), 4).toNonIndexed(), [0, h + 0.1, 0], [0, 0, 0], [1.05, 1, 0.24]), RAY), part(put(new THREE.LatheGeometry([[0.001, 0], [0.07, 0.3], [0.05, 0.8], [0.001, 1.15]].map(flat), 4).toNonIndexed(), [0, h + 0.15, 0], [0, 0, 0], [1, 1, 1.15]), IVORY), volute(1, h, 0.95), volute(-1, h, 0.95), blob([0, h + 0.05, 0], [0.13, 0.13, 0.075], RAY3), ...twice(() => relief(0.17, 12, 0.04).map(o => put(o, [0, h + 0.06, 0.05])))];
  return join(G); };
/** His bow, taller than he is, whose arms are wings. Its string lies toward -x. */
const rayBow = () => { const G: Shape[] = [knot(0.24), knot(-0.24), bar([0, -0.22, 0], [0, 0.22, 0], 0.05, 0.05, DEEP, 12), wound(-0.2, 0.2, 0.05, 4)], tip = [-BENT, BOW] as const;
  for (const q of [-1, 1]) { const arm = [[0, 0.2], [0.1, 0.45], [0.1, 0.78], [-0.02, 1.12], [-0.17, 1.3], tip, [-0.17, 1.56], [-0.06, 1.53]].map(([x = 0, y = 0]) => [x, q * y, 0]); G.push(tube(arm, t => 0.095 * (1 - t) ** 0.5 + 0.026, RAY, 44, 14), bare(tube(arm.slice(0, 5).map(([x = 0, y = 0]) => [x, y, 0.05]), t => 0.045 * (1 - t) + 0.01, RAY2, 30, 8)));
    for (let i = 0; i < 6; i++) { const k = i / 5, y = 0.36 + k * 0.72, x = 0.1 - 0.12 * k * k, l = 0.72 - 0.26 * k, a = 0.25 + k * 0.85, c = Math.cos(a), n = Math.sin(a), z = (i % 2 ? -1 : 1) * 0.012;
      G.push(tube([[x - 0.02, q * y, z], [x + c * l * 0.45, q * (y + n * l * 0.4), z], [x + c * l * 0.85, q * (y + n * l * 0.95), z], [x + c * l, q * (y + n * l * 1.3), z]], t => 0.085 * Math.sin(Math.PI * Math.min(1, 0.3 + t * 0.7)) ** 0.8 + 0.004, i % 2 ? RAY3 : RAY, 22, 12)); } }
  G.push(...twice(() => relief(0.16, 12, 0.035).map(o => put(o, [0.09, 0, 0.05]))));
  return join(G); };
/** His shield, looking along +z: a sun as wide as he is. */
const rayShield = () => { const R = 0.8, D = (pts: Points, color: number) => part(put(new THREE.LatheGeometry(pts.map(flat), 56), [0, 0, 0], [Math.PI / 2, 0, 0]), color), G: Shape[] = [D([[0, 0.12], [0.3, 0.11], [0.55, 0.075], [R - 0.05, 0.0], [R - 0.05, -0.05], [0.4, 0.0], [0, 0.03]], RAY), D([[R - 0.1, -0.05], [R - 0.11, 0.03], [R - 0.05, 0.075], [R + 0.02, 0.05], [R + 0.04, -0.01], [R, -0.06]], RAY3), D([[0.4, 0.07], [0.41, 0.125], [0.445, 0.135], [0.48, 0.115], [0.49, 0.06]], DEEP), ...relief(0.36, 16, 0.06).map(o => put(o, [0, 0, 0.1]))];
  for (let i = 0; i < 16; i++) { const g = i / 16 * TAU, l = i % 2 ? 0.2 : 0.36, p = (d: number, w = 0) => [Math.sin(g + w) * d, Math.cos(g + w) * d, 0]; G.push(tube([p(R - 0.02), p(R + l * 0.5, 0.03), p(R + l, i % 2 ? 0 : 0.1)], t => 0.085 * (1 - t) ** 0.8 + 0.004, i % 2 ? RAY3 : RAY, 12, 10)); }
  for (let i = 0; i < 8; i++) { const g = (i + 0.5) / 8 * TAU, c = Math.cos(g), n = Math.sin(g), at = (x: number, y: number) => [n * y + c * x, c * y - n * x, 0.11 - 0.14 * Math.max(0, y - 0.45)]; G.push(bare(tube([at(-0.02, 0.5), at(-0.07, 0.6), at(-0.01, 0.68), at(0.07, 0.65), at(0.07, 0.58), at(0.03, 0.57)], t => 0.022 - 0.01 * t, DEEP, 24, 8))); }
  return join(G.map(p => put(p, [0, 0, 0.17], [0, 0, 0], 1.08))); };
/** The string of the bow, one long along +y. */
const string = () => bare(bar([0, 0, 0], [0, 1, 0], 0.014, 0.014, IVORY, 6));
/** An arrow as long as a spear, along +z from its nock. */
const arrow = () => join([bar([0, 0, 0], [0, 0, 1.75], 0.032, 0.032, DEEP, 8), put(blade(0.62, 0.32, 0, RAY, 0.06, 0.3), [0, 0, 1.6], [Math.PI / 2, 0, 0]), put(bare(blade(0.5, 0.12, 0, IVORY, 0.072, 0.3)), [0, 0, 1.64], [Math.PI / 2, 0, 0]), put(knot(0, 0.75), [0, 0, 1.58], [Math.PI / 2, 0, 0]),
  ...[0, 1, 2].map(i => put(part(new THREE.BoxGeometry(0.02, 0.17, 0.36), RAY3), [Math.sin(i * TAU / 3) * -0.09, Math.cos(i * TAU / 3) * 0.09, 0.2], [0, 0, i * TAU / 3]))]);
/** One that he shoots. */
export const flownShape = () => arrow();
/** An arrow that came down from the sky, with its point in the ground. */
export const fallenShape = () => put(arrow(), [0, 2, 0], [Math.PI / 2, 0, 0]);
/** One of his spears that flies over the ground, along +z. */
export const thrownShape = () => put(raySpear(), [0, 0, 0], [Math.PI / 2, 0, 0]);

const PARTS = {
  heads: () => STAGES.map(headOf),
  body: () => ({ chest: join([...chest(false), strap()]), chestLight: join([...chest(true), bare(blob([0, 0.36, 0.12], [0.28, 0.2, 0.17], RAY2))]), cracks: cracks(), girdle: girdle(), kilt: kilt(), tail: tail(), plates: [-1, 1].map(plate) }),
  limbs: () => ({
    finger: [finger(false), finger(true)] as const, fists: [-1, 1].map(q => [fist(q, false), fist(q, true)] as const), upper: [upper(false), upper(true)], fore: [fore(false), fore(true)], thigh: [thigh(false), thigh(true)], shin: [shin(false), shin(true)], foot: [foot(false), foot(true)],
  }),
  weapons: () => ({ hammer: greatHammer(HAMMER), sword: raySword(2.5), spear: raySpear(), bow: put(rayBow(), [0, 0, 0], [0, -Math.PI / 2, 0]), shield: rayShield(), string: string(), arrow: arrow() }),
};
type Parts = { [K in keyof typeof PARTS]: ReturnType<(typeof PARTS)[K]> };
const parts: Partial<Parts> = {};
const partOf = <K extends keyof Parts>(key: K): Parts[K] => (parts[key] ??= PARTS[key]() as Parts[K])!;
/** Each makes a part of him ahead. */
export const HIS_PARTS = [...STAGES.map(s => () => { headOf(s); }), ...(Object.keys(PARTS) as (keyof Parts)[]).map(key => () => { partOf(key); })];
const make = () => { const heads = partOf('heads'); return { face: heads[0]!.skin, hair: heads.map(h => h.hair), ...partOf('body'), ...partOf('limbs'), ...partOf('weapons') }; };
let made: ReturnType<typeof make> | null = null;
export const shapesOfHim = () => made ??= make();
