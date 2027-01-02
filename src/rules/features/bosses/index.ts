// The bosses after the Wartlock, only in worlds with gear. Each lives where the land has a place for it: the Seamantis hangs in her silk in the forest, and the Bellwether sleeps on the mountain.
import type { Adventure } from '../../adventure';
import type { WorldMap } from '../../map';
import { far } from '../../numbers';
import type { Feature } from '../feature';
import { Bellwether } from './bellwether';
import { bossGround, toadGround } from './grounds';
import { backAt, missedNote, type Boss, type BossKind } from './boss';
import { Knightshift } from './knightshift';
import { type Spot } from './marks';
import { LAST, LastSeamantis } from './last';
import { calledBack, Seamantis } from './seamantis';
import { Pandragon } from './pandragon';
import type { Player } from '../../world';
import { isOnOwn } from '../guide-steps';
import { beatBoth, hasBeaten, lateHome } from '../late';
import { hasBeatenMantis } from '../did';
import { comesBack, type Wakes } from './alike';
import { hasStorm } from '../tower';

export { bodiesOf, BOSS, type BossKind, type BossNews } from './boss';

/** From this far off people decide which of the two hangs in the glade, in tiles, and nearer than `sees` it stays as it is, because somebody would see it change. */
const NIGHT = { from: 48, sees: 19 } as const;
/** Whether the Midnight Seamantis hangs there instead: somebody near has beaten both bosses behind the storm doors, and nobody near still has to meet the usual one. */
function atMidnight(adventure: Adventure, home: Spot): boolean {
  const near = [...adventure.players.values()].filter(p => far(p, home) < NIGHT.from);
  return near.some(p => beatBoth(adventure, p)) && near.every(p => !isOnOwn(adventure, p) && hasBeatenMantis(adventure, p));
}
/** Worlds where somebody has stood near enough to see her since the last step. */
const watched = new WeakSet<Adventure>();
/** Hangs the right one there, while nobody can see it. Whoever has only just come, such as by a waystone, hasn't seen her yet either. */
function turnMidnight(adventure: Adventure, boss: Boss) {
  const before = watched.has(adventure), sees = [...adventure.players.values()].some(p => far(p, boss.home) < NIGHT.sees);
  if (sees) watched.add(adventure); else watched.delete(adventure);
  if (LAST.on || boss.act !== 'home' || (before && sees) || boss instanceof LastSeamantis === atMidnight(adventure, boss.home)) return;
  const next = KINDS.seamantis.make(adventure, boss.home);
  boss.leave(); all(adventure).set('seamantis', next); next.arrive();
}

const KINDS: Readonly<Record<BossKind, { readonly home: (map: WorldMap) => Spot | undefined; readonly make: (adventure: Adventure, home: Spot) => Boss }>> = {
  seamantis: { home: map => map.mantis, make: (adventure, home) => new (LAST.on || atMidnight(adventure, home) ? LastSeamantis : Seamantis)(adventure, home) }, bellwether: { home: map => map.ram, make: (adventure, home) => new Bellwether(adventure, home) },
  knightshift: { home: map => lateHome(map, 'knightshift'), make: (adventure, home) => new Knightshift(adventure, home) }, snufferer: { home: map => lateHome(map, 'snufferer'), make: (adventure, home) => new Pandragon(adventure, home) },
};
export const BOSS_KINDS = Object.keys(KINDS) as BossKind[];
export const homeOf = (map: WorldMap, kind: BossKind) => KINDS[kind].home(map);
/** What the bosses clear in the first step of a new world, so that a page can make its land like that before anybody is in it. */
export function* clearedFirst(map: WorldMap): Generator<Spot> {
  for (const kind of BOSS_KINDS) { const home = homeOf(map, kind); if (home) yield* bossGround(home); }
  if (map.boss) yield* toadGround(map.boss);
}

const here = new WeakMap<Adventure, Map<BossKind, Boss>>();
const all = (adventure: Adventure) => { let of = here.get(adventure); if (!of) here.set(adventure, of = new Map()); return of; };
export const bossesOf = (adventure: Adventure): Boss[] => [...all(adventure).values()].filter(boss => !boss.gone);

/** Whether someone has what wakes it, also if they have beaten it before. The Seamantis is only for whoever hasn't beaten her yet, and for whoever has beaten both bosses behind the storm doors she is the Midnight Seamantis. */
const wakesIt = (adventure: Adventure, kind: BossKind) => (player: Player): Wakes => {
  const bag = adventure.bag(player);
  if (kind === 'knightshift' || kind === 'snufferer') return hasBeaten(adventure, player, kind) ? 'again' : 'first';
  if (kind === 'seamantis') return bag.golden_thimble && !hasBeatenMantis(adventure, player) ? 'first' : !beatBoth(adventure, player) ? null : hasBeaten(adventure, player, 'midnight') ? 'again' : 'first';
  return !bag.sky_bell ? null : hasStorm(adventure, player) ? 'again' : 'first';
};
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
  if (kind === 'seamantis') calledBack.add(adventure);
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
    const glade = homeOf(adventure.land.map, 'seamantis'); if (glade && adventure.recall(missedNote('midnight', adventure.key(player)))) new LastSeamantis(adventure, glade).welcome(player);
  },
  left(adventure, player) { for (const boss of bossesOf(adventure)) boss.settle(player); },
  step(adventure) {
    for (const kind of BOSS_KINDS) { const boss = all(adventure).get(kind); if (boss && !boss.gone) { boss.tick(); if (kind === 'seamantis') turnMidnight(adventure, boss); } else settle(adventure, kind); }
  },
};
