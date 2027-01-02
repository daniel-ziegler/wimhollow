// Which small plants grow where. They're only for looks, so unlike trees they can be changed at any time.
import { onStairs, SEEN_DOWN, type Drop } from '../../../rules/divided-land';
import { floraAt } from '../areas/flora';
import { groundOf } from '../areas/things';
import { onWalk } from '../../../rules/decks';
import { chance, CHUNK, noise, type Wild } from '../../../rules/forest';
import type { Scenery } from '../../../rules/map';
import type { Stamp } from './stamps';
import type { PlantKind } from './style';

/** No reeds grow by themselves: every one that people see can be picked, see gathering.ts. */
export const PLANTS = ['grass', 'fern', 'broad', 'lupin', 'foxglove', 'daisy', 'wild', 'reed', 'poppy', 'iris', 'duskfern', 'dusktuft', 'spire', 'snowbell', 'bracken', 'lily', 'boulder', 'pad'] as const satisfies readonly PlantKind[];
/** Usual width and height of the whole drawing, in tiles. */
export const SIZES: Record<PlantKind, [number, number]> = {
  grass: [0.75, 0.58], fern: [1.55, 1.2], broad: [1.25, 1.05], lupin: [1.05, 1.15], foxglove: [1, 1.3], daisy: [0.8, 0.74], wild: [0.9, 0.8], reed: [0.95, 1.4],
  poppy: [0.8, 0.8], iris: [0.85, 0.95], duskfern: [1.5, 1.1], dusktuft: [1.1, 0.85], spire: [0.95, 1.05], snowbell: [0.8, 0.75], lily: [0.42, 0.42], boulder: [0.6, 0.55], pad: [0.55, 0.55], bracken: [1.5, 1.15],
};
/** How wide the grass or soil around each plant's foot is, in tiles. What isn't here needs none. */
export const FEET: Partial<Record<PlantKind, number>> = { fern: 0.5, bracken: 0.5, broad: 0.5, lupin: 0.92, foxglove: 0.85, daisy: 0.52, wild: 0.52, reed: 0.62, poppy: 0.42, iris: 0.48, duskfern: 0.5, dusktuft: 0.5, spire: 0.84, snowbell: 0.48 };
export const FOOT_TALL = 0.4;
export const MOST_PEOPLE = 6;
/** The most people lying on the ground that plants make room for. */
export const MOST_BEDS = 4;
export const NUMBERS = 4; // stored for each plant: x, z, kind and petal color, and one random number
const INDEX = Object.fromEntries(PLANTS.map((k, i) => [k, i])) as Record<PlantKind, number>;
/** This many plants on each tile are the ones that make a place what it is. More are only grass. */
const LEADING = 7;
/** How a kind and one of its colors are written in a plant's numbers. */
export const plantCode = (kind: PlantKind, color: number) => INDEX[kind] * 4 + color;
const LYING = 1; // how many at the end of the list lie flat on the water
/** The drawings that land with only grass and daisies needs. */
export const PLAIN: ReadonlySet<Stamp> = new Set<Stamp>(['fern', 'grass', 'daisy', 'leaves', 'solid', 'foot', 'widefoot', 'mound']);
export const FIRST_LYING = PLANTS.length - LYING;

export interface Bed { data: Uint16Array<ArrayBuffer>; /** How many to draw for 0, 1, 2... plants on each tile. */ upTo: number[] }

/** Writes the first plants of a bed into what the graphics chip gets, those closest to the camera first. They look the same in any order, but what is hidden behind another one is then left out before its color is worked out, and grass stands so close that this was most of the work. toward: where the camera looks from. */
export function nearestFirst(data: Uint16Array, count: number, toward: { x: number; z: number }, into: Uint16Array) {
  const near = new Float64Array(count), far = 65535 * 2;
  // One number for each: how far back it stands, and behind the point which one it is.
  for (let i = 0; i < count; i++) near[i] = Math.round(far - data[i * NUMBERS]! * toward.x - data[i * NUMBERS + 1]! * toward.z) + i / count;
  near.sort();
  for (let n = 0; n < count; n++) { const from = Math.round((near[n]! % 1) * count) * NUMBERS; for (let k = 0; k < NUMBERS; k++) into[n * NUMBERS + k] = data[from + k]!; }
}

