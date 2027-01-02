// The fence puzzles as something that the old spirits built: a round stone that comes out of the ground, with stone mice that spirit magic moves, a fence of light and a tablet that says what to do.
// Everything is measured from the garden's middle, x and z as in the land. puzzle.ts puts it in its place and moves it.
import * as THREE from 'three';
import { toLand, type Garden } from '../../../rules/features/puzzle-board';
import { noise } from '../../../rules/forest';
import { PAST } from '../../../rules/cave';
import { furrow, along } from '../../fencing';
import { letters, longOf } from '../ruin/letters';
import { finished } from '../ahead';
import { bare, creased, join, put } from '../shapes';
import { soft, toward, tube, turned, type Corner, type Three, type Tones } from '../soft';
import { circle, hewn, line, MOSS, stone, tint } from './cave-shapes';

type Shape = THREE.BufferGeometry;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const SLAB: Tones = [0x6b6484, 0xa29bb0, 0xcdc6cc], GROOVE: Tones = [0x3b3556, 0x544c70, 0x6f668a], RING: Tones = [0x5d5674, 0x8d869e, 0xb9b1bc], BRONZE: Tones = [0x7a4a3a, 0xc08a4c, 0xf2cf88], MOUSE: Tones = [0x6a647c, 0xaaa3b0, 0xddd7d8];
const CLOTH: Tones = [0xb8433c, 0xee6a4e, 0xff9c74];
const LIGHT: Tones = [0x46c4e4, 0x9af2ff, 0xeaffff], FAINT: Tones = [0x2c5878, 0x4b88a4, 0x73b4c6];
/** Which gardens look so. The others stay as they are until people like this one. */
export const isAncient = (garden: Garden) => garden.cave !== undefined;
/** How far its top reaches, how high it stands once it is up, and how far down it goes, so that nothing on it shows any more. */
export const TOP = { past: PAST, high: 0.4, deep: 1.15 };
export const topOf = (garden: { wide: number; deep: number }) => Math.max(garden.wide, garden.deep) / 2 + TOP.past;
/** The words on the tablet, line by line: for the fence gardens and for stacked stones. */
export const SAYS = { fence: ['Reach the goal,', 'protect the seeds.'], stones: ['Stack the stones', 'as the slates show.'] } as const;

const hereIn = (garden: Garden) => (p: readonly [number, number]) => { const { x, z } = toLand(garden, p); return new THREE.Vector2(x - garden.x, z - garden.z); };
/** A flat slab with this outline, with worn edges. */
function slab(outline: readonly THREE.Vector2[], from: number, to: number, tones: Tones, paint?: (c: Corner) => void, worn = 0.035) {
  const flat = new THREE.Shape(outline.map(p => new THREE.Vector2(p.x, -p.y)));
  return soft(creased(new THREE.ExtrudeGeometry(flat, { depth: to - from - worn, bevelThickness: worn, bevelSize: worn, bevelOffset: -worn, bevelSegments: 2, curveSegments: 1 }).rotateX(-Math.PI / 2).translate(0, from, 0)), tones, paint);
}
const mossy = (amount: number) => (c: Corner) => { if (c.n.y > 0.3 && noise(c.p.x * 1.6 + 5, c.p.z * 1.6 + 2, 981) > 1 - amount) tint(c, MOSS, 0.8); };

