// The silk that every patch is sewn with: what each enemy and boss drops of it, for each person who fought. Four of one make the next (gear-items.ts).
import type { Adventure } from '../adventure';
import { RECIPES, roomFor, type ItemId, type Items } from '../items';
import type { Player } from '../world';
import { carried, slotsNow } from './bag';
import { openTo } from '../slots';
import type { Feature } from './feature';
import { levelOf, madeFirst } from './levels';

/** The four, each worth four of the one before it. */
export const SILKS = ['pale_silk', 'blue_silk', 'violet_silk', 'golden_silk'] as const satisfies readonly ItemId[];
export const isSilk = (item: ItemId): boolean => (SILKS as readonly ItemId[]).includes(item);

/** By the step of an enemy, how often it has some and how much, counted in Pale silk: 4 is a Blue one. Tobias set those of the Grunt, Veteran, Elite and Champion. The steps between them are from the ladder of enemies, and a step that isn't here drops what a Grunt does. */
const SILK: { readonly [tier: string]: { chance: number; worth: number } | undefined } = {
  grunt: { chance: 0.1, worth: 1 }, scrapper: { chance: 0.25, worth: 1 }, veteran: { chance: 1, worth: 1 }, elite: { chance: 1, worth: 4 }, master: { chance: 1, worth: 6 }, champion: { chance: 1, worth: 8 },
};
/** Each level above Champion 1 has this part more, as it has more health. */
const ABOVE = 0.3;
/** From every boss, each time. */
export const BOSS_SILK = { violet_silk: 1 } as const;
/** The Seamantis is most people's first boss, within their first hour, so hers is only enough for one patch of the first tier. Tobias found a Violet one there far too much. */
export const MANTIS_SILK = { pale_silk: 3 } as const;

/** So much silk in as few pieces as possible, but never a Golden one: people make those. */
function pieces(worth: number): ItemId[] {
  const violet = Math.floor(worth / 16), blue = Math.floor(worth % 16 / 4);
  return [...Array<ItemId>(violet).fill('violet_silk'), ...Array<ItemId>(blue).fill('blue_silk'), ...Array<ItemId>(Math.floor(worth % 4)).fill('pale_silk')];
}
/** How much silk an enemy of this step has on average, for measuring. */
export const silkOf = (tier: string, level = 1): number => { const { chance, worth } = SILK[tier] ?? SILK.grunt!; return chance * worth * (1 + ABOVE * Math.max(0, level - 1)); };
/** At level 1 the goals ask for another patch, so nobody goes without silk for longer than this many enemies there. */
const PATIENCE = 5, without = new WeakMap<Player, number>();
/** Someone's very first enemy always has some, so that their first patch never waits for luck. level: of a Champion, 1 and more. share: this part of the usual chance (`silk` in hunts.ts). */
export function silkFor(adventure: Adventure, player: Player, tier: string, level = 1, share = 1): readonly ItemId[] {
  const { chance, worth } = SILK[tier] ?? SILK.grunt!, met = `drops:silk:${adventure.key(player)}`, first = adventure.recall(met) !== true;
  if (first) adventure.remember(met, true);
  const missed = (without.get(player) ?? 0) + 1, has = first || adventure.random() < chance * share || (missed >= PATIENCE && levelOf(adventure, player) === 1);
  without.set(player, has ? 0 : missed);
  return has ? pieces(worth * (1 + ABOVE * Math.max(0, level - 1))) : [];
}

// ---- turning one silk into another, in the open bag ----

type Silk = typeof SILKS[number];
/** The silks that others can be made into, each out of the one before it. */
export type Finer = Exclude<Silk, 'pale_silk'>;
export const isFiner = (item: unknown): item is Finer => item !== 'pale_silk' && (SILKS as readonly unknown[]).includes(item);
export const plainerOf = (finer: Finer): Silk => SILKS[SILKS.indexOf(finer) - 1]!;
/** How many of the plainer one a finer one is worth, both ways, as at a workbench. So nobody gains or loses any by going back and forth. */
export const worthOf = (finer: Finer): number => (RECIPES[finer].needs as Items)[plainerOf(finer)]!;
/** What one step takes and gives. up: from the plainer silk to the finer one. */
const stepOf = (finer: Finer, up: boolean) => { const plainer = plainerOf(finer), worth = worthOf(finer); return up ? { from: plainer, takes: worth, to: finer, gives: 1 } : { from: finer, takes: 1, to: plainer, gives: worth }; };
/** How many such steps this bag has the silk for. */
export const silkSteps = (bag: Readonly<Items>, finer: Finer, up: boolean): number => { const { from, takes } = stepOf(finer, up); return Math.floor((bag[from] ?? 0) / takes); };

/** Turns silk into the next finer or plainer one, wherever someone is. all: as much as they have and as fits. Whatever doesn't fit stays as it is, so that none of it falls on the ground. */
function turnSilk(adventure: Adventure, player: Player, finer: Finer, up: boolean, all: boolean): void {
  const { from, takes, to, gives } = stepOf(finer, up), bag = carried(adventure, player), bar = openTo(slotsNow(adventure, player), to), has = silkSteps(bag, finer, up);
  const fits = (n: number) => roomFor({ ...bag, [from]: bag[from]! - n * takes }, to, bar) >= n * gives;
  if (has < 1) return;
  let some = all ? has : 1;
  while (some > 0 && !fits(some)) some--;
  if (!some) { adventure.say(player, 'Your inventory has no room for that silk.'); return; }
  if (!adventure.take(player, { [from]: some * takes })) return;
  adventure.give(player, { [to]: some * gives });
  // The first of each counts as made, as it does at a workbench.
  if (up) madeFirst(adventure, player, finer);
}
export const silk: Feature = {
  gear: true,
  ask(adventure, player, { finer, up, all }) { if (isFiner(finer) && typeof up === 'boolean') turnSilk(adventure, player, finer, up, all === true); },
};
