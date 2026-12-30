// Trees, bushes and rocks. The camera never turns, so a treetop is a set of flat leaf drawings that already face it.
import * as THREE from 'three';
import { seeded } from '../../../rules/map';
import { shareCorners } from '../shapes';
import { seenIndex, type Heart, type Masks } from './hidden';
import { ACROSS, DOWN, STAMPS, type Stamp } from './stamps';
import { CLUMPS, GREATS, GREATS_FROM, HOLLOW_CLUMPS, onSheet, rockShape, type Rock } from './rocks';
import { STYLE } from './style';
import { growHollowTrees, growMoonTree } from './hollow-trees';
import type { Wood } from './hollow-wood';
import { growSoil } from './soil';
import { CUT, growCut, TRUNK_LOOKS } from './trunks';
import { growFoot, growWood, RING } from './wood';

/** How high the middle of a treetop is, for a tree of size 1. */
export const CROWN = 5;
export type Blob = readonly [x: number, y: number, z: number, radius: number];
/** What a corner belongs to. A treetop's leaves, and the heart behind them, open up when they hide you. The rest never does. */
export const LOW_LEAF = -1, CORE = 1.9;
const BLOSSOM = -2, HEART = 1, BARK = 2.2, LINE = 3, BARK_LINE = 3.1, STONE = 1.7, STONE_LINE = 3.5;
export const LEAF = 0, WOOD = 2;
/** Whether a finished shape is nothing but leaves, wood in one color and what is behind them, without bark, rock or ink lines. */
export function isLeafy(shape: THREE.BufferGeometry) {
  const at = shape.getAttribute('aAt');
  for (let i = 0; i < at.count; i++) { const part = at.getW(i); if (part > WOOD + 0.01 || Math.abs(part - STONE) < 0.1) return false; }
  return true;
}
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
  /** A rock, whose light and moss are in the picture of rocks. Its line is finer than others and close to its own color, so that it blends in. */
  rock(shape: THREE.BufferGeometry, square: number, right: THREE.Vector3, up: THREE.Vector3, sun: THREE.Vector3) {
    const p = shape.getAttribute('position'), n = shape.getAttribute('normal'), first = this.offset.length / 3, index = shape.index!, white = new THREE.Color(1, 1, 1);
    const [dark, sunny] = STYLE.rockLine.map(c => new THREE.Color(c)) as [THREE.Color, THREE.Color];
    for (const part of [STONE, STONE_LINE]) for (let i = 0; i < p.count; i++) {
      const at = new THREE.Vector3().fromBufferAttribute(p, i), way = new THREE.Vector3().fromBufferAttribute(n, i), line = part === STONE_LINE;
      const c = this.corner(at, part, line ? dark.clone().lerp(sunny, THREE.MathUtils.smoothstep(way.dot(sun), -0.1, 0.45)) : white, way.x, way.y, 0.5, 0.5, way.z);
      this.uv.splice(c * 2, 2, ...onSheet(square, at, right, up));
    }
    for (const from of [first, first + p.count]) for (let i = 0; i < index.count; i++) this.index.push(from + index.getX(i));
  }
  /** Wood from wood.ts, whose light the shader works out. Each corner carries which way it faces. */
  bark(shape: THREE.BufferGeometry) {
    const [p, n, around, calm, sunk] = ['position', 'normal', 'uv', 'calm', 'sunk'].map(name => shape.getAttribute(name)!) as [THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute], first = this.offset.length / 3, index = shape.index!;
    for (const part of [BARK, BARK_LINE]) for (let i = 0; i < p.count; i++) {
      const at = new THREE.Vector3().fromBufferAttribute(p, i), way = new THREE.Vector3().fromBufferAttribute(n, i);
      // No line where one part is inside another.
      if (part === BARK_LINE && sunk.getX(i)) at.addScaledVector(way, -0.07);
      const c = this.corner(at, part, new THREE.Color(calm.getX(i), 0, 0), way.x, way.y, 0.5, 0.5, way.z);
      this.uv[c * 2] = around.getX(i); this.uv[c * 2 + 1] = around.getY(i);
    }
    for (const from of [first, first + p.count]) for (let i = 0; i < index.count; i++) this.index.push(from + index.getX(i));
  }
  /** A Hollow tree's wood from hollow-wood.ts. */
  dusk({ at, normal, around, color, index }: Wood) {
    const first = this.offset.length / 3;
    for (const part of [BARK, BARK_LINE]) for (let i = 0; i < at.count; i++) {
      const c = this.corner(new THREE.Vector3().fromBufferAttribute(at, i), part, new THREE.Color(color[i * 3]!, color[i * 3 + 1]!, color[i * 3 + 2]!), normal.getX(i), normal.getY(i), 0.5, 0.5, normal.getZ(i));
      this.uv[c * 2] = around[i * 2]!; this.uv[c * 2 + 1] = around[i * 2 + 1]!;
    }
    for (const from of [first, first + at.count]) for (let i = 0; i < index.count; i++) this.index.push(from + index.getX(i));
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

/** Leaves that are closed always hide a trunk above this height, with all but the lowest part of its branches. */
const UNDER_LEAVES = 3.4;
function withoutTop(g: THREE.BufferGeometry) {
  g.userData.seen = () => {
    const low = new THREE.BufferGeometry(), at = g.getAttribute('aAt'), index = g.index!, kept: number[] = [];
    for (let i = 0; i < index.count; i += 3) { const corners = [0, 1, 2].map(k => index.getX(i + k)); if (Math.min(...corners.map(c => at.getY(c))) < UNDER_LEAVES) kept.push(...corners); }
    for (const [name, a] of Object.entries(g.attributes)) low.setAttribute(name, a);
    low.setIndex(kept);
    return shareCorners(low);
  };
  return g;
}

const colors = (list: readonly number[]) => list.map(c => new THREE.Color(c));
/** Lit from one side in three flat tones, like the rest of the picture. */
export const toned = (list: readonly number[], sun: THREE.Vector3) => { const [a, b, c] = colors(list); return (n: THREE.Vector3) => { const light = n.dot(sun); return light > 0.62 ? a! : light > 0.05 ? b! : c!; }; };

/** Leaves in small rosettes. Neighbors share a tone and each has a brighter middle on top, so a treetop reads as many soft tufts. */
export function crown(b: Builder, blobs: readonly Blob[], opens: boolean, perArea: number, size: number, random: () => number, sun: THREE.Vector3, away: THREE.Vector3, blossom?: THREE.Color, shades: readonly number[] = STYLE.leaves, middleColor: number = STYLE.heart) {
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

/** An oak is its treetop. The trunk is a shape of its own, so that any trunk can stand under any treetop, and so is the soil around it. */
export type Shape = 'oak' | 'trunk' | 'soil' | 'bush' | 'rock' | 'stump' | 'hollowtree' | 'hollowbush' | 'hollowrock' | 'hollowstump';
/** For land where nothing stands. */
export const NO_SHAPES: ReturnType<typeof growShapes> = { shapes: { oak: [], trunk: [], soil: [], bush: [], rock: [], stump: [], hollowtree: [], hollowbush: [], hollowrock: [], hollowstump: [] }, crowns: { oak: [], hollowtree: [] } };
/** How many of the versions, at the end of each list, are for rare trees only. */
export const RARES = { oak: 2, hollowtree: 1 } as const;
/** The treetops of the Golden Tree, round and wide, and of the Ember Pine, which narrows to a point. With luck of their own, so that all other trees stay as they are. */
function rareOaks(sun: THREE.Vector3, away: THREE.Vector3, crowns: Blob[][]) {
  const random = seeded(907), { golden, ember } = STYLE.rare;
  const ring = Array.from({ length: 6 }, (_, i): Blob => { const a = i * 1.047 + 0.3; return [Math.cos(a) * 1.75, CROWN - 0.35 + (i % 2) * 0.5, Math.sin(a) * 1.75, 1.12]; });
  const round: Blob[] = [[0, CROWN + 0.3, 0, 1.75], [0.05, CROWN + 1.75, 0.1, 1.25], ...ring];
  // Skirts of boughs, one above the other, each smaller than the one below, with a gap between them.
  const steps = ([[-1.5, 1.45, 0.78, 8], [-0.2, 1.12, 0.66, 7], [1.0, 0.8, 0.56, 6], [2.1, 0.5, 0.46, 5], [3.05, 0.2, 0.38, 3]] as const).flatMap(([up, out, r, many], k): Blob[] => [[0.01 * k, CROWN + up + 0.3, 0, Math.max(0.4, out * 0.72)], ...Array.from({ length: many }, (_, i): Blob => { const a = i / many * 6.283 + k; return [Math.cos(a) * out, CROWN + up, Math.sin(a) * out, r]; })]).concat([[0.05, CROWN + 3.85, 0, 0.3]]);
  return ([[round, golden], [steps, ember]] as const).map(([blobs, shades]) => { const b = new Builder(); crowns.push([...blobs]); crown(b, blobs, true, shades === ember ? 30 : 24, shades === ember ? 0.5 : 0.68, random, sun, away, undefined, shades, shades[5]); return withSeen(b, away); });
}
/** The Moon Tree: a crooked trunk of the Hollow under pale, silvery clouds of leaves. */
function moonTree(sun: THREE.Vector3, away: THREE.Vector3): [THREE.BufferGeometry, Blob[]] { return growMoonTree(sun, away, STYLE.rare.moon); }
/** A few versions of each shape, so neighbors differ. */
export function growShapes(sun: THREE.Vector3, away: THREE.Vector3, /** Whether the land has a Mushroom Hollow. Its trees take a while to make. */ hasHollow = true): { shapes: Record<Shape, THREE.BufferGeometry[]>; /** The round parts of each version's treetop. */ crowns: { oak: Blob[][]; hollowtree: Blob[][] } } {
  const random = seeded(12), wobble = (n: number) => (random() - 0.5) * n;
  const make = (count: number, draw: (b: Builder, i: number) => void, leafy = false) => Array.from({ length: count }, (_, i) => { const b = new Builder(); draw(b, i); return leafy ? withSeen(b, away) : b.build(); });
  const crowns: Blob[][] = [];
  const hollow = hasHollow ? growHollowTrees(sun, away) : { shapes: [], crowns: [] };
  const right = new THREE.Vector3().crossVectors(away, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(right, away);
  const clump = (b: Builder, rocks: readonly Rock[], square: number) => { for (const r of rocks) b.rock(rockShape(r, r.size[0] > 0.5 ? 12 : 6), square, right, up, sun); };
  /** The rings on a stump. The rest of it is the foot of the tree itself, see `stub` in forest.ts. */
  const rings = (b: Builder) => {
    const [light, dark] = [new THREE.Color(STYLE.hollow.cut), new THREE.Color(STYLE.hollow.cut).multiplyScalar(0.6)];
    [0.345, 0.25, 0.21, 0.11, 0.07].forEach((r, i) => b.solid(new THREE.CylinderGeometry(r, r, 0.01, 20).translate(0.01, CUT - 0.005 + i * 0.004, 0), WOOD, () => (i % 2 ? dark : light)));
  };
  const bushBlobs = (): Blob[] => [[0, 0.62, 0, 0.82], [0.66 + wobble(0.2), 0.42, wobble(0.6), 0.56], [-0.6, 0.44, wobble(0.6), 0.58], [wobble(0.4), 0.44, 0.62, 0.56]];
  const shapes = {
    oak: make(4, b => {
      for (let i = 0; i < 4; i++) wobble(1); // keeps the treetops as they were
      const ring = Array.from({ length: RING.count }, (_, i): Blob => { const a = i * RING.turn + wobble(0.5), d = RING.out + wobble(0.4); return [Math.cos(a) * d, CROWN - 0.4 + wobble(1), Math.sin(a) * d, 0.85 + random() * 0.4]; });
      const blobs: Blob[] = [[0, CROWN + 0.2, 0, 1.6], [wobble(1), CROWN + 1.2 + wobble(0.4), wobble(1), 1.15], ...ring];
      crowns.push(blobs);
      crown(b, blobs, true, 22, 0.7, random, sun, away);
    }, true).concat(rareOaks(sun, away, crowns)),
    bush: make(5, (b, i) => crown(b, bushBlobs(), false, 28, 0.55, random, sun, away, i > 1 ? new THREE.Color(STYLE.blossoms[i - 2]) : undefined), true),
    rock: [...make(CLUMPS.length, (b, i) => clump(b, CLUMPS[i]!, i)), ...make(GREATS.length, (b, i) => clump(b, GREATS[i]!, GREATS_FROM + i))], trunk: Array.from({ length: TRUNK_LOOKS }, (_, i) => { const b = new Builder(); b.bark(growWood(i, CROWN)); return withoutTop(b.build()); }), soil: Array.from({ length: TRUNK_LOOKS }, (_, i) => growSoil(i)),
    stump: make(TRUNK_LOOKS, (b, i) => { const { cut, inner } = growCut(i), rim = new THREE.Color(STYLE.cutRim), middle = new THREE.Color(STYLE.cut); b.bark(growFoot(i)); b.solid(cut, CORE, () => rim); b.solid(inner, CORE, () => middle); }),
    hollowtree: hollow.shapes, hollowrock: make(HOLLOW_CLUMPS.length, (b, i) => clump(b, CLUMPS[HOLLOW_CLUMPS[i]!]!, CLUMPS.length + i)), hollowstump: make(1, rings),
    hollowbush: make(STYLE.hollow.bushes.length, (b, i) => { const shades = STYLE.hollow.bushes[i]!; crown(b, bushBlobs(), false, 28, 0.55, random, sun, away, undefined, shades, shades[5]); }, true),
  };
  if (hasHollow) { const [shape, blobs] = moonTree(sun, away); shapes.hollowtree = [...hollow.shapes, shape]; hollow.crowns.push(blobs); }
  return { shapes, crowns: { oak: crowns, hollowtree: hollow.crowns } };
}
