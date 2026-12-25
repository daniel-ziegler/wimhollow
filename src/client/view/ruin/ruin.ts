// Builds the old stone ruin once: broken walls, half a gate, rubble, sunken paving and the tablet. rules/features/ruin.ts says where the big parts stand.
import * as THREE from 'three';
import { chance, noise } from '../../../rules/forest';
import { GATE, HEAPS, TABLET, WALLS } from '../../../rules/features/ruin';
import { seeded } from '../../../rules/map';
import { COLORS } from '../palette';
import { bare, join, part, put } from '../shapes';
import { at, cut, Dice, edgeFrom, finish, loose, Marks, ragged, sidesOf, sizeOf, somewhereOn, type Point, type Stone } from './breaking';
import { carved, scribbled } from './carving';
import { letters } from './letters';

type Three = readonly [number, number, number];
type Outline = readonly (readonly [number, number])[];
const { stones, teals } = COLORS;
const between = (a: number, b: number) => new THREE.Color(a).lerp(new THREE.Color(b), 0.5).getHex();
const DUST = 0xb8ab98, GREYS = [stones[2], stones[3], between(stones[2], stones[3]), between(stones[3], DUST), stones[4]] as const;
const CRACK = new THREE.Color(0x4f4560), PIT = new THREE.Color(0x80748a), LICHEN = new THREE.Color(0xc5cb9c);
/** Ages in the stone: darker, greener or paler than it was. */
const STAINS = [0x6b6084, 0x7d8a5e, 0x6f8f5e, 0xc9b98f];

/** A plain block. Breaking it cuts its corners. */
const block = (wide: number, tall: number, deep: number) => new THREE.BoxGeometry(wide, tall, deep);
/** An outline pushed back from z = 0. */
const slab = (outline: Outline, deep: number) => new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), { depth: deep, bevelEnabled: false }).translate(0, 0, -deep);
/** The standing stone behind the tablet's text, 1 wide and 1 tall. */
const MENHIR: Outline = [[-0.5, 0], [0.5, 0], [0.53, 0.34], [0.47, 0.7], [0.5, 0.84], [0.32, 0.9], [0.24, 0.98], [-0.1, 1], [-0.36, 0.96], [-0.46, 0.84], [-0.44, 0.5], [-0.52, 0.3]];

/** How the tablet leans back, and where its front begins. The view and the click on it use these too. */
export const FRONT = { lean: -0.16, y: 0.46, z: 0, wide: 1.6, tall: 1.88 } as const;
/** The text on it: the size of an em, how high its first line stands above the bottom of the front, how far apart the lines are, and how far the stone reaches out in front of FRONT.z. */
export const WORDS = { size: 0.142, first: 1.06, apart: 0.29, out: 0.057 } as const;

export interface RuinShapes {
  solid: THREE.BufferGeometry; glow: THREE.BufferGeometry;
  /** Paving, which lies so flat that shadows fall on it. */
  floor: THREE.BufferGeometry;
  /** Ground heaped against the stones and over the paving. It is painted like the ground around it. */
  earth: THREE.BufferGeometry;
  /** What the tablet says, and the worn scribbles that show in its place until you read it. */
  words: THREE.BufferGeometry; scribbles: THREE.BufferGeometry;
  /** The stone that bears them, by itself, for its white line. */
  bearer: THREE.BufferGeometry;
  /** Climbing leaves of each color. */
  leaves: Map<number, THREE.Matrix4[]>;
}

class Builder {
  readonly dice = new Dice(seeded(1187));
  readonly solids: THREE.BufferGeometry[] = [];
  readonly floors: THREE.BufferGeometry[] = [];
  readonly marks: THREE.BufferGeometry[] = [];
  /** What stands in the ground, as boxes seen from above. */
  readonly feet: THREE.Box3[] = [];
  /** Stones still to be broken and put down. */
  private readonly waiting: (() => void)[] = [];
  *work() { for (const one of this.waiting) { one(); yield; } }

