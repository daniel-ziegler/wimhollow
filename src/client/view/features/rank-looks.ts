// What each step of the ladder grows on any creature, and what the extras of its kind (`CLIMBS` in ranks.ts) do, one entry each. The colors are in coats.ts. What they wear is grown, not put on: thorn leaves, horns, blossoms, claws.
// A figure only says where its head, neck, back and hands are (`Spots`), and everything here is made to fit there.
import * as THREE from 'three';
import { EXTRA_IDS, extrasOf, powerOf, TIER_IDS, tierOf, type ExtraId, type TierId } from '../../../rules/features/kinds/ranks';
import { largerOf, type ImpKind } from '../../../rules/features/kinds';
import type { SeenImp } from '../../fight';
import { petal } from '../face';
import { ball, Model, tube, type P } from '../model';
import { COLORS } from '../palette';
import { boulder, join, put } from '../shapes';
import { BURNT } from './health-bar';
import { litPart } from './lit';
import { OWN } from './rank-own';
import { rankWays } from './rank-ways';

/** A place on a figure: the part it moves with, and where that is in the part's own units. */
interface Spot { on: THREE.Object3D; at: P }
export interface Spots {
  /** What lights the figure up when it is hit. */
  flash: THREE.Material;
  /** How many of the figure's own units a tile is, if not 1. */
  unit?: number;
  /** How large things on it are, next to an imp. */
  size?: number;
  /** Where a wreath lies on its head, how wide that is, and how far it tips forward. */
  head: Spot & { wide: number; tip?: number };
  /** On one brow, just in front of it. turn: how far it looks to the side. */
  brow: Spot & { turn?: number };
  /** The middle of a collar. */
  neck: Spot & { wide: number; tip?: number };
  back: Spot & { wide: number };
  /** Where claws grow, and which way. */
  hands: readonly (Spot & { way: P })[];
  /** Parts that this kind's own growth in rank-own.ts sits on, in the figure's units. */
  own?: { readonly [part: string]: THREE.Object3D | readonly THREE.Object3D[] };
}

const { leaves, golds, corals, teals, stones } = COLORS;
const THORN = [0x2f5a4a, 0x41735a, 0x7d3a55] as const, HORN = [0x8a5f55, 0xead9b8] as const, GOLDEN = [golds[0], golds[1]] as const, DARK_GOLD = [BURNT.black, 0xd07c2a] as const, SCAR = 0xf2b9b4, CLAW = 0xfff3dc, CLAW_ROOT = 0x9c3b4a;
const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);

/** Collects what grows on each part of the figure, in tiles around the spot. */
export class Growth {
  readonly on = new Map<THREE.Object3D, THREE.BufferGeometry[]>();
  readonly size: number;
  /** known: its shapes are there already, so it only counts where they go. */
  constructor(readonly spots: Spots, private readonly known: boolean, private readonly jobs?: (() => void)[]) { this.size = spots.size ?? 1; }
  /** What is left to do once all jobs are done, in order. */
  readonly ends: (() => void)[] = [];
  /** Builds something now, or piece by piece in `jobs`, and then hands over its parts. */
  private make(build: (m: Model) => void, done: (parts: THREE.BufferGeometry[]) => void) {
    const { jobs } = this, m = new Model(jobs && (job => jobs.push(job)));
    if (jobs) { jobs.push(() => build(m)); this.ends.push(() => done(m.parts)); } else { build(m); done(m.parts); }
  }
  /** The single parts of `own`. */
  get own() { return (this.spots.own ?? {}) as { readonly [part: string]: THREE.Object3D | undefined }; }
  /** Something on a part, in the part's own units. */
  onto(on: THREE.Object3D, build: (m: Model) => void) {
    const parts = this.on.get(on) ?? [];
    this.on.set(on, parts);
    if (!this.known) this.make(build, made => parts.push(...made));
  }
  /** The same on each of several alike. */
  each(name: string, build: (m: Model, i: number) => void) { (this.spots.own?.[name] as readonly THREE.Object3D[]).forEach((on, i) => this.onto(on, m => build(m, i))); }
  /** Something around a spot, in tiles. */
  at(spot: Spot, build: (m: Model) => void, turn: P = [0, 0, 0]) {
    const parts = this.on.get(spot.on) ?? [], unit = this.spots.unit ?? 1, [x, y, z] = spot.at;
    this.on.set(spot.on, parts);
    if (!this.known) this.make(build, made => parts.push(...made.map(p => put(p, [x, y, z], turn, this.size * unit))));
  }
}

