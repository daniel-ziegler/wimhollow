// The planter, the garden plot made of four of them, and the pail. All in the softer look, like other small furniture.
import * as THREE from 'three';
import { join, put } from './shapes';
import { board, hoop, mark, petal, soft, times, TONES, tube, turned, type Three, type Tones } from './soft';

const EARTH: Tones = [0x4a2f38, 0x8a5a48, 0xa8745a], WET: Tones = [0x2c1d2c, 0x573a3c, 0x74504a], STONE: Tones = [0x7d748f, 0xc9bda6, 0xe6d9ba];
/** How high the soil is, which is where plants stand. */
export const SOIL = 0.25;
const plank = (wide: number, deep: number, at: Three, tone = 1) => soft(put(board(wide, 0.13, deep), at), TONES.wood, c => times(c, tone));
/** The boards along one side of a tile, one above the other. It lies along x at the far side. */
const side = (from: number, to: number) => { const wide = to - from, x = (from + to) / 2; return [plank(wide, 0.075, [x, 0.085, -0.455], 0.9), plank(wide, 0.085, [x, 0.225, -0.455])]; };
const post = (x: number, z: number) => [soft(put(board(0.13, 0.37, 0.13, 0.03), [x, 0.185, z]), TONES.bark), soft(put(board(0.165, 0.05, 0.165, 0.022), [x, 0.375, z]), STONE)];
const turnedBy = (parts: THREE.BufferGeometry[], quarter: number) => parts.map(p => put(p, [0, 0, 0], [0, quarter * Math.PI / 2, 0]));

/** One by itself, open on top, without its soil. */
export const planterBox = () => join([0, 1, 2, 3].flatMap(i => turnedBy([...side(-0.42, 0.42), ...post(-0.44, -0.44)], i)));
/** The corner of a plot toward -x and -z. A `turn` of the thing makes the other three of it. */
export const plotCorner = () => join([...side(-0.42, 0.5), ...turnedBy(side(-0.5, 0.42), 1), ...post(-0.44, -0.44)]);
/** One square of a row along x, which begins with `nth` 0. */
export function rowPart(long: number, nth: number) {
  const from = nth ? -0.5 : -0.42, to = nth < long - 1 ? 0.5 : 0.42, ends = [...side(-0.42, 0.42), ...post(-0.44, -0.44), ...post(0.44, -0.44)];
  return join([...side(from, to), ...turnedBy(side(-to, -from), 2), ...(nth ? [] : turnedBy(ends, 1)), ...(nth < long - 1 ? [] : turnedBy(ends, 3)),
    // The long one has a pair of posts in its middle, too.
    ...(long > 4 && nth === long / 2 - 1 ? [...post(0.5, -0.44), ...post(0.5, 0.44)] : [])]);
}
/** Turned earth, dry or wet. In a plot it reaches over to the next planter. */
export function earth(wet: boolean, whole: boolean): THREE.BufferGeometry {
  const wide = whole ? 0.86 : 1, rows = 10, shape = new THREE.PlaneGeometry(wide, wide, rows * 2, rows).rotateX(-Math.PI / 2), at = shape.getAttribute('position');
  for (let i = 0; i < at.count; i++) { const x = at.getX(i), z = at.getZ(i); at.setY(i, SOIL - 0.015 + 0.022 * Math.cos(x * Math.PI * 6) + 0.007 * Math.sin(z * 23 + x * 9) * Math.cos(x * Math.PI) * Math.cos(z * Math.PI)); }
  shape.computeVertexNormals();
  const top = soft(shape, wet ? WET : EARTH, c => times(c, 0.9 + (c.p.y - SOIL + 0.03) * 3.2));
  (top.getAttribute('aOut').array as Float32Array).fill(0);
  return top;
}
/** With its soil, for the hand and the bag. */
export const planter = () => join([planterBox(), earth(false, true)]);
export const gardenPlot = () => join([[-0.5, -0.5], [-0.5, 0.5], [0.5, 0.5], [0.5, -0.5]].flatMap(([x, z], turn) => [put(plotCorner(), [x!, 0, z!], [0, turn * Math.PI / 2, 0]), put(earth(false, false), [x!, 0, z!])]));

