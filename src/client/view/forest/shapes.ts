// Trees, bushes and rocks. The camera never turns, so a treetop is a set of flat leaf drawings that already face it.
import * as THREE from 'three';
import { seeded } from '../../../rules/map';
import { boulder, shareCorners } from '../shapes';
import { seenIndex, type Heart, type Masks } from './hidden';
import { ACROSS, DOWN, STAMPS, type Stamp } from './stamps';
import { STYLE } from './style';
import { growHollowTrees } from './hollow-trees';
import { growMound, growWhole } from '../../concept/whole';
import { crownOf, growOak, growVines, OAKS } from '../../concept/oaks';
import { growStump, growTrunk, TRUNK_LOOKS } from './trunks';

/** How high the middle of a treetop is, for a tree of size 1. */
export const CROWN = 4.4;
export type Blob = readonly [x: number, y: number, z: number, radius: number];
/** What a corner belongs to. A treetop's leaves, and the heart behind them, open up when they hide you. The rest never does. */
const BLOSSOM = -2, LOW_LEAF = -1, HEART = 1, CORE = 1.9, BARK = 2.2, LINE = 3;
export const LEAF = 0, WOOD = 2;
const cell = (name: Stamp) => { const i = STAMPS.indexOf(name); return [i % ACROSS, Math.floor(i / ACROSS)] as const; };

export class Builder {
  readonly offset: number[] = [];
  readonly at: number[] = [];
  readonly uv: number[] = [];
  private readonly color: number[] = [];
  readonly index: number[] = [];
  /** The solid round parts behind the leaves. */
  readonly hearts: Heart[] = [];

