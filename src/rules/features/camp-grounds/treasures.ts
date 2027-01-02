// What the big enemy camps are for: each gives the treasure of its land, for sure and to everyone who is there, and nothing else in such a world does but the three rare enemies and Ondalo's trades (features/trader.ts).
// Three treasures and not one for each people, so that whoever needs one can pick any camp of that land that fits how strong and how many they are.
// What they are for: silver weapons, pendants and boots (gear-items.ts), the larger backpacks, and the maps to the strongest weapons (weapon-maps.ts).
import type { GameIsle } from '../../isles-land';
import type { ItemId, Items } from '../../items';
import type { WorldMap } from '../../map';
import { HARDNESS } from './hardness';

export const TREASURES = ['golden_mane', 'whirl_eye', 'mountain_heart'] as const satisfies readonly ItemId[];
export type Treasure = (typeof TREASURES)[number];
export const isTreasure = (value: unknown): value is Treasure => TREASURES.some(item => item === value);
const MANE = 'golden_mane', EYE = 'whirl_eye', HEART = 'mountain_heart';
/** By the land that a camp is in: the valley, the Mushroom Hollow, the mountain. Small camps have none, only silk. */
const OF: { readonly [I in GameIsle]: Treasure | null } = {
  quiet: MANE, watch: MANE, den: MANE, beds: MANE, terraces: MANE, harbour: MANE, barracks: MANE,
  court: EYE, tower: EYE, shields: EYE, well: EYE, puffball: EYE, town: EYE, drill: EYE, larder: EYE, lamps: EYE, brothers: EYE,
  band: HEART, flock: HEART, pass: HEART, quarry: HEART, twins: HEART, frozen: HEART,
  supper: null, pier: null, ring: null, lair: null,
};
/** From so many marks on a camp gives two. */
const HARD = 8;
/** What everyone gets out of the last chest of this camp. The same for one person as for many, so friends don't make it cheaper. */
export function treasureOf(camp: GameIsle): { readonly item: Treasure; readonly many: number } | null {
  const item = OF[camp];
  return item && { item, many: HARDNESS[camp].marks >= HARD ? 2 : 1 };
}
export const treasureIn = (camp: GameIsle): Items => { const t = treasureOf(camp); return t ? { [t.item]: t.many } : {}; };
/** Whether camps are where treasures come from. On land without any, strong enemies drop them now and then (RARE_ODDS in rarer.ts). */
export const campsGive = ({ camps }: Pick<WorldMap, 'camps'>): boolean => !!camps?.length;

/** What Ondalo takes for one treasure: two of another land, or a lot of what people gather, for whoever doesn't like to fight. Its wood is that of two rare trees of the same land. */
const FOR_ONE = 2;
const GATHERED: { readonly [T in Treasure]: Items } = { golden_mane: { golden_wood: 6, amber: 12 }, whirl_eye: { moon_wood: 6, glowcap: 12 }, mountain_heart: { ember_wood: 6, edelweiss: 8 } };
export const swapsFor = (item: Treasure): readonly Items[] => [...TREASURES.filter(other => other !== item).map(other => ({ [other]: FOR_ONE })), GATHERED[item]];