  /** Chips, breaks, splits and cracks a stone that lies around 0, 0, 0. `half`: how likely half of it is gone. */
  private age(whole: Stone, { half = 0.2, split = 0.2, worn = 1 }: Damage): { pieces: THREE.BufferGeometry[]; marks: THREE.BufferGeometry[] } {
    const { dice } = this, box = sizeOf(whole), size = box.getSize(at(0, 0, 0)), least = Math.min(size.x, size.y, size.z), most = Math.max(size.x, size.y, size.z);
    let stone = whole;
    // The top edge: chipped all along, or broken down to half. Pebbles only lose corners.
    if (most > 0.3) {
      const axis = size.x >= size.z || dice.chance(0.3) ? 'x' : 'z', long = size[axis], low = box.min[axis], top = box.max.y, broken = dice.chance(half);
      const line: [number, number][] = [], n = 6, fall = dice.between(0.35, 0.72) * size.y, from = dice.between(0.15, 0.4);
      let deep = 0, chip = 0;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        if (broken) deep = t < from ? 0 : Math.max(deep, fall * Math.min(1, (t - from) / 0.42) * dice.between(0.75, 1.1));
        chip = chip > 0 ? chip * dice.between(0, 0.5) : dice.chance(0.42 * worn) ? dice.between(0.12, 0.32) * Math.min(size.y, 0.4) : 0;
        line.push([low + long * Math.min(1, Math.max(0, t + (i && i < n ? dice.between(-0.05, 0.05) : 0))), top + 0.002 - deep - chip - dice.between(0, 0.012)]);
      }
      stone = ragged(stone, axis, dice.chance(0.5) ? line : line.map(([a, b]) => [2 * low + long - a, b] as [number, number]).reverse());
    }
    // Corners and edges knocked off, some a little and some a lot.
    for (let i = 0, n = 2 + Math.floor(dice.between(0, 3) * worn); i < n; i++) {
      const way = at(dice.either(0.35, 1), dice.chance(0.7) ? dice.between(0.25, 1) : -dice.between(0.3, 1), dice.chance(0.75) ? dice.between(0.25, 1) : -0.7).normalize();
      let far = -1e9, near = 1e9;
      for (const t of stone) for (const p of t.points) { const d = p.dot(way); far = Math.max(far, d); near = Math.min(near, d); }
      stone = cut(stone, way, far - (far - near) * (dice.chance(0.25) ? dice.between(0.18, 0.28) : dice.between(0.07, 0.16)) * worn);
    }
    if (dice.chance(0.6)) {
      const stain = new THREE.Color(dice.pick(STAINS)), much = dice.between(0.08, 0.26), seen = new Map<THREE.Color, THREE.Color>();
      stone = stone.map(t => { if (!seen.has(t.color)) seen.set(t.color, t.color.clone().lerp(stain, much)); return { ...t, color: seen.get(t.color)! }; });
    }
    const pieces = [stone];
    if (most > 0.4 && dice.chance(split)) {
      const way = (size.x >= size.z ? at(1, dice.either(0.15, 0.7), dice.either(0, 0.3)) : at(dice.either(0, 0.3), dice.either(0.15, 0.7), 1)).normalize(), where = dice.between(-0.14, 0.14) * most;
      const one = cut(stone, way, where - 0.012), two = cut(stone, way.clone().negate(), -where - 0.012);
      if (one.length && two.length) {
        const off = way.clone().multiplyScalar(dice.between(0.01, 0.035)).add(at(0, -dice.between(0, 0.025), dice.between(0, 0.05)));
        pieces.splice(0, 1, one, two.map(t => ({ ...t, points: t.points.map(p => p.clone().add(off)) as typeof t.points })));
      }
    }
    const marks = new Marks();
    for (const piece of pieces) {
      const sides = sidesOf(piece).filter(s => s.area > 0.035 && s.normal.y > -0.5 && s.normal.z > -0.5).sort((a, b) => b.area - a.area).slice(0, 3);
      for (const side of sides) {
        if (least > 0.12 && dice.chance(0.62)) {
          const way = dice.between(0, Math.PI * 2);
          marks.crack(side, dice, edgeFrom(side, somewhereOn(side, dice), way), way + Math.PI + dice.either(0, 0.35), dice.between(0.55, 1.15) * Math.min(1, Math.sqrt(side.area) * 1.5), dice.between(0.028, 0.05), CRACK);
        }
        for (let i = 0, n = dice.between(0, 4); i < n; i++) marks.blot(side, dice, dice.between(0.01, 0.024), PIT);
        if (dice.chance(0.22)) { marks.blot(side, dice, dice.between(0.045, 0.075), LICHEN); marks.blot(side, dice, dice.between(0.02, 0.04), LICHEN); }
      }
    }
    const drawn = marks.finish();
    return { pieces: pieces.flatMap(p => finish(p) ?? []), marks: drawn ? [drawn] : [] };
  }

  /** Puts down a stone with its damage. One that reaches the ground gets earth around its foot. */
  lay(...stone: Laying) { this.waiting.push(() => this.set(stone)); }
  private set([shape, color, spot, turn = [0, 0, 0], damage = {}]: Laying) {
    const { pieces, marks } = this.age(loose(shape, color), damage), whole = new THREE.Box3();
    for (const g of pieces) { put(g, spot, turn); g.computeBoundingBox(); whole.union(g.boundingBox!); (damage.floor ? this.floors : this.solids).push(g); }
    for (const g of marks) { put(g, spot, turn); (damage.floor ? this.floors : this.marks).push(g); }
    if (!damage.floor && whole.min.y < 0.1 && whole.max.y > 0.12) this.feet.push(whole);
  }

  /** Rows of cut stone. `top` says how high the wall still stands at each part of its length. */
  wall({ from: [x0, z0], to: [x1, z1] }: { from: readonly [number, number]; to: readonly [number, number] }, top: (t: number) => number, deep = 0.6) {
    const { dice } = this, all = Math.hypot(x1 - x0, z1 - z0), turn = Math.atan2(z0 - z1, x1 - x0), tall = 0.36, long = 0.72;
    for (let row = 0; row < 9; row++) for (let a = row % 2 ? -long / 2 : 0; a < all - 0.05;) {
      const wide = long * dice.between(0.8, 1.2), left = Math.max(0, a), right = all - (a + wide) < 0.22 ? all : a + wide, t = (left + right) / 2 / all, y = (row + 0.5) * tall;
      a = right === all ? all : a + wide;
      if (right - left < 0.14 || y > top(t)) continue;
      const open = y + tall > top(t), out = dice.chance(0.16) ? dice.between(0.05, 0.12) : dice.between(-0.04, 0.04);
      this.lay(block(right - left - 0.012, tall - 0.01, deep), dice.pick(GREYS), [x0 + (x1 - x0) * t + Math.sin(turn) * out, y - 0.03, z0 + (z1 - z0) * t + Math.cos(turn) * out],
        [dice.either(0, 0.03), turn + dice.either(0, 0.045), dice.either(0, open ? 0.07 : 0.025)], { half: open ? 0.8 : 0.36, split: 0.26 });
    }
  }
  /** Wedges of the arch, counted from the right. */
  arch(which: readonly number[], x: number, y: number, z: number) {
    const near = 1.08, thick = 0.56, deep = 0.72, step = Math.PI / 11;
    for (const i of which) this.lay(wedge(near, thick, deep, step), this.dice.pick(GREYS.slice(1)), [x + Math.cos((i + 0.5) * step) * (near + thick / 2), y + Math.sin((i + 0.5) * step) * (near + thick / 2), z], [0, 0, (i + 0.5) * step - Math.PI / 2], { half: 0.35, split: 0.15 });
  }
  /** Rubble, highest in its middle, with small pieces scattered around it. */
  heap([x, z, wide, high, count]: (typeof HEAPS)[number]) {
    const { dice } = this;
    for (let i = 0; i < count; i++) {
      const out = Math.sqrt((i + dice.between(0, 1)) / count), a = dice.between(0, 6.283), s = dice.between(0.16, 0.3) + (i % 4 ? 0 : 0.16);
      this.lay(block(s * dice.between(1, 1.6), s * dice.between(0.6, 1), s), dice.pick(GREYS), [x + Math.cos(a) * out * wide, high * (1 - out) * dice.between(0.75, 1) + s * 0.12, z + Math.sin(a) * out * wide * 0.85], [dice.either(0, 0.6), dice.between(0, 6.2), dice.either(0, 0.6)], { half: 0.3, split: 0.1 });
    }
    for (let i = 0; i < count * 0.4; i++) {
      const a = dice.between(0, 6.283), out = wide * dice.between(1, 1.5), s = dice.between(0.08, 0.17);
      this.lay(block(s * 1.4, s, s), dice.pick(GREYS), [x + Math.cos(a) * out, s * 0.15, z + Math.sin(a) * out * 0.85], [dice.either(0, 0.5), a * 3, dice.either(0, 0.5)], { half: 0, split: 0 });
    }
  }
}
type Laying = [shape: THREE.BufferGeometry, color: number, spot: Three, turn?: Three, damage?: Damage & { floor?: boolean }];
interface Damage { half?: number; split?: number; worn?: number }
/** One stone of an arch, standing upright around its own middle. */
function wedge(near: number, thick: number, deep: number, angle: number) {
  const P = (a: number, r: number) => [Math.sin(a) * r, Math.cos(a) * r - near - thick / 2] as const, h = angle / 2 - 0.008;
  return slab([P(-h, near), P(h, near), P(h, near + thick), P(0, near + thick * 1.02), P(-h, near + thick)], deep).translate(0, 0, deep / 2);
}

