// The maps that lead to weapons: which puzzle or late boss teaches which one, where that is, and what its map costs. features/weapon-maps.ts sells them and features/teaching.ts teaches by this list.
// Only on the divided land, where every puzzle is each person's own. One material goes into all maps, with one find of the area that the weapon itself doesn't need. From level 10 on that is the treasure of its land, which the big camps give (features/camp-grounds/treasures.ts).
import type { AreaId } from './areas-map';
import { entranceOf, type CampSite } from './camps-land';
import { climbAt, type ClimbId } from './climb';
import type { LateKind } from './features/late';
import { isCairnPlace, placeOfGarden, puzzlesAt, type PuzzlePlace } from './features/puzzle-places';
import { MOST_LEVEL } from './features/levels';
import { hardGround } from './hard-places';
import type { Items, RecipeId } from './items';
import type { Land } from './land';
import { far } from './numbers';
import { POWER_INFO, type Power } from './powers';
import type { Thing } from './things';

/** Areas as the maps count them, from the start outward. */
export const BIOMES = {
  woods: 'The Near Woods', brook: 'The Boulder Brook', giants: 'The Giant Trees', birches: 'The Birch Grove', caps: 'The Mushroom Forest', shelves: 'The Shelf Stumps', puffs: 'The Puffball Field', flowers: 'The Giant Flowers', glow: 'The Glowing Deeps',
  foot: 'Foot of the Mountain', larch: 'The Golden Larches', firs: 'The Snowy Firs', lake: 'The Frozen Lake', peaks: 'The High Peaks', crystal: 'The Crystal Ravine',
  // The two late bosses live behind these (features/late.ts). Whoever has stood in front of one has found it.
  westdoor: 'The Western Storm Door', southdoor: 'The Southern Storm Door',
} as const satisfies { readonly [B in AreaId | ClimbId | 'woods' | 'westdoor' | 'southdoor']?: string };
export type BiomeId = keyof typeof BIOMES;
export const isBiomeId = (value: unknown): value is BiomeId => typeof value === 'string' && Object.hasOwn(BIOMES, value);
/** Which of them a spot is in. Null in areas without a weapon of their own, and around the start. */
export function biomeAt(land: Pick<Land, 'map'>, x: number, z: number): BiomeId | null {
  const id = climbAt(land.map, x, z) ?? hardGround(land, x, z);
  return isBiomeId(id) ? id : null;
}
const DOORS = { barracks: 'westdoor', larder: 'southdoor' } as const satisfies { readonly [C in CampSite['id']]?: BiomeId };
/** From how far away someone has found a storm door, in tiles. */
const FINDS_DOOR = 16;
/** All that someone at this spot has found: its area, and a storm door close by. */
export function foundAt(land: Pick<Land, 'map'>, x: number, z: number): BiomeId[] {
  const biome = biomeAt(land, x, z), doors = (land.map.camps ?? []).flatMap(site => { const { x: dx, z: dz } = entranceOf(site); return site.id in DOORS && far({ x: dx, z: dz }, { x, z }) <= FINDS_DOOR ? [DOORS[site.id as keyof typeof DOORS]] : []; });
  return biome ? [biome, ...doors] : doors;
}

