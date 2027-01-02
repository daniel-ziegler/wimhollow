// What waits after the Tollstorm: two camps in far corners of the land, each with a hard boss at its end, and once somebody has beaten both, the Midnight Seamantis in the glade where they met her first.
// The doors stay shut for everyone until somebody in this world has beaten the Tollstorm, as the way up the mountain opens after the Wartlock.
import type { Adventure } from '../adventure';
import { campAt, onSite, type CampSite } from '../camps-land';
import type { Items, RecipeId } from '../items';
import type { WorldMap } from '../map';
import type { Player } from '../world';
import { levelOf, MOST_LEVEL } from './levels';
import { hasStorm } from './tower';

export const LATE_KINDS = ['knightshift', 'snufferer', 'midnight'] as const;
export type LateKind = (typeof LATE_KINDS)[number];
/** The camp that each lives behind. */
const CAMP_OF: { readonly [K in LateKind]?: string } = { knightshift: 'barracks', snufferer: 'larder' };
/** The middle of the ground where it fights, or nothing on land without a place for it. */
export function lateHome(map: WorldMap, kind: LateKind): { x: number; z: number } | undefined {
  if (kind === 'midnight') return map.mantis;
  const site = (map.camps as readonly CampSite[] | undefined)?.find(s => (s.id as string) === CAMP_OF[kind]);
  return site && onSite(site, [0, 34]);
}

/** Which of the two camps someone is in, once its door is open. */
export function lateSiteAt(adventure: Adventure, at: { readonly x: number; readonly z: number }): CampSite | null {
  const site = lateOpen(adventure) ? campAt(adventure.land.map, at.x, at.z) : null;
  return site && Object.values(CAMP_OF).includes(site.id) ? site : null;
}

const DOORS = 'late:open';
/** Whether the doors are open here. Once they are, they stay so. */
export function lateOpen(adventure: Adventure): boolean {
  if (adventure.recall(DOORS) === true) return true;
  if (![...adventure.players.values()].some(p => hasStorm(adventure, p))) return false;
  adventure.remember(DOORS, true);
  return true;
}

const wonNote = (kind: LateKind, key: string) => `late:won:${kind}:${key}`;
export const hasBeaten = (adventure: Adventure, player: Player, kind: LateKind) => adventure.recall(wonNote(kind, adventure.key(player))) === true;
/** Whether both are beaten, which brings the Midnight Seamantis. */
export const beatBoth = (adventure: Adventure, player: Player) => hasBeaten(adventure, player, 'knightshift') && hasBeaten(adventure, player, 'snufferer');

/** How much harder the two behind the storm doors hit someone for each level that they are short of the highest. The goals send people there at that level, and whoever goes sooner feels it. */
export const EARLY = { harder: 0.09 };
export function earlyHarm(adventure: Adventure, player: Player): number {
  const level = levelOf(adventure, player);
  // Pages for trying a boss have no levels, so nobody there is too early.
  return level > 1 || lateHome(adventure.land.map, 'knightshift') ? 1 + EARLY.harder * (MOST_LEVEL - level) : 1;
}

/** Tells whoever is there too soon why it hurts so much. */
export function warnEarly(adventure: Adventure, people: readonly Player[], name: string) {
  for (const p of people) if (earlyHarm(adventure, p) > 1) adventure.say(p, `${name} hits you ${Math.round((earlyHarm(adventure, p) - 1) * 100)}% harder until you reach level ${MOST_LEVEL}.`);
}

/** What each gives everyone who was there: the first time, and every other time. Each also teaches an endgame weapon (LATE_TEACHES). */
const GIVES: { readonly [K in LateKind]: { readonly first: Items; readonly again: Items } } = {
  knightshift: { first: { golden_silk: 1, star_sapphire: 1, nightglass: 4 }, again: { violet_silk: 2, nightglass: 2 } },
  snufferer: { first: { golden_silk: 1, sunstone: 1, nightglass: 4 }, again: { violet_silk: 2, nightglass: 2 } },
  midnight: { first: { golden_silk: 3, star_sapphire: 1, sunstone: 1, black_opal: 1 }, again: { golden_silk: 1, nightglass: 4 } },
};
/** The endgame weapons that each teaches whoever was there, and nobody else does (`FROM_BOSSES` in ../teaches.ts). */
export const LATE_TEACHES: { readonly [K in LateKind]: readonly RecipeId[] } = { knightshift: ['nightglass_halberd'], snufferer: ['moonwood_lantern'], midnight: ['nightglass_daggers', 'nightglass_shield'] };
/** So much XP for each. */
export const LATE_XP = { knightshift: 400, snufferer: 400, midnight: 800 } as const;
/** What someone is about to get. It changes nothing yet: the fall takes a moment, and if the world stops before the end of it, they still get the first gift later. */
export function lateGifts(adventure: Adventure, player: Player, kind: LateKind): { items: Items; first: boolean } {
  const first = !hasBeaten(adventure, player, kind);
  return { items: first ? GIVES[kind].first : GIVES[kind].again, first };
}
/** For the moment when they are given: it counts as beaten from then on. */
export function wonLate(adventure: Adventure, player: Player, kind: LateKind) {
  if (!hasBeaten(adventure, player, kind)) adventure.remember(wonNote(kind, adventure.key(player)), true);
  for (const recipe of LATE_TEACHES[kind]) adventure.learnFor(player, recipe);
}
/** For the goals: whether the doors are open, and whom they have beaten. */
export interface LateNews { readonly open: boolean; readonly beaten: readonly LateKind[] }
export const lateNews = (adventure: Adventure, player: Player): LateNews | null => (lateHome(adventure.land.map, 'knightshift') && lateOpen(adventure) ? { open: true, beaten: LATE_KINDS.filter(kind => hasBeaten(adventure, player, kind)) } : null);
/** Opens the doors at once, for whoever begins after the story. both: they have beaten the two behind them. */
export function openLate(adventure: Adventure, player: Player, both = false) {
  adventure.remember(DOORS, true);
  if (both) for (const kind of ['knightshift', 'snufferer'] as const) adventure.remember(wonNote(kind, adventure.key(player)), true);
}