function tablet(b: Builder, glow: THREE.BufferGeometry[]) {
  const { dice } = b, { lean, y, z, wide, tall } = FRONT, place = (g: THREE.BufferGeometry, up = 0, out = 0) => put(g.translate(0, up, out), [0, y, z], [lean, 0, 0]);
  b.lay(block(2.7, 0.18, 1.95), stones[2], [0, 0.06, 0.05], [0.012, 0, -0.015], { half: 0, split: 1, worn: 0.35 });
  b.lay(block(1.98, 0.32, 0.98), stones[3], [0, 0.3, -0.12], [0, 0, 0.008], { half: 0, split: 0, worn: 0.4 });
  // One upper corner is gone, and the edges are chipped, but nothing broke where the words are.
  const gone: Outline = [[-1.2, 2.02], [-0.5, 2.04], [-0.42, 1.98], [-0.34, 2.03], [0.1, 2.05], [0.22, 1.94], [0.33, 1.96], [0.45, 1.76], [0.6, 1.72], [0.68, 1.5], [0.8, 1.47], [0.86, 1.2], [1.2, 1.1]];
  const back = ragged(loose(slab(MENHIR.map(([u, v]) => [u * 1.92, v * 2.04]), 0.38), stones[2]), 'x', gone);
  const face = ragged(loose(slab(MENHIR.map(([u, v]) => [u * wide, 0.06 + v * tall]), 0.05).translate(0, 0, 0.05), stones[4]), 'x', gone.map(([u, v]) => [u - 0.04, v - 0.07]));
  let front = face;
  for (const [nx, ny, d] of [[-0.85, 0.5, 1.3], [-0.95, -0.35, 0.735], [0.8, -0.6, 0.6], [-0.7, -0.7, 0.53]] as const) front = cut(front, at(nx, ny, 0.25).normalize(), d);
  const standing = [back, front].flatMap(part => { const done = finish(part); return done ? [place(done)] : []; });
  b.solids.push(...standing);
  const bearer = join(standing.map(g => g.clone()));
  // Cracks run in from the edges and stop short of the words.
  const marks = new Marks(), side = sidesOf(front).filter(s => s.normal.z > 0.9).sort((a, c) => c.area - a.area)[0]!;
  for (const [x, up, out, long, thick] of [[-0.5, 1.45, 2.7, 0.42, 0.042], [-0.66, 0.75, 3.3, 0.24, 0.03], [0.62, 0.3, -0.3, 0.3, 0.04], [0.5, 1.4, 0.9, 0.34, 0.044], [-0.35, 0.12, -1.7, 0.2, 0.034], [0.2, 0.1, -1.4, 0.16, 0.03]] as const)
    marks.crack(side, dice, edgeFrom(side, [x, up], out), out + Math.PI, long, thick, CRACK, 3);
  for (let i = 0; i < 26; i++) marks.blot(side, dice, dice.between(0.008, 0.02), new THREE.Color(0xcbbd9f));
  for (const size of [0.07, 0.04, 0.05]) marks.blot(side, dice, size, new THREE.Color(0xd3d3a8));
  const scars = marks.finish();
  if (scars) b.marks.push(place(scars));
  const lift = side.flat + 0.007, { size } = WORDS, lines = TABLET.map((text, i) => ({ shapes: letters(text, size), up: WORDS.first - i * WORDS.apart }));
  const words = place(carved(lines, size * 0.075), 0, lift), scribbles = place(scribbled(new Dice(seeded(77)), lines.map(({ shapes, up }) => {
    const across = new THREE.Box2().setFromPoints(shapes.flatMap(s => s.getPoints(2)));
    return { from: across.min.x, to: across.max.x, up };
  }), size * 0.5), 0, lift);
  b.marks.push(place(bare(part(new THREE.RingGeometry(0.115, 0.135, 28), stones[1])), 1.62, lift));
  glow.push(place(part(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 8).rotateX(Math.PI / 2), teals[2]), 1.62, side.flat));
  // The corner that broke off lies beside it.
  b.lay(slab([[0, 0], [0.5, 0.06], [0.46, 0.36], [0.2, 0.43], [-0.04, 0.24]], 0.34).translate(-0.23, -0.2, 0.17), stones[2], [1.42, 0.2, 0.75], [-1.25, 0.5, 0.1], { half: 0, split: 0 });
  return { words, scribbles, bearer };
}

