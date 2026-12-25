// Concept art: five ways to draw the thorn bushes around the fence puzzle, in place of the brambles.
// Every hedge is grown along the line on which the brambles stand, so its canes run on from one to the next.
import * as THREE from 'three';
import { trailFrom } from '../rules/features/grove';
import { seeded, type Scenery } from '../rules/map';
import { stanceOf, trunkCovers } from './view/forest/trunks';
import type { ThingState } from '../rules/things';
import type { Scene } from './view/features/scene';
import type { ForestView } from './view/forest/forest';
import { Builder, crown, toned, WOOD, type Blob } from './view/forest/shapes';
import type { Stamp } from './view/forest/stamps';
import { marks, shadow, SOLID } from './view/ink';
import { COLORS } from './view/palette';

/** 0 is how it looks now. Set forest before the first picture. */
export const design = { now: 0, stale: true, forest: null as ForestView | null };
type V = THREE.Vector3;
type Things = { land: { map: { scenery: readonly Scenery[] }; things: ReadonlyMap<number, { id: number; kind: string; x: number; z: number; state: ThingState }> } };
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = v(0, 1, 0), LOW = -1;
const { roses, pinks, golds } = COLORS;

/** Tools for one hedge. Everything is in tiles, from the hedge's own origin. */
class Kit {
  readonly b = new Builder();
  /** What casts its shadow. */
  readonly casts: THREE.BufferGeometry[] = [];
  readonly sun; readonly away; readonly right; readonly near;
  constructor(readonly random: () => number, forest: ForestView, readonly curve: THREE.CatmullRomCurve3, readonly long: number) {
    this.sun = forest.sun; this.away = forest.away; this.right = forest.right; this.near = v(-forest.away.x, 0, -forest.away.z).normalize();
  }
  between(a: number, b: number) { return a + (b - a) * this.random(); }
  pick<T>(list: readonly T[]) { return list[Math.floor(this.random() * list.length)]!; }
  /** The hedge's line at s tiles, `side` tiles across and `up` high. */
  at(s: number, side = 0, up = 0) {
    const t = Math.min(1, Math.max(0, s / this.long)), p = this.curve.getPointAt(t), d = this.curve.getTangentAt(t);
    return v(p.x - d.z * side, up, p.z + d.x * side);
  }
  dir(s: number) { return this.curve.getTangentAt(Math.min(1, Math.max(0, s / this.long))); }
  card(at: V, stamp: Stamp, size: number, turn: number, color: number, lift = 0) { this.b.card(at.clone().addScaledVector(this.away, -lift), LOW, size, turn, new THREE.Color(color), stamp); }
  /** A bending cane that narrows. Returns its line. */
  cane(points: readonly V[], wide: number, tip: number, colors: readonly number[], rows = 12, sides = 6, belly = 0) {
    const curve = new THREE.CatmullRomCurve3([...points]), frames = curve.computeFrenetFrames(rows), at: number[] = [], index: number[] = [];
    for (let i = 0; i <= rows; i++) {
      const t = i / rows, p = curve.getPointAt(t), r = wide + (tip - wide) * t + belly * Math.sin(Math.PI * t);
      for (let j = 0; j < sides; j++) { const a = j / sides * 6.2832, c = Math.cos(a) * r, s = Math.sin(a) * r, n = frames.normals[i]!, m = frames.binormals[i]!; at.push(p.x + n.x * c + m.x * s, p.y + n.y * c + m.y * s, p.z + n.z * c + m.z * s); }
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, d = i * sides + (j + 1) % sides; index.push(a, a + sides, d, d, a + sides, d + sides); }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); shape.setIndex(index); shape.computeVertexNormals();
    this.solid(shape, colors, true);
    return curve;
  }
  solid(shape: THREE.BufferGeometry, colors: readonly number[], round = false, casts = true, upright = false) {
    // Upright: its light only changes around it, so that the steps between the tones run straight down.
    const tone = toned(colors, this.sun), flat = v();
    this.b.solid(shape, WOOD, upright ? n => tone(flat.set(n.x, 0, n.z).normalize().multiplyScalar(0.9).setY(0.45)) : tone, round);
    if (casts) { const plain = shape.index ? shape.toNonIndexed() : shape.clone(); for (const name of Object.keys(plain.attributes)) if (name !== 'position') plain.deleteAttribute(name); this.casts.push(plain); }
  }
  /** A thorn that bends back along the cane a little. */
  thorn(at: V, out: V, long: number, wide: number, colors: readonly number[]) {
    this.solid(new THREE.ConeGeometry(wide, long, 5).translate(0, long / 2 - 0.01, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, out.clone().normalize())).translate(at.x, at.y, at.z), colors, false, long > 0.15);
  }
  thorns(curve: THREE.Curve<V>, count: number, long: number, wide: number, thick: number, colors: readonly number[], from = 0.08, to = 0.95) {
    for (let i = 0; i < count; i++) {
      const t = from + (to - from) * (i + 0.5) / count, p = curve.getPointAt(t), d = curve.getTangentAt(t);
      // Mostly where you see them against the ground: up, and to either side.
      const a = i * 2.4 + this.between(-0.3, 0.3), out = this.right.clone().multiplyScalar(Math.cos(a)).addScaledVector(UP, 0.35 + Math.abs(Math.sin(a))).addScaledVector(this.near, 0.25);
      out.addScaledVector(d, -out.dot(d)).normalize().addScaledVector(d, 0.35).normalize();
      this.thorn(p.addScaledVector(out, thick * 0.7), out, long * this.between(0.8, 1.15), wide, colors);
    }
  }
  /** Rounded clumps of small leaves, as the forest's treetops and bushes have. */
  leaves(blobs: Blob[], shades: readonly number[], size = 0.46, thick = 30, blossom?: number) {
    crown(this.b, blobs, false, thick, size, this.random, this.sun, this.away, blossom === undefined ? undefined : new THREE.Color(blossom), shades, shades[5]!);
    for (const [x, y, z, r] of blobs) { const ball = new THREE.IcosahedronGeometry(r * 1.05, 1).translate(x, y, z); ball.deleteAttribute('normal'); ball.deleteAttribute('uv'); this.casts.push(ball); }
  }
  /** A spot on the side of a clump that you see. */
  onto([x, y, z, r]: Blob, across: number, high: number) {
    const up = v().crossVectors(this.right, this.away), flat = Math.min(0.92, Math.hypot(across, high)), a = Math.atan2(high, across);
    return v(x, y, z).addScaledVector(this.right, Math.cos(a) * flat * r).addScaledVector(up, Math.sin(a) * flat * r).addScaledVector(this.away, -Math.sqrt(1 - flat * flat) * r);
  }
  rose(at: V, size: number, color: number, lift = 0.32) { this.card(at, 'rose', size, this.between(0, 6.28), color, lift); this.card(at, 'dots', size * 0.36, this.between(0, 6), golds[1], lift + 0.03); }
  petalsOn(ground: V, spread: number, count: number, colors: readonly number[]) {
    for (let i = 0; i < count; i++) { const a = this.between(0, 6.28), r = Math.sqrt(this.random()) * spread, p = ground.clone().add(v(Math.cos(a) * r, 0.02, Math.sin(a) * r)), c = new THREE.CircleGeometry(this.between(0.035, 0.06), 7).scale(1, 0.62, 1).rotateX(-1.57).rotateY(this.between(0, 6)).translate(p.x, p.y, p.z); this.b.solid(c, 1.9 as number, () => new THREE.Color(this.pick(colors))); }
  }
}
/** Where an opened gate was: its two ends, the middle, and the way through. */
interface Way { left: V; right: V; middle: V; into: V }
interface Design { name: string; grow(k: Kit): void; opened(k: Kit, way: Way): void }