type Flowers = readonly [kind: PlantKind, color: number, thick: number];
const MEADOW: readonly Flowers[] = [['lupin', 0, 0.6], ['lupin', 1, 0.6], ['foxglove', 0, 0.5], ['daisy', 0, 0.75], ['daisy', 1, 0.6], ['wild', 0, 0.65], ['wild', 1, 0.65], ['poppy', 0, 0.6], ['iris', 0, 0.4], ['iris', 1, 0.4]];
const SHADY: readonly Flowers[] = [['iris', 1, 0.35], ['foxglove', 1, 0.3], ['daisy', 0, 0.3], ['wild', 0, 0.3]];
const HOLLOW: readonly Flowers[] = [['duskfern', 0, 0.45], ['duskfern', 0, 0.45], ['dusktuft', 0, 0.3], ['spire', 0, 0.45], ['spire', 1, 0.45], ['snowbell', 0, 0.4], ['snowbell', 1, 0.4]];
const DRIFT = 3.6; // tiles between the middles of neighboring drifts

/** A ring of flowers around a clearing, denser toward its edge, on top of what grows there anyway. Some in every chunk of it shine at night. main.ts sets it for the Seamantis's glade on the longer first trail, before anything grows. */
export const ringed: { around: { x: number; z: number; radius: number } | null } = { around: null };
/** How far through the ring a spot is, from 0 at its inner edge to 1 where the trees begin, or null outside it. The middle stays clear for the fight. */
export function inRing(x: number, z: number): number | null {
  const { around } = ringed;
  if (!around) return null;
  const share = (Math.hypot(x - around.x, z - around.z) / around.radius - 0.55) / 0.6;
  return share < 0 || share > 1 ? null : share;
}
const RING: readonly Flowers[] = [['foxglove', 0, 0.55], ['wild', 0, 0.7], ['lupin', 1, 0.6], ['daisy', 0, 0.75], ['iris', 0, 0.5], ['lupin', 0, 0.6]];

/** Flowers grow in drifts, each of one kind and color. This is the drift at a spot, if there is one. */
function driftAt(x: number, z: number, woods: number, path: number, hollow: boolean): Flowers | null {
  const wx = x + (noise(x * 0.6, z * 0.6, 21) - 0.5) * 2.4, wz = z + (noise(x * 0.6, z * 0.6, 22) - 0.5) * 2.4, i = Math.floor(wx / DRIFT), j = Math.floor(wz / DRIFT);
  let near = 9, a = 0, b = 0;
  for (let v = j - 1; v <= j + 1; v++) for (let u = i - 1; u <= i + 1; u++) {
    const far = Math.hypot((u + chance(u, v, 23)) * DRIFT - wx, (v + chance(u, v, 24)) * DRIFT - wz) / (1.35 + 1.1 * chance(u, v, 25));
    if (far < near) { near = far; a = u; b = v; }
  }
  // Meadows come and go. Paths are lined with flowers nearly all the way.
  const often = hollow ? 0.3 : woods > 0.6 ? 0.25 : path < 3 ? 0.85 : 0.35 + 0.8 * noise(x * 0.09, z * 0.09, 55);
  const ring = hollow ? null : inRing(x, z);
  if (near <= 1 && ring !== null && chance(a, b, 26) < 0.35 + ring) return RING[Math.floor(chance(a, b, 27) * RING.length)]!;
  if (near > 1 || chance(a, b, 26) > often) return null;
  const list = hollow ? HOLLOW : woods > 0.6 ? SHADY : MEADOW;
  return list[Math.floor(chance(a, b, 27) * list.length)]!;
}

const REACH = 3; // tiles that a cleared tile is felt around it
const ACROSS = CHUNK + REACH * 2;
const SOFT = 1.1; // how round the edges of cleared ground are, in tiles
const EDGE = 0.42; // lower puts the edge further out

