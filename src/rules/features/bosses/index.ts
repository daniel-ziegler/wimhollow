// The bosses after the Wartlock, only in worlds with gear. Each lives where the land has a place for it: the Seamantis hangs in her silk in the forest, and the Bellwether sleeps on the mountain.
import type { Adventure } from '../../adventure';
import type { WorldMap } from '../../map';
import type { Feature } from '../feature';
import { Bellwether } from './bellwether';
import { backAt, missedNote, type Boss, type BossKind } from './boss';
import { Knightshift } from './knightshift';
import { type Spot } from './marks';
import { Seamantis } from './seamantis';
import { Snufferer } from './snufferer';
import type { Player } from '../../world';
import { hasStorm } from '../tower';
import { comesBack } from './alike';

export { bodiesOf, BOSS, type BossKind, type BossNews } from './boss';

const KINDS: Readonly<Record<BossKind, { readonly home: (map: WorldMap) => Spot | undefined; readonly make: new (adventure: Adventure, home: Spot) => Boss }>> = {
  seamantis: { home: map => map.mantis, make: Seamantis }, bellwether: { home: map => map.ram, make: Bellwether },
  // Only in the lab until the land has a place for them.
  knightshift: { home: () => undefined, make: Knightshift }, snufferer: { home: () => undefined, make: Snufferer },
};
export const BOSS_KINDS = Object.keys(KINDS) as BossKind[];
export const homeOf = (map: WorldMap, kind: BossKind) => KINDS[kind].home(map);

const here = new WeakMap<Adventure, Map<BossKind, Boss>>();
const all = (adventure: Adventure) => { let of = here.get(adventure); if (!of) here.set(adventure, of = new Map()); return of; };
export const bossesOf = (adventure: Adventure): Boss[] => [...all(adventure).values()].filter(boss => !boss.gone);

/** Whether someone still needs what it drops, and has what wakes it. */
const needs = (adventure: Adventure, kind: BossKind) => (player: Player) => { const bag = adventure.bag(player); return kind === 'seamantis' ? Boolean(bag.golden_thimble) && !bag.needle : Boolean(bag.sky_bell) && !hasStorm(adventure, player); };
/** Lets it live where the land has a place for it. */
function settle(adventure: Adventure, kind: BossKind) {
  const home = homeOf(adventure.land.map, kind);
  if (!home || !comesBack(adventure, kind, home, Number(adventure.recall(backAt(kind)) ?? 0), needs(adventure, kind))) return;
  const boss = new KINDS[kind].make(adventure, { x: home.x, z: home.z });
  all(adventure).set(kind, boss);
  boss.arrive();
}
/** For trying it: it is back home at once, also in the middle of a fight. */
export function hurryBoss(adventure: Adventure, kind: BossKind) {
  if (adventure.recall(backAt(kind))) adventure.remember(backAt(kind), 0);
  all(adventure).get(kind)?.leave();
}

/** For trying it: one that is awake at once, wherever that is. */
export function callBoss(adventure: Adventure, kind: BossKind, at: Spot) {
  const boss = new KINDS[kind].make(adventure, { x: at.x, z: at.z });
  sendBossesOff(adventure); all(adventure).set(kind, boss);
  boss.arrive(); boss.rouse();
}
export function sendBossesOff(adventure: Adventure) { for (const boss of bossesOf(adventure)) boss.leave(); }

export const bosses: Feature = {
  gear: true,
  joined(adventure, player) {
    for (const boss of bossesOf(adventure)) { boss.welcome(player); boss.share(player); }
    // It may be gone by now, so one that nobody sees hands it out.
    for (const kind of BOSS_KINDS) { const home = homeOf(adventure.land.map, kind); if (home && adventure.recall(missedNote(kind, adventure.key(player)))) new KINDS[kind].make(adventure, home).welcome(player); }
  },
  left(adventure, player) { for (const boss of bossesOf(adventure)) boss.settle(player); },
  step(adventure) {
    for (const kind of BOSS_KINDS) { const boss = all(adventure).get(kind); if (boss && !boss.gone) boss.tick(); else settle(adventure, kind); }
  },
};