// ---- 1. Wild rose hedge ----
const HEDGE = [0xa9c55f, 0x82ad58, 0x579552, 0x387a4c, 0x265f48, 0x1b4a40, 0x133a39], CANE = [0xb06a5c, 0x86484f, 0x5b3145], ROSE = [pinks[3], pinks[2], 0xf8c9d6, 0xfdf0ea];
const roseHedge: Design = {
  name: 'Wild rose hedge',
  grow(k) {
    const blobs: Blob[] = [], step = 0.52, count = Math.max(1, Math.round(k.long / step));
    for (let i = 0; i <= count; i++) { const s = i / count * k.long, swell = 0.5 + 0.5 * Math.sin(s * 1.5 + 1), p = k.at(s, k.between(-0.1, 0.1)), r = 0.4 + 0.13 * swell + k.between(-0.03, 0.03); blobs.push([p.x, 0.26 + 0.24 * swell, p.z, r]); }
    k.leaves(blobs, HEDGE, 0.4, 74);
    // Long thorny shoots arch out of the top.
    for (let s = 0.2; s < k.long - 0.5; s += k.between(0.75, 1.15)) {
      const side = k.between(-0.2, 0.2), far = k.between(0.9, 1.5), high = k.between(1.12, 1.45), flip = k.random() < 0.5 ? 1 : -1, a = flip > 0 ? s : Math.min(k.long, s + far), go = (t: number) => a + far * t * flip;
      const c = k.cane([k.at(go(0), side, 0.35), k.at(go(0.2), side, high * 0.86), k.at(go(0.5), side * 1.3, high), k.at(go(0.8), side * 1.6, high * 0.84), k.at(go(0.98), side * 1.8, high * 0.6)], 0.034, 0.014, CANE, 9, 5);
      k.thorns(c, 5, 0.12, 0.03, 0.03, [0xf0c0a8, 0xd18f86, 0x9b5a68], 0.25);
      for (const t of [0.45, 0.68, 0.9]) k.card(c.getPointAt(t), 'leaves', 0.27, k.between(0, 6), k.pick([HEDGE[1]!, HEDGE[2]!]), 0.04);
      if (k.random() < 0.6) k.rose(c.getPointAt(1), 0.27, k.pick(ROSE));
    }
    // Roses come in small groups, with plain leaves between them.
    let group = 0;
    blobs.forEach(o => { if (group <= 0) { group = k.random() < 0.5 ? -2 : 2; } if (group > 0) { group--; const color = k.pick(ROSE); for (let n = 0; n < 3; n++) k.rose(k.onto(o, k.between(-0.7, 0.7), k.between(-0.45, 0.75)), k.between(0.26, 0.36), n ? color : k.pick(ROSE)); } else group++; });
  },
  opened(k, { left, right, middle }) {
    // The hedge has parted, and its shoots meet overhead as an arch.
    const over = (x: number, y: number, off: number) => left.clone().lerp(right, x).add(v(0, y, 0)).addScaledVector(k.dir(0).cross(UP), off);
    for (const [off, high, turn] of [[0.1, 2.3, 0], [-0.1, 2.42, 1], [0, 2.2, 2]] as const) {
      const c = k.cane(Array.from({ length: 9 }, (_, i) => { const a = Math.PI * i / 8; return over(0.5 - Math.cos(a) * 0.5, Math.sin(a) ** 0.72 * high, off + Math.sin(i * 1.9 + turn * 2) * 0.09); }), 0.055, 0.045, CANE, 30, 6);
      k.thorns(c, 14, 0.11, 0.03, 0.05, [0xf0c0a8, 0xd18f86, 0x9b5a68]);
      if (turn) continue;
      for (let i = 0; i <= 26; i++) { const t = i / 26, p = c.getPointAt(t), low = Math.abs(t - 0.5) * 2; for (let n = 0; n < 5; n++) k.card(p.clone().add(v(k.between(-0.14, 0.14), k.between(-0.12, 0.14), k.between(-0.14, 0.14))), 'leaves', k.between(0.32, 0.42) + low * 0.08, k.between(0, 6), HEDGE[(n > 2 ? 0 : 2) + Math.floor(k.between(0, 2))]!, n * 0.06); }
      for (let i = 0; i < 15; i++) k.rose(c.getPointAt((i + 0.5) / 15).add(v(k.between(-0.12, 0.12), k.between(-0.05, 0.14), k.between(-0.1, 0.1))), k.between(0.26, 0.36), k.pick(ROSE));
    }
    k.petalsOn(middle, 1.4, 34, [pinks[3], 0xf8c9d6, 0xfdf0ea]);
  },
};