/** Which tiles in and around a chunk are cleared. */
export function clearedAround(cx: number, cz: number, isCleared: (tx: number, tz: number) => boolean): Uint8Array {
  return Uint8Array.from({ length: ACROSS * ACROSS }, (_, i) => +isCleared(cx * CHUNK - REACH + (i % ACROSS), cz * CHUNK - REACH + Math.floor(i / ACROSS)));
}
/**
 * How bare the ground is at any point of that chunk, from 0 to 1. The edge of the grass is at a half.
 * Clearing is saved in square tiles. This blurs them together, so that what you see has round, uneven edges.
 */
export function clearing(cx: number, cz: number, tiles: Uint8Array): (x: number, z: number) => number {
  if (!tiles.includes(1)) return () => 0;
  return (x, z) => {
    const px = x - cx * CHUNK + REACH, pz = z - cz * CHUNK + REACH, tx = Math.floor(px), tz = Math.floor(pz);
    let sum = 0;
    for (let j = Math.max(0, tz - 2); j <= Math.min(ACROSS - 1, tz + 2); j++) for (let i = Math.max(0, tx - 2); i <= Math.min(ACROSS - 1, tx + 2); i++)
      if (tiles[j * ACROSS + i]) sum += Math.exp(-((px - i - 0.5) ** 2 + (pz - j - 0.5) ** 2) / SOFT ** 2);
    return Math.min(1, Math.max(0, (sum / (Math.PI * SOFT ** 2) + (noise(x * 0.9, z * 0.9, 41) - 0.5) * 0.16) * 0.5 / EDGE));
  };
}

/** How much of the ground without tall plants is worn down to earth, from 0 to 1. The rest is short grass, so that only some patches show their dirt. */
export const wornAt = (x: number, z: number, bareness: number) => bareness * Math.min(1, Math.max(0, (noise(x * 0.3, z * 0.3, 43) - 0.56) * 5));

/** The same for the Mushroom Hollow, whose bare ground has a color of its own. It shows in torn patches, because a whole one around an ore looks like a stamped oval. */
export const wornInHollow = (x: number, z: number, bareness: number) => bareness * Math.min(1, Math.max(0, 0.5 + (noise(x * 0.75, z * 0.75, 43) - 0.5) * 3 + (noise(x * 2.2, z * 2.2, 47) - 0.5) * 1.4));

/** A round spot that something solid stands on. */
export interface Solid { x: number; z: number; r: number }
/** The spots under each kind of scenery at size 1, as shapes.ts draws them. trunks.ts knows them for oaks. A felled tree leaves a stump, so its spot stays. */
const UNDER: Record<Scenery['kind'], readonly (readonly [x: number, z: number, r: number])[]> = {
  hollowtree: [[0, 0, 0.62]], mushroom: [[0, 0, 1.05]], odd: [[0, 0, 0.85]], vine: [[0, 0, 0.4]],
  well: [[0, 0, 0.75]], oak: [], pine: [[0, 0, 0.5]], boulder: [[0, 0, 0.55]], rock: [[0, 0, 0.7], [0.5, 0.22, 0.35], [-0.32, 0.45, 0.27]],
  grand: [], bush: [[0, 0, 0.74], [0.66, 0, 0.5], [-0.6, 0, 0.5], [0, 0.62, 0.5]],
};
const HIGH_CAP = 0.9; // mushrooms this wide hold their caps up high, so plants fit under them
export const solidsUnder = ({ kind, x, z, size, look }: Scenery): Solid[] => kind === 'grand' ? groundOf(look!).map(([dx, dz, r]) => ({ x: x + dx * size, z: z + dz * size, r: r * size })) : kind === 'mushroom' && size > HIGH_CAP ? [{ x, z, r: size * 0.42 }] : UNDER[kind].map(([dx, dz, r]) => ({ x: x + dx * size, z: z + dz * size, r: r * size }));

