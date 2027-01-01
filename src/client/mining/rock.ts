// A rock that comes apart. Its surface is cut into cells beforehand. Cracks run along their edges, so a rock always breaks where people saw it crack.
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { seeded } from '../../rules/map';
import type { Ore } from '../../rules/mining';
import { DAWN, NIGHT, ROSE } from '../view/gear/dawnsilver';
import { Batch } from '../view/ink';
import { rockShape } from '../view/forest/rocks';
import { crystal, fine, part, put } from '../view/shapes';

/** The colors of what is inside, and whether every blow rings like a small bell. */
export const TINTS: Record<Ore, { deep: number; main: number; pale: number; rings: boolean }> = {
  stone: { deep: 0x8f8792, main: 0xb9b0b0, pale: 0xe4dccf, rings: false },
  amber: { deep: 0xc8641c, main: 0xf59f2c, pale: 0xffdf86, rings: false },
  dawnsilver: { deep: DAWN.body, main: DAWN.light, pale: DAWN.edge, rings: true },
  rose_quartz: { deep: ROSE.deep, main: ROSE.main, pale: ROSE.pale, rings: true },
  nightglass: { deep: NIGHT.deep, main: NIGHT.main, pale: NIGHT.pale, rings: true },
};

const CELLS = 13, DETAIL = 9, FAR_IN = 0.78;
/** From the ground to the camera, which never turns. */
export const TO_CAMERA = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(50), THREE.MathUtils.degToRad(42));
const DUSK = [0x9c9bb4, 0x8886a3, 0x777494].map(c => new THREE.Color(c)), WARM = [0xcfae8c, 0xbd997f, 0xa98676].map(c => new THREE.Color(c)), STONE = [0xc4b8ab, 0xb4a8a6, 0xa59aa0].map(c => new THREE.Color(c)), PINK = [0xd6b3b4, 0xc49dab, 0xae88a0].map(c => new THREE.Color(c)), DARK = [0x5f6276, 0x4d5064, 0x3d4053].map(c => new THREE.Color(c)), MOSS = [0x86b04e, 0x6f9d48].map(c => new THREE.Color(c)), BLUE = [0x5fa3ab, 0x3f7a90].map(c => new THREE.Color(c)), FRESH = [0xe6d9ba, 0xd8c9ae].map(c => new THREE.Color(c));

/** What the outside of each is made of, and how many crystals show there: one for every so many corners, and at most so many. */
const OUTSIDE: Record<Ore, { tones: readonly THREE.Color[]; every: number; most: number }> = {
  stone: { tones: STONE, every: 3, most: 0 }, amber: { tones: WARM, every: 3, most: 3 }, dawnsilver: { tones: DUSK, every: 2, most: 5 }, rose_quartz: { tones: PINK, every: 2, most: 7 }, nightglass: { tones: DARK, every: 2, most: 7 },
};

export interface Shell { cell: number; batch: Batch; middle: THREE.Vector3; size: number }
/** Everything about one kind of rock that is worked out ahead. */
export class RockKind {
  readonly at: THREE.Vector3[] = []; readonly out: THREE.Vector3[] = [];
  /** Edges between two cells, which can crack, and for each corner on one, the corners beside it. */
  readonly seams: { a: number; b: number; cells: readonly [number, number] }[] = [];
  readonly beside = new Map<number, number[]>();
  readonly cellsAt = new Map<number, Set<number>>();
  /** The cells that fall off before the rest, one after the other. */
  readonly first: number[] = [];
  /** The rock with none, one or both of those gone. */
  readonly bodies: { solid: Batch; glow: Batch }[] = [];
  readonly shells: Shell[] = [];
  high = 0;
  private readonly sides: [number, number, number][] = []; private readonly cellOf: number[] = [];
  private readonly heart = new THREE.Vector3();