/** What every one of them has: a round stone in the ground with a dark floor, and cut stones around its edge. */
function* aroundSlowly(R: number): Generator<void, { solid: Shape[]; runes: Shape[] }> {
  const solid: Shape[] = [], runes: Shape[] = [];
  solid.push(soft(turned([[0, -1.3], [R - 0.05, -1.3], [R - 0.02, -0.7], [R - 0.04, -0.2], [R - 0.07, -0.1], [R - 0.14, -0.07], [R - 0.5, -0.066], [0, -0.066]], 60, 72), GROOVE, c => { if (c.n.y < 0.4) { const q = noise(Math.atan2(c.p.x, c.p.z) * 9, c.p.y * 3, 982); if (q > 0.55) toward(c, new THREE.Color(0x4f7a55), 0.7); } }));
  // The stones around it. Every second one has a mark.
  const many = 26;
  for (let i = 0; i < many; i++) {
    if (i % 4 === 0) yield;
    const a = i / many * TAU, b = (i + 1) / many * TAU - 0.03, r0 = R - 0.42, r1 = R + 0.02 * noise(i, 3, 986), arc = (r: number, back: boolean) => Array.from({ length: 6 }, (_, k) => { const t = a + (b - a) * (back ? 1 - k / 5 : k / 5); return new THREE.Vector2(Math.sin(t) * r, Math.cos(t) * r); });
    solid.push(slab([...arc(r0, false), ...arc(r1, true)], -0.35, 0.05 + 0.02 * noise(i * 3, 8, 987), RING, mossy(0.3), 0.04));
    if (i % 2) runes.push(...rune(i, (a + b) / 2, (r0 + r1) / 2));
  }
  return { solid, runes };
}
/** The round stone that stacked stones stand on: paved, with nothing on it that people have to understand. */
export const paved = (R: number) => finished(pavedSlowly(R));
export function* pavedSlowly(R: number): Generator<void, { solid: Shape; glow: Shape; runes: Shape }> {
  const { solid, runes } = yield* aroundSlowly(R), glow: Shape[] = [], out = R - 0.45;
  for (const [n, [r0, r1, many]] of ([[0, out * 0.27, 1], [out * 0.27, out * 0.62, 7], [out * 0.62, out, 12]] as const).entries()) for (let i = 0; i < many; i++) {
    const gap = 0.035, turn = n * 0.4, a = turn + i / many * TAU, b = turn + (i + 1) / many * TAU, arc = (r: number, back: boolean) => Array.from({ length: 7 }, (_, k) => { const off = gap / r, t = a + off + (b - a - off * 2) * (back ? 1 - k / 6 : k / 6); return new THREE.Vector2(Math.sin(t) * r, Math.cos(t) * r); });
    const shade = 0.93 + 0.12 * noise(n * 9 + i * 3.1, 4, 983), edge = many === 1 ? Array.from({ length: 24 }, (_, k) => new THREE.Vector2(Math.sin(k / 24 * TAU) * (r1 - gap), Math.cos(k / 24 * TAU) * (r1 - gap))) : [...arc(r0 + gap, false), ...arc(r1 - gap, true)];
    solid.push(slab(edge, -0.09, 0, SLAB, c => { for (const k of [c.deep, c.main, c.pale]) k.multiplyScalar(shade); mossy(0.22)(c); }));
  }
  glow.push(ring(0, 0, out * 0.2, 0.03, 0.006, FAINT));
  yield;
  return { solid: join(solid), glow: join(glow), runes: join(runes) };
}
/** The round stone with its beds, and everything on it that never moves. rune: the marks around it, which light up when the puzzle is solved. */
export function* discSlowly(garden: Garden): Generator<void, { solid: Shape; glow: Shape; runes: Shape }> {
  const { board } = garden, here = hereIn(garden), { solid, runes } = yield* aroundSlowly(topOf(garden)), glow: Shape[] = [];
  // The beds are slabs, and a fence runs in the grooves between them.
  for (const [n, { loop, middle }] of board.beds.entries()) {
    yield;
    const edge = loop.flatMap((c, i) => furrow(board, c, loop[(i + 1) % loop.length]!).slice(0, -1)).map(here), m = here([...middle]);
    const area = edge.reduce((s, p, i) => { const q = edge[(i + 1) % edge.length]!; return s + p.x * q.y - q.x * p.y; }, 0), side = Math.sign(area);
    const inner = edge.flatMap((p, i) => {
      const a = p.clone().sub(edge[(i + edge.length - 1) % edge.length]!).normalize(), b = edge[(i + 1) % edge.length]!.clone().sub(p).normalize(), out = new THREE.Vector2(-a.y - b.y, a.x + b.x), bend = Math.max(0.6, out.length() / 2);
      const moved = p.clone().add(out.normalize().multiplyScalar(side * 0.13 / bend));
      return edge.every((s, k) => { const e = edge[(k + 1) % edge.length]!, d = e.clone().sub(s), t = Math.max(0, Math.min(1, moved.clone().sub(s).dot(d) / d.lengthSq())); return moved.distanceTo(s.clone().add(d.multiplyScalar(t))) > 0.124; }) ? [moved] : [];
    });
    const shade = 0.93 + 0.12 * noise(n * 3.1, 4, 983);
    solid.push(slab(inner, -0.09, 0, SLAB, c => { for (const k of [c.deep, c.main, c.pale]) k.multiplyScalar(shade); }));
    // Moss from one side of it, and a ring where somebody sits.
    const from = inner[Math.floor(noise(n * 7, 1, 984) * inner.length)]!, blob = Array.from({ length: 18 }, (_, i) => { const a = i / 18 * TAU, r = 0.34 + 0.22 * noise(Math.sin(a) * 1.4 + n * 5, Math.cos(a) * 1.4, 985); return new THREE.Vector2(from.x + (m.x - from.x) * 0.34 + Math.sin(a) * r, from.y + (m.y - from.y) * 0.34 + Math.cos(a) * r); });
    if (n % 3 !== 1 && blob.every(p => inside(inner, p))) solid.push(bare(slab(blob, -0.03, 0.014, [0x3f7a48, 0x6ba552, 0x9cc864], undefined, 0.012)));
    if (board.mice.includes(n)) glow.push(ring(m.x, m.y, 0.3, 0.022, 0.006, FAINT));
    if (board.seeds.includes(n)) solid.push(soft(new THREE.TorusGeometry(0.235, 0.045, 8, 28).rotateX(Math.PI / 2).translate(m.x, 0.015, m.y), BRONZE));
  }
  yield;
  board.at.forEach((c, i) => {
    const p = here([...c]);
    if (i === board.end) {
      // Where the fence has to end: a round floor of light, with a flag that is higher than all else here, see goalFlag().
      for (const [r, wide] of [[0.62, 0.035], [0.5, 0.07]] as const) glow.push(ring(p.x, p.y, r, wide, 0.022, LIGHT));
      for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * TAU; glow.push(line([[Math.sin(a) * 0.68, Math.cos(a) * 0.68], [Math.sin(a) * 0.8, Math.cos(a) * 0.8]], 0.05, (x, y) => V(p.x + x, 0.022, p.y + y))); }
      solid.push(soft(turned([[0, -0.05], [0.4, -0.05], [0.4, 0.012], [0.37, 0.02], [0, 0.02]], 8, 36).translate(p.x, 0, p.y), BRONZE));
      return;
    }
    const first = i === board.start, r = first ? 0.125 : 0.07;
    solid.push(soft(turned([[0, -0.05], [r + 0.025, -0.05], [r + 0.02, 0.03], [r, first ? 0.2 : 0.06], [r * 0.7, first ? 0.24 : 0.09], [0, first ? 0.24 : 0.09]], 10, 18).translate(p.x, 0, p.y), BRONZE));
    glow.push(ring(p.x, p.y, r * 0.42, 0.02, first ? 0.25 : 0.1, first ? LIGHT : FAINT));
  });
  yield;
  const whole = join(solid);
  yield;
  return { solid: whole, glow: join(glow), runes: join(runes) };
}
/** All of it at once. */
export const disc = (garden: Garden) => { const had = early.get(garden); early.delete(garden); return had ?? finished(discSlowly(garden)); };
/** Makes one before anybody is in the world. It goes to whoever asks for it first. */
export function* discEarly(garden: Garden): Generator<void> { early.set(garden, yield* discSlowly(garden)); }
const early = new Map<Garden, Awaited<ReturnType<typeof discSlowly>> extends Generator<void, infer T> ? T : never>();
/** How a goal's flag is made: which side its cloth flies to on the screen, and how much taller its staff is than usual. */
export interface FlagWay { readonly side: -1 | 1; readonly taller: number }
const CLOTH_WIDE = 0.86, CLOTH_TALL = 0.56, STAFF = 1.56;
/** The way for a goal's flag that hides no seed, mouse, hog, portal or corner behind it. People see the board from 40 degrees above, and the flag always faces them. */
export function flagWayOf({ board, wide, deep }: Garden): FlagWay {
  const steep = Math.sin(40 * Math.PI / 180), flat = Math.cos(40 * Math.PI / 180), sways = 0.07;
  const onScreen = ([x, y]: readonly [number, number]) => [x / 1000 * wide, -y / 1000 * deep * steep] as const, [endX, endY] = onScreen(board.at[board.end]!);
  /** How far each thing reaches to both sides, down along the ground, and up. A seed counts most. */
  const thing = (at: readonly [number, number], r: number, tall: number, counts: number) => { const [x, y] = onScreen(at); return { x, y, r, low: y - r * steep, high: y + tall * flat, counts }; }, inBed = (tall: number, counts: number) => (bed: number) => thing(board.beds[bed]!.middle, 0.27, tall, counts);
  const things = [...board.seeds.map(inBed(0.42, 9)), ...board.mice.map(inBed(0.65, 6)), ...(board.hogs ?? []).map(inBed(0.65, 6)), ...(board.tunnel ?? []).map(inBed(0.7, 6)), ...board.at.map(at => thing(at, 0.08, 0.12, 2))].filter(t => t.y > endY);
  const hides = ({ side, taller }: FlagWay) => {
    const top = endY + (STAFF + taller - 0.06) * flat + sways, foot = endY + (STAFF + taller - 0.06 - CLOTH_TALL) * flat - sways, left = Math.min(endX, endX + side * CLOTH_WIDE), right = Math.max(endX, endX + side * CLOTH_WIDE);
    return things.reduce((sum, t) => sum + t.counts * Math.max(0, Math.min(right, t.x + t.r) - Math.max(left, t.x - t.r)) * Math.max(0, Math.min(top, t.high) - Math.max(foot, t.low)) / (2 * t.r * (t.high - t.low)), 0);
  };
  // The usual flag, unless another hides less.
  let best: FlagWay = { side: -1, taller: 0 }, least = hides(best);
  for (const taller of [0, 0.2, 0.4, 0.6]) for (const side of [-1, 1] as const) { const way = { side, taller }, now = hides(way); if (now < least - 0.02) { best = way; least = now; } }
  return best;
}
/** The flag at the goal: a tall staff of bronze and a cloth with the old people's spiral on it. The cloth flies to the side where it hides nothing, see flagWayOf(). */
export function goalFlag({ side, taller }: FlagWay) {
  const wide = CLOTH_WIDE, tall = CLOTH_TALL, top = STAFF + taller, many = 14, wave = (x: number) => Math.sin(x * 7.5) * 0.055 * Math.min(1, x * 3);
  // Cut into strips, so that it can wave.
  const strips = Array.from({ length: many }, (_, i) => { const a = i / many * wide, b = (i + 1) / many * wide, edge = (x: number) => 0.05 * x / wide, notch = (x: number) => Math.max(0, x - (wide - 0.2)) / 0.2 * (tall / 2 - 0.05); return { a, b, edge, notch }; });
  const at: number[] = [], quad = (p: Three, q: Three, r: Three, s: Three) => at.push(...p, ...q, ...r, ...p, ...r, ...s), y = top - 0.06;
  for (const { a, b, edge, notch } of strips) for (const front of [1, -1]) {
    const z = 0.014 * front, on = (x: number, up: number): Three => [x * side, up, wave(x) + z], face = (p: Three, q: Three, r: Three, s: Three) => (front * side < 0 ? quad(p, q, r, s) : quad(s, r, q, p));
    if (notch(b) < 0.001) face(on(a, y - edge(a)), on(b, y - edge(b)), on(b, y - tall + edge(b)), on(a, y - tall + edge(a)));
    else { face(on(a, y - edge(a)), on(b, y - edge(b)), on(b, y - tall / 2 + notch(b)), on(a, y - tall / 2 + notch(a))); face(on(a, y - tall / 2 - notch(a)), on(b, y - tall / 2 - notch(b)), on(b, y - tall + edge(b)), on(a, y - tall + edge(a))); }
  }
  const flat = new THREE.BufferGeometry(); flat.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); flat.computeVertexNormals();
  const solid = [soft(turned([[0, 0.02], [0.13, 0.02], [0.12, 0.08], [0.055, 0.12], [0.038, 0.2], [0.034, top - 0.02], [0.07, top], [0.06, top + 0.05], [0, top + 0.05]], 16, 14), BRONZE), soft(flat, CLOTH)];
  const on = (x: number, up: number) => V(x + side * 0.33, y - tall / 2 + up, wave(0.33 + x * side) + 0.03);
  const glow = [line(Array.from({ length: 18 }, (_, i) => [Math.sin(i * 0.6) * (0.012 + i * 0.0098), Math.cos(i * 0.6) * (0.012 + i * 0.0098)] as const), 0.042, on), soft(turned([[0, top + 0.05], [0.085, top + 0.17], [0.085, top + 0.19], [0, top + 0.36]], 6, 6), LIGHT)];
  return { solid: join(solid), glow: join(glow) };
}
/** Light that winds in to the middle of something, flat on the ground: three arms of the old people's spiral, each thin at both ends. About 0.7 tiles wide. */
export function windings(arms = 3, steps = 16): THREE.BufferGeometry {
  const to: number[] = [], at = (arm: number, q: number, side: number) => { const a = arm / arms * Math.PI * 2 + q * 1.9, r = 0.7 - q * 0.26 + side * 0.05 * Math.sin(Math.PI * Math.min(1, q * 0.94 + 0.06)); return [Math.sin(a) * r, 0, Math.cos(a) * r]; };
  for (let arm = 0; arm < arms; arm++) for (let i = 0; i < steps; i++) { const q = i / steps, next = (i + 1) / steps; to.push(...at(arm, q, -1), ...at(arm, q, 1), ...at(arm, next, 1), ...at(arm, q, -1), ...at(arm, next, 1), ...at(arm, next, -1)); }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(to, 3));
}
const inside = (loop: readonly THREE.Vector2[], p: THREE.Vector2) => loop.reduce((is, a, i) => { const b = loop[(i + 1) % loop.length]!; return a.y > p.y !== b.y > p.y && p.x < a.x + ((p.y - a.y) / (b.y - a.y)) * (b.x - a.x) ? !is : is; }, false);
const ring = (x: number, z: number, r: number, wide: number, y: number, tones: Tones) => bare(soft(new THREE.RingGeometry(r - wide / 2, r + wide / 2, 36).rotateX(-Math.PI / 2).translate(x, y, z), tones));
const RUNES: readonly (readonly (readonly [number, number])[])[][] = [
  [[[0, 1], [0, -1]], [[0, 0.3], [0.6, 0.9]], [[0, -0.2], [-0.6, 0.4]]], [circle(0, 0, 0.6, 9), [[0, 0.6], [0, -1]]], [[[-0.6, -0.8], [0, 0.9], [0.6, -0.8]], [[-0.3, 0], [0.3, 0]]],
  [Array.from({ length: 12 }, (_, i) => [Math.sin(i * 0.6) * (0.12 + i * 0.055), Math.cos(i * 0.6) * (0.12 + i * 0.055)] as const)], [[[-0.6, 0.8], [0.6, 0.2], [-0.6, -0.3], [0.6, -0.9]]], [[[0, 1], [0.55, 0], [0, -1], [-0.55, 0], [0, 1]]],
];
/** One mark on the stones around it, its top away from the middle. */
const rune = (n: number, way: number, r: number) => RUNES[(n * 5 >> 1) % RUNES.length]!.map(points => line(points.map(([x, y]) => [x * 0.1, y * 0.1] as const), 0.03, (x, y) => V(Math.sin(way) * (r + y) + Math.cos(way) * x, 0.082, Math.cos(way) * (r + y) - Math.sin(way) * x)));

