// What enemies drop in a world with gear, for each person who fought them. Imps keep their thistle tuft, see combat.ts, and only their sausage is here.
import type { Adventure } from '../adventure';
import type { Ingredient } from '../dishes';
import type { ItemId } from '../items';
import type { Player } from '../world';
import type { ImpKind } from './kinds';
import { isFrom, powerOf, tierOf } from './kinds/ranks';
import { isPatchTime } from './patch-steps';
import { hasSewn } from './patchwork';

export const DROPS: { readonly [K in ImpKind]?: ItemId } = { cub: 'soft_fur', hive: 'beeswax', totter: 'wobble_stone', whirl: 'whirl_feather', bellstilt: 'bell_petal', fleecer: 'cloud_wool', oompaw: 'horn_chip', moletain: 'iron_nugget', thistlurk: 'soft_fur' };
/** What goes into a dish, on top of the usual drop. The first of a kind always has it, later ones this often, and Elites and everyone above always. */
export const INGREDIENTS_OF: { readonly [K in ImpKind]?: Ingredient } = { imp: 'pilfered_sausage', hive: 'grumble_honey', whirl: 'scrambled_egg', fleecer: 'cloud_cheese' };
const TASTY = 0.25;
/** The rarer second drop: a whole or better piece of the creature, from its higher tiers only. */
export const RARE_DROPS: { readonly [K in ImpKind]: ItemId } = { imp: 'imp_thorn', cub: 'golden_mane', hive: 'royal_honey', totter: 'steady_stone', whirl: 'whirl_eye', bellstilt: 'whole_bell', fleecer: 'golden_fleece', oompaw: 'whole_horn', moletain: 'mountain_heart', netter: 'imp_thorn', thistlurk: 'golden_mane' };
/** What a boss gives whoever beats it again, because its ember, thread or pearl comes only once. */
export const TROPHIES = { wartlock: 'golden_wart', seamantis: 'shear_blade', bellwether: 'golden_clapper' } as const satisfies Record<string, ItemId>;
/** on: only in the combat lab, until recipes need them. elite, champion: how often one drops its rarer thing, from 0 to 1. A Master is halfway between. */
export const RARER = { on: false, elite: 0.35, champion: 1 };
/** The first of a kind always drops its thing, and later ones this often. */
const AGAIN = 0.5;
/** Any enemy can drop one of these that someone doesn't have yet. They are patches, so none comes before the first patch is on somebody's board: until then they only have the simple one that came with their Needle. */
const LUCKY = { chance: 0.04, items: ['acorn_rattle', 'bluebell'] } as const satisfies { chance: number; items: readonly ItemId[] };
/** Grudge only means something to whoever protects or heals others, so its patch waits until they have a weapon for that. */
const FOR_ROLES: readonly ItemId[] = ['acorn_shield', 'silver_shield', 'bloom_staff', 'cloud_staff', 'harvest_sickle'];

/** A lucky find that this person doesn't have, or null while there is none for them. */
export function luckyFind(adventure: Adventure, player: Player): ItemId | null {
  if (adventure.gear && !hasSewn(adventure, player)) return null;
  const bag = adventure.bag(player), left = LUCKY.items.filter(item => !bag[item] && (!adventure.gear || isPatchTime(adventure, player, item)) && (item !== 'acorn_rattle' || FOR_ROLES.some(role => bag[role])));
  return left[Math.floor(adventure.random() * left.length)] ?? null;
}
/** What this person gets for an enemy that was just beaten. rank: a higher tier always drops its thing, more of them, and rare finds more often. */
export function dropsFor(adventure: Adventure, player: Player, kind: ImpKind, rank = 0): ItemId[] {
  const usual = DROPS[kind], tasty = INGREDIENTS_OF[kind], found: ItemId[] = [], { finds, lucky: better } = powerOf(kind, rank), tier = tierOf(rank);
  const isFirst = (item: ItemId) => { const met = `drops:${item}:${adventure.key(player)}`, first = adventure.recall(met) !== true; if (first) adventure.remember(met, true); return first; };
  if (usual) {
    const first = isFirst(usual);
    if (first || finds || adventure.random() < AGAIN) found.push(...Array<ItemId>(Math.max(1, finds)).fill(usual));
  }
  if (tasty && (isFirst(tasty) || isFrom('elite', rank) || adventure.random() < TASTY)) found.push(tasty);
  const chance = !RARER.on ? 0 : { champion: RARER.champion, master: (RARER.elite + RARER.champion) / 2, elite: RARER.elite, veteran: 0, scrapper: 0, grunt: 0 }[tier];
  if (chance && adventure.random() < chance) found.push(RARE_DROPS[kind]);
  const lucky = adventure.random() < LUCKY.chance + better ? luckyFind(adventure, player) : null;
  return lucky ? [...found, lucky] : found;
}
