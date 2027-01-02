// The waystones: one in each area of the divided land. Whoever falls in an area wakes up at its stone, and whoever has bought one from Ondalo gets there with a click on the map.
// What people do with them is in features/waystones.ts. The stones are things and not part of the land, so their places here may change: each world moves its own as it opens.
import { climbAt } from './climb';
import { hardGround, levelThere } from './hard-places';
import type { Items } from './items';
import type { Land } from './land';
import type { WorldMap } from './map';
import { hasMender } from './mender';
import { nowAt } from './moved';
import { far } from './numbers';
import { inCanoesWay } from './ride';
import type { Thing } from './things';

interface Spot { readonly x: number; readonly z: number }
export interface Waystone extends Spot {
  readonly name: string;
  /** Which ground it is for: areas from areas-map.ts and climb.ts, `hollow`, and `start` for the plateau. */
  readonly of: readonly string[];
  /** Behind the mist over the bridge, so Ondalo has it only once that is gone. */
  readonly mountain?: true;
  /** Nobody pays for it: whoever has been there or met Ondalo can go back. */
  readonly free?: true;
  /** It stands exactly here, though a canoe could lie there: canoes take the other places on the beach (`freeBerth` in features/canoe.ts). */
  readonly amongCanoes?: true;
}
/** Their names are saved, so never rename one. Becca marked on the map where six of them stand (`giants`, `birches`, `brook`, `flowers`, `caps`, `puffs`): well inside their ground and far from each other, so don't move those back to its edge. The others stand where people first come into their ground from the start, a few steps in, and `silk` on the way to the Seamantis. None belongs right on a path: Becca had `hollow` moved beside it. The first is the cheapest. */
export const WAYSTONES = {
  falls: { name: 'Waterfall', x: 39.5, z: 59.2, of: ['start'] },
  silk: { name: 'Silk Glade', x: 137.5, z: 110.5, of: ['start'] },
  // Also for the north of the Giant Trees around it, where the way to the market begins. Their own stone is 300 tiles further south.
  beach: { name: 'Ondalo’s Beach', x: 18.2, z: 211.1, of: ['giants'], free: true, amongCanoes: true },
  woods: { name: 'Near Woods', x: 202.5, z: 171.5, of: [] },
  hollow: { name: 'Mushroom Hollow', x: 264.5, z: 231.5, of: ['hollow'] },
  giants: { name: 'Giant Trees', x: 97.5, z: 556.5, of: ['giants'] },
  birches: { name: 'Birch Grove', x: 471.5, z: 85.5, of: ['birches'] },
  brook: { name: 'Boulder Brook', x: 204.5, z: 351.5, of: ['brook'] },
  flowers: { name: 'Giant Flowers', x: 551.5, z: 275.5, of: ['flowers'] },
  caps: { name: 'Mushroom Forest', x: 434.5, z: 602.5, of: ['caps'] },
  shelves: { name: 'Shelf Stumps', x: 487.5, z: 485.5, of: ['shelves'] },
  puffs: { name: 'Puffball Field', x: 649.5, z: 480.5, of: ['puffs'] },
  glow: { name: 'Glowing Deeps', x: 601.5, z: 603, of: ['glow'] },
  foot: { name: 'Foot of the Mountain', x: -36.5, z: -22.5, of: ['foot', 'larch', 'bridges', 'firs', 'lake'], mountain: true },
  springs: { name: 'Hot Springs', x: 84.5, z: -170.5, of: ['springs', 'crystal'], mountain: true },
  storm: { name: 'High Peaks', x: -243.5, z: -131.5, of: ['peaks'], mountain: true },
} as const satisfies { readonly [id: string]: Waystone };
export type WaystoneId = keyof typeof WAYSTONES;
export const WAYSTONE_IDS = Object.keys(WAYSTONES) as WaystoneId[];
export const isWaystoneId = (id: unknown): id is WaystoneId => typeof id === 'string' && Object.hasOwn(WAYSTONES, id);
export const waystoneOf = (id: WaystoneId): Waystone => WAYSTONES[id];
/** The one of the Glowing Deeps stands beside the Mender, left of her and off the path, where Becca wants it, close enough that whoever talks to her has been at it too. In WAYSTONES it keeps its place from before, because the land was made with room around that. */
const BESIDE_MENDER: Spot = { x: 594.2, z: 652 };
/** Two more stood on painted paths of the mountain, and stand beside them now. */
const BESIDE_PATH: { readonly [id in WaystoneId]?: Spot } = { foot: { x: -35.5, z: -24.5 }, storm: { x: -246.5, z: -131.5 } };
/** Where one stands on this land. */
export const stoneAt = (map: WorldMap, id: WaystoneId): Spot => nowAt(map, id === 'glow' && hasMender(map) ? BESIDE_MENDER : BESIDE_PATH[id] ?? waystoneOf(id));
/** Whether a land has them: only the one that they were measured on. */
export const hasWaystones = (map: Pick<WorldMap, 'divided' | 'mountain'>) => Boolean(map.divided) && map.mountain === 'climb';