/** Pointed leaves all around, but for a gap in front where the face is. */
function collar(g: Growth, count: number, long: number, color: number, rise: number, gap = 0.75) {
  const { neck } = g.spots, wide = neck.wide / g.size;
  g.at(neck, m => { for (let i = 0; i < count; i++) {
    const a = gap + (i + 0.5) / count * (TAU - 2 * gap);
    m.add(petal(6, 4), color, [Math.sin(a) * wide * 0.82, 0, Math.cos(a) * wide * 0.82], [Math.PI / 2 - rise, a, 0], [0.062, long * (i % 2 ? 0.86 : 1), 0.02]);
  } }, [neck.tip ?? 0, 0, 0]);
}
/** Two curved horns from the sides of the head: stubs, then long ones, then golden ones. low: how long a second pair is that sweeps to the front below them. points: how many further points grow out of each, as on antlers. */
function horns(g: Growth, long: number, [root, tip]: readonly [number, number] = HORN, { low = 0, points = 0 } = {}) {
  const { head } = g.spots, wide = head.wide / g.size * 0.9;
  g.at(head, m => { for (const s of [-1, 1]) {
    const way: P[] = [[s * wide * 0.8, -0.05, 0], [s * (wide + long * 0.42), long * 0.14, 0], [s * (wide + long * 0.55), long * 0.58, 0.02], [s * (wide + long * 0.3), long, 0.07]];
    m.add(tube(way, t => (0.045 + long * 0.08) * (1 - t) ** 0.75 + 0.004, 10, 7), tip);
    m.mark(tube(way, t => (t < 0.3 ? (0.05 + long * 0.08) * (1 - t) ** 0.75 : 0.0001), 10, 7), root);
    if (low) m.add(tube([[s * wide * 0.85, -0.1, 0.05], [s * (wide + low * 0.55), -0.14, 0.12], [s * (wide + low * 0.8), -0.02, 0.12 + low * 0.5], [s * (wide + low * 0.55), low * 0.35, 0.1 + low * 0.85]], t => (0.03 + low * 0.08) * (1 - t) ** 0.75 + 0.003, 8, 6), tip);
    for (let i = 0; i < points; i++) {
      const y = long * (0.34 + i * 0.3), x = wide + long * (0.52 - i * 0.03), more = long * (0.42 - i * 0.1);
      m.add(tube([[s * x, y, 0.01], [s * (x + more * 0.5), y + more * 0.2, 0.01], [s * (x + more * 0.72), y + more * 0.85, 0.03]], t => long * 0.062 * (1 - t) ** 0.8 + 0.003, 6, 6), tip);
    }
  } }, [head.tip ?? 0, 0, 0]);
}
/** One flower that looks up, with its middle at 0. */
function flower(m: Model, at: P, turn: P, wide: number, color: number, inner: number) {
  m.in(at, turn, () => {
    for (let i = 0; i < 5; i++) m.add(petal(6, 4), color, [0, 0, 0], [1.2, i / 5 * TAU, 0], [wide * 0.42, wide, wide * 0.16]);
    m.mark(ball(8, 6), inner, [0, wide * 0.16, 0], [0, 0, 0], [wide * 0.34, wide * 0.24, wide * 0.34]);
  });
}
/** A wreath of blossoms, the largest in front. */
function crown(g: Growth) {
  const { head } = g.spots, wide = head.wide / g.size, count = 7;
  g.at(head, m => {
    for (let i = 0; i < count; i++) {
      const a = i / count * TAU, front = Math.cos(a), size = 0.115 + 0.035 * front;
      flower(m, [Math.sin(a) * wide, 0.02, Math.cos(a) * wide], [0.95, a, 0], size, i % 2 ? golds[3] : i ? 0xffffff : golds[2], i % 2 ? corals[2] : golds[1]);
      const b = a + TAU / count / 2;
      m.add(petal(6, 4), leaves[1], [Math.sin(b) * wide, 0, Math.cos(b) * wide], [1.0, b, 0], [0.05, 0.17, 0.02]);
    }
  }, [head.tip ?? 0, 0, 0]);
}
/** An old scar across one brow, with two stitches' worth of cross lines. */
function scar(g: Growth) {
  const { brow } = g.spots;
  g.at(brow, m => {
    m.mark(new THREE.CapsuleGeometry(0.0105, 0.15, 3, 6), SCAR, [0, 0, 0], [0, 0, -0.35]);
    for (const y of [0.035, -0.04]) m.mark(new THREE.CapsuleGeometry(0.0075, 0.045, 3, 6), SCAR, [y * 0.36, y, 0.002], [0, 0, 1.1]);
  }, [0, brow.turn ?? 0, 0]);
}