/** The first `stakes` spaces of a fence along a groove: pins of bronze, and three threads of light between them. */
export function lightFence(garden: Garden, from: number, to: number, stakes: number, all: number) {
  const here = hereIn(garden), curve = furrow(garden.board, from, to), at = (s: number) => here(along(curve, Math.min(1, s / all))), solid: Shape[] = [], glow: Shape[] = [];
  for (let s = 0; s <= stakes; s += 1) {
    const end = s === 0 || s === all;
    if (!end && s % 2) continue;
    const p = at(s), tall = end ? 0.5 : 0.4, r = end ? 0.05 : 0.03;
    solid.push(soft(turned([[0, -0.05], [r * 1.5, -0.05], [r, 0.05], [r, tall - 0.06], [r * 1.5, tall - 0.03], [r * 1.2, tall], [0, tall + 0.03]], 9, 10).translate(p.x, 0, p.y), BRONZE));
  }
  if (stakes > 0) for (const [y, r] of [[0.1, 0.017], [0.22, 0.024], [0.34, 0.017]] as const) glow.push(bare(soft(tube(Array.from({ length: Math.max(2, stakes + 1) }, (_, i) => { const p = at(i * stakes / Math.max(1, stakes)); return [p.x, y, p.y] as Three; }), () => r, Math.max(4, stakes * 2), 6), LIGHT)));
  return { solid: join(solid), glow: join(glow) };
}

