// When new land has moved a part of the older one (rules/moved.ts): takes along what stands there, whole bases and puzzles in one piece, and also where people are, their homes and what they know of the map.
import { middleOfSquare, squareAt } from '../rules/features/map';
import type { WorldMap } from '../rules/map';
import { nowAt } from '../rules/moved';
import type { Thing } from '../rules/things';
import type { AdventureSave } from './adventure-save';
import { BUILT } from './ashore';
import type { Kept } from './room';
import type { Save } from './save';

interface Spot { readonly x: number; readonly z: number }
/** In tiles: how close together the parts of one base are, and how far around a puzzle everything goes with it. */
const BESIDE = 3, PUZZLE = 11;
const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** Returns where each thing that went along stood before. */
export function goAlong(before: WorldMap, map: WorldMap, save: Kept<Save>, adventure?: Kept<AdventureSave>): ReadonlyMap<number, Spot> {
  const went = new Map<number, Spot>();
  if (!map.moved || before.moved || !before.divided) return went;
  const { gardens = {}, cairns = {} } = before.places ?? {}, puzzles = [...Object.values(gardens), ...Object.values(cairns)].map(([x, z]) => ({ x, z }));
  /** By how much something goes, always by whole tiles. */
  const by = (at: Spot): Spot => { const to = nowAt(map, at); return { x: to.x - at.x, z: to.z - at.z }; }, along = (at: Spot): Spot => by(puzzles.find(p => far(p, at) < PUZZLE) ?? at);
  for (const o of save.objects()) { const { x, z } = by(o); if (x || z) { save.deleteObject(o.id); save.addObject({ ...o, x: o.x + x, z: o.z + z }, Date.now()); } }
  for (const key of save.playerKeys()) { const p = save.player(key)!, { x, z } = along(p); if (x || z) save.putPlayer(key, { ...p, x: p.x + x, z: p.z + z }, Date.now()); }
  if (!adventure) return went;
  const { things, notes } = adventure.load(), built = things.filter(t => BUILT.includes(t.kind)), bases = new Map<Thing, Spot>();
  for (const first of built) {
    if (bases.has(first)) continue;
    const base = [first], all = along(first); bases.set(first, all);
    for (const part of base) for (const t of built) if (!bases.has(t) && far(t, part) < BESIDE) { bases.set(t, all); base.push(t); }
  }
  for (const t of things) { const { x, z } = bases.get(t) ?? along(t); if (x || z) { went.set(t.id, { x: t.x, z: t.z }); adventure.thing({ ...t, x: t.x + x, z: t.z + z }); } }
  for (const [key, value] of notes) {
    if (key.startsWith('map:') && Array.isArray(value)) adventure.note(key, [...new Set(value.flatMap(n => { if (typeof n !== 'number') return []; const at = middleOfSquare(n), [x, z] = map.moved!.to(at.x, at.z); return [squareAt(x, z)]; }))]);
    // What is still to sprout for plants that were picked, and where those were.
    else if (key === 'sprouts:due' && Array.isArray(value)) adventure.note(key, (value as [string, number, number, number][]).map(([what, at, x, z]) => { const went = by({ x, z }); return [what, at, x + went.x, z + went.z]; }));
    else if (key.startsWith('home:') && isSpot(value)) { const { x, z } = by(value); if (x || z) adventure.note(key, { x: value.x + x, z: value.z + z }); }
  }
  return went;
}
const isSpot = (at: unknown): at is Spot => { const { x, z } = (at ?? {}) as Partial<Spot>; return typeof x === 'number' && typeof z === 'number'; };