/** What every map is drawn on. Reeds grow back within minutes. Glowcaps don't, and the waystones already take many of those. */
const PAPER = { reed: 3 } as const satisfies Items;
interface Sold { readonly price: Items; /** It is sold to whoever has been to all of these. */ readonly needs: readonly BiomeId[]; /** Which character level fits the place. It is only advice: the map is sold at any level. */ readonly level: number; /** For a pendant on trial: its map is sold from this character level on, and nothing else counts. */ readonly opens?: number }
/** Its name in puzzle-places.ts. What people learned there is saved under it. */
interface PuzzleMap extends Sold { readonly biome: BiomeId; readonly puzzle: PuzzlePlace; readonly boss?: undefined }
/** Whoever beats this boss learns it (`LATE_TEACHES` in features/late.ts). */
interface BossMap extends Sold { readonly boss: LateKind; readonly biome?: undefined; readonly puzzle?: undefined }
export type WeaponMap = PuzzleMap | BossMap;
const at = (level: number, biome: BiomeId, puzzle: PuzzlePlace, find: Items): WeaponMap => ({ biome, puzzle, needs: [biome], price: { ...PAPER, ...find }, level });
const beats = (boss: LateKind, needs: readonly BiomeId[], find: Items): WeaponMap => ({ boss, needs, price: { ...PAPER, ...find }, level: 16 });
/**
 * One for each area but the Giant Flowers, and two in the Glowing Deeps and the Puffball Field. Only gear belongs here, because Tobias wants it so: weapons, the Clover Boots, the Ember Clogs, and the Rose Quartz Binding, which makes a weapon better. Patches have their own ways (patch-ways.ts). Each recipe makes the item of the same name. The first number is the character level.
 * People have to have been to the area, and nothing else: the far areas keep the strong weapons. The level is the one of the area (`LEVELS` in hard-places.ts, `CLIMB_AREAS` in climb.ts), or of what the weapon is made of.
 * The puzzle itself teaches anyone who finds it, at any level.
 * A new weapon takes one line here: `at` for one that a puzzle teaches, or `beats` for one that a late boss does, which then has it in `LATE_TEACHES` too.
 */
const MAPS = {
  harvest_sickle: at(1, 'woods', 'garden5', { starberry: 3 }),
  acorn_maul: at(1, 'brook', 'garden15', { dewberry: 3 }),
  greatsword: at(1, 'giants', 'garden13', { acorn_squash: 2 }),
  willow_bow: at(3, 'birches', 'garden9', { unicorn_carrot: 2 }),
  storm_staff: at(6, 'caps', 'garden8', { wobble_stone: 2 }),
  clover_boots: at(6, 'shelves', 'garden11', { heartbeet: 2 }),
  // The last of the three piles there.
  silver_shield: at(6, 'puffs', 'cairns5:2', { bilberry: 2 }),
  // The second pile there. Its level is that of rose quartz and not of the area.
  emberwood_crossbow: at(11, 'puffs', 'cairns5:1', { whirl_eye: 1 }),
  frostfang: at(6, 'foot', 'garden20', { edelweiss: 2 }),
  ramhorn_bow: at(6, 'larch', 'garden10', { cloudberry: 3 }),
  cloud_staff: at(8, 'firs', 'garden21', { horn_chip: 1 }),
  edelweiss_spear: at(8, 'lake', 'garden14', { cloud_wool: 2 }),
  bellringer: at(10, 'peaks', 'garden12', { mountain_heart: 1 }),
  // What ember wood is for, besides the last pickaxe. Its level is that of the wood and not of the area: nobody has an axe for it much earlier.
  ember_clogs: at(11, 'glow', 'cairns3:2', { whirl_eye: 1 }),
  // The last pile at the same place, with the same wood. It is the one endgame weapon that no boss teaches, so that everyone has something to go to the late bosses with.
  emberwood_greatbow: at(13, 'glow', 'cairns3:3', { whirl_eye: 1 }),
  // What rose quartz and golden wood are for. It comes before the late bosses.
  rose_binding: at(13, 'crystal', 'cairns4:0', { mountain_heart: 1 }),
  // The late bosses teach these. Two from the same boss come with one map.
  nightglass_halberd: beats('knightshift', ['westdoor'], { golden_mane: 1 }),
  // The Moonwood Harp.
  moonwood_lantern: beats('snufferer', ['southdoor'], { whirl_eye: 1 }),
  // She wakes once both bosses behind the doors are beaten.
  nightglass_daggers: beats('midnight', ['westdoor', 'southdoor'], { golden_mane: 1, whirl_eye: 1, mountain_heart: 1 }),
  nightglass_shield: beats('midnight', ['westdoor', 'southdoor'], { golden_mane: 1, whirl_eye: 1, mountain_heart: 1 }),
} as const satisfies { readonly [R in RecipeId]?: WeaponMap };
/**
 * The pendants on trial (POWERS in powers.ts), which open by character level and not by what people have explored, because Tobias wants that for them. Their levels are in POWER_INFO.
 * Only whoever has the map learns from the puzzle. Whoever solved it before learns as soon as they buy the map, so nobody has one of them earlier (features/weapon-maps.ts).
 */