  /** Makes one in small parts, because all of it at once stopped the picture for up to 0.1 seconds. */
  static *slowly(seed: number, ore: Ore, size: readonly [number, number, number], blue = false): Generator<void, RockKind> { const kind = new RockKind(seed, ore, blue); yield* kind.make(size); return kind; }
  private constructor(readonly seed: number, readonly ore: Ore, private readonly blue: boolean) {}
  private *make(size: readonly [number, number, number]): Generator<void> {
    const { seed } = this;
    const random = seeded(seed), shape = rockShape({ size, seed, turn: seed, chips: 7, ledges: 1, flat: 0.4 }, DETAIL), p = shape.getAttribute('position'), n = shape.getAttribute('normal'), index = shape.index!;
    for (let i = 0; i < p.count; i++) { this.at.push(new THREE.Vector3().fromBufferAttribute(p, i)); this.out.push(new THREE.Vector3().fromBufferAttribute(n, i)); }
    this.high = Math.max(...this.at.map(v => v.y));
    this.heart.set(0, this.high * 0.36, 0);
    yield;
    // The middles of the cells lie evenly around it, each a little off its place.
    const seeds = Array.from({ length: CELLS }, (_, i) => {
      const y = 0.96 - 1.12 * i / (CELLS - 1), a = i * 2.39996 + random() * 0.5, r = Math.sqrt(Math.max(0, 1 - y * y));
      return new THREE.Vector3(Math.sin(a) * r + (random() - 0.5) * 0.3, y, Math.cos(a) * r + (random() - 0.5) * 0.3).normalize();
    }), way = new THREE.Vector3();
    const edges = new Map<string, number>();
    for (let i = 0; i < index.count; i += 3) {
      const side = [index.getX(i), index.getX(i + 1), index.getX(i + 2)] as [number, number, number];
      if (side.every(k => this.at[k]!.y < -0.1)) continue;
      way.set(0, 0, 0); for (const k of side) way.add(this.at[k]!);
      way.divideScalar(3).sub(this.heart).normalize();
      const cell = seeds.reduce((best, s, k) => (s.dot(way) > seeds[best]!.dot(way) ? k : best), 0), t = this.sides.length;
      this.sides.push(side); this.cellOf.push(cell);
      for (let k = 0; k < 3; k++) {
        const a = side[k]!, b = side[(k + 1) % 3]!, key = a < b ? `${a} ${b}` : `${b} ${a}`, other = edges.get(key);
        if (other === undefined) { edges.set(key, t); continue; }
        const cells = [this.cellOf[other]!, cell] as const;
        if (cells[0] === cells[1]) continue;
        this.seams.push({ a, b, cells });
        for (const [from, to] of [[a, b], [b, a]] as const) {
          this.beside.set(from, [...(this.beside.get(from) ?? []), to]);
          const at = this.cellsAt.get(from) ?? new Set(); this.cellsAt.set(from, at.add(cells[0]).add(cells[1]));
        }
      }
    }
    yield;
    // The cells are cut out of small triangles, so their edges begin as little stairs. This straightens them.
    for (let round = 0; round < 3; round++) {
      const was = new Map([...this.beside.keys()].map(k => [k, this.at[k]!.clone()]));
      for (const [k, near] of this.beside) if (this.cellsAt.get(k)!.size === 2 && near.length >= 2) this.at[k]!.lerp(way.set(0, 0, 0).add(was.get(near[0]!)!).add(was.get(near[1]!)!).divideScalar(2), 0.55);
    }
    // What falls off first is where everyone sees it, and not twice in one place.
    const front = seeds.map((s, i) => ({ i, s, seen: s.dot(TO_CAMERA) })).filter(c => this.cellOf.includes(c.i)).sort((a, b) => b.seen - a.seen);
    const one = front[1]!, two = front.slice(2).find(c => c.s.dot(one.s) < 0.55) ?? front[2]!;
    this.first.push(one.i, two.i);
    const tones = this.paint(random);
    for (let gone = 0; gone <= this.first.length; gone++) { yield; this.bodies.push(this.body(this.first.slice(0, gone), tones, random)); }
    for (let c = 0; c < CELLS; c++) if (this.cellOf.includes(c)) { yield; this.shells.push(this.shell(c, tones)); }
  }
  /** Every flat side has a tone of its own, and some moss grows on the top. */
  private paint(random: () => number) {
    const tones = new Map<string, THREE.Color>(), a = new THREE.Vector3(), b = new THREE.Vector3(), moss = new THREE.Vector3(random() - 0.5, this.high * 0.95, -0.3 - random() * 0.3), wide = 0.34 + random() * 0.2;
    return this.sides.map(([i, j, k]) => {
      a.copy(this.at[j]!).sub(this.at[i]!).cross(b.copy(this.at[k]!).sub(this.at[i]!)).normalize();
      const key = a.toArray().map(v => Math.round(v * 2)).join();
      if (!tones.has(key)) tones.set(key, OUTSIDE[this.ore].tones[Math.floor(random() * STONE.length)]!);
      const m = this.at[i]!, near = Math.hypot(m.x - moss.x, (m.y - moss.y) * 1.3, m.z - moss.z) + 0.05 * Math.sin(m.x * 23 + m.z * 31);
      return near < wide ? (this.blue ? BLUE : MOSS)[near < wide * 0.6 ? 0 : 1]! : tones.get(key)!;
    });
  }
  private inner(k: number, to = new THREE.Vector3()) { return to.copy(this.at[k]!).sub(this.heart).multiplyScalar(FAR_IN).add(this.heart); }
  private made(points: THREE.Vector3[], colors: THREE.Color[]) {
    const at = new Float32Array(points.length * 3); points.forEach((p, i) => p.toArray(at, i * 3));
    const shape = part(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(at, 3)), 0xffffff), color = shape.getAttribute('color');
    colors.forEach((c, i) => { for (let k = 0; k < 3; k++) color.setXYZ(i * 3 + k, c.r, c.g, c.b); });
    return fine(shape, 0.8);
  }
  private body(gone: readonly number[], tones: readonly THREE.Color[], random: () => number) {
    const points: THREE.Vector3[] = [], colors: THREE.Color[] = [], floor: THREE.Vector3[] = [], shine: THREE.Color[] = [], { deep, main, pale } = TINTS[this.ore], lights = [main, pale, deep, main, pale].map(c => new THREE.Color(c)), spots = Array.from({ length: 26 }, () => new THREE.Vector3(random() - 0.5, random() - 0.2, random() - 0.5).normalize()), way = new THREE.Vector3();
    this.sides.forEach((side, i) => {
      if (!gone.includes(this.cellOf[i]!)) { points.push(...side.map(k => this.at[k]!)); colors.push(tones[i]!); return; }
      floor.push(...side.map(k => this.inner(k))); way.copy(this.at[side[0]]!).add(this.at[side[1]]!).add(this.at[side[2]]!).divideScalar(3).sub(this.heart).normalize();
      // In a few big patches, like the sides of a crystal.
      shine.push(lights[spots.reduce((best, v, k) => (v.dot(way) > spots[best]!.dot(way) ? k : best), 0) % 5]!);
    });
    for (const { a, b, cells } of this.seams) {
      const [p, q] = cells.map(c => gone.includes(c));
      if (p === q) continue;
      // It faces the hole. a to b runs along the second cell the way its sides go round.
      const A = this.at[a]!, B = this.at[b]!, C = this.inner(b), D = this.inner(a);
      if (q) points.push(A, B, C, A, C, D); else points.push(A, C, B, A, D, C);
      colors.push(FRESH[0]!, FRESH[1]!);
    }
    // Bits of what is inside show on the outside, so that you know what you are about to get.
    const nubs = [...this.cellsAt].filter(([k, cells]) => cells.size > 2 && this.out[k]!.dot(TO_CAMERA) > 0.25 && this.at[k]!.y > 0.15).map(([k]) => k), glow = [this.made(floor, shine)].filter(() => floor.length);
    for (const k of nubs.filter((_, i) => i % OUTSIDE[this.ore].every === 1).slice(0, OUTSIDE[this.ore].most)) {
      const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.out[k]!), 'YXZ'), at = this.at[k]!.clone().addScaledVector(this.out[k]!, -0.05);
      for (const [i, [x, tall, lean]] of ([[0, 0.27, 0], [0.085, 0.19, 0.5], [-0.075, 0.16, -0.55]] as const).entries()) glow.push(part(put(put(crystal(0.062, tall), [x, 0, 0], [0, i, -lean]), at.toArray() as [number, number, number], [turn.x, turn.y, turn.z]), i === 1 ? deep : i ? main : pale));
    }
    return { solid: new Batch(this.made(points, colors)), glow: new Batch(merge(glow), true) };
  }
  /** One cell as a solid piece with a few big sides, around its own middle: weathered outside, and fresh where it broke. */
  private shell(cell: number, tones: readonly THREE.Color[]): Shell {
    const mine = this.sides.map((_, i) => i).filter(i => this.cellOf[i] === cell), corners = [...new Set(mine.flatMap(i => this.sides[i]!))], middle = corners.reduce((m, k) => m.add(this.at[k]!), new THREE.Vector3()).divideScalar(corners.length), out = middle.clone().sub(this.heart).normalize();
    // The corners that stick out most in each of these directions, and the same ones further in.
    const across = new THREE.Vector3(0, 1, 0).cross(out); if (across.lengthSq() < 0.01) across.set(1, 0, 0); across.normalize();
    const up = out.clone().cross(across), way = new THREE.Vector3(), points: THREE.Vector3[] = [];
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2 + cell; way.copy(across).multiplyScalar(Math.sin(a)).addScaledVector(up, Math.cos(a));
      const k = corners.reduce((best, c) => (this.at[c]!.dot(way) > this.at[best]!.dot(way) ? c : best));
      points.push(this.at[k]!.clone().lerp(middle, 0.06), this.at[k]!.clone().lerp(middle, 0.42).lerp(this.heart, 0.42));
    }
    points.push(this.at[corners.reduce((best, c) => (this.at[c]!.dot(out) > this.at[best]!.dot(out) ? c : best))]!.clone());
    return this.solid(cell, points, middle, out, tones[mine[0]!]!);
  }
  private solid(cell: number, points: THREE.Vector3[], middle: THREE.Vector3, out: THREE.Vector3, tone: THREE.Color): Shell {
    const at = new ConvexGeometry(points.map(p => p.sub(middle))).getAttribute('position'), list = Array.from({ length: at.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(at, i)), colors: THREE.Color[] = [], n = new THREE.Vector3(), e = new THREE.Vector3();
    for (let i = 0; i < list.length; i += 3) { n.subVectors(list[i + 1]!, list[i]!).cross(e.subVectors(list[i + 2]!, list[i]!)).normalize(); const d = n.dot(out); colors.push(d > 0.45 ? tone : FRESH[d > -0.2 ? 0 : 1]!); }
    return { cell, batch: new Batch(this.made(list, colors)), middle, size: Math.max(...points.map(p => p.length())) };
  }
  /** The corners of the cracks from one to another, in order, without crossing a hole. */
  path(from: number, to: number, gone: readonly number[]): number[] {
    const before = new Map<number, number>([[from, -1]]), wait = [from];
    while (wait.length && !before.has(to)) {
      const k = wait.shift()!;
      for (const next of this.beside.get(k) ?? []) if (!before.has(next) && !(gone.length && [...this.cellsAt.get(next)!].some(c => gone.includes(c)) && next !== to)) { before.set(next, k); wait.push(next); }
    }
    const way: number[] = [];
    if (!before.has(to)) return [from];
    for (let k = to; k >= 0; k = before.get(k)!) way.unshift(k);
    return way;
  }
  /** Every corner within so many steps along the cracks, and how many steps away it is. */
  around(from: number, steps: number): Map<number, number> {
    const far = new Map([[from, 0]]);
    for (const [k, d] of far) if (d < steps) for (const next of this.beside.get(k) ?? []) if (!far.has(next)) far.set(next, d + 1);
    return far;
  }
  /** The corner of a crack that is nearest to a point of the rock. */
  nearest(to: THREE.Vector3) { let best = -1, least = Infinity; for (const k of this.beside.keys()) { const d = this.at[k]!.distanceTo(to); if (d < least) { least = d; best = k; } } return best; }
}
/** Shapes that all come from `part`. */
function merge(shapes: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const all = shapes.map(s => (s.index ? s.toNonIndexed() : s)), whole = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color', 'aOut']) {
    const lists = all.map(s => s.getAttribute(name).array as Float32Array), to = new Float32Array(lists.reduce((sum, l) => sum + l.length, 0));
    lists.reduce((from, l) => { to.set(l, from); return from + l.length; }, 0);
    whole.setAttribute(name, new THREE.BufferAttribute(to, 3));
  }
  return whole;
}