// ---- 2. Great briar ----
const BRIAR = [0xa078ae, 0x6d4d86, 0x452f5c], SPIKE = [0xf6d3c0, 0xd59aa6, 0x8a5a80], DEEP = [0x2f7a66, 0x25695c, 0x3a8a68];
const greatBriar: Design = {
  name: 'Great briar',
  grow(k) {
    const turns = 2.15;
    // Two thick canes wind around each other the whole way, and a few loop out higher.
    for (const phase of [0, Math.PI]) {
      const n = Math.max(4, Math.round(k.long * 3.2)), points = Array.from({ length: n + 1 }, (_, i) => { const s = i / n * k.long, a = s * turns + phase, end = Math.min(1, Math.min(s, k.long - s) / 0.55 + 0.12); return k.at(s, Math.cos(a) * 0.27, (0.5 + Math.sin(a) * 0.42 + 0.07 * Math.sin(s * 3 + phase)) * end); });
      const c = k.cane(points, 0.07, 0.07, BRIAR, Math.round(k.long * 6), 7, 0.045);
      k.thorns(c, Math.round(k.long * 2.4), 0.25, 0.06, 0.1, SPIKE, 0.02, 0.98);
    }
    for (let s = 0.1; s < k.long - 1.1; s += k.between(1.15, 1.7)) {
      const far = k.between(1.1, 1.7), side = k.between(-0.25, 0.25), high = k.between(1.15, 1.5), go = (t: number) => s + Math.min(far, k.long - s) * t;
      const c = k.cane([k.at(go(0), side, -0.05), k.at(go(0.1), side, high * 0.6), k.at(go(0.42), -side, high), k.at(go(0.82), -side, high * 0.72), k.at(go(1), side * 1.4, 0.16), k.at(go(0.86), side * 1.8, -0.05)], 0.075, 0.03, BRIAR, 16, 6);
      k.thorns(c, 7, 0.21, 0.05, 0.06, SPIKE, 0.12, 0.85);
    }
    for (let s = 0.5; s < k.long - 0.2; s += k.between(1.3, 2.1)) { const p = k.at(s, 0.1, k.between(0.6, 0.95)); k.rose(p, 0.36, k.pick([roses[3], roses[2], roses[4]]), 0.45); if (k.random() < 0.6) k.rose(p.add(v(0.2, -0.14, -0.1)), 0.25, roses[4], 0.45); }
    // Large, dark leaves only at its foot.
    for (let s = 0; s <= k.long; s += 0.42) k.card(k.at(s, k.between(-0.3, 0.3), 0.24), 'broad', k.between(0.56, 0.78), k.between(-0.35, 0.35), k.pick(DEEP), 0.1);
  },
  opened(k, { left, right, middle }) {
    // The canes roll back into two great curls beside the path.
    for (const [post, side] of [[left, -1], [right, 1]] as const) {
      const out = right.clone().sub(left).normalize().multiplyScalar(side), roll = k.right.clone().multiplyScalar(Math.sign(out.dot(k.right)) || 1);
      for (const [size, off, turns, seed] of [[1, 0, 2.1, 0], [0.6, 0.42, 1.7, 1]] as const) {
        const points: V[] = [], big = 0.5 * size, base = post.clone().addScaledVector(out, 0.1 + off * 0.9).addScaledVector(k.near, seed ? 0.35 : 0);
        points.push(base.clone().addScaledVector(roll, 0.45 * size).setY(-0.05), base.clone().addScaledVector(roll, 0.5 * size).setY(0.45 * size));
        for (let i = 0; i <= 20; i++) { const t = i / 20, a = t * turns * 6.2832, r = big * (1 - t * 0.86); points.push(base.clone().addScaledVector(roll, Math.cos(a) * r).setY(1.05 * size + Math.sin(a) * r)); }
        const c = k.cane(points, 0.1 * size + 0.02, 0.03, BRIAR, 46, 7);
        k.thorns(c, seed ? 6 : 11, 0.2, 0.05, 0.08, SPIKE, 0.05, 0.62);
      }
      for (let i = 0; i < 5; i++) k.card(post.clone().add(v(k.between(-0.4, 0.4), 0.22, k.between(-0.4, 0.4))), 'broad', 0.6, k.between(-0.35, 0.35), k.pick(DEEP));
      k.rose(post.clone().addScaledVector(out, 0.1).setY(1.05), 0.5, roses[3]); k.rose(post.clone().addScaledVector(out, 0.48).addScaledVector(k.near, 0.35).setY(0.63), 0.36, roses[4]);
    }
    void middle;
  },
};