  corner(at: THREE.Vector3, part: number, color: THREE.Color, dx = 0, dy = 0, u = 0.5, v = 0.5, dz = 0, stamp?: Stamp) {
    const [cx, cy] = cell(stamp ?? (part === BLOSSOM ? 'dots' : part <= LEAF ? 'leaves' : 'solid'));
    this.offset.push(dx, dy, dz); this.at.push(at.x, at.y, at.z, part); this.uv.push((cx + u) / ACROSS, (cy + v) / DOWN); this.color.push(color.r, color.g, color.b);
    return this.offset.length / 3 - 1;
  }
  card(at: THREE.Vector3, part: number, size: number, turn: number, color: THREE.Color, stamp?: Stamp) {
    const c = Math.cos(turn) * size, s = Math.sin(turn) * size;
    const [a, b, d, e] = ([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const).map(([x, y]) => this.corner(at, part, color, x * c - y * s, x * s + y * c, x + 0.5, 0.5 - y, 0, stamp));
    this.index.push(a!, b!, d!, a!, d!, e!);
  }
  solid(shape: THREE.BufferGeometry, part: number, paint: (normal: THREE.Vector3, at: THREE.Vector3) => THREE.Color, round = false) {
    const plain = shape.index ? shape.toNonIndexed() : shape, p = plain.getAttribute('position');
    if (!round) plain.computeVertexNormals(); // round shapes bring their own
    const n = plain.getAttribute('normal');
    for (let i = 0; i < p.count; i++) {
      const at = new THREE.Vector3().fromBufferAttribute(p, i);
      this.index.push(this.corner(at, part, paint(new THREE.Vector3().fromBufferAttribute(n, i), at)));
    }
    if (part !== WOOD) return;
    // The same shape again for its ink line, which the shader makes a little bigger. Each corner carries which way that is.
    const key = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 2000)).join(), out = new Map<string, THREE.Vector3>();
    for (let i = 0; i < p.count; i++) { const facing = new THREE.Vector3().fromBufferAttribute(n, i), sum = out.get(key(i)); if (sum) sum.add(facing); else out.set(key(i), facing); }
    for (let i = 0; i < p.count; i++) {
      const at = new THREE.Vector3().fromBufferAttribute(p, i), way = out.get(key(i))!;
      this.index.push(this.corner(at, LINE, paint(new THREE.Vector3().fromBufferAttribute(n, i), at), way.x, way.y, 0.5, 0.5, way.z));
    }
  }
  /** A round trunk, whose light the shader works out. Each corner carries which way it faces. */
  bark(shape: THREE.BufferGeometry, kind = 0, own = false) {
    const p = shape.getAttribute('position'), n = shape.getAttribute('normal'), first = this.offset.length / 3, index = shape.index!, calm = shape.getAttribute('calm'), sunk = shape.getAttribute('sunk'), around = shape.getAttribute('uv'), line = new THREE.Color(STYLE.bark[1]);
    for (const part of [BARK, LINE]) for (let i = 0; i < p.count; i++) this.corner(new THREE.Vector3().fromBufferAttribute(p, i).addScaledVector(new THREE.Vector3().fromBufferAttribute(n, i), part === LINE && sunk?.getX(i) ? -0.07 : 0), part, part === BARK ? new THREE.Color(kind, calm ? calm.getX(i) : 0, 1) : own ? new THREE.Color(kind, calm ? calm.getX(i) : 0, 2) : line, n.getX(i), n.getY(i), 0.5, 0.5, n.getZ(i));
    if (around) for (let k = 0; k < 2; k++) for (let i = 0; i < p.count; i++) { const at = (first + k * p.count + i) * 2; this.uv[at] = around.getX(i); this.uv[at + 1] = around.getY(i); }
    for (const from of [first, first + p.count]) for (let i = 0; i < index.count; i++) this.index.push(from + index.getX(i));
  }
  /** Ground that rises around a foot. calm says how close to the bark a point is. */
  earth(shape: THREE.BufferGeometry) {
    const p = shape.getAttribute('position'), way = shape.getAttribute('normal'), calm = shape.getAttribute('calm'), first = this.offset.length / 3;
    for (let i = 0; i < p.count; i++) this.corner(new THREE.Vector3().fromBufferAttribute(p, i), BARK, new THREE.Color(99, calm.getX(i), 1), way.getX(i), way.getY(i), 0.5, 0.5, way.getZ(i));
    const around = shape.getAttribute('uv'); for (let i = 0; i < p.count; i++) { this.uv[(first + i) * 2] = around.getX(i); this.uv[(first + i) * 2 + 1] = around.getY(i); }
    for (let i = 0; i < shape.index!.count; i++) this.index.push(first + shape.index!.getX(i));
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.offset, 3)); g.setAttribute('aAt', new THREE.Float32BufferAttribute(this.at, 4));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('aColor', new THREE.Float32BufferAttribute(this.color, 3));
    g.setIndex(this.index);
    return g;
  }
  /** The same shape without what nobody can ever see behind its leaves. Only for one that stands still, with its leaves closed. */
  buildSeen(away: THREE.Vector3, masks: Masks) {
    const right = new THREE.Vector3().crossVectors(away, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(right, away), g = this.build();
    g.setIndex(seenIndex(this, this.hearts, masks, { right, up, away }, { leaf: LEAF, heart: HEART, core: CORE, line: LINE }));
    return shareCorners(g);
  }
}

/** Working out what can be seen takes a few milliseconds for each shape, so that comes later, see forest.ts. */
export const withSeen = (b: Builder, away: THREE.Vector3) => { const g = b.build(); g.userData.seen = (masks: Masks) => b.buildSeen(away, masks); return g; };

const colors = (list: readonly number[]) => list.map(c => new THREE.Color(c));
/** Lit from one side in three flat tones, like the rest of the picture. */
export const toned = (list: readonly number[], sun: THREE.Vector3) => { const [a, b, c] = colors(list); return (n: THREE.Vector3) => { const light = n.dot(sun); return light > 0.62 ? a! : light > 0.05 ? b! : c!; }; };

