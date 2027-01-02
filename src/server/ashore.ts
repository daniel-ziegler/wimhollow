// When new land ends in the sea where people have built: brings each base ashore in one piece, the shortest way.
import { tileAt, type WorldMap } from '../rules/map';
import { thingInfo, type Thing, type ThingKind } from '../rules/things';

/** What people place themselves. */
export const BUILT: readonly ThingKind[] = ['wall', 'door', 'floor', 'stairs', 'roof', 'storage_chest', 'workbench', 'gem_plant', 'planter', 'cooking_fire', 'chopping_table', 'stone_wall', 'stone_gate', 'lantern', 'spirit_lamp', 'furniture'];
/** In tiles: how close together the parts of one base are, how far from the edge of the land it goes at the least, how much room it leaves to anything else, and how far away a place is looked for. */
const BESIDE = 3, INLAND = 3, ROOM = 2.5, FAR = 200;
const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** Returns all things, those of a base in the sea or a new river by whole tiles from where they were. Trees, bushes and rocks may still be in the way there, and are felled as anywhere else that people built. */
export function ashore(things: readonly Thing[], map: WorldMap, before?: WorldMap): Thing[] {
  const coast = map.wild?.coast, built = things.filter(t => BUILT.includes(t.kind)), moved = new Map<number, Thing>(), seen = new Set<Thing>();
  if (!coast) return [...things];
  // Where the sea is now, or a river runs that wasn't there before.
  const wet = ({ x, z }: Thing) => coast.land(x, z) <= 0.5 || (before?.wild !== undefined && map.wild!.shore(x, z) < 0.5 && before.wild.shore(x, z) >= 0.5);
  // What nobody can fell.
  const firm = [...map.scenery.filter(s => !['oak', 'hollowtree', 'bush', 'rock'].includes(s.kind)), ...(map.solids ?? [])];
  for (const first of built) {
    if (seen.has(first)) continue;
    const base = [first]; seen.add(first);
    for (const part of base) for (const t of built) if (!seen.has(t) && far(t, part) < BESIDE) { seen.add(t); base.push(t); }
    // Single things go to the nearest free spot, like all others.
    if (!base.some(t => thingInfo(t.kind).grid) || !base.some(wet)) continue;
    const others = things.filter(t => !base.includes(t) && t.kind !== 'pickup' && t.kind !== 'loot');
    const fits = (dx: number, dz: number) => base.every(t => { const x = t.x + dx, z = t.z + dz; return coast.land(x, z) > INLAND && tileAt(map, x, z) === 'grass' && (map.wild!.path(x, z) > 1.5) && map.wild!.shore(x, z) > 1; })
      && base.every(t => { const at = { x: t.x + dx, z: t.z + dz }; return !firm.some(s => far(s, at) < s.radius + 1) && !others.some(o => far(o, at) < ROOM); });
    search: for (let ring = 1; ring < FAR; ring++) for (let dz = -ring; dz <= ring; dz++) for (let dx = -ring; dx <= ring; dx += Math.abs(dz) === ring ? 1 : ring * 2)
      if (fits(dx, dz)) { for (const t of base) moved.set(t.id, { ...t, x: t.x + dx, z: t.z + dz }); break search; }
  }
  return things.map(t => moved.get(t.id) ?? t);
}
