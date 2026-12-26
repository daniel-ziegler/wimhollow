// The stones of the ruin: cut from planes like the forest's big rocks, then worn, chipped, split and half broken. ruin.ts says where they lie.
// Their light, cracks and moss are painted ahead from the same planes, by scripts/rocks/ruin.js.
import * as THREE from 'three';
import { reach, type Cut } from '../forest/rocks';
import { at, cube, cut, Dice, loose, sidesOf, triangles, type Point, type Sides, type Stone } from './breaking';

type Plane = Cut['planes'][number];
type Planes = readonly Plane[];
export interface Damage { /** How likely half of it is gone. */ readonly half?: number; /** How likely it has split in two. */ readonly split?: number; readonly worn?: number; /** Paving. */ readonly floor?: boolean }
/** A plain stone before it is broken. `tone` is how pale it is, from 0 to 1. */
export interface Laid { readonly shape: THREE.BufferGeometry; readonly tone: number; readonly spot: Point; readonly turn: THREE.Quaternion; readonly damage: Damage }
/** One line in the front of the tablet's stone where it has cracked, from its edge to a point and `on` a little more. */
export interface Running { readonly x: number; readonly y: number; readonly way: number; readonly on: number; readonly wide: number }
export interface RuinStone {
  /** Its planes, around its own middle and before it is turned. */
  readonly cut: Cut; readonly half: Point; readonly spot: Point; readonly turn: THREE.Quaternion;
  readonly kind: 'wall' | 'floor' | 'tablet';
  /** For its paint. rolls: the luck of its cracks, one after the other. round: how sharp its edges are, for a stone one tile wide. */
  readonly look: { readonly seed: number; readonly tone: number; readonly moss: number; readonly lift?: number; readonly round?: number; readonly rolls?: readonly number[]; readonly running?: readonly Running[]; readonly smooth?: boolean };
}
/** How sharp the edges of most stones are. */
export const ROUND = 27;

const facing = (n: Point, far: number): Plane => [n.x, n.y, n.z, far];
/** The same plane, measured from another point. */
const from = (c: Point) => ([x, y, z, far]: Plane): Plane => [x, y, z, far - (x * c.x + y * c.y + z * c.z)];

/** Planes of a plain shape around its middle, worn, chipped and broken. */
function carve(shape: THREE.BufferGeometry, damage: Damage, dice: Dice) {
  shape.computeBoundingBox();
  const middle = shape.boundingBox!.getCenter(at(0, 0, 0)), half = shape.boundingBox!.getSize(at(0, 0, 0)).multiplyScalar(0.5), least = Math.min(half.x, half.y, half.z), worn = (damage.worn ?? 1) * (damage.floor ? 1 : 1.35);
  const spots = shape.getAttribute('position'), corners = Array.from({ length: spots.count }, (_, i) => at(0, 0, 0).fromBufferAttribute(spots, i).sub(middle));
  const planes: Plane[] = [], faces = sidesOf(loose(shape)).map(s => s.normal), jitter = (k: number) => dice.either(0, k);
  const add = (n: Point, inset: number) => { n.normalize(); planes.push(facing(n, Math.max(...corners.map(c => c.dot(n))) - inset)); };
  // Its sides are no longer quite straight.
  for (const n of faces) add(n.clone().add(at(jitter(0.055), jitter(0.055), jitter(0.055)).multiplyScalar(worn)), dice.between(0, 0.05) * least * worn);
  // Every edge is worn, some much more than others.
  faces.forEach((a, i) => {
    for (const b of faces.slice(i + 1)) {
      const along = a.dot(b);
      if (along < -0.3 || along > 0.8 || planes.length > 22 || dice.chance(0.3)) continue;
      const n = a.clone().multiplyScalar(dice.between(0.6, 1.5)).add(b);
      add(n, least * (dice.chance(0.28) ? dice.between(0.24, 0.5) : dice.between(0.06, 0.2)) * worn);
    }
  });
  // Corners broken off.
  for (let i = 0; i < 6 && planes.length < 28; i++) {
    const c = dice.pick(corners).clone().divide(half);
    c.x *= dice.between(0.5, 1.4); c.z *= dice.between(0.5, 1.4); c.y = Math.abs(c.y) * (dice.chance(0.8) ? 1 : -1) * dice.between(0.5, 1.5);
    add(c.divide(half).normalize(), least * (dice.chance(0.3) ? dice.between(0.45, 0.75) : dice.between(0.1, 0.4)) * worn);
  }
  // Half of it gone: a step down, sometimes two.
  const ledges: [Plane, Plane][] = [];
  if (Math.max(half.x, half.y, half.z) > 0.15 && dice.chance((damage.half ?? 0.2) * 1.25)) {
    const x = half.x >= half.z || dice.chance(0.3), side = dice.chance(0.5) ? 1 : -1, long = x ? half.x : half.z;
    const step = (far: number, up: number) => {
      const n = (x ? at(side, dice.between(-0.1, 0.45), jitter(0.35)) : at(jitter(0.35), dice.between(-0.1, 0.45), side)).normalize(), shelf = at(jitter(0.25), 1, jitter(0.25)).normalize();
      ledges.push([facing(n, far * long), facing(shelf, up * half.y)]);
    };
    const far = dice.between(-0.25, 0.4), up = dice.between(0.08, 0.45);
    step(far, up);
    if (dice.chance(0.5)) step(far - dice.between(0.2, 0.4), Math.min(0.8, up + dice.between(0.25, 0.45)));
  }
  return { cut: { planes, ledges }, middle, half };
}