const pendant = (power: Power, biome: BiomeId, puzzle: PuzzlePlace, find: Items): WeaponMap => ({ biome, puzzle, needs: [], price: { ...PAPER, ...find }, level: POWER_INFO[power].level, opens: POWER_INFO[power].level });
const PENDANTS = {
  rush_pendant: pendant('rush', 'woods', 'garden7', { starberry: 3 }),
  gather_pendant: pendant('gather', 'woods', 'garden19', { starberry: 3 }),
  banner_pendant: pendant('banner', 'woods', 'garden17', { starberry: 3 }),
  giant_pendant: pendant('giant', 'flowers', 'cairns2:1', { heartbeet: 2 }),
  leap_pendant: pendant('leap', 'puffs', 'cairns5:0', { mountain_heart: 1 }),
  vanish_pendant: pendant('vanish', 'glow', 'cairns3:1', { whirl_eye: 1 }),
} as const satisfies { readonly [R in RecipeId]?: WeaponMap };
export type PendantId = keyof typeof PENDANTS;
export const PENDANT_IDS = Object.keys(PENDANTS) as PendantId[];
export type MapId = keyof typeof MAPS | PendantId;
export const WEAPON_MAPS: { readonly [M in MapId]: WeaponMap } = { ...MAPS, ...PENDANTS };
/** All that are sold. Where the pendants are tried, they come first (`sellPendants`). */
export const MAP_IDS = Object.keys(MAPS) as MapId[];
export function sellPendants() { if (!MAP_IDS.includes(PENDANT_IDS[0]!)) MAP_IDS.unshift(...PENDANT_IDS); }
/** From which character level on this map is sold, or null where only what people have explored counts. While the highest level is lower, it opens there. */
export const opensAt = (id: MapId): number | null => { const { opens } = WEAPON_MAPS[id]; return opens === undefined ? null : Math.min(opens, MOST_LEVEL); };
/** What this map costs someone. The first of the earliest pendants is free. has: whether they have that map or know its recipe. */
export const priceOf = (id: MapId, has: (id: PendantId) => boolean): Items => { const { opens, price } = WEAPON_MAPS[id], first = Math.min(...PENDANT_IDS.map(p => WEAPON_MAPS[p].opens!)); return opens === first && !PENDANT_IDS.some(has) ? {} : price; };
/** Whether someone has found what it takes to see this weapon in the shop and to buy its map. What people have explored decides that, and for a pendant their level. */
export const showsMap = (id: MapId, been: ReadonlySet<BiomeId>, level: number): boolean => WEAPON_MAPS[id].needs.every(place => been.has(place)) && level >= (opensAt(id) ?? 0);
/** All that one map leads to: one weapon, or whatever the same boss teaches. */
export const alongWith = (id: MapId): MapId[] => { const { boss } = WEAPON_MAPS[id]; return boss ? MAP_IDS.filter(other => WEAPON_MAPS[other].boss === boss) : [id]; };
export const isMapId = (value: unknown): value is MapId => (MAP_IDS as readonly unknown[]).includes(value);

/** Whether these puzzles teach these weapons here. */
export const hasWeaponMaps = ({ divided }: Pick<Land['map'], 'divided'>): boolean => divided === true;
/** The weapon that this puzzle teaches anyone who solves it, if it does. */
export const weaponOf = (puzzle: PuzzlePlace): MapId | undefined => MAP_IDS.find(id => WEAPON_MAPS[id].puzzle === puzzle && WEAPON_MAPS[id].opens === undefined);
/** The puzzle that a map leads to, among the things of the land. Null while the land doesn't have it, and for a boss. */
export function puzzleOf(things: Iterable<Thing>, id: MapId): Thing | null {
  const { puzzle } = WEAPON_MAPS[id];
  if (!puzzle) return null;
  for (const thing of things) {
    const { kind, state } = thing;
    if (kind === 'garden' ? placeOfGarden(String(state.board)) === puzzle : kind === 'cairns' && isCairnPlace(state.place) && puzzlesAt(state.place).includes(puzzle)) return thing;
  }
  return null;
}
