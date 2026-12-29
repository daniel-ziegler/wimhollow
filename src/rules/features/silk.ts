// The silk that every patch is sewn with: what each enemy and boss drops of it, for each person who fought. Four of one make the next (gear-items.ts).
import type { Adventure } from '../adventure';
import type { ItemId } from '../items';
import type { Player } from '../world';
import { levelOf } from './levels';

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
/** How much silk an enemy of this step has on average, for measuring. */
export const silkOf = (tier: string, level = 1): number => { const { chance, worth } = SILK[tier] ?? SILK.grunt!; return chance * worth * (1 + ABOVE * Math.max(0, level - 1)); };