const wave = (x: number, y: number, z: number) => Math.sin(x * 1.7 + z * 0.8 + 0.4) + Math.sin(z * 1.9 - y * 1.1 + 2) + Math.sin(y * 1.6 + x * 0.9 + 4);
const isTablet = (p: Point) => Math.abs(p.x) < 1 && p.y > 0.3 && p.z > -0.55 && p.z < 1;

/** The points that go around all others, seen from above, with those very close together left out. */
function around(points: readonly Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.z - b.z), turn = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
  const half = (list: Point[]) => { const out: Point[] = []; for (const p of list) { while (out.length > 1 && turn(out.at(-2)!, out.at(-1)!, p) <= 1e-7) out.pop(); out.push(p); } return out.slice(0, -1); };
  const loop = [...half(sorted), ...half(sorted.reverse())];
  return loop.filter((p, i) => p.distanceTo(loop[(i + 1) % loop.length]!) > 0.03);
}
/** Cushions of moss on stones that nothing lies on. */
function moss(b: Builder) {
  const { dice, solids } = b, boxes = solids.map(g => { g.computeBoundingBox(); return g.boundingBox!; });
  return solids.flatMap((g, i) => {
    const box = boxes[i]!, size = box.getSize(at(0, 0, 0)), middle = box.getCenter(at(0, 0, 0)), most = Math.max(size.x, size.y, size.z);
    if (most < 0.26 || most > 1.5 || isTablet(middle) || !dice.chance(wave(middle.x, middle.y, middle.z) > 0.1 ? 0.42 : 0.13)) return [];
    const over = at(middle.x, box.max.y + 0.1, middle.z);
    if (boxes.some((o, j) => j !== i && o.containsPoint(over))) return [];
    const top = sidesOf(loose(g)).filter(s => s.normal.y > 0.88 && s.area > 0.03).flatMap(s => s.triangles.map(t => t.map(p => s.u.clone().multiplyScalar(p.x).addScaledVector(s.v, p.y).addScaledVector(s.normal, s.flat)) as [Point, Point, Point]));
    if (!top.length) return [];
    // One cushion over all of it, whatever cuts the stone has there.
    const rim = around(top.flat()), heart = rim.reduce((sum, p) => sum.add(p), at(0, 0, 0)).divideScalar(rim.length), color = new THREE.Color(dice.pick([0x82bc5c, 0x67a457, 0x74ad58, 0x5b9a50])), cover: Stone = [];
    const grown = (p: Point, wider: number, up: number) => p.clone().sub(heart).multiplyScalar(wider).add(heart).add(at(0, up, 0)), high = (p: Point) => grown(p, 1.04, 0.05), low = (p: Point) => grown(p, 1.07, -0.04 - 0.1 * Math.abs(Math.sin(p.x * 13 + p.z * 11)));
    rim.forEach((p, k) => {
      const q = rim[(k + 1) % rim.length]!, m = p.clone().lerp(q, 0.5);
      for (const [a, c] of [[p, m], [m, q]] as const) cover.push({ points: [heart.clone().add(at(0, 0.07, 0)), high(c), high(a)], color }, { points: [high(a), high(c), low(c)], color }, { points: [high(a), low(c), low(a)], color });
    });
    return finish(cover) ?? [];
  });
}