// ---- 3. Blackberry bank ----
const BANK = [0x93b85a, 0x669f52, 0x428650, 0x30704b, 0x255c48], BLACK = 0x5a3a78, RED = 0xd84a5c, WAND = [0xc58a72, 0x9c5a58, 0x683c4c];
const berryBank: Design = {
  name: 'Blackberry bank',
  grow(k) {
    // A low bank of big three-part leaves, laid like roof tiles: dark below, sunny on top.
    const up = v().crossVectors(k.right, k.away), back: { at: V; tone: number; size: number }[] = [];
    for (let s = 0; s <= k.long; s += 0.36) {
      const p = k.at(s, 0), swell = 0.88 + 0.16 * Math.sin(s * 1.25 + 2);
      k.b.solid(new THREE.IcosahedronGeometry(0.36, 2).scale(1, 0.95, 1).translate(p.x, 0.24, p.z), 1.9 as number, () => new THREE.Color(0x1f5145));
      const ball = new THREE.IcosahedronGeometry(0.52, 1).translate(p.x, 0.25, p.z); ball.deleteAttribute('normal'); ball.deleteAttribute('uv'); k.casts.push(ball);
      for (const [row, high] of [0.06, 0.24, 0.44, 0.62].entries()) for (let n = 0; n < 2; n++) {
        const a = k.between(-0.6, 0.6), r = 0.5 - row * 0.08;
        back.push({ at: p.clone().addScaledVector(k.right, Math.sin(a) * r).addScaledVector(k.near, Math.cos(a) * r * (1 - row * 0.32)).setY(high * swell + k.between(-0.04, 0.04)), tone: Math.max(0, Math.min(4, 4 - row + Math.floor(k.between(-0.6, 0.8)))), size: k.between(0.42, 0.56) });
      }
    }
    for (const { at, tone, size } of back) k.card(at, 'trefoil', size, k.between(-0.6, 0.6), k.random() < 0.035 ? 0xe08a4e : BANK[tone]!, 0.26 + 0.03 * (4 - tone));
    for (let s = 0.3; s < k.long - 0.4; s += k.between(1, 1.5)) {
      const far = k.between(0.9, 1.3), side = k.between(-0.15, 0.25), high = k.between(0.98, 1.2), flip = k.random() < 0.5 ? 1 : -1, a = flip > 0 ? s : Math.min(k.long, s + far), go = (t: number) => a + far * t * flip;
      const c = k.cane([k.at(go(0), side, 0.3), k.at(go(0.25), side, high * 0.9), k.at(go(0.55), side, high), k.at(go(0.85), side, high * 0.75), k.at(go(1), side, high * 0.45)], 0.036, 0.016, WAND, 10, 5);
      k.thorns(c, 6, 0.11, 0.028, 0.03, [0xf0c0a8, 0xd18f86, 0x9b5a68], 0.2);
      k.card(c.getPointAt(0.98), 'berries', 0.34, k.between(-0.3, 0.3), BLACK, 0.2);
      k.card(c.getPointAt(0.6), 'trefoil', 0.34, k.between(-0.8, 0.8), BANK[1]!, 0.05);
    }
    for (let s = 0.2; s <= k.long; s += k.between(0.5, 0.95)) {
      const at = k.at(s, 0, k.between(0.3, 0.62)).addScaledVector(k.near, 0.34), roll = k.random();
      if (roll < 0.68) k.card(at, 'berries', k.between(0.32, 0.42), k.between(-0.4, 0.4), roll < 0.44 ? BLACK : RED, 0.55);
      else for (let n = 0; n < 3; n++) { const spot = at.clone().addScaledVector(k.right, (n - 1) * 0.17 + k.between(-0.05, 0.05)).addScaledVector(up, (n % 2 ? 0.12 : -0.04) + k.between(-0.05, 0.05)); k.rose(spot, k.between(0.18, 0.25), 0xfdf6f2, 0.55); }
    }
  },
  opened(k, { left, right, middle, into }) {
    // What stood across the path lies flat beside it, in flower and heavy with fruit.
    for (const [post, side] of [[left, -1], [right, 1]] as const) {
      const out = right.clone().sub(left).normalize().multiplyScalar(side);
      for (let i = 0; i < 16; i++) { const at = post.clone().addScaledVector(out, k.between(-0.45, 0.35)).addScaledVector(into, k.between(-0.8, 0.8)).setY(k.between(0.08, 0.3)); k.card(at, 'trefoil', k.between(0.4, 0.52), k.between(-0.7, 0.7), BANK[Math.floor(k.between(1, 4))]!); }
      for (let i = 0; i < 4; i++) k.card(post.clone().addScaledVector(out, k.between(-0.4, 0.25)).addScaledVector(into, (i - 1.5) * 0.42).setY(0.3), 'berries', 0.42, k.between(-0.4, 0.4), i === 1 ? RED : BLACK, 0.3);
      for (let i = 0; i < 5; i++) k.rose(post.clone().addScaledVector(out, k.between(-0.5, 0)).addScaledVector(into, (i - 2) * 0.36).setY(0.22), 0.23, 0xfdf6f2);
    }
    k.petalsOn(middle, 1.3, 18, [0xfdf6f2, 0xf8e4ea]);
  },
};

