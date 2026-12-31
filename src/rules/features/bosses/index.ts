// The bosses after the Wartlock, only in worlds with gear. Each lives where the land has a place for it: the Seamantis hangs in her silk in the forest, and the Bellwether sleeps on the mountain.
import type { Adventure } from '../../adventure';
import type { WorldMap } from '../../map';
import type { Feature } from '../feature';
import { Bellwether } from './bellwether';
import { backAt, missedNote, type Boss, type BossKind } from './boss';
import { Knightshift } from './knightshift';
import { type Spot } from './marks';
import { LAST, LastSeamantis } from './last';
import { Seamantis } from './seamantis';
import { Snufferer } from './snufferer';
import type { Player } from '../../world';
import { comesBack, type Wakes } from './alike';
import { hasStorm } from '../tower';

export { bodiesOf, BOSS, type BossKind, type BossNews } from './boss';

const KINDS: Readonly<Record<BossKind, { readonly home: (map: WorldMap) => Spot | undefined; readonly make: (adventure: Adventure, home: Spot) => Boss }>> = {
  seamantis: { home: map => map.mantis, make: (adventure, home) => new (LAST.on ? LastSeamantis : Seamantis)(adventure, home) }, bellwether: { home: map => map.ram, make: (adventure, home) => new Bellwether(adventure, home) },
  // Only in the lab until the land has a place for them.
  knightshift: { home: () => undefined, make: (adventure, home) => new Knightshift(adventure, home) }, snufferer: { home: () => undefined, make: (adventure, home) => new Snufferer(adventure, home) },
};
export const BOSS_KINDS = Object.keys(KINDS) as BossKind[];
export const homeOf = (map: WorldMap, kind: BossKind) => KINDS[kind].home(map);

const here = new WeakMap<Adventure, Map<BossKind, Boss>>();
const all = (adventure: Adventure) => { let of = here.get(adventure); if (!of) here.set(adventure, of = new Map()); return of; };
export const bossesOf = (adventure: Adventure): Boss[] => [...all(adventure).values()].filter(boss => !boss.gone);

/** Whether someone has what wakes it, also if they have beaten it before. The Seamantis is only for whoever has no Needle yet. */
const wakesIt = (adventure: Adventure, kind: BossKind) => (player: Player): Wakes => { const bag = adventure.bag(player); return kind === 'seamantis' ? (bag.golden_thimble && !bag.needle ? 'first' : null) : !bag.sky_bell ? null : hasStorm(adventure, player) ? 'again' : 'first'; };
/** Lets it live where the land has a place for it. */
function settle(adventure: Adventure, kind: BossKind) {
  const home = homeOf(adventure.land.map, kind);
  if (!home || !comesBack(adventure, kind, home, Number(adventure.recall(backAt(kind)) ?? 0), wakesIt(adventure, kind))) return;
  const boss = KINDS[kind].make(adventure, { x: home.x, z: home.z });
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
  const boss = KINDS[kind].make(adventure, { x: at.x, z: at.z });
  sendBossesOff(adventure); all(adventure).set(kind, boss);
  boss.arrive(); boss.rouse();
}
export function sendBossesOff(adventure: Adventure) { for (const boss of bossesOf(adventure)) boss.leave(); }

export const bosses: Feature = {
  gear: true,
  joined(adventure, player) {
    for (const boss of bossesOf(adventure)) { boss.welcome(player); boss.share(player); }
    // It may be gone by now, so one that nobody sees hands it out.
    for (const kind of BOSS_KINDS) { const home = homeOf(adventure.land.map, kind); if (home && adventure.recall(missedNote(kind, adventure.key(player)))) KINDS[kind].make(adventure, home).welcome(player); }
  },
  left(adventure, player) { for (const boss of bossesOf(adventure)) boss.settle(player); },
  step(adventure) {
    for (const kind of BOSS_KINDS) { const boss = all(adventure).get(kind); if (boss && !boss.gone) boss.tick(); else settle(adventure, kind); }
  },
};