const inHollow = (wild: Wild, x: number, z: number) => (wild.hollow?.(x, z) ?? 0) > 0.5;
const FRONT = { x: 0.67 * 0.65, z: 0.74 * 0.65 }; // this far down the screen, grass can cover what is behind it
const spotOf = (x: number, z: number, layer: number) => { const salt = 100 + layer * 4; return { dx: chance(x, z, salt), dz: chance(x, z, salt + 1), roll: chance(x, z, salt + 2), size: chance(x, z, salt + 3) }; };
/** How far from the foot of its rim a rock face comes out sideways, for how much its front faces the camera, see coast/drops.ts. */
const rockOut = (front: number) => 0.8 - 0.38 * Math.max(0, front);
/** How far a tuft may stand past the rim of a cliff. The turf that hangs over it is painted smooth, and would show as a bare stripe without them. Where the front faces the camera, that turf is also seen hanging down. */
const over = (front: number) => 0.32 + 0.43 * Math.max(0, front);
const DOWN = { x: 0.669, z: 0.743 }; // down the screen
/** How far past the rim of a step in the land a place in and around a chunk is, where its rock face is drawn in front of it, or 0 where there is none. */
function rockFaces(wild: Wild, cx: number, cz: number): (x: number, z: number) => readonly [past: number, front: number] {
  const west = cx * CHUNK, north = cz * CHUNK, some: { ax: number; az: number; dx: number; dz: number; long: number; front: number; aside: number; high: number }[] = [];
  for (const { rim, high: tall, bank } of wild.drops ?? []) if (!bank) for (let i = 1; i < rim.length; i++) {
    const [ax, az] = rim[i - 1]!, [bx, bz] = rim[i]!, high = tall * SEEN_DOWN, long = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / long, dz = (bz - az) / long, front = dz * DOWN.x - dx * DOWN.z;
    // Where its front is turned away from the camera, nothing but the rim shows.
    if (long > 0 && front > -0.15 && Math.max(ax, bx) > west - high - 1 && Math.min(ax, bx) < west + CHUNK + 1 && Math.max(az, bz) > north - high - 1 && Math.min(az, bz) < north + CHUNK + 1) some.push({ ax, az, dx, dz, long, front, aside: dx * DOWN.x + dz * DOWN.z, high });
  }
  return (x, z) => {
    let past = 0, facing = 0;
    for (const { ax, az, dx, dz, long, front, aside, high } of some) {
      const off = (x - ax) * dz - (z - az) * dx, on = (x - ax) * dx + (z - az) * dz;
      if (off <= 0) continue;
      // The face is the rim moved down the screen by anything up to its height, and a little out from there. Between which of those does this place lie?
      let from = 0, to = high;
      for (const [least, most, each] of [[off - rockOut(front), off, front], [on - long, on, aside]] as const) {
        if (Math.abs(each) < 1e-4) { if (least > 0 || most < 0) to = -1; continue; }
        from = Math.max(from, Math.min(least / each, most / each)); to = Math.min(to, Math.max(least / each, most / each));
      }
      if (from <= to && off > past) { past = off; facing = front; }
    }
    return [past, facing];
  };
}
/** Whether a place lies right at the edge of a rock face that the camera sees from the side or from behind. Ferns and flowers would hide what little shows of it, so that people only notice it when it stops them. */
function atHiddenEdge(wild: Wild, cx: number, cz: number): (x: number, z: number) => boolean {
  const west = cx * CHUNK, north = cz * CHUNK, ABOVE = 0.9, BELOW = 1.7, some: (readonly [ax: number, az: number, dx: number, dz: number, long: number])[] = [];
  for (const { rim, bank } of wild.drops ?? []) if (!bank) for (let i = 1; i < rim.length; i++) {
    const [ax, az] = rim[i - 1]!, [bx, bz] = rim[i]!, long = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / long, dz = (bz - az) / long;
    if (long > 0 && dz * DOWN.x - dx * DOWN.z < 0.45 && Math.max(ax, bx) > west - 2 && Math.min(ax, bx) < west + CHUNK + 2 && Math.max(az, bz) > north - 2 && Math.min(az, bz) < north + CHUNK + 2) some.push([ax, az, dx, dz, long]);
  }
  return (x, z) => some.some(([ax, az, dx, dz, long]) => {
    const on = Math.min(long, Math.max(0, (x - ax) * dx + (z - az) * dz)), off = (x - ax) * dz - (z - az) * dx;
    return Math.hypot(x - ax - dx * on, z - az - dz * on) < (off > 0 ? BELOW : ABOVE);
  });
}
/** A rim of a step whose front faces the camera less than this gets a ledge of rocks. */
export const HIDDEN = 0.12;
const shown = new WeakMap<readonly Drop[], readonly Drop[]>();
/** The steps in the land whose stairs are drawn: banks have none, so grass grows there. Always the same list, because `onStairs` keeps what it finds for each. */
function withStairs(drops: readonly Drop[] | undefined) {
  if (!drops) return undefined;
  let list = shown.get(drops);
  if (!list) shown.set(drops, list = drops.filter(d => !d.bank));
  return list;
}
/** Where the ledge of rocks stands along a rim that is turned away from the camera, see `crest` in coast/drops.ts: 2 on it, 1 close in front of it, where only grass may grow, and 0 elsewhere. */
function crests(wild: Wild, cx: number, cz: number): (x: number, z: number) => number {
  const west = cx * CHUNK, north = cz * CHUNK, some: { ax: number; az: number; dx: number; dz: number; long: number }[] = [];
  for (const { rim, high, bank } of wild.drops ?? []) if (!bank) for (let i = 1; i < rim.length; i++) {
    const by = high * SEEN_DOWN * 0.1, [px, pz] = rim[i - 1]!, [qx, qz] = rim[i]!, ax = px + DOWN.x * by, az = pz + DOWN.z * by, bx = qx + DOWN.x * by, bz = qz + DOWN.z * by, long = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / long, dz = (bz - az) / long;
    if (long > 0 && dz * DOWN.x - dx * DOWN.z < HIDDEN && Math.max(ax, bx) > west - 3 && Math.min(ax, bx) < west + CHUNK + 3 && Math.max(az, bz) > north - 3 && Math.min(az, bz) < north + CHUNK + 3) some.push({ ax, az, dx, dz, long });
  }
  const far = (x: number, z: number) => some.reduce((least, { ax, az, dx, dz, long }) => { const on = Math.min(long, Math.max(0, (x - ax) * dx + (z - az) * dz)); return Math.min(least, Math.hypot(x - ax - dx * on, z - az - dz * on)); }, 9);
  return some.length ? (x, z) => (far(x, z) < 0.42 ? 2 : far(x, z) < 0.8 || far(x - DOWN.x * 0.9, z - DOWN.z * 0.9) < 0.8 ? 1 : 0) : () => 0;
}
const rockyAt = (x: number, z: number) => noise(x * 0.35, z * 0.35, 63);
/** Stones along the shore lie in groups with bare stretches between them. This is 0 on those and 1 in the middle of a group. */
const strewnAt = (x: number, z: number) => Math.min(1, Math.max(0, (noise(x * 0.3, z * 0.3, 64) - 0.54) * 6));
/** How big a stone is for its random number: mostly small, and now and then twice or three times as wide. paint.ts asks the same. */
export const STONE = { least: 0.5, more: 1.05 } as const;
const stoneWide = (roll: number) => SIZES.boulder[0] * 0.45 * (STONE.least + STONE.more * roll * roll);
const BURIED = 0.75; // stones closer than this share of both their widths would lie inside each other
interface Stone extends Solid { layer: number }
/** The small stones at the water's edge, in and just around a chunk. The larger ones there are rocks of the land, because they stop people. */
function shoreStones(wild: Wild, cx: number, cz: number): Stone[] {
  const found: Stone[] = [];
  for (let z = cz * CHUNK - 2; z <= (cz + 1) * CHUNK + 1; z++) for (let x = cx * CHUNK - 2; x <= (cx + 1) * CHUNK + 1; x++) {
    const strewn = strewnAt(x, z);
    if (strewn <= 0 || inHollow(wild, x + 0.5, z + 0.5) || Math.abs(wild.shore(x + 0.5, z + 0.5)) > 2) continue;
    for (let layer = 0; layer < LEADING; layer++) {
      const { dx, dz, roll, size } = spotOf(x, z, layer), shore = wild.shore(x + dx, z + dz);
      if (roll < 0.09 * strewn && shore < 0.2 && shore > -0.45) found.push({ x: x + dx, z: z + dz, r: stoneWide(size), layer });
    }
  }
  return found.filter(s => !found.some(o => o.r > s.r && Math.hypot(o.x - s.x, o.z - s.z) < (o.r + s.r) * BURIED));
}

