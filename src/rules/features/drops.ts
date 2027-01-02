// What enemies drop in a world with gear, for each person who fought them. Imps keep their thistle tuft, see combat.ts, and only their sausage is here.
import { WAYS } from '../patch-ways';
import type { Adventure } from '../adventure';
import type { Ingredient } from '../dishes';
import type { ItemId } from '../items';
import type { Player } from '../world';
import { knowsCooking } from './cook-stage';
import type { ImpKind } from './kinds';
import { isFrom, levelOfChampion, powerOf, tierOf } from './kinds/ranks';
import { isPatchTime } from './patch-steps';
import { isOnOwn } from './guide-steps';
import { hasSewn } from './patchwork';
import { silkFor } from './silk';
import { campsGive } from './camp-grounds/treasures';
import { RARE_ODDS } from './rarer';

export { RARE_ODDS };

export const DROPS: { readonly [K in ImpKind]?: ItemId } = { cub: 'soft_fur', hive: 'beeswax', totter: 'wobble_stone', whirl: 'whirl_feather', bellstilt: 'bell_petal', fleecer: 'cloud_wool', oompaw: 'horn_chip', moletain: 'iron_nugget', thistlurk: 'soft_fur', huffball: 'wobble_stone', prismhorn: 'iron_nugget', barkguard: 'branch' };
/** What goes into a dish, on top of the usual drop. The first of a kind always has it, later ones this often, and Champions always. */
export const INGREDIENTS_OF: { readonly [K in ImpKind]?: Ingredient } = { imp: 'pilfered_sausage', hive: 'grumble_honey' };
const TASTY = 0.25;
/** The rarer second drop: from higher tiers only. There is one for the forest, one for whatever lives among mushrooms and one for the mountain, because one for each kind was more than anybody could keep apart. */
export const RARE_DROPS: { readonly [K in ImpKind]: ItemId } = { imp: 'golden_mane', cub: 'golden_mane', hive: 'golden_mane', totter: 'whirl_eye', whirl: 'whirl_eye', bellstilt: 'whirl_eye', fleecer: 'mountain_heart', oompaw: 'mountain_heart', moletain: 'mountain_heart', netter: 'golden_mane', mender: 'golden_mane', thistlurk: 'golden_mane', huffball: 'whirl_eye', prismhorn: 'mountain_heart', drizzlepot: 'golden_mane', barkguard: 'golden_mane' };
/** What a boss sometimes gives again to whoever beats it another time. */
export const TROPHIES = { wartlock: 'ember', seamantis: 'living_thread', bellwether: 'storm_pearl' } as const satisfies Record<string, ItemId>;
/** The first of a kind always drops its thing, and later ones this often. */
const AGAIN = 0.5;
/** Any enemy can drop one of these that someone doesn't have yet. They are patches, so none comes before the first patch is on somebody's board: until then they only have the simple one that came with their Needle. */
const LUCKY = { chance: 0.04, items: ['acorn_rattle', 'bluebell'] } as const satisfies { chance: number; items: readonly ItemId[] };
/** Grudge only means something to whoever protects or heals others, so its patch waits until they have a weapon for that. */
const FOR_ROLES: readonly ItemId[] = ['acorn_shield', 'silver_shield', 'nightglass_shield', 'bloom_staff', 'cloud_staff', 'moonwood_lantern', 'harvest_sickle'];

/** A lucky find that this person doesn't have, or null while there is none for them. */
export function luckyFind(adventure: Adventure, player: Player): ItemId | null {
  if (adventure.gear && (!hasSewn(adventure, player) || isOnOwn(adventure, player))) return null;
  const bag = adventure.bag(player), left = WAYS.has(adventure) ? [] : LUCKY.items.filter(item => !bag[item] && (!adventure.gear || isPatchTime(adventure, player, item)) && (item !== 'acorn_rattle' || FOR_ROLES.some(role => bag[role])));
  return left[Math.floor(adventure.random() * left.length)] ?? null;
}
/** What goes into a dish waits until someone can cook. After the first one, the next waits until that one is used, so that people learn what it is for. Whoever has more from before has used some. */
function mayHave(adventure: Adventure, player: Player, tasty: Ingredient): boolean {
  if (!knowsCooking(adventure, player)) return false;
  const used = `drops:used:${tasty}:${adventure.key(player)}`, has = adventure.bag(player)[tasty] ?? 0;
  if (adventure.recall(used) === true || adventure.recall(`drops:${tasty}:${adventure.key(player)}`) !== true) return true;
  if (has === 1) return false;
  adventure.remember(used, true);
  return true;
}
/** What this person gets for an enemy that was just beaten. rank: from an Elite on it always drops its thing, a Champion two, and rare finds come more often. silk: this part of the usual chance that it has some, as in a stronghold (hunts.ts). rare: so many times the usual chance for its rarer thing. */
export function dropsFor(adventure: Adventure, player: Player, kind: ImpKind, rank = 0, silk = 1, rare = 1): ItemId[] {
  const usual = DROPS[kind], tasty = INGREDIENTS_OF[kind], found: ItemId[] = [], { finds, lucky: better } = powerOf(kind, rank), tier = tierOf(rank);
  const isFirst = (item: ItemId) => { const met = `drops:${item}:${adventure.key(player)}`, first = adventure.recall(met) !== true; if (first) adventure.remember(met, true); return first; };
  if (usual) {
    const first = isFirst(usual);
    if (first || finds || adventure.random() < AGAIN) found.push(...Array<ItemId>(Math.max(1, finds)).fill(usual));
  }
  if (tasty && mayHave(adventure, player, tasty) && (isFirst(tasty) || isFrom('champion', rank) || adventure.random() < TASTY)) found.push(tasty);
  // Where there are camps, those give it, and for sure.
  const chance = campsGive(adventure.land.map) ? 0 : ((RARE_ODDS as { readonly [tier: string]: number })[tier] ?? 0) * rare;
  if (chance && adventure.random() < chance) found.push(RARE_DROPS[kind]);
  found.push(...silkFor(adventure, player, tier, levelOfChampion(rank), silk));
  const lucky = adventure.random() < LUCKY.chance + better ? luckyFind(adventure, player) : null;
  return lucky ? [...found, lucky] : found;
}
