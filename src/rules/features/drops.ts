// What enemies drop in a world with gear, for each person who fought them. Imps keep their thistle tuft, see combat.ts.
import type { Adventure } from '../adventure';
import type { ItemId } from '../items';
import type { Player } from '../world';
import type { ImpKind } from './kinds';
import { powerOf, tierOf } from './kinds/ranks';
import { isPatchTime } from './patch-steps';
import { hasSewn } from './patchwork';

export const DROPS: { readonly [K in ImpKind]?: ItemId } = { cub: 'soft_fur', hive: 'beeswax', totter: 'wobble_stone', whirl: 'whirl_feather', bellstilt: 'bell_petal', fleecer: 'cloud_wool', oompaw: 'horn_chip', moletain: 'iron_nugget' };
/** The rarer second drop: a whole or better piece of the creature, from its higher tiers only. */
export const RARE_DROPS: { readonly [K in ImpKind]: ItemId } = { imp: 'imp_thorn', cub: 'golden_mane', hive: 'royal_honey', totter: 'steady_stone', whirl: 'whirl_eye', bellstilt: 'whole_bell', fleecer: 'golden_fleece', oompaw: 'whole_horn', moletain: 'mountain_heart', netter: 'imp_thorn' };
/** What a boss gives whoever beats it again, because its ember, thread or pearl comes only once. */
export const TROPHIES = { wartlock: 'golden_wart', seamantis: 'shear_blade', bellwether: 'golden_clapper' } as const satisfies Record<string, ItemId>;
/** on: also what the strongest recipes take, see rarer.ts, whose useRarer turns both on and off while a page runs. elite, champion: how often one drops its rarer thing, from 0 to 1. The first Elite of a kind always does for each person, because there are only four to seven homes of each kind on the mountain. */
export const RARER = { on: true, elite: 0.35, champion: 1 };
/** The first of a kind always drops its thing, and later ones this often. */
const AGAIN = 0.5;
/** Any enemy can drop one of these that someone doesn't have yet. They are patches, so none comes before the first patch is on somebody's board: until then they only have the simple one that came with their Needle. After that each waits for its step (rules/patch-order.ts). */
const LUCKY = { chance: 0.04, items: ['acorn_rattle', 'bluebell'] } as const satisfies { chance: number; items: readonly ItemId[] };
/** Grudge only means something to whoever protects or heals others, so its patch waits until they have a weapon for that. */
const FOR_ROLES: readonly ItemId[] = ['acorn_shield', 'silver_shield', 'bloom_staff', 'cloud_staff', 'harvest_sickle'];

/** A lucky find that this person doesn't have, or null while there is none for them. */
export function luckyFind(adventure: Adventure, player: Player): ItemId | null {
  if (adventure.gear && !hasSewn(adventure, player)) return null;
  const bag = adventure.bag(player), left = LUCKY.items.filter(item => !bag[item] && (!adventure.gear || adventure.land.map.empty || isPatchTime(adventure, player, item)) && (item !== 'acorn_rattle' || FOR_ROLES.some(role => bag[role])));
  return left[Math.floor(adventure.random() * left.length)] ?? null;
}
/** What this person gets for an enemy that was just beaten. rank: a higher tier always drops its thing, more of them, and rare finds more often. */
export function dropsFor(adventure: Adventure, player: Player, kind: ImpKind, rank = 0): ItemId[] {
  const usual = DROPS[kind], found: ItemId[] = [], { finds, lucky: better } = powerOf(rank);
  if (usual) {
    const met = `drops:${usual}:${adventure.key(player)}`, first = adventure.recall(met) !== true;
    if (first) adventure.remember(met, true);
    if (first || finds || adventure.random() < AGAIN) found.push(...Array<ItemId>(Math.max(1, finds)).fill(usual));
  }
  const chance = !RARER.on ? 0 : { champion: RARER.champion, elite: RARER.elite, veteran: 0, grunt: 0 }[tierOf(rank)];
  if (chance) {
    const rare = RARE_DROPS[kind], had = `drops:${rare}:${adventure.key(player)}`, first = adventure.recall(had) !== true;
    if (first || adventure.random() < chance) found.push(rare);
    if (first) adventure.remember(had, true);
  }
  const lucky = adventure.random() < LUCKY.chance + better ? luckyFind(adventure, player) : null;
  return lucky ? [...found, lucky] : found;
}