/** Leaves in small rosettes. Neighbors share a tone and each has a brighter middle on top, so a treetop reads as many soft tufts. */
function crown(b: Builder, blobs: readonly Blob[], opens: boolean, perArea: number, size: number, random: () => number, sun: THREE.Vector3, away: THREE.Vector3, blossom?: THREE.Color, shades: readonly number[] = STYLE.leaves, middleColor: number = STYLE.heart) {
  const tones = colors(shades), heart = new THREE.Color(middleColor);
  const right = new THREE.Vector3().crossVectors(away, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(right, away);
  const top = Math.max(...blobs.map(o => o[1] + o[3])), bottom = Math.min(...blobs.map(o => o[1] - o[3]));
  const cards: { at: THREE.Vector3; color: THREE.Color; far: number; part: number }[] = [];
  for (const [x, y, z, r] of blobs) {
    const puffs = Math.round(perArea * r * r), start = random() * 6.283;
    for (let puff = 0; puff < puffs; puff++) {
      const high = 1 - (2 * (puff + random())) / puffs, a = start + puff * 2.39996 + (random() - 0.5) * 0.3, flat = Math.sqrt(1 - high * high), out = new THREE.Vector3(flat * Math.cos(a), high, flat * Math.sin(a));
      if (out.dot(away) > 0.35) continue; // the far side is never seen
      const middle = new THREE.Vector3(x, y, z).addScaledVector(out, r * (0.9 + random() * 0.14));
      if (blobs.some(o => o[0] !== x && Math.hypot(middle.x - o[0], middle.y - o[1], middle.z - o[2]) < o[3] * 0.72)) continue;
      const light = out.dot(sun) * 0.95 + ((middle.y - bottom) / (top - bottom) - 0.5) * 1.7 + (random() - 0.5) * 1.1;
      const tone = light > 1.5 ? 0 : light > 1.1 ? 1 : light > 0.55 ? 2 : light > 0.05 ? 3 : light > -0.4 ? 4 : light > -0.85 ? 5 : 6;
      const CARDS = 6;
      for (let i = 0; i < CARDS; i++) {
        const turn = (i / CARDS) * 6.283 + random(), wide = size * (i ? 0.5 : 0), dx = Math.cos(turn) * wide, dy = Math.sin(turn) * wide;
        const at = middle.clone().addScaledVector(right, dx).addScaledVector(up, dy).addScaledVector(away, (i ? (random() - 0.5) * 0.1 : -0.16) - dy * 0.3);
        const shaded = dy - dx * 0.6 < -size * 0.22 ? 1 : 0;
        cards.push({ at, color: tones[Math.min(6, Math.max(0, tone + shaded - (i || random() < 0.5 ? 0 : 1)))]!, far: at.dot(away), part: opens ? LEAF : LOW_LEAF });
      }
      if (blossom && out.y > -0.3 && random() < 0.8) { const at = middle.clone().addScaledVector(away, -0.4); cards.push({ at, color: blossom, far: at.dot(away), part: BLOSSOM }); }
    }
    b.hearts.push([x, y, z, r * 0.8]);
    b.solid(new THREE.IcosahedronGeometry(r * 0.8, 2).translate(x, y, z), opens ? HEART : CORE, () => heart);
  }
  // Nearest first, so the leaves behind them can be skipped.
  cards.sort((p, q) => p.far - q.far);
  for (const { at, color, part } of cards) b.card(at, part, size * (0.85 + random() * 0.3), random() * 6.283, color);
}

/** One straight, narrowing piece of a branch. */
function limb(from: THREE.Vector3, to: THREE.Vector3, wide: number, narrow: number, sides: number) {
  const along = to.clone().sub(from), tall = along.length();
  return new THREE.CylinderGeometry(narrow, wide, tall, sides, 1, true).translate(0, tall / 2, 0)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize())).translate(from.x, from.y, from.z);
}
/** The branches inside a treetop, one to each round part of it. You see them when the leaves open. */
function branches(b: Builder, blobs: readonly Blob[], random: () => number, wood: (n: THREE.Vector3) => THREE.Color, by = new THREE.Vector3()) {
  const PIECES = 3;
  for (const [x, y, z, r] of blobs) {
    const side = Math.hypot(x, z) > 0.9, from = new THREE.Vector3(0, side ? 2.5 + random() * 0.6 : 3.2, 0), wide = side ? 0.13 : 0.2;
    // Leaves the trunk sideways and then turns up, as an oak's branches do.
    const bend = side ? new THREE.Vector3(x * 0.6, from.y + 0.3, z * 0.6) : new THREE.Vector3(-x * 0.2, 3.9, -z * 0.2);
    from.add(by); bend.y += by.y;
    const curve = new THREE.QuadraticBezierCurve3(from, bend, new THREE.Vector3(x, y + r * 0.3, z)), width = (t: number) => wide * (1 - t * 0.75);
    for (let i = 0; i < PIECES; i++) b.solid(limb(curve.getPoint(i / PIECES), curve.getPoint((i + 1) / PIECES), width(i / PIECES), width((i + 1) / PIECES), 6), WOOD, wood);
    for (const t of [0.5, 0.75]) {
      const start = curve.getPoint(t), out = curve.getTangent(t).add(new THREE.Vector3(random() - 0.5, 0.2 + random() * 0.4, random() - 0.5).multiplyScalar(1.7)).setLength(r * 0.55);
      b.solid(limb(start, out.add(start), width(t) * 0.6, 0.015, 4), WOOD, wood);
    }
  }
}