/** Where moss likes to grow. */
const mossy = (p: Point) => Math.sin(p.x * 1.7 + p.z * 0.8 + 0.4) + Math.sin(p.z * 1.9 - p.y * 1.1 + 2) + Math.sin(p.y * 1.6 + p.x * 0.9 + 4) > 0.25;

/** Breaks the plain stones, one after the other. The same numbers always give the same stones, and their paint relies on that. */
export function* broken(laid: Iterable<Laid>, dice: Dice): Generator<RuinStone> {
  let count = 0;
  const seed = () => 11 + count++ * 13;
  for (const { shape, spot, turn, damage, tone } of laid) {
    const { cut: whole, middle, half } = carve(shape, damage, dice), place = middle.applyQuaternion(turn).add(spot), size = Math.max(half.x, half.y, half.z), green = mossy(place);
    const moss = size > 0.9 ? 0.1 : damage.floor ? dice.pick([0, 0, 0.08, 0.12]) : green ? dice.between(0.24, 0.31) : dice.chance(0.45) ? dice.between(0.16, 0.24) : 0, own = (tone + dice.between(0, 1)) / 2;
    if (damage.floor) { yield { cut: whole, half, spot: place, turn, kind: 'floor', look: { seed: seed(), tone: own, moss, round: 30 } }; continue; }
    // Split right through, and settled a little apart.
    if (size > 0.2 && dice.chance((damage.split ?? 0.2) * 0.8)) {
      const wide = half.x >= half.z, n = (wide ? at(1, dice.either(0.15, 0.7), dice.either(0, 0.3)) : at(dice.either(0, 0.3), dice.either(0.15, 0.7), 1)).normalize(), where = dice.between(-0.2, 0.2) * size, all = Math.abs(n.x) * half.x + Math.abs(n.z) * half.z;
      for (const side of [1, -1]) {
        // Measured from a middle of its own, which has to be inside.
        const c = n.clone().multiplyScalar((side * where - all) / 2 * side), move = from(c);
        const planes = [...whole.planes.map(move), facing(n.clone().multiplyScalar(side), side * where - 0.008 - side * n.dot(c))], ledges = whole.ledges.map(([a, b]) => [move(a), move(b)] as const).filter(([a, b]) => a[3] > 0.01 || b[3] > 0.01);
        if (planes.some(p => p[3] < 0.012)) continue;
        const spot = place.clone().add(c.applyQuaternion(turn));
        if (side < 0) spot.add(at(dice.either(0, 0.012), -dice.between(0, 0.02), dice.between(0, 0.035)));
        yield { cut: { planes, ledges }, half: at(half.x * (wide ? 0.55 : 1), half.y, half.z * (wide ? 1 : 0.55)), spot, turn, kind: 'wall', look: { seed: seed(), tone: own * 0.8 + dice.between(0, 0.2), moss, lift: 0.07 } };
      }
      continue;
    }
    // What lies on the ground has sunk in a little, though its lower corners are worn away.
    if (place.y < 0.4 && size < 0.6) place.y = Math.min(place.y, reach(whole, at(0, -1, 0).applyQuaternion(turn.clone().invert()), ROUND / size) - 0.06);
    // One long crack, or one with another that runs off from it.
    const cracks = size > 0.2 && dice.chance(0.42) ? (dice.chance(0.45) ? 2 : 1) : 0, rolls = Array.from({ length: [0, 7, 12][cracks]! }, () => dice.between(0, 1));
    yield { cut: whole, half, spot: place, turn, kind: 'wall', look: { seed: seed(), tone: own, moss, lift: 0.07, rolls } };
  }
}