// ---- 4. Sleeping crooks ----
const STALK = [0x86c9b0, 0x4f9f97, 0x2c6d78], BARB = [0xfff0c4, 0xe8c08a, 0xa87c74], BUD = [0xa994ea, 0x7d6cd0, 0x5650a6], BELL = [0xffe9a0, 0xf6c65a, 0xd98f45];
/** A tall shoot that rolls up at its end. Returns the shoot and the tip that the flower hangs from. */
function crook(k: Kit, foot: V, tall: number, side: number, curl: number, wide: number) {
  const points = [foot.clone().setY(-0.05), foot.clone().addScaledVector(k.right, -side * 0.05 * tall).setY(tall * 0.35), foot.clone().addScaledVector(k.right, -side * 0.02).setY(tall * 0.72)], big = tall * 0.2, turns = curl;
  for (let i = 0; i <= 16; i++) { const t = i / 16, a = Math.PI - t * turns * 6.2832, r = big * (1 - t * 0.8); points.push(foot.clone().addScaledVector(k.right, side * (big + Math.cos(a) * r)).setY(tall * 0.82 + Math.sin(a) * r).addScaledVector(k.near, t * 0.05)); }
  return k.cane(points, wide, 0.02, STALK, 26, 6);
}
const flower = (k: Kit, top: V, size: number, colors: readonly number[], open: boolean) => {
  const profile = open ? [[0.004, 0], [0.09, -0.03], [0.14, -0.09], [0.165, -0.18], [0.185, -0.28], [0.23, -0.36], [0.3, -0.42]] : [[0.02, 0], [0.09, -0.04], [0.14, -0.11], [0.155, -0.19], [0.13, -0.28], [0.07, -0.37], [0.004, -0.46]];
  k.solid(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r! * size, y! * size)).reverse(), 24).translate(top.x, top.y, top.z), colors, false, true, true);
  k.solid(new THREE.ConeGeometry(0.13 * size, 0.12 * size, 6).translate(top.x, top.y - 0.02 * size, top.z), STALK, false, false);
  if (open) k.solid(new THREE.SphereGeometry(0.1 * size, 8, 6).translate(top.x, top.y - 0.4 * size, top.z), [0xfffbe0, 0xfff3c0, 0xffdf86], false, false);
};
const sleepingCrooks: Design = {
  name: 'Sleeping bellthorns',
  grow(k) {
    // In families: a tall one with a flower asleep, and smaller ones that lean on it.
    for (let s = 0.25; s <= k.long; s += k.between(0.95, 1.25)) {
      const side = k.random() < 0.5 ? 1 : -1, big = k.between(1.35, 1.75);
      for (const [off, across, tall, way] of [[0, 0, big, side], [0.3, 0.2, big * 0.62, -side], [-0.32, -0.12, big * k.between(0.5, 0.75), side], [0.52, -0.22, 0.6, side], [-0.12, 0.3, 0.5, -side]] as const) {
        if (s + off < 0 || s + off > k.long) continue;
        const foot = k.at(s + off, across), c = crook(k, foot, tall, way, 1.35, 0.035 + tall * 0.034);
        k.thorns(c, tall === big ? 6 : 3, 0.2, 0.046, 0.05 + tall * 0.02, BARB, 0.06, 0.6);
        if (tall === big) flower(k, foot.clone().addScaledVector(k.right, way * tall * 0.4).addScaledVector(k.near, 0.08).setY(tall * 0.8), 1.05, BUD, false);
      }
    }
    for (let s = 0; s <= k.long; s += 0.36) k.card(k.at(s, k.between(-0.2, 0.28), 0.27), 'fern', k.between(0.74, 1), k.between(-0.12, 0.12), k.pick([0x2f7a5c, 0x38865a, 0x276a5a]));
  },
  opened(k, { left, right, middle }) {
    // The two at the sides stand up, uncurl and wake: open bells that shine over the path.
    for (const [post, sign] of [[left, 1], [right, -1]] as const) {
      const side = Math.sign(right.clone().sub(left).dot(k.right)) * sign || 1;
      for (const [tall, off, near] of [[2, 0, 0], [1.3, -0.5, 0.3], [0.85, 0.25, 0.5]] as const) {
        const foot = post.clone().addScaledVector(k.right, side * off).addScaledVector(k.near, near), c = crook(k, foot, tall, side, 0.62, 0.03 + tall * 0.026);
        k.thorns(c, 6, 0.13, 0.034, 0.05, BARB, 0.1, 0.55);
        flower(k, c.getPointAt(1), 0.75 + tall * 0.25, BELL, true);
      }
      for (let i = 0; i < 4; i++) k.card(post.clone().add(v(k.between(-0.3, 0.3), 0.26, k.between(-0.3, 0.3))), 'fern', 0.8, 0, k.pick([0x2f7a5c, 0x38865a]));
    }
    void middle;
  },
};

