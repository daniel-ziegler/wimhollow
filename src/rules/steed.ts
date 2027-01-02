// Where the Spirit Mount can go: over ponds and low stones too, which people walk around. The browser asks it for every picture, and the rules (features/steed.ts) for every place that a rider says they are at.
import { isOnBridge, type Rail } from './brook';
import { PLAYER_RADIUS } from './config';
import { GATE, HEAPS, ruinOf, toRuin, WALLS } from './features/ruin';
import type { Items } from './items';
import type { Land } from './land';
import { cropOf, isCovered } from './crops';
import { mountainOf, onMountain } from './mountain';
import { nearestOn, solidRadius, type Thing } from './things';

/** What Ondalo wants for it. */
export const STEED_PRICE = { glow_gem: 25, amber: 12, glowcap: 15, pale_silk: 3 } as const satisfies Items;
/** How fast it goes, in tiles a second. */
export const STEED_FAST = 8.1;

const { abs, hypot, max } = Math;
/** Rocks up to this size, which are all but the big boulders, are no hindrance to it. */
const LOW = 1.32;
const ruins = new WeakMap<object, Thing>();
/** How high a stone of the ruin is where the deer may go over it, or 0 for what stands upright: walls, gate, tablet and stairs. */
function rubble(land: Land, stone: Thing) {
  const ruin = ruins.get(land) ?? ruinOf(land.things.values()); if (!ruin) return 0; ruins.set(land, ruin);
  const { x, z } = toRuin(ruin, stone), wide = solidRadius(stone), on = ({ from, to }: { from: readonly [number, number]; to: readonly [number, number] }) => x > from[0] - 0.1 && x < to[0] + 0.1 && z > from[1] - 0.1 && z < to[1] + 0.1;
  if (Object.values(WALLS).some(on) || (abs(abs(x) - GATE.x) < 0.1 && abs(z - GATE.z) < 0.1) || (abs(x) < 0.8 && z > -0.45 && z < 0.2) || (x > 4 && z > -0.6 && z < 0.9)) return 0;
  const heap = HEAPS.find(h => hypot(h[0] - x, h[1] - z) < 0.1); return heap ? heap[3] : wide > 0.32 ? 0.5 : 0.28;
}
/** On the floor of a bridge, which goes over water that is otherwise closed to it. */
export const onBridge = (land: Land, x: number, z: number) => isOnBridge(land.map.wild?.decks, x, z, 0);
interface Low { x: number; z: number; radius: number; high: number }
/** How high a planter is with all that grows in it, by the stage of that, and with an arch. */
const BED = { empty: 0.42, grows: [0.5, 0.85, 1.35, 1.5], towers: 1.8, arch: 1.35 } as const, TOWERS = ['bellsquash', 'elderberry'];
/** The same for this planter, or 0 for one that it can't leap over: under a shade cover or a Rain Chain, or with a giant plant in it. */
function bedHigh(land: Land, planter: Thing) {
  const { state } = planter, crop = cropOf(planter);
  if (isCovered(planter) || state.giant || (state.bed && [...land.ofKind('rain_chain')].some(c => c.state.bed === state.bed))) return 0;
  const stage = Math.max(0, Math.min(3, Number(state.stage)));
  return max(crop ? stage === 3 && TOWERS.includes(crop) ? BED.towers : BED.grows[stage]! : BED.empty, state.arch ? BED.arch : 0);
}
/** What is so near a place that it matters there: whether anything stops the deer, the low stones that it goes over, and the planters, which it only ever leaps over (`treads`). */
export function around(land: Land, x: number, z: number, reach = 0.3) {
  const cx = Math.floor(x), cz = Math.floor(z), side = onBridge(land, x, z) ? 0.5 : 1.5, low: Low[] = [], beds: Low[] = [], rocks = new Map<number, number>(); let stops = false;
  for (let tz = cz - 3; tz <= cz + 3; tz++) for (let tx = cx - 3; tx <= cx + 3; tx++) for (const s of land.standing(tx, tz)) if ((s.kind === 'rock' || s.kind === 'boulder') && s.size <= LOW) rocks.set(s.id, s.size * 0.7);
  for (let tz = cz - 1; tz <= cz + 1; tz++) for (let tx = cx - 1; tx <= cx + 1; tx++) {
    for (const s of land.roundOn(tx, tz) as readonly { x: number; z: number; radius: number; id?: number; of?: number; rail?: Rail }[]) {
      const far = hypot(s.x - x, s.z - z), high = rocks.get(s.of ?? s.id ?? -1);
      if (high !== undefined) { if (far < s.radius + reach) low.push({ x: s.x, z: s.z, radius: s.radius, high }); } else if (far < (s.rail && s.rail.radius === undefined ? side : s.radius + 0.3)) stops = true;
    }
    for (const thing of land.thingsOn(tx, tz)) {
      const wide = solidRadius(thing); if (wide <= 0) continue;
      const at = nearestOn(thing, { x, z }), far = hypot(at.x - x, at.z - z);
      if (thing.kind === 'planter') { if (far < wide + 0.3) { const tall = bedHigh(land, thing); if (tall) beds.push({ ...at, radius: wide, high: tall }); else stops = true; } continue; }
      const high = thing.kind === 'ore_rock' ? 0.55 : thing.kind === 'ruin_stone' ? rubble(land, thing) : 0;
      if (high) { if (far < wide + reach) low.push({ ...at, radius: wide, high }); } else if (far < wide + 0.3) stops = true;
    }
  }
  return { stops, low, beds };
}
/** The ponds of a map, which it runs over: water with land all around it. The sea and rivers go on to the edge of the map, or a river's course runs through them, and the deep river around the start is a part of the sea, also where bridges cut it into pieces. However large a lake is, it counts (Becca, 31 December 2026). */
const ponds = new WeakMap<object, Uint8Array>();
/** In small parts, for the browser, where all at once would stop a picture (`learnPonds`). */
function* findPonds(map: Land['map']): Generator<void, Uint8Array> {
  const { size, tiles, wild } = map, seen = new Uint8Array(size * size), rivers = [...(wild?.river ? [wild.river] : []), ...(wild?.also ?? [])], all = new Uint8Array(size * size);
  for (let i = 0; i < seen.length; i++) if (tiles[i] === 'water' && !seen[i]) {
    const pond = [i]; let shut = true; seen[i] = 1;
    const go = (k: number) => { if (tiles[k] === 'water' && !seen[k]) { seen[k] = 1; pond.push(k); } };
    for (let n = 0; n < pond.length; n++) { if (n % 8192 === 8191) yield; const k = pond[n]!, x = k % size; if (x === 0 || x === size - 1 || k < size || k >= size * (size - 1)) shut = false; if (x < size - 1) go(k + 1); if (x > 0) go(k - 1); if (k < size * (size - 1)) go(k + size); if (k >= size) go(k - size); }
    if (!shut) continue;
    // Only what of a river's course comes near this pond. Each tile of water against the whole course stopped the first ride for a quarter of a second.
    let left = size, right = 0, top = size, low = 0; for (const k of pond) { const x = k % size, z = (k - x) / size; if (x < left) left = x; if (x > right) right = x; if (z < top) top = z; if (z > low) low = z; }
    const near = rivers.map(r => ({ aside: r.aside, course: r.course.filter(p => p[0] > left - r.aside && p[0] < right + 1 + r.aside && p[1] > top - r.aside && p[1] < low + 1 + r.aside) })).filter(r => r.course.length);
    if (near.length && pond.some(k => near.some(r => r.course.some(p => hypot(p[0] - k % size - 0.5, p[1] - Math.floor(k / size) - 0.5) < r.aside)))) continue;
    if (pond.some(k => (wild?.coast?.wading(k % size + 0.5, Math.floor(k / size) + 0.5) ?? 0) >= 1)) continue;
    for (const k of pond) all[k] = 1;
    yield;
  }
  return all;
}
function pondsOf(map: Land['map']) {
  let all = ponds.get(map); if (all) return all;
  const work = findPonds(map); for (;;) { const part = work.next(); if (part.done) { all = part.value; break; } }
  ponds.set(map, all); return all;
}
/** Works the ponds out before the first ride asks for them. */
export function* learnPonds(map: Land['map']): Generator<void> { if (!ponds.has(map)) { const all = yield* findPonds(map); ponds.set(map, all); } }
/** The Frozen Lake on the mountain, which nobody can walk into: all that is closed around its middle, in the mountain's own tiles, up to the frozen falls. Of the old bridge only the piers stop it, at PIERS. */
const LAKE = { u: -14.2, v: -163.9, back: -182, each: 0.5, wide: 150, deep: 100 }, PIERS = [[-24, 9], [-14, 7], [-4, 6], [6, 5], [17, 5], [28, 3]] as const;
let lake: Uint8Array | null = null;
function lakeOf() {
  if (lake) return lake;
  const { u, v, back, each, wide, deep } = LAKE, left = u - 37, mine = mountainOf({ mountain: 'climb' }), closed = (i: number) => mine.roomIn(left + (i % wide + 0.5) * each, back + (Math.floor(i / wide) + 0.5) * each) < PLAYER_RADIUS + 0.06;
  const inside = (i: number) => { const a = (left + (i % wide + 0.5) * each - u - 4) / 37, b = (back + (Math.floor(i / wide) + 0.5) * each - v - 4) / 21, c = (left + (i % wide + 0.5) * each - u - 25) / 26, d = (back + (Math.floor(i / wide) + 0.5) * each - v - 12) / 19; return a * a + b * b < 1 || c * c + d * d < 1; };
  lake = new Uint8Array(wide * deep); const first = Math.floor((v + 4 - back) / each) * wide + Math.floor(37 / each), all = [first]; lake[first] = 1;
  for (let n = 0; n < all.length; n++) { const i = all[n]!, x = i % wide; for (const k of [x > 0 ? i - 1 : -1, x < wide - 1 ? i + 1 : -1, i - wide, i + wide]) if (k >= 0 && k < lake.length && !lake[k] && inside(k) && closed(k)) { lake[k] = 1; all.push(k); } }
  return lake;
}
const onLake = (land: Land, x: number, z: number) => {
  if (land.map.mountain !== 'climb' || !land.beyond(x, z)) return false;
  const { u, v, back, each, wide, deep } = LAKE, at = onMountain(x, z), i = Math.floor((at.u - u + 37) / each), j = Math.floor((at.v - back) / each);
  return i >= 0 && j >= 0 && i < wide && j < deep && lakeOf()[j * wide + i] === 1 && PIERS.every(([a, b]) => hypot(at.u - u - a, at.v - v - b) > 1.9);
};
const pondAt = (map: Land['map'], x: number, z: number) => x >= 0 && z >= 0 && x < map.size && z < map.size && pondsOf(map)[Math.floor(z) * map.size + Math.floor(x)] === 1;
/** On dry ground, on a pond or on a bridge. */
const holds = (land: Land, x: number, z: number) => [[0.2, 0.2], [0.2, -0.2], [-0.2, 0.2], [-0.2, -0.2]].every(([dx, dz]) => { const px = x + dx!, pz = z + dz!, tile = land.map.tiles[Math.floor(pz) * land.map.size + Math.floor(px)]; return tile !== undefined && (tile !== 'water' || pondAt(land.map, px, pz) || onBridge(land, px, pz)); });
/** How far its middle stays from a river or the sea, in tiles, so that its feet are on the ground whichever way it looks. */
const KEEPS = 0.72, RING = Array.from({ length: 12 }, (_, i) => [KEEPS * Math.sin(i * Math.PI / 6), KEEPS * Math.cos(i * Math.PI / 6)] as const);
/** Near water that is closed to it, by where the water is drawn: the tiles along every shore and cliff count as water up to two and a half tiles further in. */
const nearsWater = (land: Land, x: number, z: number) => land.map.wild !== undefined && land.canWalk(x, z) && RING.every(([dx, dz]) => { const px = x + dx, pz = z + dz; return px >= 0 && pz >= 0 && px < land.map.size && pz < land.map.size && (land.wading(px, pz) === 0 || pondAt(land.map, px, pz)); });
/** Over water that nobody stands on, from where someone who gets off leaps to the shore, however far that is. */
export const overPond = (land: Land, x: number, z: number) => pondAt(land.map, x, z) || onLake(land, x, z);
/** Whether a person can stand here as they get off it: on the middle of a bridge and on the rim of a cliff too, which count as water for whatever is put down. */
export const stands = (land: Land, x: number, z: number, by?: object) => !land.inCaveWall(x, z, by) && (land.isFree(x, z) || (land.canWalk(x, z) && (onBridge(land, x, z) || land.wading(x, z) === 0) && passable(land, x, z, by)));
/** Whether it can have come from one place to the other in a moment: straight there, or around what is in between, with no more than AROUND tiles of a detour. */
const AROUND = 1.4, FINE = 0.15;
/** Whether nothing is in the way straight from one place to the other. */
export function straight(land: Land, from: { x: number; z: number }, to: { x: number; z: number }, by?: object) {
  const n = Math.ceil(hypot(to.x - from.x, to.z - from.z) / FINE);
  for (let i = 1; i < n; i++) if (!passable(land, from.x + (to.x - from.x) * i / n, from.z + (to.z - from.z) * i / n, by)) return false;
  return true;
}
/** At how many places at most a rider says with one message that they turned (`by` in features/steed.ts). */
export const CORNERS = 6;
export function crosses(land: Land, from: { x: number; z: number }, to: { x: number; z: number }, by?: object) {
  if (straight(land, from, to, by)) return true;
  const far = hypot(to.x - from.x, to.z - from.z);
  // From spot to spot, all of them so close together that no wall fits in between.
  const seen = new Set(['0,0']), open: [number, number][] = [[0, 0]];
  for (const [a, b] of open) {
    if (hypot(from.x + a * FINE - to.x, from.z + b * FINE - to.z) < FINE) return true;
    for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const p = [a + da, b + db] as [number, number], x = from.x + p[0] * FINE, z = from.z + p[1] * FINE, key = p.join();
      if (seen.has(key)) continue;
      seen.add(key);
      if (hypot(x - from.x, z - from.z) + hypot(x - to.x, z - to.z) < far + AROUND && passable(land, x, z, by)) open.push(p);
    }
  }
  return false;
}
/** Where it comes together again with its rider: on open ground as close to `at` as there is room for all of it, and not with a part of it in `stone`. */
export function roomNear(land: Land, at: { x: number; z: number }, stone?: { x: number; z: number }): { x: number; z: number } {
  const fits = (x: number, z: number) => land.isFree(x, z) && !land.bathes({ x, z }) && (!stone || hypot(x - stone.x, z - stone.z) > 2.4) && RING.every(([dx, dz]) => treads(land, x + dx * 1.7, z + dz * 1.7)) && crosses(land, at, { x, z });
  for (let far = 0; far < 7; far += 0.4) for (let i = 0; i < (far ? 16 : 1); i++) { const x = at.x + Math.sin(i * Math.PI / 8) * far, z = at.z + Math.cos(i * Math.PI / 8) * far; if (fits(x, z)) return { x, z }; }
  return at;
}
/** Whether it can be here, on top of low stones and in a leap over planters too, but never in the wall of a puzzle's cave. by: whose caves count. A browser only knows its own. */
export const passable = (land: Land, x: number, z: number, by?: object) => !land.inCaveWall(x, z, by) && (land.isFree(x, z) || onLake(land, x, z) || ((holds(land, x, z) || nearsWater(land, x, z)) && !land.steep(x, z) && !land.beyond(x, z) && !around(land, x, z).stops));
/** Whether it can walk and stand here: not on planters, which it only leaps over. */
export const treads = (land: Land, x: number, z: number) => passable(land, x, z) && (land.isFree(x, z) || !around(land, x, z).beds.length);
