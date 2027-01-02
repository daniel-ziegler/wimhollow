// The silk that every patch is sewn with: what each enemy and boss drops of it, for each person who fought. Four of one make the next (gear-items.ts).
import type { Adventure } from '../adventure';
import { RECIPES, type ItemId, type Items } from '../items';
import type { Player } from '../world';
import { levelOf } from './levels';

/** The four, each worth four of the one before it. */
export const SILKS = ['pale_silk', 'blue_silk', 'violet_silk', 'golden_silk'] as const satisfies readonly ItemId[];
export const isSilk = (item: ItemId): boolean => (SILKS as readonly ItemId[]).includes(item);

/** By the step of an enemy, how often it has some and how much, counted in Pale silk: 4 is a Blue one. It was twice as much from a Veteran on, and Tobias found that far too much lay on the ground after a camp. A step that isn't here drops what a Grunt does. */
const SILK: { readonly [tier: string]: { chance: number; worth: number } | undefined } = {
  grunt: { chance: 0.1, worth: 1 }, scrapper: { chance: 0.25, worth: 1 }, veteran: { chance: 0.5, worth: 1 }, elite: { chance: 0.5, worth: 4 }, master: { chance: 0.75, worth: 4 }, champion: { chance: 1, worth: 4 },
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

type Silk = typeof SILKS[number];
/** The silks that are made out of the one before them. */
export type Finer = Exclude<Silk, 'pale_silk'>;
/** How many of the plainer one a finer one is made of. Only Blue silk also goes back, into as many Pale ones (`pale_silk` in gear-items.ts), so nobody gains or loses any by going back and forth. */
export const worthOf = (finer: Finer): number => (RECIPES[finer].needs as Items)[SILKS[SILKS.indexOf(finer) - 1]!]!;
