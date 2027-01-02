// Which areas you have been to and which weapon maps you own, as the rules last told this browser (rules/features/weapon-maps.ts). Its window and the map ask here.
import type { WeaponMapNews } from '../rules/features/weapon-maps';
import { lateHome, type LateKind } from '../rules/features/late';
import { GIANT_NAMES } from '../rules/features/one-attack';
import { alongWith, BIOMES, hasWeaponMaps, MAP_IDS, priceOf, puzzleOf, showsMap, WEAPON_MAPS, type BiomeId, type MapId } from '../rules/weapon-maps';
import type { Items } from '../rules/items';
import type { Game } from './game';
import { standingOf } from './levels';

/** Where each late boss is, and what to do there. */
export const BOSS_MAPS: Readonly<Record<LateKind, { readonly place: string; readonly task: string }>> = {
  knightshift: { place: BIOMES.westdoor, task: `Beat ${GIANT_NAMES.knightshift.replace('The', 'the')} to learn the recipe.` },
  snufferer: { place: BIOMES.southdoor, task: `Beat ${GIANT_NAMES.snufferer.replace('The', 'the')} to learn the recipe.` },
  midnight: { place: 'The Silk Glade', task: 'Beat the Midnight Seamantis to learn the recipe. She wakes once you have beaten both bosses behind the storm doors.' },
};
/** Where a map leads, as people read it. */
export const placeName = (id: MapId): string => { const { biome, boss } = WEAPON_MAPS[id]; return biome ? BIOMES[biome] : boss ? BOSS_MAPS[boss].place : ''; };
interface Told { readonly been: ReadonlySet<BiomeId>; readonly own: ReadonlySet<MapId>; readonly made: ReadonlySet<MapId> }
const all = new WeakMap<Game, Told>(), NOTHING: Told = { been: new Set(), own: new Set(), made: new Set() };
/** The maps that were bought since the big map was last open, and since the list of goals last looked. */
const bought = new WeakMap<Game, Set<MapId>>(), forGoals = new WeakMap<Game, MapId[]>();
export const hearWeaponMaps = (game: Game, news: WeaponMapNews) => {
  const before = all.get(game);
  if (before) {
    const fresh = news.own.filter(id => !before.own.has(id));
    bought.set(game, new Set([...bought.get(game) ?? [], ...fresh])); forGoals.set(game, [...forGoals.get(game) ?? [], ...fresh]);
  }
  all.set(game, { been: new Set(news.been), own: new Set(news.own), made: new Set(news.made) });
};
export const weaponMapsOf = (game: Game): Told => all.get(game) ?? NOTHING;

/** How far someone is with a weapon: they haven't been to its area, could buy its map, have the map, know the recipe, or have made it. */
export type MapStep = 'far' | 'sold' | 'own' | 'known' | 'made';
export function stepOf(game: Game, id: MapId): MapStep {
  const { been, own, made } = weaponMapsOf(game);
  return game.bag[id] || made.has(id) ? 'made' : game.recipes.has(id) ? 'known' : own.has(id) ? 'own' : !showsMap(id, been, standingOf(game).level) ? 'far' : 'sold';
}
/** What this map costs you now. */
export const priceNow = (game: Game, id: MapId): Items => priceOf(id, one => weaponMapsOf(game).own.has(one) || game.recipes.has(one));
/** The maps that this land has a place for. */
export const mapsHere = (game: Game): MapId[] => MAP_IDS.filter(id => { const { boss } = WEAPON_MAPS[id]; return !boss || lateHome(game.land.map, boss) !== undefined; });
export interface Marked { readonly id: MapId; /** All that you learn there. */ readonly all: readonly MapId[]; readonly step: MapStep; readonly x: number; readonly z: number; /** The nearest of those that you haven't learned yet. */ readonly next: boolean }
/** Where your maps lead. They stay marked for good. */
export function markedOn(game: Game): Marked[] {
  const { own } = weaponMapsOf(game);
  if (!own.size || !hasWeaponMaps(game.land.map)) return [];
  const things = [...game.land.ofKind('garden'), ...game.land.ofKind('cairns')], at = game.position, away = (m: { x: number; z: number }) => Math.hypot(m.x - at.x, m.z - at.z);
  const all = MAP_IDS.filter(id => own.has(id)).flatMap(id => { const { boss } = WEAPON_MAPS[id], along = alongWith(id), to = boss ? lateHome(game.land.map, boss) : puzzleOf(things, id); return to && along[0] === id ? [{ id, all: along, step: stepOf(game, id), x: to.x, z: to.z }] : []; });
  const nearest = all.filter(m => m.step === 'own').sort((a, b) => away(a) - away(b))[0];
  return all.map(m => ({ ...m, next: m === nearest }));
}
/** Where the maps lead that were bought since this was last asked. The big map points to each of them once. */
export function newlyMarked(game: Game): Marked[] {
  const ids = bought.get(game);
  bought.delete(game);
  return ids?.size ? markedOn(game).filter(m => m.step === 'own' && m.all.some(id => ids.has(id))) : [];
}
/** The maps that were bought since the list of goals last asked, so that it can follow them. */
export function justBought(game: Game): readonly MapId[] { const ids = forGoals.get(game) ?? []; if (ids.length) forGoals.delete(game); return ids; }
/** What the goal of a map is called (`nameOf` in goals.ts). Maps to the same place share the first one's. */
export const mapGoal = (id: MapId): string => `map:${alongWith(id)[0]}`;
/** Whoever sells them, or what stands in for them. */
export function mapmakerIn(game: Game): { x: number; z: number } | null { for (const { x, z } of game.land.ofKind('mapmaker')) return { x, z }; return null; }
