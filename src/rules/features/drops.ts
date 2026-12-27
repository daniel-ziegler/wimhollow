// What enemies drop in a world with gear, for each person who fought them. Imps keep their thistle tuft, see combat.ts.
import type { Adventure } from '../adventure';
import type { ItemId } from '../items';
import type { Player } from '../world';
import type { ImpKind } from './kinds';

export const DROPS: { readonly [K in ImpKind]?: ItemId } = { cub: 'soft_fur', hive: 'beeswax', totter: 'wobble_stone', whirl: 'whirl_feather', bellstilt: 'bell_petal', fleecer: 'cloud_wool', oompaw: 'horn_chip', moletain: 'iron_nugget' };
/** The first of a kind always drops its thing, and later ones this often. */
const AGAIN = 0.5;
/** Any enemy can drop one of these that someone doesn't have yet. */
const LUCKY = { chance: 0.04, items: ['acorn_rattle', 'bluebell'] } as const satisfies { chance: number; items: readonly ItemId[] };

/** A lucky find that this person doesn't have, or null once they have them all. */
export function luckyFind(adventure: Adventure, player: Player): ItemId | null {
  const left = LUCKY.items.filter(item => !adventure.bag(player)[item]);
  return left[Math.floor(adventure.random() * left.length)] ?? null;
}
/** What this person gets for an enemy that was just beaten. */
export function dropsFor(adventure: Adventure, player: Player, kind: ImpKind): ItemId[] {
  const usual = DROPS[kind], found: ItemId[] = [];
  if (usual) {
    const met = `drops:${usual}:${adventure.key(player)}`, first = adventure.recall(met) !== true;
    if (first) adventure.remember(met, true);
    if (first || adventure.random() < AGAIN) found.push(usual);
  }
  const lucky = adventure.random() < LUCKY.chance ? luckyFind(adventure, player) : null;
  return lucky ? [...found, lucky] : found;
}