/** How far from the water one stands at least, in tiles, and how far from wherever a canoe goes or lies. */
const DRY = 1.5, CANOES = 2.5;
/** Whether a spot is the place of the one that may stand among canoes. */
export const isAmongCanoes = (map: Pick<WorldMap, 'moved'>, at: Spot) => WAYSTONE_IDS.some(id => waystoneOf(id).amongCanoes && far(nowAt(map, waystoneOf(id)), at) < 0.1);
/** Whether one can stand here: on dry ground, and out of the way of every canoe. */
export const standsWell = ({ wild, moved }: Pick<WorldMap, 'wild' | 'moved'>, { x, z }: Spot) => isAmongCanoes({ moved }, { x, z }) || (wild?.shore(x, z) ?? DRY) >= DRY && !inCanoesWay(wild?.river, x, z, CANOES);

/** What Ondalo wants for one: more the further it is from the waterfall. */
export function priceOf(id: WaystoneId): Items {
  const away = far(WAYSTONES[id], WAYSTONES.falls);
  return { glow_gem: 1 + Math.round(away / 140), glowcap: 2 + Math.round(away / 70) };
}

/** Whoever falls in ground without a stone, such as the woods, doesn't wake in one that is this many levels harder. */
const HARDER = 2.1;
/** This close to one no enemy notices anybody who hasn't fought it, in tiles. People wake up within it. */
const CALM = 6;
export const isAtWaystone = (land: Pick<Land, 'ofKind'>, at: Spot): boolean => { for (const stone of land.ofKind('waystone')) if (far(stone, at) < CALM) return true; return false; };
/** The stone where someone wakes who falls here: of those in the same area the closest, or else the closest in ground that isn't much harder. null on land without any.
 * `passed`: the only ones where they can wake. If that one isn't among them, it is the closest of them in ground that isn't much harder, or null. */
export function stoneFor(land: Pick<Land, 'map' | 'things' | 'ofKind'>, at: Spot, passed?: ReadonlySet<WaystoneId>): Thing | null {
  const ground = climbAt(land.map, at.x, at.z) ?? hardGround(land, at.x, at.z) ?? 'start', all = [...land.ofKind('waystone')], own = all.filter(s => isWaystoneId(s.state.stone) && waystoneOf(s.state.stone).of.includes(ground));
  const level = levelThere(land, at.x, at.z) ?? 1, fits = all.filter(s => (levelThere(land, s.x, s.z) ?? 1) <= level + HARDER);
  const closest = (stones: readonly Thing[]) => stones.reduce<Thing | null>((best, s) => (!best || far(s, at) < far(best, at) ? s : best), null), found = closest(own.length ? own : fits);
  const isPast = ({ state: { stone } }: Thing) => !passed || (isWaystoneId(stone) && passed.has(stone));
  return !found || isPast(found) ? found : closest(fits.filter(isPast));
}