const GREENS = [0x3a8152, 0x4f9450, 0x67a457] as const;
/** Ivy in patches over every surface, and a vine that hangs from the broken arch. */
function ivy(b: Builder) {
  const { dice } = b, leaves = new Map<number, THREE.Matrix4[]>(GREENS.map(c => [c, []]));
  const leaf = (p: Point, facing: Point, size: number) => {
    const out = facing.clone().add(at(dice.either(0, 0.3), dice.between(0, 0.45), dice.either(0, 0.3))).normalize(), right = at(dice.either(0, 0.6), -1, dice.either(0, 0.3)).cross(out).normalize(), up = out.clone().cross(right), s = size * dice.between(0.75, 1.25);
    leaves.get(dice.pick(GREENS))!.push(new THREE.Matrix4().makeBasis(right, up, out).scale(at(s, s, s)).setPosition(p.clone().addScaledVector(out, 0.02)));
  };
  const surface: { upTo: number; points: [Point, Point, Point]; normal: Point }[] = [];
  let area = 0;
  for (const g of b.solids) for (const { points } of loose(g)) {
    const normal = points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])), size = normal.length() / 2;
    if (size < 1e-4 || normal.normalize().y < -0.2 || normal.z < -0.5) continue;
    surface.push({ upTo: area += size, points, normal });
  }
  for (let i = 0, n = Math.min(1400, area * 15); i < n; i++) {
    const at0 = dice.between(0, area);
    let low = 0, high = surface.length - 1;
    while (low < high) { const m = (low + high) >> 1; if (surface[m]!.upTo < at0) low = m + 1; else high = m; }
    const { points: [p, q, r], normal } = surface[low]!;
    let s = dice.between(0, 1), t = dice.between(0, 1);
    if (s + t > 1) { s = 1 - s; t = 1 - t; }
    const spot = p.clone().addScaledVector(q.clone().sub(p), s).addScaledVector(r.clone().sub(p), t);
    if (!isTablet(spot) && wave(spot.x, spot.y, spot.z) + (spot.y < 0.7 ? 0.3 : 0) > 0.95) leaf(spot, normal, 0.19);
  }
  const hanging = (count: number, wide: number, line: readonly Three[], facing: Point) => {
    const curve = new THREE.CatmullRomCurve3(line.map(p => at(...p)));
    for (let i = 0; i < count; i++) { const t = dice.between(0, 1) ** 1.15; leaf(curve.getPoint(t).add(at(dice.either(0, wide) * (1.15 - t * 0.75), dice.either(0, 0.05), 0)), facing, 0.18); }
  };
  hanging(46, 0.2, [[1.75, 2.3, -1.6], [1.5, 2.9, -1.6], [1, 3.4, -1.6], [0.62, 3.45, -1.6]], at(0, 0.2, 1));
  hanging(30, 0.13, [[0.6, 3.45, -1.62], [0.62, 3, -1.6], [0.55, 2.6, -1.6], [0.62, 2.15, -1.6]], at(0, 0, 1));
  hanging(26, 0.08, [[0.86, 1.65, -0.3], [0.94, 1.2, -0.1], [0.95, 0.75, 0], [0.9, 0.45, 0.15]], at(0.2, 0, 1));
  return leaves;
}

