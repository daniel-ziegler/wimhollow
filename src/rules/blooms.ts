// The Giant Flowers as Becca chose them out of ten rounds of pictures: very wide blooms that lie low in the grass, with small groups of the same flowers between them, in place of the tall single ones.
// They stand only where one of the tall flowers stood, so everything that those kept clear of stays clear: paths, water, puzzles and old ruins.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same. Once people play there, never change it: a newer look needs a new layer and a new name in lands.ts.
import { listsKnown } from './ahead';
import solid from './area-solids.json';
import { GRANDS } from './areas-map';
import { chance, CHUNK, noise, type Wild } from './forest';
import type { Scenery, Solid, WorldMap } from './map';
import { nowAt } from './moved';
import { ruinsAsPicked } from './small-ruins';
import { disc, GREATS, WIDEST } from './solid-rocks';
import { WAYSTONES } from './waystones';

const length = (x: number, z: number) => Math.sqrt(x * x + z * z);
const COS = 0.7431, SIN = 0.6691; // the camera is turned by 42 degrees
const FIRST = 998_000;
/** How far the middles of two wide ones are apart at least, how much room is left between any two, and how much of the ground stays free of them for walking, all in tiles. */
const APART = 11.5, BETWEEN = 0.9, WALK = 1.1;
/** Nothing stands this close to the waystone, where people wake up. */
const WAKING = 4.5;
const WIDE = ['pink1', 'white1', 'gold1'] as const, GROUPS = [['pink2', 'pink3'], ['white2', 'white2'], ['gold2', 'gold3'], ['blue2', 'blue2']] as const;
const lookOf = (key: string) => GRANDS.findIndex(g => g.key === `bloom-${key}`);
const circlesOf = (look: number) => (solid as unknown as Record<string, readonly (readonly [x: number, z: number, r: number])[]>)[GRANDS[look]!.key]!;
export const isBloom = ({ kind, look }: Pick<Scenery, 'kind' | 'look'>) => kind === 'grand' && GRANDS[look!]!.key.startsWith('bloom-');
const isTall = ({ kind, look }: Scenery) => kind === 'grand' && GRANDS[look!]!.area === 'flowers' && GRANDS[look!]!.layer === 1;

export function withBlooms(land: WorldMap): WorldMap {
  const old = land.wild!, found: Scenery[] = [], solids: Solid[] = [], tall = land.scenery.filter(isTall), gone = new Set(tall.map(s => s.id));
  if (!listsKnown()) {
    // What else stands there, by squares of 8 tiles, with how wide it is.
    const EACH = 8, squares = new Map<number, { x: number; z: number; r: number }[]>(), keyOf = (x: number, z: number) => Math.floor(z / EACH) * 4096 + Math.floor(x / EACH);
    const note = (x: number, z: number, r: number) => { const key = keyOf(x, z), all = squares.get(key); if (all) all.push({ x, z, r }); else squares.set(key, [{ x, z, r }]); };
    for (const s of land.scenery) if (!isTall(s)) note(s.x, s.z, s.shape === undefined ? Math.max(s.radius, s.kind === 'bush' ? 0.8 * s.size : 0) : GREATS[s.shape]!.wide * s.size);
    for (const s of land.solids ?? []) if (s.of === undefined || !gone.has(s.of)) note(s.x, s.z, s.radius);
    const near = (x: number, z: number, room: number) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) for (const s of squares.get(keyOf(x + a * EACH, z + b * EACH)) ?? []) if (length(s.x - x, s.z - z) < s.r + room) return true; return false; };
    // What must stay in full view: how wide and deep it is.
    const stone = nowAt(land, WAYSTONES.flowers), views = [{ ...stone, wide: 1, deep: 2.2, keep: WAKING }, ...ruinsAsPicked(land).map(({ x, z, wide, deep }) => ({ x, z, wide, deep, keep: 1 + Math.max(wide, deep) }))];
    const hides = (x: number, z: number, room: number, high: number) => views.some(v => { const dx = x - v.x, dz = z - v.z, down = dx * SIN + dz * COS, across = Math.abs(dx * COS - dz * SIN); return length(dx, dz) < v.keep + room || (down > 0 && down < v.deep + high * 1.19 && across < v.wide + room); });
    const fits = (x: number, z: number, look: number, size: number) => {
      const { room, tall: high } = GRANDS[look]!, solid = circlesOf(look);
      if (hides(x, z, room * size, high * size) || found.some(s => length(s.x - x, s.z - z) < (GRANDS[s.look!]!.room * s.size + room * size) + BETWEEN)) return false;
      return solid.every(([a, b, r]) => { const cx = x + a * size, cz = z + b * size, wide = r * size; return old.path(cx, cz) > wide + 1.6 && old.shore(cx, cz) > wide + 0.8 && !near(cx, cz, wide + WALK); });
    };
    const put = (x: number, z: number, look: number, size: number) => {
      const id = FIRST + found.length;
      found.push({ id, kind: 'grand', x, z, radius: Math.min(WIDEST, circlesOf(look)[0]![2] * size), size, look });
      for (const [a, b, r] of circlesOf(look)) solids.push(...(r * size > WIDEST ? disc(x + a * size, z + b * size, r * size, id) : [{ x: x + a * size, z: z + b * size, radius: r * size, of: id }]));
    };
    // The same color likes to stand together.
    const colorAt = (x: number, z: number, many: number, salt: number) => { const at = noise(x / 15, z / 15, salt) * 2.2 + chance(Math.floor(x * 4), Math.floor(z * 4), salt + 1) * 0.35; return Math.floor((at - Math.floor(at)) * many); };
    for (const s of tall) {
      const look = lookOf(WIDE[colorAt(s.x, s.z, WIDE.length, 1181)]!), size = 0.86 + 0.22 * chance(s.id, 1, 1183);
      if (found.every(o => length(o.x - s.x, o.z - s.z) > APART) && fits(s.x, s.z, look, size)) put(s.x, s.z, look, size);
    }
    for (const s of tall) {
      const look = lookOf(GROUPS[colorAt(s.x, s.z, GROUPS.length, 1185)]![chance(s.id, 2, 1187) < 0.68 ? 0 : 1]!), size = 0.94 + 0.2 * chance(s.id, 3, 1188);
      if (fits(s.x, s.z, look, size)) put(s.x, s.z, look, size);
    }
  }
  const byChunk = new Map<number, Scenery[]>(), known = new Map<number, Scenery[]>(), keyOf = (cx: number, cz: number) => (cz + 50) * 1000 + cx;
  for (const s of found) { const key = keyOf(Math.floor(s.x / CHUNK), Math.floor(s.z / CHUNK)), all = byChunk.get(key); if (all) all.push(s); else byChunk.set(key, [s]); }
  const wild: Wild = { ...old, scenery: (cx, cz) => { const key = keyOf(cx, cz); let all = known.get(key); if (!all) known.set(key, all = [...old.scenery(cx, cz).filter(s => !isTall(s)), ...byChunk.get(key) ?? []]); return all; } };
  return { ...land, wild, scenery: [...land.scenery.filter(s => !isTall(s)), ...found], ...(land.solids && { solids: [...land.solids.filter(s => s.of === undefined || !gone.has(s.of)), ...solids] }) };
}