export const planterRow = (long: number) => join(Array.from({ length: long }, (_, i) => [put(rowPart(long, i), [i, 0, 0]), put(earth(false, false), [i, 0, 0])]).flat());

const NIGHT: Tones = [0x2c3a78, 0x4f63ae, 0x8a9be0], HEM: Tones = [0xb9a58c, 0xfff0cc, 0xffffff];
/** How high the cloth of a shade cover hangs: so high that the camera, which looks down on it, still sees what grows under it. And how tall a plant may be there: a taller one is drawn smaller. */
const CLOTH = 1.7;
export const UNDER_CLOTH = 1;
/** A flat square of cloth in the color of the night sky, over a planter on thin twigs. It hangs through a little between them, and lies a little to the back, where it hides less. The corner toward the camera has no twig, so that nothing stands in front of the plant.
 * wide, deep: how many squares it reaches over along x and z, as for a long planter, whose middle is then at 0. tall: how high it hangs, lower in the hand and the bag. */
export function shadeCover(wide = 1, deep = 1, tall = CLOTH): THREE.BufferGeometry {
  const w = wide / 2 - 0.08, d = deep / 2 - 0.08, rows = 12, BACK = -0.1;
  /** Where the cloth is at a spot. Between two squares it hangs from the edges, as from a line. */
  const sag = (x: number, z: number) => Math.abs(Math.sin((x + w) / (2 * w) * wide * Math.PI) * Math.sin((z + d) / (2 * d) * deep * Math.PI)), high = (x: number, z: number) => tall - 0.07 * sag(x, z);
  const cloth = new THREE.BoxGeometry(w * 2, 0.022, d * 2, rows * wide, 1, rows * deep), at = cloth.getAttribute('position');
  for (let i = 0; i < at.count; i++) at.setY(i, at.getY(i) + high(at.getX(i), at.getZ(i)));
  cloth.computeVertexNormals();
  const line = (from: readonly [number, number], to: readonly [number, number], many: number) => soft(tube(Array.from({ length: many + 1 }, (_, i): Three => { const x = from[0] + (to[0] - from[0]) * i / many, z = from[1] + (to[1] - from[1]) * i / many; return [x, high(x, z) + 0.002, z]; }), () => 0.016, many * 3, 6), HEM);
  const edges = [line([-w, -d], [w, -d], 8 * wide), line([-w, d], [w, d], 8 * wide), line([-w, -d], [-w, d], 8 * deep), line([w, -d], [w, d], 8 * deep)];
  const twig = (x: number, z: number) => soft(tube([[x * 0.96 - BACK, 0.2, z * 0.96 - BACK], [x * 0.97 - BACK * 0.5 + 0.012, tall * 0.53, z * 0.97 - BACK * 0.5], [x * 0.98, tall + 0.05, z * 0.98]], t => 0.024 - 0.007 * t, 7, 7), TONES.bark);
  // One at each corner but the front one, and on a long cloth another every two squares.
  const along = (squares: number, half: number) => Array.from({ length: Math.ceil(squares / 2) + 1 }, (_, i) => -half + 2 * half * i / Math.ceil(squares / 2));
  const feet = [...along(wide, w).map(x => [x, -d] as const), ...along(deep, d).slice(1).map(z => [-w, z] as const), ...(wide > 1 ? along(wide, w).slice(1, -1).map(x => [x, d] as const) : []), ...(deep > 1 ? along(deep, d).slice(1, -1).map(z => [w, z] as const) : [])];
  const star = (x: number, z: number, r: number, turn: number) => { const y = high(x, z) + 0.02; return mark(new THREE.Vector3(x, y, z), Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 + turn, k = i % 2 ? r * 0.45 : r; return new THREE.Vector3(x + Math.sin(a) * k, y, z + Math.cos(a) * k); }), new THREE.Vector3(0, 1, 0), TONES.gold); };
  const stars = Array.from({ length: wide * deep }, (_, i) => { const x = -wide / 2 + 0.5 + i % wide, z = -deep / 2 + 0.5 + Math.floor(i / wide); return ([[0.02, 0.05, 0.095], [-0.24, 0.2, 0.05], [0.25, -0.2, 0.06], [-0.18, -0.25, 0.042], [0.24, 0.26, 0.036]] as const).map(([a, b, r], k) => star(x + a, z + b, r, 0.733 + k * 0.5)); }).flat();
  return join([soft(cloth, NIGHT), ...edges, ...feet.map(([x, z]) => twig(x, z)), ...stars]).translate(BACK, 0, BACK);
}
/** The same shape as it looks in the shade of a cover: darker and bluer. k: how much of its light is left. */
export function inShade(shape: THREE.BufferGeometry, k = 1): THREE.BufferGeometry {
  const dim = shape.clone();
  for (const name of ['color', 'aDeep', 'aPale']) {
    const list = dim.getAttribute(name);
    // The light tone also carries marks for the paint, as whole numbers on top. See ink.ts.
    if (list) for (let i = 0; i < list.count; i++) [0.5, 0.54, 0.76].forEach((part, c) => { const all = list.getComponent(i, c), over = name === 'aPale' && all > 1.5 ? (all > 3.5 ? 4 : 2) : 0; list.setComponent(i, c, over + (all - over) * part * k); });
  }
  return dim;
}