const MOST = 700;
/** The cracks that one rock shows: a dark gap, and light from inside along its middle. */
export class Cracks {
  readonly group = new THREE.Group();
  /** How far open each corner is, from 0 to 1, how far it will be, and when it starts. */
  private open = new Map<number, { now: number; to: number; at: number }>();
  private readonly gap = lineMesh(0x2b2440, 1); private readonly light = lineMesh(0xffffff, 2);
  private changed = true;
  constructor(private kind: RockKind) { this.group.add(this.gap, this.light); this.reset(kind); }
  reset(kind: RockKind) { this.kind = kind; this.open.clear(); (this.light.material as THREE.MeshBasicMaterial).color.set(TINTS[kind.ore].pale); this.changed = true; }
  /** The color of the light in them. */
  tint(color: number) { (this.light.material as THREE.MeshBasicMaterial).color.set(color); }
  /** Opens a corner this far, at this moment. */
  crack(corner: number, to: number, at: number) { const o = this.open.get(corner); if (o) { if (to > o.to) { o.to = to; o.at = Math.min(o.at, at); } } else this.open.set(corner, { now: 0, to, at }); }
  all(at: number, to: number) { for (const k of this.kind.beside.keys()) this.crack(k, to, at); }
  /** wide: how wide a crack is that is all the way open, in tiles. shine: how much of it is light, from 0 to 1. */
  frame(now: number, seconds: number, gone: readonly number[], wide: number, shine: number) {
    for (const o of this.open.values()) if (now >= o.at && o.now < o.to) { o.now = Math.min(o.to, o.now + seconds * 14); this.changed = true; }
    if (!this.changed && shine < 0.02 && !this.light.visible) return;
    this.changed = false;
    this.draw(this.gap, gone, wide, 0.006); this.light.visible = shine >= 0.02;
    if (this.light.visible) this.draw(this.light, gone, wide * (0.25 + 0.55 * shine), 0.012);
  }
  private draw(mesh: THREE.Mesh, gone: readonly number[], wide: number, off: number) {
    const to = mesh.geometry.getAttribute('position') as THREE.BufferAttribute, { at, out, seams } = this.kind, way = new THREE.Vector3(), side = new THREE.Vector3(), p = [0, 1, 2, 3].map(() => new THREE.Vector3());
    let n = 0;
    for (const { a, b, cells } of seams) {
      const oa = this.open.get(a)?.now ?? 0, ob = this.open.get(b)?.now ?? 0;
      if (oa + ob <= 0 || !oa && ob < 0.5 || !ob && oa < 0.5 || cells.some(c => gone.includes(c)) || n + 6 > MOST * 6) continue;
      way.copy(at[b]!).sub(at[a]!).normalize();
      for (const [i, k, o] of [[0, a, oa], [2, b, ob]] as const) {
        side.crossVectors(out[k]!, way).normalize().multiplyScalar(wide * o * (0.75 + 0.5 * Math.abs(Math.sin(k * 7.3))) / 2 + 0.001);
        for (const s of [0, 1]) p[i + s]!.copy(at[k]!).addScaledVector(out[k]!, off).addScaledVector(side, s ? -1 : 1).addScaledVector(way, (i ? 1 : -1) * wide * o * 0.3);
      }
      for (const k of [0, 1, 2, 1, 3, 2]) { const v = p[k]!; to.setXYZ(n++, v.x, v.y, v.z); }
    }
    mesh.geometry.setDrawRange(0, n); to.needsUpdate = true;
  }
}
function lineMesh(color: number, order: number) {
  const shape = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOST * 18), 3));
  const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -order, polygonOffsetUnits: -2 * order }));
  mesh.frustumCulled = false; mesh.renderOrder = order;
  return mesh;
}
