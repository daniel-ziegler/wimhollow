// The maps that lead to weapons: which puzzle teaches which one, in which area that lies, and what its map costs. features/weapon-maps.ts sells them and features/teaching.ts teaches by this list.
// Only on the divided land, where every puzzle is each person's own. One material goes into all maps, with one find of the area that the weapon itself doesn't need.
import type { AreaId } from './areas-map';
import { climbAt, type ClimbId } from './climb';
import { isCairnPlace, placeOfGarden, puzzlesAt, type PuzzlePlace } from './features/puzzle-places';
import { hardGround } from './hard-places';
import type { Items, RecipeId } from './items';
import type { Land } from './land';
import type { Thing } from './things';

/** Areas as the maps count them, from the start outward. */
export const BIOMES = {
  woods: 'The Near Woods', brook: 'The Boulder Brook', giants: 'The Giant Trees', birches: 'The Birch Grove', caps: 'The Mushroom Forest', shelves: 'The Shelf Stumps', puffs: 'The Puffball Field', flowers: 'The Giant Flowers', glow: 'The Glowing Deeps',
  foot: 'Foot of the Mountain', larch: 'The Golden Larches', firs: 'The Snowy Firs', lake: 'The Frozen Lake', peaks: 'The High Peaks', crystal: 'The Crystal Ravine',
} as const satisfies { readonly [B in AreaId | ClimbId | 'woods']?: string };
export type BiomeId = keyof typeof BIOMES;
export const isBiomeId = (value: unknown): value is BiomeId => typeof value === 'string' && Object.hasOwn(BIOMES, value);
/** Which of them a spot is in. Null in areas without a weapon of their own, and around the start. */
export function biomeAt(land: Pick<Land, 'map'>, x: number, z: number): BiomeId | null {
  const id = climbAt(land.map, x, z) ?? hardGround(land, x, z);
  return isBiomeId(id) ? id : null;
}

/** What every map is drawn on. Reeds grow back within minutes. Glowcaps don't, and the waystones already take many of those. */
const PAPER = { reed: 3 } as const satisfies Items;
interface WeaponMap { readonly biome: BiomeId; /** Its name in puzzle-places.ts. What people learned there is saved under it. */ readonly puzzle: PuzzlePlace; readonly price: Items; /** From which character level on it is sold. Before that the way there is too dangerous for them. */ readonly level: number }
const at = (level: number, biome: BiomeId, puzzle: PuzzlePlace, find: Items): WeaponMap => ({ biome, puzzle, price: { ...PAPER, ...find }, level });
/**
 * One for each area, and two in the Glowing Deeps and the Puffball Field. Not all are weapons: the Clover Boots, the Ember Clogs, the Queen Bee, which is a patch, and the Rose Quartz Binding, which makes one better. Each recipe makes the item of the same name. The first number is the character level.
 * Some maps are only for whoever is strong enough for the place. The first three have no limit, and from the second tier on it is the level of the area (`LEVELS` in hard-places.ts, `CLIMB_AREAS` in climb.ts).
 * The puzzle itself teaches anyone who finds it, at any level.
 */
export const WEAPON_MAPS = {
  harvest_sickle: at(1, 'woods', 'garden5', { starberry: 3 }),
  acorn_maul: at(1, 'brook', 'garden15', { dewberry: 3 }),
  greatsword: at(1, 'giants', 'garden13', { acorn_squash: 2 }),
  willow_bow: at(3, 'birches', 'garden9', { unicorn_carrot: 2 }),
  storm_staff: at(5, 'caps', 'garden8', { wobble_stone: 2 }),
  clover_boots: at(5, 'shelves', 'garden11', { heartbeet: 2 }),
  // The last of the three piles there.
  silver_shield: at(5, 'puffs', 'cairns5:2', { bilberry: 2 }),
  // The second pile there, one level later, because it is the strongest of the silver ones from afar.
  emberwood_crossbow: at(6, 'puffs', 'cairns5:1', { bilberry: 3 }),
  frostfang: at(5, 'foot', 'garden20', { edelweiss: 2 }),
  ramhorn_bow: at(5, 'larch', 'garden10', { cloudberry: 3 }),
  cloud_staff: at(6, 'firs', 'garden21', { horn_chip: 1 }),
  edelweiss_spear: at(6, 'lake', 'garden14', { cloud_wool: 2 }),
  bellringer: at(7, 'peaks', 'garden12', { cloud_wool: 2 }),
  // A patch, so that whoever has begun to save Golden silk can go straight for one.
  queen_bee: at(8, 'flowers', 'cairns2:3', { bellsquash: 2 }),
  // What ember wood is for, besides the last pickaxe. Its level is that of the wood and not of the area: nobody has an axe for it much earlier.
  ember_clogs: at(8, 'glow', 'cairns3:2', { bell_petal: 2 }),
  // The last pile at the same place, with the same wood. It is the one endgame weapon that no boss teaches, so that everyone has something to go to the late bosses with.
  emberwood_greatbow: at(9, 'glow', 'cairns3:3', { bell_petal: 3 }),
  // What rose quartz and golden wood are for. Its level is higher than that of the area, because it comes before the late bosses, and level 9 had no map of its own.
  rose_binding: at(9, 'crystal', 'cairns4:0', { edelweiss: 3 }),
} as const satisfies { readonly [R in RecipeId]?: WeaponMap };
export type MapId = keyof typeof WEAPON_MAPS;
export const MAP_IDS = Object.keys(WEAPON_MAPS) as MapId[];
export const isMapId = (value: unknown): value is MapId => typeof value === 'string' && Object.hasOwn(WEAPON_MAPS, value);

/** Whether these puzzles teach these weapons here. */
export const hasWeaponMaps = ({ divided }: Pick<Land['map'], 'divided'>): boolean => divided === true;
/** The weapon that this puzzle teaches, if it does. */
export const weaponOf = (puzzle: PuzzlePlace): MapId | undefined => MAP_IDS.find(id => WEAPON_MAPS[id].puzzle === puzzle);
/** The puzzle that a map leads to, among the things of the land. Null while the land doesn't have it. */
export function puzzleOf(things: Iterable<Thing>, id: MapId): Thing | null {
  const { puzzle } = WEAPON_MAPS[id];
  for (const thing of things) {
    const { kind, state } = thing;
    if (kind === 'garden' ? placeOfGarden(String(state.board)) === puzzle : kind === 'cairns' && isCairnPlace(state.place) && puzzlesAt(state.place).includes(puzzle)) return thing;
  }
  return null;
}
