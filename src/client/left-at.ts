// Where somebody stood when they left, and how the land around it was. The front screen makes that place ready while they look at it,
// so that going back into the same world doesn't begin with growing it. Only ever a guess: the world itself says how it is once they are in it.
import { CHUNK } from '../rules/forest';
import { chunkNumber, type Cleared, type Land } from '../rules/land';
import type { LandName } from '../rules/lands';
import { far } from '../rules/numbers';
import { kept } from './ui/pane';

const KEPT = 'left-at';
/** How many tiles around it count. That is more than a screen shows. */
const AROUND = 56;
interface Left { readonly id: string; readonly land: LandName; readonly x: number; readonly z: number; readonly cleared: readonly Cleared[]; /** Trees that are down, and those of them whose stump is gone too. */ readonly felled: readonly number[]; readonly bare: readonly number[] }

function* chunksAround({ x, z }: { x: number; z: number }) {
  const from = (v: number) => Math.max(0, Math.floor((v - AROUND) / CHUNK)), to = (v: number) => Math.floor((v + AROUND) / CHUNK);
  for (let cz = from(z); cz <= to(z); cz++) for (let cx = from(x); cx <= to(x); cx++) yield chunkNumber(cx, cz);
}
const treesAround = (land: Land, at: { x: number; z: number }) => land.map.scenery.filter(s => far(s, at) < AROUND);

/** id: the world, one of this browser or one with friends. Only the last one is kept. */
export function leftAt(id: string, name: LandName, land: Land, { x, z }: { x: number; z: number }, bare: ReadonlySet<number>) {
  const felled = treesAround(land, { x, z }).filter(s => land.felled.has(s.id)).map(s => s.id);
  kept.write(KEPT, { id, land: name, x, z, cleared: [...chunksAround({ x, z })].flatMap(n => { const had = land.cleared.get(n); return had ? [had] : []; }), felled, bare: felled.filter(f => bare.has(f)) } satisfies Left);
}

const areNumbers = (list: unknown): list is number[] => Array.isArray(list) && list.every(Number.isFinite);
/** Where they were in that world, if this browser knows. */
export function lastSpot(id: string, name: LandName): Left | null {
  const had = kept.read<Left>(KEPT);
  return had?.id === id && had.land === name && areNumbers([had.x, had.z]) && areNumbers(had.felled) && areNumbers(had.bare) && Array.isArray(had.cleared) && had.cleared.every(c => areNumbers(c) && c.length === 3) ? had : null;
}
/** Makes this land as it was around there, and gives the trees whose stumps are gone, which are `bare` elsewhere. */
export function asLeft(land: Land, left: Left, bare: readonly number[]): number[] {
  for (const n of chunksAround(left)) land.cleared.delete(n);
  for (const c of left.cleared) land.cleared.set(c[0], c);
  const near = new Set(treesAround(land, left).map(s => s.id));
  for (const id of near) land.felled.delete(id);
  for (const id of left.felled) land.felled.add(id);
  return [...bare.filter(id => !near.has(id)), ...left.bare];
}