/** What grows on each, and how it holds itself. wide, tall: its shape. lean: how far forward, in radians. twitch: how often it jerks. hop: how it bounces, in tiles. */
interface Look { grows?(g: Growth): void; wide?: number; tall?: number; lean?: number; twitch?: number; hop?: number }
export const LOOKS: Readonly<Record<TierId | ExtraId, Look>> = {
  grunt: {},
  scrapper: { grows: g => { scar(g); horns(g, 0.13); } },
  veteran: { grows: g => { scar(g); collar(g, 11, 0.42, THORN[1], 0.5); horns(g, 0.2); } },
  elite: { grows: g => { scar(g); collar(g, 11, 0.45, THORN[0], 0.55); collar(g, 10, 0.32, THORN[2], 0.2); horns(g, 0.46, HORN, { low: 0.24 }); } },
  master: { grows: g => { scar(g); collar(g, 12, 0.48, THORN[2], 0.6); collar(g, 11, 0.34, THORN[1], 0.22); horns(g, 0.62, GOLDEN, { low: 0.34, points: 1 }); } },
  champion: { grows: g => { scar(g); collar(g, 13, 0.5, THORN[2], 0.65); collar(g, 12, 0.36, THORN[0], 0.25); horns(g, 0.74, DARK_GOLD, { low: 0.4, points: 2 }); crown(g); } },
  tough: { wide: 1.24, tall: 0.97 },
  fierce: {
    lean: 0.2, twitch: 1,
    // Red quills that stand up along its back.
    grows: g => g.at(g.spots.back, m => { for (let i = 0; i < 7; i++) { const s = (i - 3) / 3, w = g.spots.back.wide / g.size; m.add(petal(6, 4), i % 2 ? corals[2] : corals[1], [s * w * 0.95, 0.05 - Math.abs(s) * 0.05, 0], [-0.35, 0, -s * 1.05], [0.06, 0.62 - Math.abs(s) * 0.1, 0.03]); } }),
  },
  deadly: {
    lean: 0.05,
    grows: g => { for (const hand of g.spots.hands) {
      const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(...hand.way).normalize()), 'YXZ');
      g.at(hand, m => { for (const k of [-1, 0, 1]) {
        const long = k ? 0.25 : 0.31, way: P[] = [[k * 0.035, -0.02, 0], [k * 0.07, long * 0.5, 0.03], [k * 0.075, long, -0.03]];
        m.add(tube(way, t => 0.03 * (1 - t) ** 0.8 + 0.002, 6, 5), CLAW).add(ball(6, 5), CLAW_ROOT, [k * 0.035, -0.005, 0], [0, 0, 0], 0.036);
      } }, [turn.x, turn.y, turn.z]);
    } },
  },
  nimble: {
    wide: 0.9, tall: 1.08, hop: 0.07,
    // Two long feathery leaves that trail behind it.
    grows: g => g.at(g.spots.back, m => { for (const s of [-1, 1]) for (const [k, long] of [[0.75, 0.85], [1.25, 0.62]] as const) m.add(petal(6, 6), k < 1 ? teals[2] : teals[3], [s * 0.07, 0.02, 0], [-0.5, 0, -s * k], [0.075, long, 0.02]); }),
  },
  stubborn: {
    wide: 1.06, tall: 0.95,
    // Stones with a little moss have grown onto its back and shoulders.
    grows: g => g.at(g.spots.back, m => { const w = g.spots.back.wide / g.size; for (const [x, y, r, k] of [[0, 0.1, 0.2, 0], [-1.15, 0.0, 0.18, 1], [1.15, -0.01, 0.19, 2]] as const) m.add(boulder(r, 5 + k), stones[k === 1 ? 2 : 1], [x * w, y, 0]).mark(ball(9, 6), leaves[2], [x * w, y + r * 0.72, 0], [0, 0, 0], [r * 0.7, r * 0.25, r * 0.7]); }),
  },
};