// ---- 5. Hawthorn in bloom ----
const MAY = [0x9fc060, 0x74a656, 0x4e8f50, 0x33744c, 0x255c48, 0x1b4a40, 0x133a39], GNARL = [0xb98a6c, 0x8a5e52, 0x573a46], NEEDLE = [0xf3dcc0, 0xcfa294, 0x8d6670];
const hawthorn: Design = {
  name: 'Hawthorn in bloom',
  grow(k) {
    const APART = 1.35, count = Math.max(1, Math.round(k.long / APART)), blobs: Blob[] = [];
    for (let i = 0; i < count; i++) {
      const s = (i + 0.5) / count * k.long, d = k.dir(s), lean = (i % 2 ? 1 : -1) * k.between(0.08, 0.16), foot = k.at(s, k.between(-0.08, 0.08), -0.05), go = (t: number, up: number, off = 0) => foot.clone().addScaledVector(d, t).addScaledVector(k.near, off).setY(up);
      k.cane([foot, go(lean * 0.9, 0.4), go(-lean * 0.4, 0.8), go(lean * 0.5, 1.3)], 0.12, 0.06, GNARL, 9, 7);
      for (const way of [-1, 1]) {
        // Low arms cross with those of the next tree, set with long thorns. They are what closes the gap.
        const low = k.cane([go(0, 0.3 + way * 0.07), go(way * 0.3, 0.42 + way * 0.07, 0.1 * way), go(way * 0.66, 0.34 + way * 0.1, 0.12 * way), go(way * 1.05, 0.56, 0.06 * way)], 0.06, 0.02, GNARL, 7, 5);
        k.thorns(low, 7, 0.27, 0.032, 0.035, NEEDLE, 0.2);
        k.cane([go(way * 0.1, 0.05), go(way * 0.4, 0.2, -0.12), go(way * 0.85, 0.1, -0.1)], 0.045, 0.02, GNARL, 5, 5);
        k.cane([go(-lean * 0.3, 0.6), go(way * 0.22, 1.05), go(way * 0.36, 1.35)], 0.05, 0.03, GNARL, 5, 5);
        const p = go(way * 0.33, 1.42 + k.between(-0.06, 0.1), k.between(-0.12, 0.12)); blobs.push([p.x, p.y, p.z, k.between(0.27, 0.32)]);
      }
      const top = go(lean * 0.4, 1.68 + k.between(-0.05, 0.12)); blobs.push([top.x, top.y, top.z, k.between(0.3, 0.36)]);
    }
    k.leaves(blobs, MAY, 0.34, 46);
    // The bloom lies on the sunny side of every clump, so some green stays.
    for (const o of blobs) for (let n = 0; n < 8; n++) k.card(k.onto(o, k.between(-0.85, 0.6), k.between(-0.35, 0.92)), 'dots', k.between(0.26, 0.36), k.between(0, 6), k.random() < 0.72 ? 0xfdf4ec : 0xf6c6cf, 0.12);
    for (let s = 0; s <= k.long; s += 0.7) k.petalsOn(k.at(s), 0.6, 4, [0xfdf4ec, 0xf6c6cf]);
  },
  opened(k, { left, right, middle, into }) {
    // The two trees at the sides reach over the path, and it is white with petals.
    const across = right.clone().sub(left).normalize(), blobs: Blob[] = [];
    for (const [post, side] of [[left, 1], [right, -1]] as const) {
      const go = (t: number, up: number) => post.clone().addScaledVector(across, side * t).setY(up);
      const c = k.cane([go(-0.1, -0.05), go(-0.22, 0.5), go(0, 1.1), go(0.35, 1.65), go(0.95, 2.02)], 0.16, 0.05, GNARL, 14, 7);
      k.cane([go(-0.12, 0.8), go(-0.4, 1.2), go(-0.45, 1.6)], 0.07, 0.04, GNARL, 6, 5);
      k.thorns(c, 6, 0.2, 0.026, 0.08, NEEDLE, 0.2, 0.7);
      for (const [t, y, r] of [[-0.45, 1.72, 0.45], [0.1, 1.95, 0.5], [0.65, 2.18, 0.46], [1.15, 2.2, 0.36]] as const) { const p = go(t, y); blobs.push([p.x, p.y, p.z, r]); }
    }
    k.leaves(blobs, MAY, 0.36, 44);
    for (const o of blobs) for (let n = 0; n < 10; n++) k.card(k.onto(o, k.between(-0.85, 0.7), k.between(-0.5, 0.92)), 'dots', k.between(0.28, 0.38), k.between(0, 6), k.random() < 0.72 ? 0xfdf4ec : 0xf6c6cf, 0.12);
    k.petalsOn(middle, 1.7, 90, [0xfdf4ec, 0xf6c6cf, 0xfbe3e3]); k.petalsOn(middle.clone().addScaledVector(into, 1.6), 1.3, 40, [0xfdf4ec, 0xf6c6cf]);
  },
};
export const DESIGNS: readonly Design[] = [roseHedge, greatBriar, berryBank, sleepingCrooks, hawthorn];