const egg = (r: Three, at: Three, turn: Three = [0, 0, 0]) => put(new THREE.SphereGeometry(1, 20, 14).scale(...r), at, turn);
/** A little mouse of stone. Its eyes, and the marks on it, are the magic in it. */
export function stoneMouse() {
  const worn = (seed: number) => (c: Corner) => { const n = noise(c.p.x * 9 + seed, c.p.z * 9 + c.p.y * 7, 988); if (c.n.y > 0.35 && n > 0.66) tint(c, MOSS, 0.75); else if (n < 0.3) for (const k of [c.deep, c.main, c.pale]) k.multiplyScalar(0.9); };
  const tail = tube([[0, 0.07, -0.18], [0.12, 0.05, -0.32], [0.27, 0.06, -0.33], [0.32, 0.13, -0.23], [0.26, 0.18, -0.2]], t => 0.03 - 0.012 * t, 16, 7), solid = [
    // A small foot, as of a statue.
    soft(turned([[0, 0], [0.235, 0], [0.24, 0.035], [0.21, 0.055], [0, 0.055]], 8, 24), RING),
    soft(egg([0.19, 0.195, 0.225], [0, 0.22, -0.04], [-0.25, 0, 0]), MOUSE, worn(1)), soft(egg([0.16, 0.145, 0.165], [0, 0.385, 0.12], [0.1, 0, 0]), MOUSE, worn(4)), soft(egg([0.075, 0.06, 0.09], [0, 0.355, 0.265]), MOUSE), soft(egg([0.03, 0.026, 0.024], [0, 0.372, 0.352]), GROOVE),
    ...[-1, 1].flatMap(s => [soft(put(new THREE.CylinderGeometry(0.115, 0.105, 0.05, 20).rotateX(Math.PI / 2), [s * 0.135, 0.535, 0.05], [-0.1, s * 0.35, 0]), MOUSE, worn(6)), soft(put(new THREE.CylinderGeometry(0.072, 0.072, 0.02, 18).rotateX(Math.PI / 2), [s * 0.143, 0.535, 0.077], [-0.1, s * 0.35, 0]), RING), soft(egg([0.05, 0.036, 0.08], [s * 0.1, 0.075, 0.1]), MOUSE)]), soft(tail, MOUSE),
  ];
  const back = (x: number, y: number) => { const q = V(x, 0, y - 0.04), high = Math.sqrt(Math.max(0, 1 - (q.x / 0.19) ** 2 - ((q.z + 0.04) / 0.235) ** 2)); return V(q.x, 0.225 + 0.205 * high + 0.012, q.z - 0.02); };
  const glow = [
    ...[-1, 1].map(s => soft(egg([0.036, 0.046, 0.022], [s * 0.078, 0.415, 0.262], [0, s * 0.35, 0]), LIGHT)),
    line(Array.from({ length: 14 }, (_, i) => [Math.sin(i * 0.62) * (0.012 + i * 0.0075), Math.cos(i * 0.62) * (0.012 + i * 0.0075) - 0.05] as const), 0.026, back),
    ...[-1, 1].map(s => line([[s * 0.05, 0.3], [s * 0.075, 0.24], [s * 0.045, 0.18], [s * 0.07, 0.12]], 0.02, (x, y) => V(x, y, 0.158 - Math.abs(y - 0.22) * 0.3))), ring(0, 0, 0.225, 0.02, 0.057, LIGHT),
  ];
  return { solid: join(solid), glow: join(glow) };
}
/** The staff at the end of the fence, which people drag: bronze, with a light at its top. It has no flag, because only the goal has one. */
export function staff() {
  return { solid: join([soft(turned([[0, 0.02], [0.05, 0.02], [0.04, 0.1], [0.032, 0.8], [0.06, 0.84], [0.05, 0.88], [0, 0.88]], 14, 12), BRONZE), soft(new THREE.TorusGeometry(0.06, 0.02, 7, 18).rotateX(Math.PI / 2).translate(0, 0.46, 0), BRONZE)]),
    glow: join([soft(turned([[0, 0.86], [0.075, 0.97], [0.075, 0.99], [0, 1.14]], 6, 6), LIGHT)]) };
}
/** The stone in front of the puzzle. While the puzzle sleeps it shows a sign to touch (`sign`), and then what to do (`glow`). */
const tablets = new Map<string, ReturnType<typeof carve>>();
/** Those that a worker made (old-garden.ts), so that they aren't made again. */
export function keep(says: readonly string[], words: ReturnType<typeof carve>, bits: readonly Shape[]) { tablets.set(says.join(), words); crumbs ??= [...bits]; }
export const tablet = (says: readonly string[]) => { const key = says.join(), made = tablets.get(key) ?? carve(says); tablets.set(key, made); return made; };
function carve(SAYS: readonly string[]) {
  const lean = -0.5, size = 0.125, on = (x: number, y: number, z = 0.092) => V(x, 0.47 + y, 0).add(V(0, 0, z)).applyAxisAngle(V(1, 0, 0), 0).sub(V(0, 0.47, 0)).applyAxisAngle(V(1, 0, 0), lean).add(V(0, 0.47, 0)), wide = Math.max(...SAYS.map(l => longOf(l, size))) + 0.26;
  const solid = [hewn([0, 0.47, 0], [wide, 0.64, 0.17], 301, SLAB, [lean, 0, 0], 0.1, MOSS, 0), hewn([0, 0.14, -0.06], [wide * 0.62, 0.36, 0.3], 303, RING, [0, 0, 0], 0.5), stone([-wide * 0.42, 0.06, 0.12], [0.15, 0.1, 0.13], 305), stone([wide * 0.45, 0.05, 0.06], [0.12, 0.08, 0.11], 308)];
  const glow = SAYS.flatMap((says, i) => letters(says, size).map(({ points, dot }) => { const y = 0.065 - i * 0.215; return line(dot ? [[points[0]![0], points[0]![1] + y + 0.006], [points[1]![0], points[1]![1] + y - 0.006]] : points.map(([x, up]) => [x, up + y] as const), dot ? 0.03 : 0.024, (x, up) => on(x, up)); }));
  const sign = [line(Array.from({ length: 22 }, (_, i) => [Math.sin(i * 0.56) * (0.018 + i * 0.0072), Math.cos(i * 0.56) * (0.018 + i * 0.0072)] as const), 0.036, (x, y) => on(x, y)), line(circle(0, 0, 0.225, 20), 0.028, (x, y) => on(x, y), true)];
  for (const s of [-1, 1]) for (const [i, high] of [0.13, 0.09, 0.05].entries()) sign.push(line([[s * (0.33 + i * 0.13), high], [s * (0.33 + i * 0.13), -high]], 0.03, (x, y) => on(x, y)));
  return { solid: join(solid), glow: join(glow), sign: join(sign) };
}
/** The light that hovers over the stone while the puzzle sleeps, so that people see it from afar. */
export const beacon = () => bare(soft(turned([[0, -0.2], [0.12, 0], [0.12, 0.03], [0, 0.27]], 6, 6), LIGHT));
const mixed = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5; return s - Math.floor(s); };
/** Earth that flies around something that comes up or goes down, `ms` after it began: every second of `many` crumbs, as there are two shapes. `wide`: how far its edge is that way around. */
export const flying = (many: number, k: number, ms: number, { waits, takes }: { waits: number; takes: number }, x: number, z: number, wide: (turn: number) => number) => ms > waits + takes + 900 ? [] : Array.from({ length: many }, (_, i) => i).filter(i => i % 2 === k).flatMap(i => {
  const f = (ms - 250 - mixed(i) * (waits + takes * 0.75)) / (620 + 300 * mixed(i + 3));
  if (f < 0 || f > 1.6) return [];
  const a = i * 2.4 + mixed(i + 7), out = wide(a) + 0.02 + Math.min(1, f) * (0.25 + 0.55 * mixed(i + 1)), y = Math.max(0.03, 4 * f * (1 - f) * (0.35 + 0.5 * mixed(i + 5)));
  return [new THREE.Matrix4().compose(V(x + Math.sin(a) * out, y, z + Math.cos(a) * out), new THREE.Quaternion().setFromEuler(new THREE.Euler(f * 5 * mixed(i), i, Math.min(1, f) * 4)), V(1, 1, 1).multiplyScalar((0.6 + 0.9 * mixed(i + 2)) * Math.min(1, (1.6 - f) * 2)))];
});
/** A crumb of earth, and one with grass on it. Every puzzle and cave has the same. */
let crumbs: Shape[] | null = null;
export const clods = (): readonly Shape[] => crumbs ??= [0, 1].map(k => join([stone([0, 0, 0], [0.11, 0.085, 0.1], 320 + k * 7, [0x5b3c34, 0x8a5f48, 0xb08660], k, [0, 0, 0], 12, [0x3f7a48, 0x6ba552, 0x9cc864])]));
/** What the mice leave behind while magic carries them. */
export const spark = () => bare(soft(new THREE.OctahedronGeometry(0.05, 0), LIGHT));