/** What each step or extra grows is made once for each kind, and everyone shares it, so that a mix nobody met before doesn't hold up the picture. */
const made = new Map<string, (THREE.BufferGeometry | null)[]>();
/** All that was made so far, by name. */
export const allGrown = (): ReadonlyMap<string, readonly (THREE.BufferGeometry | null)[]> => made;
/** Takes what a worker made. False if it is there already, because somebody met one in the meantime. */
export function bringGrown(key: string, shapes: (THREE.BufferGeometry | null)[]): boolean { if (made.has(key)) return false; made.set(key, shapes); return true; }
/** Grows what belongs to this rank onto a figure that was just made. Do it before `fuse`, and it costs nothing more to draw. */
export function dressFor(kind: ImpKind, rank: number, all: readonly Spots[]) {
  const grown = [...(rankWays.tier === 'stars' ? [] : [tierOf(rank)]), ...(rankWays.trait === 'color' ? [] : extrasOf(kind, rank))];
  if (rank) all.forEach((spots, n) => { for (const id of grown) grow(kind, id, spots, n); });
}
/** What grows there, and the name that its shapes are kept by. */
function growthOf(kind: ImpKind, id: TierId | ExtraId, spots: Spots, n: number) {
  // The old Woolgather, which the lab still shows, hasn't the parts that its newer ranks grow on, so it grows what every kind can.
  const old = kind === 'fleecer' && !spots.own, own = old ? undefined : OWN[kind], step = TIER_IDS.indexOf(id as TierId);
  return { grows: !own ? LOOKS[id].grows : step > 0 ? (g: Growth) => own(g, step, n) : undefined, key: `${kind}${old ? '-old' : ''}.${id}.${n}` };
}
const joined = (parts: THREE.BufferGeometry[]) => (parts.length ? join(parts) : null);
function grow(kind: ImpKind, id: TierId | ExtraId, spots: Spots, n: number) {
  const { grows, key } = growthOf(kind, id, spots, n), had = made.get(key);
  if (!grows) return;
  const g = new Growth(spots, !!had);
  grows(g);
  // Which parts it grows on is always in the same order.
  const shapes = had ?? [...g.on.values()].map(joined);
  made.set(key, shapes);
  [...g.on.keys()].forEach((on, i) => { const shape = shapes[i]; if (shape) on.add(litPart(shape, spots.flash)); });
}
/** Makes all of them for a kind ahead of time, in small pieces, because people play meanwhile: a mane or a bush of bells in one go held up the picture for up to 0.1 seconds. */
export function* growAhead(kind: ImpKind, all: readonly Spots[]): Generator<void> {
  for (const [n, spots] of all.entries()) for (const id of [...TIER_IDS, ...EXTRA_IDS]) {
    const { grows, key } = growthOf(kind, id, spots, n);
    if (!grows) continue;
    if (!made.has(key)) {
      const jobs: (() => void)[] = [], g = new Growth(spots, false, jobs), shapes: (THREE.BufferGeometry | null)[] = [];
      grows(g);
      for (const job of jobs) { job(); yield; }
      for (const end of g.ends) { end(); yield; }
      for (const parts of g.on.values()) { shapes.push(joined(parts)); yield; }
      // Somebody may have met one in the meantime.
      if (!made.has(key)) made.set(key, shapes);
    }
    grow(kind, id, spots, n); yield;
  }
}

export interface Posture { wide: number; tall: number; lean: number; hop: number }
/** How it holds itself now: its shape by its size and extras, and how it leans and twitches while it is on its feet. */
export function postureOf(imp: SeenImp, now: number): Posture {
  const size = powerOf(imp.kind, imp.rank).size * largerOf(imp), out: Posture = { wide: size, tall: size, lean: 0, hop: 0 }, stands = imp.state === 'idle' || imp.state === 'chase', time = now / 1000 + imp.id * 1.7;
  if (rankWays.trait !== 'color') for (const id of extrasOf(imp.kind, imp.rank)) {
    const { wide = 1, tall = 1, lean = 0, twitch = 0, hop = 0 } = LOOKS[id];
    out.wide *= wide; out.tall *= tall; out.lean += stands ? lean : lean * 0.3;
    // A short jerk now and then, never in time with the others.
    if (twitch && stands) { const beat = (time * 0.9) % 1; if (beat < 0.22) out.lean += Math.sin(beat / 0.22 * TAU * 2) * 0.07 * (1 - beat / 0.22); }
    if (hop && stands) out.hop += hop * Math.abs(Math.sin(time * 6)) * (0.35 + Math.min(1, imp.speed / 2));
  }
  return out;
}