/** The plane through a point, some way inside it. */
const through = (x: number, y: number, z: number, px: number, py: number, pz: number, inset = 0): Plane => { const n = at(x, y, z).normalize(); return facing(n, n.x * px + n.y * py + n.z * pz - inset); };
/** How far the smooth front of the tablet stands out from the rough stone behind it. */
export const DEEP = 0.075;
/** The standing stone: a rough back with a smoothed front let into it. All of it leans back together. One upper corner is gone, but nothing broke where the words are. */
export function tabletStones(spot: Point, turn: THREE.Quaternion): RuinStone[] {
  const stand = (c: Point, half: Point, planes: Planes, ledges: Cut['ledges'], look: RuinStone['look']): RuinStone => { const move = from(c); return { cut: { planes: planes.map(move), ledges: ledges.map(([a, b]) => [move(a), move(b)]) }, half, spot: c.clone().applyQuaternion(turn).add(spot), turn, kind: 'tablet', look }; };
  return [
    stand(at(0, 0.95, -0.17), at(0.98, 1.05, 0.21), [through(0, 0, 1, 0, 0, 0.012), through(0, 0.05, -1, 0, 0, -0.4), through(0, -1, 0, 0, -0.1, 0), through(-1, 0.02, 0.06, -0.97, 0.9, 0), through(1, 0.04, 0.05, 0.99, 0.8, 0), through(-0.05, 1, 0, -0.2, 2.03, 0), through(-0.75, 0.7, 0.1, -0.84, 1.76, 0), through(-1, 0.42, 0, -0.93, 1.5, 0), through(0.42, 1, 0.05, 0.3, 1.93, 0), through(0.95, 0.6, 0.1, 0.8, 1.5, 0),
      through(0, 0.75, 0.8, 0, 2, 0, 0.02), through(-0.8, 0.1, 0.8, -0.95, 0.8, 0, 0.022), through(0.8, 0.05, 0.75, 0.97, 0.6, 0, 0.03), through(-0.5, -0.3, 0.6, -0.95, 0.1, 0, 0.05), through(-0.6, 0.75, 0.5, -0.76, 1.85, 0, 0.03), through(0.6, 0.65, 0.5, 0.72, 1.62, 0, 0.03)],
    [[through(1, 0.25, 0.1, 0.5, 1.6, 0), through(0.3, 1, 0.1, 0.7, 1.52, 0)], [through(1, 0.4, -0.1, 0.16, 1.85, 0), through(0.12, 1, 0.1, 0.3, 1.84, 0)]], { seed: 331, tone: 0.25, moss: 0.27, round: 40 }),
    stand(at(0, 0.9, 0), at(0.8, 0.88, 0.09), [through(0, 0, 1, 0, 0, DEEP), through(0, 0, -1, 0, 0, -0.1), through(0, -1, 0, 0, 0.05, 0), through(-1, 0.03, 0.12, -0.8, 0.9, DEEP), through(1, 0.03, 0.1, 0.8, 0.8, DEEP), through(-0.06, 1, 0.1, -0.2, 1.88, DEEP), through(-0.72, 0.75, 0.15, -0.68, 1.63, DEEP), through(-1, 0.35, 0.1, -0.77, 1.4, DEEP), through(0.5, 1, 0.1, 0.3, 1.79, DEEP), through(1, 0.75, 0.1, 0.66, 1.42, DEEP), through(-0.8, -0.6, 0.2, -0.74, 0.14, DEEP), through(0.9, -0.5, 0.2, 0.75, 0.2, DEEP),
      through(-1, 0, 1, -0.8, 0.8, DEEP, 0.012), through(0, 1, 1, 0, 1.87, DEEP, 0.012), through(1, 0, 1, 0.8, 0.6, DEEP, 0.014), through(0.9, 0.7, 0.8, 0.68, 1.45, DEEP, 0.02), through(-0.7, 0.8, 0.9, -0.68, 1.63, DEEP, 0.02), through(0.05, -1, 0.8, 0, 0.05, DEEP, 0.014)],
    [[through(1, 0.1, 0.1, 0.38, 1.6, 0), through(0.2, 1, 0.1, 0.5, 1.58, 0)]], { seed: 512, tone: 0.8, moss: 0.17, lift: 0.36, round: 60, smooth: true, running: [{ x: 0.52, y: 0.5, way: -2.1, on: 0.12, wide: 1.3 }, { x: -0.55, y: -0.6, way: 0.12, on: 0.12, wide: 1.1 }, { x: -0.5, y: 0.6, way: -0.55, on: 0.05, wide: 1 }] }),
  ];
}

/** The stone as the ruin measures, with straight edges. It is `wider` all around, so that its picture has room on it. */
export function solidOf({ cut: { planes, ledges }, half, spot, turn }: RuinStone, wider = 0): Stone {
  const inside = (sides: Sides, [x, y, z, far]: Plane) => cut(sides, at(x, y, z), far + wider);
  let parts = [planes.reduce(inside, cube((half.length() + wider) * 2))];
  // A ledge takes away what lies beyond its side and above its shelf.
  for (const [side, shelf] of ledges) parts = parts.flatMap(part => [inside(part, side), inside(cut(part, at(-side[0], -side[1], -side[2]), -side[3] - wider), shelf)]).filter(part => part.length > 3);
  return parts.flatMap(part => triangles(part.map(side => side.map(p => p.clone().applyQuaternion(turn).add(spot)))));
}
