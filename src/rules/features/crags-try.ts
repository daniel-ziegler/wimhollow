// A clearing for trying the mountain's enemies alone, before there is a mountain. A server never calls this.
import type { Adventure } from '../adventure';
import type { Land } from '../land';
import type { WorldMap } from '../map';
import type { Player } from '../world';
import { impsIn, isDown, removeImp, spawnFoe } from './combat';
import { cragsIn } from './crag-stones';
import type { ImpKind } from './kinds';

/** Open ground without water, a little west of the first path. `open` is how far its plants are gone, and `snow` how far its patch of snow reaches. */
export const TRIAL = { x: 88, z: 84, radius: 16, open: 9, snow: 6.5 } as const;
/** Who comes in each fight. */
export const FIGHTS = { fleecer: ['fleecer'], oompaw: ['oompaw'], moletain: ['moletain'], all: ['moletain', 'fleecer', 'oompaw'] } as const satisfies Record<string, readonly ImpKind[]>;
export type FightName = keyof typeof FIGHTS;
export const isFight = (value: unknown): value is FightName => typeof value === 'string' && Object.hasOwn(FIGHTS, value);

/** No other enemy lives near it. */
export const withTrialFree = (map: WorldMap): WorldMap => ({ ...map, arena: { x: TRIAL.x, z: TRIAL.z, radius: TRIAL.radius + 8 } });
/** The trees and bushes that would stand in it, or hide it from the camera. */
export const inTheWay = ({ map }: Land): number[] => map.scenery.filter(s => (s.kind === 'oak' || s.kind === 'bush' || s.kind === 'rock' || s.kind === 'boulder') && Math.hypot(s.x - TRIAL.x - 1, s.z - TRIAL.z - 1) < TRIAL.radius).map(s => s.id);
/** Takes the tall flowers out of the middle, because a mountain has few and they would hide the warnings. */
export function openGround(land: Land) {
  for (let z = -TRIAL.open; z <= TRIAL.open; z += 2) for (let x = -TRIAL.open; x <= TRIAL.open; x += 2) if (Math.hypot(x, z) < TRIAL.open) land.clear(TRIAL.x + x, TRIAL.z + z);
}

const back = (adventure: Adventure, player: Player) => { const spot = adventure.land.nearestFree(TRIAL.x + 3, TRIAL.z + 3); adventure.moveTo(player, spot.x, spot.z); };
const now = new WeakMap<Adventure, { name: FightName; down: boolean }>();
/** Starts one of the fights anew. */
export function tryFight(adventure: Adventure, player: Player, name: FightName) {
  for (const foe of [...impsIn(adventure).values()]) removeImp(adventure, foe);
  const here = cragsIn(adventure);
  for (const s of here.stones) s.hp = 0;
  for (const n of here.notes) n.bounces = 99;
  back(adventure, player);
  const kinds = FIGHTS[name];
  kinds.forEach((kind, i) => { const a = Math.PI * 1.25 + (i - (kinds.length - 1) / 2) * 1.1, d = 2.3; spawnFoe(adventure, kind, TRIAL.x + Math.sin(a) * d, TRIAL.z + Math.cos(a) * d); });
  now.set(adventure, { name, down: false });
}
/** Whoever is knocked out begins the same fight again. Call it once for each step. */
export function keepTrying(adventure: Adventure, player: Player) {
  const fight = now.get(adventure);
  if (!fight) return;
  if (isDown(adventure, player)) fight.down = true; else if (fight.down) tryFight(adventure, player, fight.name);
}
