// Where the Spirit Mount can go: over ponds and low stones too, which people walk around. The browser asks it for every picture, and the rules (features/steed.ts) for every place that a rider says they are at.
import { isOnBridge } from './brook';
import { GATE, HEAPS, ruinOf, toRuin, WALLS } from './features/ruin';
import type { Items } from './items';
import type { Land } from './land';
import { nearestOn, solidRadius, type Thing } from './things';

/** What the old spirit on its stump wants for it. */
export const STEED_PRICE = { glow_gem: 25, amber: 12, glowcap: 15, pale_silk: 3 } as const satisfies Items;
/** How fast it goes, in tiles a second. */
export const STEED_FAST = 8.1;

const { abs, hypot } = Math;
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
/** What is so near a place that it matters there: whether anything stops the deer, and the low stones that it goes over. */
export function around(land: Land, x: number, z: number, reach = 0.3) {
  const cx = Math.floor(x), cz = Math.floor(z), side = onBridge(land, x, z) ? 0.5 : 1.5, low: Low[] = [], rocks = new Map<number, number>(); let stops = false;
  for (let tz = cz - 3; tz <= cz + 3; tz++) for (let tx = cx - 3; tx <= cx + 3; tx++) for (const s of land.standing(tx, tz)) if ((s.kind === 'rock' || s.kind === 'boulder') && s.size <= LOW) rocks.set(s.id, s.size * 0.7);
  for (let tz = cz - 1; tz <= cz + 1; tz++) for (let tx = cx - 1; tx <= cx + 1; tx++) {
    for (const s of land.roundOn(tx, tz) as readonly { x: number; z: number; radius: number; id?: number; of?: number; rail?: object }[]) {
      const far = hypot(s.x - x, s.z - z), high = rocks.get(s.of ?? s.id ?? -1);
      if (high !== undefined) { if (far < s.radius + reach) low.push({ x: s.x, z: s.z, radius: s.radius, high }); } else if (far < (s.rail ? side : s.radius + 0.3)) stops = true;
    }
    for (const thing of land.thingsOn(tx, tz)) {
      const wide = solidRadius(thing); if (wide <= 0) continue;
      const at = nearestOn(thing, { x, z }), far = hypot(at.x - x, at.z - z), high = thing.kind === 'ore_rock' ? 0.55 : thing.kind === 'ruin_stone' ? rubble(land, thing) : 0;
      if (high) { if (far < wide + reach) low.push({ ...at, radius: wide, high }); } else if (far < wide + 0.3) stops = true;
    }
  }
  return { stops, low };
}
/** The ponds of a map, which it runs over: water with land all around it. The sea and rivers go on to the edge of the map, or a river's course runs through them. Larger waters around a place, like a moat, don't count either. */
const LARGEST = 300, ponds = new WeakMap<object, Uint8Array>();
function pondsOf(map: Land['map']) {
  let all = ponds.get(map); if (all) return all;
  const { size, tiles, wild } = map, seen = new Uint8Array(size * size), rivers = [...(wild?.river ? [wild.river] : []), ...(wild?.also ?? [])]; all = new Uint8Array(size * size); ponds.set(map, all);
  for (let i = 0; i < seen.length; i++) if (tiles[i] === 'water' && !seen[i]) {
    const pond = [i]; let shut = true; seen[i] = 1;
    for (let n = 0; n < pond.length; n++) { const x = pond[n]! % size, z = (pond[n]! - x) / size; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const tx = x + dx, tz = z + dz, k = tz * size + tx; if (tx < 0 || tz < 0 || tx >= size || tz >= size) shut = false; else if (tiles[k] === 'water' && !seen[k]) { seen[k] = 1; pond.push(k); } } }
    if (!shut || pond.length > LARGEST || pond.some(k => rivers.some(r => r.course.some(p => hypot(p[0] - k % size - 0.5, p[1] - Math.floor(k / size) - 0.5) < r.aside)))) continue;
    for (const k of pond) all[k] = 1;
  }
  return all;
}
const pondAt = (map: Land['map'], x: number, z: number) => x >= 0 && z >= 0 && x < map.size && z < map.size && pondsOf(map)[Math.floor(z) * map.size + Math.floor(x)] === 1;
/** On dry ground, on a pond or on a bridge. */
const holds = (land: Land, x: number, z: number) => [[0.2, 0.2], [0.2, -0.2], [-0.2, 0.2], [-0.2, -0.2]].every(([dx, dz]) => { const px = x + dx!, pz = z + dz!, tile = land.map.tiles[Math.floor(pz) * land.map.size + Math.floor(px)]; return tile !== undefined && (tile !== 'water' || pondAt(land.map, px, pz) || onBridge(land, px, pz)); });
/** How far its middle stays from a river or the sea, in tiles, so that its feet are on the ground whichever way it looks. */
const KEEPS = 0.72, RING = Array.from({ length: 12 }, (_, i) => [KEEPS * Math.sin(i * Math.PI / 6), KEEPS * Math.cos(i * Math.PI / 6)] as const);
/** Near water that is closed to it, by where the water is drawn: the tiles along every shore and cliff count as water up to two and a half tiles further in. */
const nearsWater = (land: Land, x: number, z: number) => land.map.wild !== undefined && land.canWalk(x, z) && RING.every(([dx, dz]) => { const px = x + dx, pz = z + dz; return px >= 0 && pz >= 0 && px < land.map.size && pz < land.map.size && (land.wading(px, pz) === 0 || pondAt(land.map, px, pz)); });
/** Whether a person can stand here as they get off it: on the middle of a bridge and on the rim of a cliff too, which count as water for whatever is put down. */
export const stands = (land: Land, x: number, z: number) => land.isFree(x, z) || (land.canWalk(x, z) && (onBridge(land, x, z) || land.wading(x, z) === 0) && passable(land, x, z));
/** Whether it can have come from one place to the other in a moment: straight there, or around what is in between, with no more than AROUND tiles of a detour. */
const AROUND = 1.4, FINE = 0.15;
export function crosses(land: Land, from: { x: number; z: number }, to: { x: number; z: number }) {
  const far = hypot(to.x - from.x, to.z - from.z), n = Math.ceil(far / FINE); let straight = true;
  for (let i = 1; i < n && straight; i++) straight = passable(land, from.x + (to.x - from.x) * i / n, from.z + (to.z - from.z) * i / n);
  if (straight) return true;
  // From spot to spot, all of them so close together that no wall fits in between.
  const seen = new Set(['0,0']), open: [number, number][] = [[0, 0]];
  for (const [a, b] of open) {
    if (hypot(from.x + a * FINE - to.x, from.z + b * FINE - to.z) < FINE) return true;
    for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const p = [a + da, b + db] as [number, number], x = from.x + p[0] * FINE, z = from.z + p[1] * FINE, key = p.join();
      if (seen.has(key)) continue;
      seen.add(key);
      if (hypot(x - from.x, z - from.z) + hypot(x - to.x, z - to.z) < far + AROUND && passable(land, x, z)) open.push(p);
    }
  }
  return false;
}
/** Where it comes together again with its rider: on open ground as close to `at` as there is room for all of it, and not with a part of it in `stone`. */
export function roomNear(land: Land, at: { x: number; z: number }, stone?: { x: number; z: number }): { x: number; z: number } {
  const fits = (x: number, z: number) => land.isFree(x, z) && !land.bathes({ x, z }) && (!stone || hypot(x - stone.x, z - stone.z) > 2.4) && RING.every(([dx, dz]) => passable(land, x + dx * 1.7, z + dz * 1.7)) && crosses(land, at, { x, z });
  for (let far = 0; far < 7; far += 0.4) for (let i = 0; i < (far ? 16 : 1); i++) { const x = at.x + Math.sin(i * Math.PI / 8) * far, z = at.z + Math.cos(i * Math.PI / 8) * far; if (fits(x, z)) return { x, z }; }
  return at;
}
/** Whether it can be here, on top of low stones too. */
export const passable = (land: Land, x: number, z: number) => land.isFree(x, z) || ((holds(land, x, z) || nearsWater(land, x, z)) && !land.steep(x, z) && !land.beyond(x, z) && !around(land, x, z).stops);