/** Half as wide as the inside of a pail is at this height. */
const within = (y: number) => 0.148 + (y - 0.035) * 0.145;
/** A wooden pail with two iron bands. water: how full it is, from 0 to 1. */
export function pail(water = 0): THREE.BufferGeometry {
  const top = 0.13 + 0.19 * water;
  const staves = 12, band = (y: number, wide: number) => soft(put(hoop(wide, 0.017), [0, y, 0], [Math.PI / 2, 0, 0]), TONES.iron);
  return join([
    soft(turned([[0, 0], [0.15, 0], [0.165, 0.015], [0.215, 0.34], [0.222, 0.36], [0.2, 0.365], [0.19, 0.33], [0.148, 0.035], [0, 0.034]], 34, 36), TONES.wood, c => { const deep = Math.hypot(c.p.x, c.p.z) < within(c.p.y) + 0.008 && c.p.y > 0.03 ? 0.28 + 0.75 * c.p.y : 1; times(c, deep); const a = Math.atan2(c.p.z, c.p.x) / (Math.PI * 2) * staves; times(c, Math.abs(a - Math.round(a)) < 0.12 ? 0.74 : 0.96 + 0.07 * (Math.abs(Math.floor(a + 0.5)) % 2)); }),
    band(0.09, 0.178), band(0.27, 0.206),
    ...(water > 0 ? [soft(new THREE.CylinderGeometry(within(top) + 0.004, within(top) - 0.002, 0.02, 28).translate(0, top - 0.01, 0), [0x1f7f9c, 0x45b4cc, 0x9fe2ee])] : []),
    soft(tube([[-0.225, 0.32, 0], [-0.21, 0.47, 0], [-0.12, 0.58, 0], [0, 0.615, 0], [0.12, 0.58, 0], [0.21, 0.47, 0], [0.225, 0.32, 0]], () => 0.014, 20, 8), TONES.iron),
    soft(put(new THREE.CapsuleGeometry(0.026, 0.1, 5, 10), [0, 0.612, 0], [0, 0, Math.PI / 2]), TONES.bark),
    ...[-1, 1].map(s => soft(put(new THREE.SphereGeometry(0.03, 10, 8), [s * 0.222, 0.32, 0]), TONES.iron)),
  ]);
}

