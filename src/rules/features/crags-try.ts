// A place on the mountain for trying its enemies alone, below a cliff that blasts come off. A server never calls this.
import type { Adventure } from '../adventure';
import { fromMountain } from '../mountain';
import type { Player } from '../world';
import { impsIn, isDown, removeImp, spawnFoe } from './combat';
import { cragsIn } from './crag-stones';
import type { Imp } from './imps';
import type { ImpKind } from './kinds';

/** Where you begin. The enemies stand to the right of it. */
export const BEGIN = fromMountain(4.5, 0.5);
/** Who comes in each fight. */
export const FIGHTS = { fleecer: ['fleecer'], oompaw: ['oompaw'], moletain: ['moletain'], all: ['moletain', 'fleecer', 'oompaw'] } as const satisfies Record<string, readonly ImpKind[]>;
export type FightName = keyof typeof FIGHTS;
export const isFight = (value: unknown): value is FightName => typeof value === 'string' && Object.hasOwn(FIGHTS, value);

const back = (adventure: Adventure, player: Player) => { const spot = adventure.land.nearestFree(BEGIN.x, BEGIN.z); adventure.moveTo(player, spot.x, spot.z); };
const now = new WeakMap<Adventure, { name: FightName; down: boolean; foes: readonly (Imp | null)[] }>();
/** Starts one of the fights anew. */
export function tryFight(adventure: Adventure, player: Player, name: FightName) {
  for (const foe of [...impsIn(adventure).values()]) removeImp(adventure, foe);
  const here = cragsIn(adventure);
  for (const s of here.stones) s.hp = 0;
  here.blasts = [];
  back(adventure, player);
  const kinds = FIGHTS[name];
  const foes = kinds.map((kind, i) => { const at = fromMountain(9 + (i - (kinds.length - 1) / 2) * 2.4, 3); return spawnFoe(adventure, kind, at.x, at.z); });
  now.set(adventure, { name, down: false, foes });
}
/** Whoever is knocked out begins the same fight again. Call it once for each step. */
export function keepTrying(adventure: Adventure, player: Player) {
  const fight = now.get(adventure);
  if (!fight) return;
  // Nobody who lives around there joins in.
  for (const foe of [...impsIn(adventure).values()]) if (!fight.foes.includes(foe)) removeImp(adventure, foe);
  if (isDown(adventure, player)) fight.down = true; else if (fight.down) tryFight(adventure, player, fight.name);
}