// ---- putting them in place ----
interface Piece { group: THREE.Group; at: V; gate: string; opens: boolean }
const MOVE_MS = 1500;
export function thorns(game: Things, old: Scene): Scene {
  const group = new THREE.Group(), grown = new Map<number, Piece[]>(), openAt = new Map<string, number>();
  group.add(old.group);
  let fresh = true, paint: THREE.ShaderMaterial | null = null, planted = 0;
  const piece = (k: Kit, at: V, gate: string, opens: boolean): Piece => {
    const g = new THREE.Group(), leaves = new THREE.InstancedMesh(k.b.build(), paint!, 1), dark = new THREE.InstancedMesh(join(k.casts), shadow, 1);
    for (const mesh of [leaves, dark]) { mesh.setMatrixAt(0, new THREE.Matrix4().setPosition(at)); mesh.frustumCulled = false; g.add(mesh); }
    group.add(g);
    return { group: g, at: at.clone(), gate, opens };
  };
  const join = (list: THREE.BufferGeometry[]) => { const all = new Float32Array(list.reduce((n, g) => n + (g.index ? g.toNonIndexed() : g).getAttribute('position').array.length, 0)); let n = 0; for (const g of list) { const a = (g.index ? g.toNonIndexed() : g).getAttribute('position').array; all.set(a, n); n += a.length; } const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(all, 3)); return out; };

  function grow(which: number, forest: ForestView): Piece[] {
    paint ??= Object.assign(forest.paint.trees.clone(), marks(SOLID)); paint.uniforms = forest.paint.trees.uniforms;
    const spots = [...game.land.things.values()].filter(t => t.kind === 'bramble').sort((a, b) => a.id - b.id), made = DESIGNS[which - 1]!, pieces: Piece[] = [];
    const chains: { gate: string; spots: V[] }[] = [];
    for (const { x, z, state } of spots) { const last = chains.at(-1), p = v(x, 0, z), gate = String(state.gate); if (last && last.gate === gate && last.spots.at(-1)!.distanceTo(p) < (gate ? 1.35 : 2.6)) last.spots.push(p); else chains.push({ gate, spots: [p] }); }
    // The ring begins in the middle of the first gate, so its two ends belong together.
    const [head, tail] = [chains.findIndex(c => c.gate === 'first'), chains.findLastIndex(c => c.gate === 'first')];
    if (head !== tail) { chains[head]!.spots.unshift(...chains[tail]!.spots); chains.splice(tail, 1); }
    // Neighboring hedges run into each other, so no gap shows.
    const reach = (line: V[], by: number) => { if (line.length > 1) line[0] = line[0]!.clone().addScaledVector(line[0]!.clone().sub(line[1]!).normalize(), by); };
    for (const c of chains) if (!c.gate) { reach(c.spots, 0.42); c.spots.reverse(); reach(c.spots, 0.42); c.spots.reverse(); }
    // Nothing grows through a trunk: the line bends around each one, on the side of the path.
    const trunks = game.land.map.scenery.filter(t => t.kind === 'oak' && spots.some(p => Math.hypot(p.x - t.x, p.z - t.z) < 3)).flatMap(t => trunkCovers(t, stanceOf(t)));
    for (const c of chains) {
      const rough = c.spots.length > 1 ? new THREE.CatmullRomCurve3(c.spots, false, 'centripetal') : null;
      if (!rough) continue;
      let line = rough.getSpacedPoints(Math.max(2, Math.round(rough.getLength() / 0.35)));
      for (let round = 0; round < 40; round++) {
        for (const p of line) for (const t of trunks) { const dx = p.x - t.x, dz = p.z - t.z, far = Math.hypot(dx, dz) || 0.01, need = t.r + 0.5; if (far < need) { p.x += dx / far * (need - far); p.z += dz / far * (need - far); } }
        if (round < 39) line = line.map((p, i) => (i && i < line.length - 1 ? p.clone().lerp(line[i - 1]!.clone().lerp(line[i + 1]!, 0.5), 0.3) : p));
      }
      c.spots = line;
    }
    const seed = () => seeded(which * 100 + pieces.length);
    const kitFor = (points: V[], origin: V) => { let here = points.map(p => p.clone().sub(origin)); if (here.length === 1) here = [here[0]!, here[0]!.clone().add(v(0.3, 0, 0))]; const curve = new THREE.CatmullRomCurve3(here, false, 'centripetal'); curve.arcLengthDivisions = 400; return new Kit(seed(), forest, curve, curve.getLength()); };
    for (const { gate, spots: line } of chains) {
      if (!gate) { const k = kitFor(line, line[0]!); made.grow(k); pieces.push(piece(k, line[0]!, gate, false)); continue; }
      // A gate is two halves. Each draws back to its own side.
      const half = Math.ceil(line.length / 2), first = line.slice(0, half), second = line.slice(half).reverse();
      const seam = first.at(-1)!.clone().lerp(second.at(-1)!, 0.5); first.push(seam); second.push(seam.clone());
      for (const side of [first, second]) { reach(side, 0.25); const k = kitFor(side, side[0]!); made.grow(k); pieces.push(piece(k, side[0]!, gate, false)); }
      const [a, b] = trailFrom(gate) as [{ x: number; z: number }, { x: number; z: number }], into = v(b.x - a.x, 0, b.z - a.z).normalize(), across = v(-into.z, 0, into.x), middle = v(a.x, 0, a.z).addScaledVector(into, gate === 'first' ? 0 : 0);
      const l = middle.clone().addScaledVector(across, -1.62), r = middle.clone().addScaledVector(across, 1.62), k = kitFor([l, r], middle);
      made.opened(k, { left: l.clone().sub(middle), right: r.clone().sub(middle), middle: v(), into }); pieces.push(piece(k, middle, gate, true));
    }
    return pieces;
  }
  return {
    group,
    welcome() { fresh = true; openAt.clear(); old.welcome?.(); },
    frame(now, elapsed) {
      const { now: which, forest } = design; old.group.visible = !which;
      old.frame?.(now, elapsed);
      const count = [...game.land.things.values()].filter(t => t.kind === 'bramble').length;
      if (!forest || !count) return;
      if (count !== planted) { for (const list of grown.values()) for (const p of list) group.remove(p.group); grown.clear(); planted = count; }
      if (which && !grown.has(which)) grown.set(which, grow(which, forest));
      const open = new Set([...game.land.things.values()].filter(t => t.kind === 'bramble' && t.state.gate && t.state.open).map(t => String(t.state.gate)));
      for (const gate of ['first', 'pen']) { if (!open.has(gate)) openAt.delete(gate); else if (!openAt.has(gate)) openAt.set(gate, fresh ? -1e9 : now); }
      fresh = false;
      for (const [n, list] of grown) for (const p of list) {
        p.group.visible = n === which; if (!p.gate) continue;
        const t = openAt.has(p.gate) ? (now - openAt.get(p.gate)!) / MOVE_MS : 0, go = Math.min(1, Math.max(0, p.opens ? t - 0.55 : t - 0.12)), ease = p.opens ? (go <= 0 ? 0 : go >= 1 ? 1 : 1 + 2.7 * (go - 1) ** 3 + 1.7 * (go - 1) ** 2) : 1 - go * go * (3 - 2 * go);
        if (ease <= 0.002) { p.group.visible = false; continue; }
        // The tree paint takes its place from each copy's own matrix, not from the group.
        const m = new THREE.Matrix4().makeRotationY(!p.opens && t > 0 && t < 1.2 ? Math.sin(now / 26) * 0.03 * ease : 0).scale(v(ease, ease, ease));
        for (const mesh of p.group.children as THREE.InstancedMesh[]) { mesh.setMatrixAt(0, m.clone().setPosition(p.at)); mesh.instanceMatrix.needsUpdate = true; }
      }
    },
  };
}