/** Flowers keep off paths. Beside dirt ones grass comes closer, and paint.ts thins it out there. */
const byPath = (wild: Wild, x: number, z: number, layer: number) => { const path = wild.path(x, z), dirt = (wild.earthen ?? wild.path)(x, z); return path >= (dirt > path ? 1.1 : layer < LEADING ? 1.45 : 0.35); };

/** Grows one chunk. Nothing takes root in or right beside what is solid. They come in layers, one plant a tile each time, so drawing fewer thins them evenly.
 * gone: where stumps were that people took away. Only grass comes up there, and what grows around it stays as it was. */
export function* growBed(wild: Wild, cx: number, cz: number, bareness: (x: number, z: number) => number, around: readonly Solid[], layers: number, gone: readonly Solid[] = []): Generator<void, Bed> {
  // Only what reaches into this chunk matters, and looking through the rest for every plant takes long. No plant keeps further off than a tile.
  const reaches = ({ x, z, r }: Solid) => x + r > cx * CHUNK - 1 && z + r > cz * CHUNK - 1 && x - r < (cx + 1) * CHUNK + 1 && z - r < (cz + 1) * CHUNK + 1;
  const solids = around.filter(reaches), plain = gone.filter(reaches);
  const data = new Uint16Array(CHUNK * CHUNK * layers * NUMBERS), upTo = [0];
  // Lilies stay on still water. A fast river has none.
  const stream = wild.river?.ride ? wild.river.course.filter(p => p[0] > cx * CHUNK - 6 && p[0] < (cx + 1) * CHUNK + 6 && p[1] > cz * CHUNK - 6 && p[1] < (cz + 1) * CHUNK + 6) : [];
  const tileAt = (i: number) => {
    const x = cx * CHUNK + (i % CHUNK), z = cz * CHUNK + Math.floor(i / CHUNK);
    return { x, z, hollow: inHollow(wild, x + 0.5, z + 0.5), woods: wild.woods(x + 0.5, z + 0.5), path: wild.path(x + 0.5, z + 0.5), shore: wild.shore(x + 0.5, z + 0.5),
      rocky: rockyAt(x, z), ferny: noise(x * 0.21, z * 0.21, 31), which: noise(x * 0.12, z * 0.12, 55), flows: stream.some(p => Math.hypot(p[0] - x, p[1] - z) < 5) };
  };
  // In small parts: all of it at once took up to 15 ms of one picture, and somebody who rides comes by several chunks a second.
  const tiles: ReturnType<typeof tileAt>[] = []; for (let i = 0; i < CHUNK * CHUNK; i++) { tiles.push(tileAt(i)); if (i % 16 === 15) yield; }
  const stones = shoreStones(wild, cx, cz), isStone = (x: number, z: number, layer: number) => stones.some(s => s.layer === layer && s.x === x && s.z === z);
  /** Wide plants keep further off, so that their leaves don't cut into a stone beside them. */
  const fits = (kind: PlantKind, x: number, z: number, size: number) => {
    const wide = kind === 'boulder' ? stoneWide(size) * 0.8 : SIZES[kind][0] * (kind === 'grass' ? 0.15 : 0.4), free = (s: Solid) => (s.x - x) ** 2 + (s.z - z) ** 2 > (s.r + wide) ** 2;
    return solids.every(free) && (kind === 'grass' || plain.every(free)) && (kind === 'boulder' || stones.every(free));
  };
  yield;
  const pastRim = rockFaces(wild, cx, cz); yield;
  const crest = crests(wild, cx, cz); yield;
  const atEdge = atHiddenEdge(wild, cx, cz), steps = withStairs(wild.drops);
  let n = 0;
  for (let layer = 0; layer < layers; layer++) {
    yield;
    for (const t of tiles) {
      const { dx, dz, roll, size } = spotOf(t.x, t.z, layer);
      const worn = bareness(t.x + dx, t.z + dz) > 0.5, ring = worn && layer < LEADING ? inRing(t.x + dx, t.z + dz) : null;
      if ((worn && ring === null) || (t.path < 2.2 && !byPath(wild, t.x + dx, t.z + dz, layer))) continue;
      if (onStairs(steps, t.x + dx, t.z + dz)) continue;
      // Nor on the walks of a camp, whose ends lie on land.
      if (onWalk(wild.decks, t.x + dx, t.z + dz)) continue;
      const x = t.x + dx, z = t.z + dz, land = wild.coast?.land(x, z) ?? 9;
      let [past, front] = pastRim(x, z);
      if (land < 0.03 - past) { past = 0.03 - land; front = past < 1 ? (land - wild.coast!.land(x + DOWN.x * 0.5, z + DOWN.z * 0.5)) * 2 : 0; }
      // Nothing grows on sand or on rock. Some grass stands right on the rim of a cliff, unevenly far out, and hides the smooth turf of its rock.
      if (past > over(Math.min(1, front)) * (1 - 0.45 * size * size) || (wild.coast && wild.coast.sand(x, z) > -0.4)) continue;
      const ledge = crest(x, z);
      if (ledge === 2) continue;
      const shore = t.shore < 2 ? wild.shore(t.x + dx, t.z + dz) : t.shore, wet = shore < 0.2;
      // The Hollow's pools show their whole shore: nothing stands on it or in front of it.
      if (t.hollow && !wet && (shore < 0.35 || (shore < 1.6 && wild.shore(t.x + dx - FRONT.x, t.z + dz - FRONT.z) < 0.35))) continue;
      let kind: PlantKind = 'grass', color = 0;
      if (wet) {
        if (layer >= LEADING) continue;
        if (t.hollow) { if (layer > 3 || shore > -0.75 || roll > 0.22) continue; kind = roll < 0.07 ? 'lily' : 'pad'; }
        else if (stones.length && isStone(t.x + dx, t.z + dz, layer)) kind = 'boulder';
        else if (shore < -0.7 && !t.flows && t.rocky > 0.5 && roll < 0.36) { kind = roll < 0.12 ? 'lily' : 'pad'; if (layer > 3) continue; }
        else continue;
      } else if (layer < LEADING && !ledge) {
        const own = wild.plain ? null : shore > 0.35 ? floraAt(wild, t.x + dx, t.z + dz, roll, shore) : undefined;
        const drift = own === undefined && shore > 0.6 ? driftAt(t.x + dx, t.z + dz, t.woods, t.path, t.hollow) : null;
        if (wild.plain) { if (wild.ferns?.(t.x + dx, t.z + dz)) { if (roll < 0.24) kind = 'fern'; } else if (roll > 0.985) kind = 'daisy'; }
        else if (own !== undefined) { if (own && t.path > 1.2) [kind, color] = own; }
        else if (t.hollow) { if (drift && shore > 1.2) { if (roll < drift[2]) [kind, color] = drift; } else if (roll > 0.994) kind = 'dusktuft'; }
        else if (drift) { if (roll < drift[2]) [kind, color] = drift; }
        else if ((t.woods > 0.3 || t.shore < 2.4) && t.ferny > 0.46 && noise(t.x * 0.8, t.z * 0.8, 32) > 0.42 && roll < 0.24) { kind = t.which > 0.42 ? 'fern' : 'broad'; }
        else if (roll > 0.992) kind = 'daisy';
      }
      if (kind !== 'grass' && (past > 0 || atEdge(x, z))) { if (wet) continue; kind = 'grass'; color = 0; }
      // On the worn ground of the ring only its flowers grow, and some grass toward the trees.
      if (ring !== null && kind === 'grass' && roll > ring * 0.5) continue;
      if (!fits(kind, t.x + dx, t.z + dz, size)) {
        if (wet || kind === 'grass' || !fits('grass', t.x + dx, t.z + dz, size)) continue;
        kind = 'grass'; color = 0;
      }
      data.set([(t.x - cx * CHUNK + dx) / CHUNK * 65535, (t.z - cz * CHUNK + dz) / CHUNK * 65535, plantCode(kind, color), size * 65535], n * NUMBERS);
      n++;
    }
    upTo.push(n);
  }
  return { data: data.slice(0, n * NUMBERS), upTo };
}