const PINK: Tones = [0xb04a7e, 0xf0a3c0, 0xffe3ea];
/** Half as wide as the inside of the Lily Pail is at this height. */
const lilyWithin = (y: number) => 0.13 + 0.115 * Math.sin(Math.min(1, y / 0.3) * Math.PI / 2);
/** The better pail: rounder, in pale wood, with a teal band like a pond, gold hoops, a rim of lily petals and a lily in front. water: how full it is, from 0 to 1. */
export function lilyPail(water = 0): THREE.BufferGeometry {
  const staves = 14, top = 0.12 + 0.21 * water, band = (y: number, wide: number, thick = 0.017) => soft(put(hoop(wide, thick), [0, y, 0], [Math.PI / 2, 0, 0]), TONES.gold);
  const bloom = (at: Three, turn: Three, size: number) => [
    ...[0, 1].flatMap(row => Array.from({ length: row ? 5 : 8 }, (_, i) => soft(put(petal({ long: size * (row ? 0.7 : 1), wide: size * 0.5, thick: 0.012, cup: 0.25, bend: row ? 0.5 : 0.25, tip: 1.6, rows: 5 }).rotateZ(i * Math.PI * 2 / (row ? 5 : 8) + row * 0.3).translate(0, 0, row * 0.012), at, turn), row ? [0xd9618f, 0xf7bfd2, 0xfff1f2] : PINK))),
    soft(put(new THREE.SphereGeometry(size * 0.2, 10, 8), [at[0], at[1], at[2] + 0.03]), TONES.gold),
  ];
  return join([
    soft(turned([[0, 0], [0.14, 0], [0.165, 0.015], [0.235, 0.13], [0.262, 0.25], [0.25, 0.36], [0.24, 0.375], [0.228, 0.36], [0.235, 0.25], [0.205, 0.13], [0.13, 0.036], [0, 0.034]], 60, 42), [0x9a6248, 0xe2b27c, 0xf8d9a6], c => {
      const deep = Math.hypot(c.p.x, c.p.z) < lilyWithin(c.p.y) + 0.004 && c.p.y > 0.03 ? 0.34 + 0.7 * c.p.y : 1, a = Math.atan2(c.p.z, c.p.x) / (Math.PI * 2) * staves;
      if (c.p.y > 0.105 && c.p.y < 0.275 && deep === 1) { c.deep.set(TONES.teal[0]); c.main.set(TONES.teal[1]); c.pale.set(TONES.teal[2]); }
      times(c, deep * (Math.abs(a - Math.round(a)) < 0.12 ? 0.76 : 0.97 + 0.07 * (Math.abs(Math.floor(a + 0.5)) % 2)));
    }),
    band(0.055, 0.197), band(0.105, 0.224, 0.01), band(0.275, 0.262, 0.01), band(0.345, 0.255, 0.018),
    // The petals of the rim lean outward.
    ...Array.from({ length: 12 }, (_, i) => soft(put(petal({ long: 0.085, wide: 0.145, thick: 0.02, bend: 0.5, tip: 0.9, belly: 0.5, rows: 5 }).rotateX(0.25).translate(0, 0.35, 0.238), [0, 0, 0], [0, i * Math.PI / 6, 0]), PINK)),
    ...(water > 0 ? [soft(new THREE.CylinderGeometry(lilyWithin(top) - 0.004, lilyWithin(top) - 0.01, 0.02, 30).translate(0, top - 0.01, 0), [0x1f7f9c, 0x45b4cc, 0x9fe2ee])] : []),
    soft(tube([[-0.262, 0.335, 0], [-0.27, 0.5, 0], [-0.17, 0.64, 0], [0, 0.685, 0], [0.17, 0.64, 0], [0.27, 0.5, 0], [0.262, 0.335, 0]], () => 0.017, 24, 8), TONES.gold),
    soft(put(new THREE.CapsuleGeometry(0.03, 0.12, 5, 10), [0, 0.682, 0], [0, 0, Math.PI / 2]), TONES.bark),
    ...[-1, 1].map(s => soft(put(new THREE.SphereGeometry(0.036, 10, 8), [s * 0.266, 0.335, 0]), TONES.gold)),
    ...bloom([0, 0.19, 0.262], [-0.1, 0, 0], 0.115),
  ]);
}