/** The ground around the ruin rises unevenly against every stone that stands in it, and creeps over the paving. */
function earth(b: Builder) {
  const step = 0.1, x0 = -5.3, z0 = -3.2, across = 106, down = 68, high = new Float32Array(across * down), spots: number[] = [], faces: number[] = [];
  for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
    const x = x0 + i * step, z = z0 + j * step, rough = noise(x * 2.1 + 40, z * 2.1 + 40, 3), fine = noise(x * 6 + 40, z * 6 + 40, 4);
    let most = Math.min(0.15, (rough - 0.58) * 0.75); // patches that lie over the paving
    for (const { min, max } of b.feet) {
      const off = Math.hypot(Math.max(min.x - x, 0, x - max.x), Math.max(min.z - z, 0, z - max.z)), reach = 0.24 + 0.46 * rough;
      if (off < reach) { const t = 1 - off / reach; most = Math.max(most, (0.08 + 0.42 * rough * rough + 0.13 * fine) * Math.min(1, (max.y - Math.max(0, min.y)) * 3.2) * t * t * (3 - 2 * t)); }
    }
    const edge = Math.min(1, Math.max(0, Math.min(i, j, across - 1 - i, down - 1 - j) / 4));
    // The way up to the tablet stays clear.
    if (Math.abs(x) < 1.35 && z > 0.5 && z < 1.05) most = Math.min(most, 0.12);
    high[j * across + i] = most * edge - 0.02;
    spots.push(x, high[j * across + i]!, z);
  }
  for (let j = 0; j < down - 1; j++) for (let i = 0; i < across - 1; i++) {
    const a = j * across + i, corners = [a, a + 1, a + across, a + across + 1];
    if (corners.some(c => high[c]! > 0.001)) faces.push(a, a + across, a + 1, a + 1, a + across, a + across + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  g.setIndex(faces);
  return g;
}

/** Builds it bit by bit: go on with it a little in every frame, so that the game never stands still. */
export function* buildRuin(): Generator<void, RuinShapes> {
  const b = new Builder(), { dice } = b, glow: THREE.BufferGeometry[] = [];
  // Paving, lost toward its edges and here and there in the middle.
  for (let i = -3; i <= 3; i++) for (let j = -2; j <= 3; j++) {
    const x = i * 0.98 + (j % 2 ? -0.2 : 0.12), z = j * 0.9;
    if (Math.abs(i) / 3.4 + Math.max(0, j) / 3.6 > dice.between(1, 1.35) || (Math.abs(x) < 1 && Math.abs(z) < 0.8) || chance(i + 20, j + 20, 5) < 0.09) continue;
    b.lay(block(0.94 + dice.either(0, 0.04), 0.1, 0.86), dice.pick(GREYS.slice(0, 4)), [x, 0.015 + dice.either(0, 0.02), z], [dice.either(0, 0.03), dice.either(0, 0.05), dice.either(0, 0.03)], { half: 0, split: 0.45, worn: 1.1, floor: true });
  }
  b.wall(WALLS.left, t => 0.55 + t * 1.7 + Math.sin((1 - t) * 9) * 0.25);
  b.wall(WALLS.right, t => 3.1 - t * 0.6 + (t > 0.7 ? 0.35 : 0) - (Math.abs(t - 0.58) < 0.1 ? 0.8 : 0));
  b.wall(WALLS.side, t => 2.2 - t * 1.7 - (Math.abs(t - 0.45) < 0.14 ? 0.6 : 0), 0.56);
  for (const s of [-1, 1]) {
    b.lay(block(0.92, 0.36, 0.98), stones[2], [s * GATE.x, 0.13, GATE.z], [0, 0, s * 0.02], { half: 0.1, split: 0.3 });
    // The left one leans.
    const lean = s < 0 ? 0.08 : 0;
    for (let i = 0; i < 4; i++) b.lay(block(0.74 - (i % 2) * 0.06, 0.42, 0.78), dice.pick(GREYS), [s * GATE.x - lean * (0.55 + i * 0.43) + dice.either(0, 0.03), 0.52 + i * 0.43, GATE.z], [0, dice.either(0, 0.06), lean], { half: 0.3, split: 0.3 });
    b.lay(block(0.98, 0.2, 0.98), stones[4], [s * GATE.x - lean * 2.2, 2.13, GATE.z], [0, dice.either(0, 0.05), lean], { half: 0.6, split: 0.2 });
  }
  b.arch([0, 1, 2, 3], 0.02, 2.24, GATE.z); b.arch([10], -0.3, 2.22, GATE.z);
  // Three wedges and the top stone, where they fell. All of them sank in.
  for (const [x, y, z, a, tip] of [[-1.75, 0.16, -0.95, 2.5, 1.2], [-2.85, 0.5, -0.7, 1.1, 0.7], [1.85, 0.14, 0.8, 2, 1.35]] as const) b.lay(wedge(1.08, 0.56, 0.72, Math.PI / 11), dice.pick(GREYS), [x, y, z], [tip, a, 0.35], { half: 0.6, split: 0.3 });
  b.lay(slab([[-0.2, -0.39], [0.2, -0.39], [0.29, 0.39], [-0.29, 0.39]], 0.84).translate(0, 0, 0.42), stones[4], [-2.15, 0.26, 0.4], [-0.95, 0.5, -0.25], { half: 0.4, split: 0 });
  for (const heap of HEAPS) b.heap(heap);
  // Steps behind the side wall that lead nowhere now.
  for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) if (i < 3 || k) b.lay(block(0.62, 0.3 * (i + 1), 0.42), dice.pick(GREYS), [4.02 + k * 0.6, 0.15 * (i + 1) - 0.05, 0.8 - i * 0.43], [0, dice.either(0, 0.06), dice.either(0, 0.03)], { half: 0.35, split: 0.25 });
  for (const [x, z, s] of [[-3.3, 0.6, 0.5], [-2.7, 1.7, 0.36], [-4.1, -0.9, 0.42], [3, 2.6, 0.4], [-1.6, 2.2, 0.3], [2.3, 1.5, 0.28], [2.6, 0.1, 0.42]] as const)
    b.lay(block(s * 1.3, s * 0.8, s), dice.pick(GREYS), [x, s * 0.18, z], [dice.either(0.1, 0.35), dice.between(0, 3), dice.either(0.1, 0.35)], { half: 0.6, split: 0.25 });
  const carving = tablet(b, glow);
  yield* b.work();
  yield;
  const leaves = ivy(b);
  yield;
  const cushions = moss(b);
  yield;
  const solid = join([...b.solids, ...cushions, ...b.marks]);
  yield;
  return { solid, glow: join(glow), floor: join(b.floors), earth: earth(b), leaves, ...carving };
}
/** One small ivy leaf, folded nowhere, with its stalk up. */
export function leafShape(color: number) {
  const s = new THREE.Shape();
  s.moveTo(0, -0.5); s.bezierCurveTo(0.3, -0.55, 0.62, -0.25, 0.42, 0.05); s.bezierCurveTo(0.3, 0.28, 0.1, 0.35, 0, 0.62); s.bezierCurveTo(-0.1, 0.35, -0.3, 0.28, -0.42, 0.05); s.bezierCurveTo(-0.62, -0.25, -0.3, -0.55, 0, -0.5);
  return part(new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false, curveSegments: 2 }), color);
}