/** An oak is its treetop. The trunk is a shape of its own, so that any trunk can stand under any treetop. */
export type Shape = 'oak' | 'trunk' | 'bush' | 'rock' | 'stump' | 'hollowtree' | 'hollowbush' | 'hollowrock' | 'hollowstump';
/** A few versions of each shape, so neighbors differ. */
export function growShapes(sun: THREE.Vector3, away: THREE.Vector3): { shapes: Record<Shape, THREE.BufferGeometry[]>; /** The round parts of each version's treetop. */ crowns: { oak: Blob[][]; hollowtree: Blob[][] } } {
  const random = seeded(12), wobble = (n: number) => (random() - 0.5) * n;
  const make = (count: number, draw: (b: Builder, i: number) => void, leafy = false) => Array.from({ length: count }, (_, i) => { const b = new Builder(); draw(b, i); return leafy ? withSeen(b, away) : b.build(); });
  const wood = toned(STYLE.bark, sun), stone = toned(STYLE.rock, sun), moss = toned([STYLE.moss[0], STYLE.moss[0], STYLE.moss[1]], sun);
  const crowns: Blob[][] = [];
  const hollow = growHollowTrees(sun, away), duskWood = toned(STYLE.hollow.bark, sun), [duskLight, duskDark] = STYLE.hollow.moss, duskMoss = toned([duskLight, duskLight, duskDark], sun);
  const rocks = (green: typeof moss) => (b: Builder) => {
    for (const [x, z, r] of [[0, 0, 0.52], [0.5, 0.22, 0.27], [-0.32, 0.45, 0.2]] as const)
      b.solid(boulder(r * 1.12, random() * 9).scale(1.1, 0.82, 1).rotateY(random() * 6).translate(x, r * 0.35, z), WOOD, n => (n.y > 0.55 ? green(n) : stone(n)));
  };
  const cutTrunk = (bark: typeof wood, inside: number) => (b: Builder) => {
    const cut = new THREE.Color(inside);
    b.solid(new THREE.CylinderGeometry(0.34, 0.44, 0.36, 10).translate(0, 0.18, 0), WOOD, n => (n.y > 0.9 ? cut : bark(n)));
  };
  const bushBlobs = (): Blob[] => [[0, 0.62, 0, 0.82], [0.66 + wobble(0.2), 0.42, wobble(0.6), 0.56], [-0.6, 0.44, wobble(0.6), 0.58], [wobble(0.4), 0.44, 0.62, 0.56]];
  const vine = toned([0x6d8a4a, 0x4a6b42, 0x2e4c3c], sun), vineLeaves = [0xcfe07c, 0xa3c763, 0x67a457, 0x3a8152, 0x22624c].map(c => new THREE.Color(c));
  const shapes = {
    oak: make(4, b => {
      for (let i = 0; i < 4; i++) wobble(1); // keeps the treetops as they were
      const ring = Array.from({ length: 7 }, (_, i): Blob => { const a = i * 0.898 + wobble(0.5), d = 1.4 + wobble(0.4); return [Math.cos(a) * d, CROWN - 0.4 + wobble(1), Math.sin(a) * d, 0.85 + random() * 0.4]; });
      const blobs: Blob[] = [[0, CROWN + 0.2, 0, 1.6], [wobble(1), CROWN + 1.2 + wobble(0.4), wobble(1), 1.15], ...ring];
      crowns.push(blobs);
      branches(b, blobs, seeded(crowns.length), wood);
      crown(b, blobs, true, 22, 0.7, random, sun, away);
    }, true),
    bush: make(5, (b, i) => crown(b, bushBlobs(), false, 28, 0.55, random, sun, away, i > 1 ? new THREE.Color(STYLE.blossoms[i - 2]) : undefined), true),
    rock: make(3, rocks(moss)), trunk: make(TRUNK_LOOKS, (b, i) => b.bark(growTrunk(i))),
    stump: make(TRUNK_LOOKS, (b, i) => { const { bark, cut, inner } = growStump(i), rim = new THREE.Color(STYLE.cutRim), middle = new THREE.Color(STYLE.cut); b.bark(bark); b.solid(cut, CORE, () => rim); b.solid(inner, CORE, () => middle); }),
    hollowtree: hollow.shapes, hollowrock: make(2, rocks(duskMoss)), hollowstump: make(1, cutTrunk(duskWood, STYLE.hollow.cut)),
    hollowbush: make(STYLE.hollow.bushes.length, (b, i) => { const shades = STYLE.hollow.bushes[i]!; crown(b, bushBlobs(), false, 28, 0.55, random, sun, away, undefined, shades, shades[5]); }, true),
  };
  // The concept trees come after the game's own.
  OAKS.forEach((o, i) => {
    const b = new Builder(), blobs = crownOf(o, CROWN); crowns.push(blobs);
    if (!o.whole) branches(b, blobs, seeded(40 + i), wood, new THREE.Vector3(blobs[0]![0], o.up, blobs[0]![2]));
    crown(b, blobs, true, 22, 0.7, seeded(60 + i), sun, away); shapes.oak.push(withSeen(b, away));
    const t = new Builder(), { stems, leaves } = growVines(o); t.bark(o.whole ? growWhole(o, blobs) : growOak(o), i + 1, o.whole);
    if (o.whole) t.earth(growMound(o));
    for (const stem of stems) for (let k = 1; k < stem.length; k++) t.solid(limb(stem[k - 1]!, stem[k]!, 0.018, 0.016, 5), WOOD, vine);
    leaves.sort((p, q) => p.at.dot(away) - q.at.dot(away));
    leaves.forEach((leaf, k) => { const light = leaf.out.dot(sun) + ((k * 0.618) % 1) * 0.7 - 0.2 + leaf.at.y * 0.05, tone = light > 0.75 ? 0 : light > 0.45 ? 1 : light > 0.05 ? 2 : light > -0.3 ? 3 : 4; t.card(leaf.at, LOW_LEAF, leaf.size, leaf.turn, vineLeaves[tone]!); });
    shapes.trunk.push(t.build());
  });
  return { shapes, crowns: { oak: crowns, hollowtree: hollow.crowns } };
}
