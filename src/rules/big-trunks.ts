// The giant trunks and stumps: how their roots run, and what of them stops people. Becca asked that people can walk between two that stand close together, and over most of their roots.
// The map keeps the wider circles that it was made with (area-solids.json), because what grows around them was worked out with those. `Land` asks here instead, as it does for the oaks.
import { GRANDS } from './areas-map';
import { seeded, type Scenery, type Solid, type WorldMap } from './map';
import { disc } from './solid-rocks';
import circles from './trunk-feet.json';

/** Which shape each was painted from, how large and how far turned (scripts/areas/paint/areas.ts), and how wide the trunk is without its roots. */
export const BIG: Readonly<Record<string, { readonly size: number; readonly look: number; readonly turn: number; readonly core: number }>> = {
  trunk1: { size: 5, look: 0, turn: 0.2, core: 2.6 }, trunk2: { size: 5.4, look: 5, turn: 0.4, core: 2.7 }, trunk3: { size: 5.2, look: 3, turn: 0.5, core: 2.5 }, trunk4: { size: 5, look: 8, turn: 1.1, core: 2.6 },
  stump1: { size: 4.6, look: 0, turn: 0.2, core: 2.5 }, stump2: { size: 5, look: 5, turn: 0.5, core: 2.7 }, stump3: { size: 3.6, look: 7, turn: 1, core: 2.2 }, stump6: { size: 4, look: 6, turn: 1, core: 2.4 }, stump7: { size: 4.2, look: 1, turn: 0, core: 2.5 },
};
export const bigKey = (s: Scenery) => { const key = s.kind === 'grand' ? GRANDS[s.look!]!.key : ''; return key in BIG ? key : null; };

/** The roots of one: which way, how long and how wide each is, and how far out one is this high. As `bigWide` in scripts/areas/paint/kit.ts. Only for looks and for the script that writes trunk-feet.json. */
export function rootsOf(key: string) {
  const { size, look, turn } = BIG[key]!, q = seeded(500 + look * 31), n = 6 + (look % 3), start = q() * 6;
  const roots = Array.from({ length: n }, (_, i) => [start + ((i + (q() - 0.5) * 0.5) / n) * 6.28319 - turn, 0.55 + 0.55 * q(), 0.15 + 0.07 * q()] as const);
  const reach = (long: number, high: number) => { const y = high / size, low = Math.max(0, 1 - y / 1.15); return size * (0.44 + 0.1 * low ** 2.2 + long * low ** 2.6 * 0.95 + 0.05 * long * Math.max(0, 1 - y / 3.5)); };
  return { roots, reach };
}

/** How far the painted foot of one reaches each way on the ground, in tiles: `bigWide` in scripts/areas/paint/kit.ts at height 0. */
export function footOf(key: string) {
  const { size, look, turn } = BIG[key]!, { roots } = rootsOf(key);
  return (way: number) => {
    const a = way + turn, root = Math.max(0, ...roots.map(([b, long, w]) => long * Math.exp(-((Math.abs(Math.atan2(Math.sin(way - b), Math.cos(way - b))) / w) ** 1.7))));
    return (0.54 + 0.02 * Math.cos(a * 9 + look) + 0.011 * Math.cos(a * 16) + 0.02 * Math.cos(a * 4 + look * 2) + root) * size;
  };
}
const EDGE = 180, edges = new Map<string, readonly (readonly [x: number, z: number])[]>();
/** A land has a few hundred of them among many thousand trees and stones. */
const bigOnes = new WeakMap<readonly Scenery[], readonly Scenery[]>();
function bigOf(scenery: readonly Scenery[]) { let big = bigOnes.get(scenery); if (!big) bigOnes.set(scenery, big = scenery.filter(s => bigKey(s))); return big; }
/** Whether something this wide would touch a root or trunk as it is drawn. People walk over the low ends of roots, so `Land.isFree` doesn't know of those. Only for placing things on the server. */
export function onRoots({ scenery }: Pick<WorldMap, 'scenery'>, { x, z }: { x: number; z: number }, wide: number): boolean {
  return bigOf(scenery).some(s => {
    if (Math.abs(s.x - x) > 12 || Math.abs(s.z - z) > 12) return false;
    const key = bigKey(s); if (!key) return false;
    const foot = footOf(key), dx = (x - s.x) / s.size, dz = (z - s.z) / s.size;
    if (Math.hypot(dx, dz) < foot(Math.atan2(dz, dx))) return true;
    let edge = edges.get(key);
    if (!edge) edges.set(key, edge = Array.from({ length: EDGE }, (_, i) => { const a = (i / EDGE) * Math.PI * 2, r = foot(a); return [Math.cos(a) * r, Math.sin(a) * r] as const; }));
    return edge.some(([ex, ez]) => Math.hypot(ex - dx, ez - dz) * s.size < wide);
  });
}

const ROOM = 0.8, CELL = 16; // tiles on each side of the middle between two of them where no root stops anyone
/** What stops people on a map, with the giant trunks and stumps only as wide as described above. */
export function solidsOf(map: WorldMap): readonly Solid[] {
  const big = map.scenery.filter(s => bigKey(s));
  if (!big.length || !map.solids) return map.solids ?? [];
  const ids = new Set(big.map(s => s.id)), all = map.solids.filter(s => s.of === undefined || !ids.has(s.of)), cells = new Map<number, Scenery[]>(), cellOf = (x: number, z: number) => Math.floor(z / CELL) * 4096 + Math.floor(x / CELL);
  for (const s of big) { const key = cellOf(s.x, s.z), there = cells.get(key); if (there) there.push(s); else cells.set(key, [s]); }
  for (const s of big) {
    const near: Scenery[] = [];
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) near.push(...(cells.get(cellOf(s.x + a * CELL, s.z + b * CELL)) ?? []).filter(o => o !== s));
    (circles as unknown as Record<string, readonly (readonly [number, number, number])[]>)[bigKey(s)!]!.forEach(([a, b, r], i) => {
      const x = s.x + a * s.size, z = s.z + b * s.size, radius = r * s.size;
      if (i === 0) { all.push(...disc(x, z, radius, s.id)); return; }
      // A root closes neither a path nor the way between two trunks.
      if (map.wild && map.wild.path(x, z) < radius + 0.9) return;
      if (near.some(o => { const dx = o.x - s.x, dz = o.z - s.z, far = Math.sqrt(dx * dx + dz * dz); return ((x - s.x) * dx + (z - s.z) * dz) / far > far / 2 - ROOM - radius; })) return;
      all.push({ x, z, radius, of: s.id });
    });
  }
  return all;
}
