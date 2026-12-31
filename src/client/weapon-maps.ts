// Which areas you have been to and which weapon maps you own, as the rules last told this browser (rules/features/weapon-maps.ts). Its window and the map ask here.
import type { WeaponMapNews } from '../rules/features/weapon-maps';
import { hasWeaponMaps, MAP_IDS, puzzleOf, WEAPON_MAPS, type BiomeId, type MapId } from '../rules/weapon-maps';
import type { Game } from './game';
import { standingOf } from './levels';

interface Told { readonly been: ReadonlySet<BiomeId>; readonly own: ReadonlySet<MapId>; readonly made: ReadonlySet<MapId> }
const all = new WeakMap<Game, Told>(), NOTHING: Told = { been: new Set(), own: new Set(), made: new Set() };
export const hearWeaponMaps = (game: Game, news: WeaponMapNews) => { all.set(game, { been: new Set(news.been), own: new Set(news.own), made: new Set(news.made) }); };
export const weaponMapsOf = (game: Game): Told => all.get(game) ?? NOTHING;

/** How far someone is with a weapon: they haven't been to its area, are too weak for the way there, could buy its map, have the map, know the recipe, or have made it. */
export type MapStep = 'far' | 'later' | 'sold' | 'own' | 'known' | 'made';
export function stepOf(game: Game, id: MapId): MapStep {
  const { been, own, made } = weaponMapsOf(game);
  return game.bag[id] || made.has(id) ? 'made' : game.recipes.has(id) ? 'known' : own.has(id) ? 'own' : !been.has(WEAPON_MAPS[id].biome) ? 'far' : standingOf(game).level < WEAPON_MAPS[id].level ? 'later' : 'sold';
}
export interface Marked { readonly id: MapId; readonly step: MapStep; readonly x: number; readonly z: number; /** The nearest of those whose puzzle still waits. */ readonly next: boolean }
/** Where your maps lead. They stay marked for good. */
export function markedOn(game: Game): Marked[] {
  const { own } = weaponMapsOf(game);
  if (!own.size || !hasWeaponMaps(game.land.map)) return [];
  const things = [...game.land.ofKind('garden'), ...game.land.ofKind('cairns')], at = game.position, away = (m: { x: number; z: number }) => Math.hypot(m.x - at.x, m.z - at.z);
  const all = MAP_IDS.filter(id => own.has(id)).flatMap(id => { const puzzle = puzzleOf(things, id); return puzzle ? [{ id, step: stepOf(game, id), x: puzzle.x, z: puzzle.z }] : []; });
  const nearest = all.filter(m => m.step === 'own').sort((a, b) => away(a) - away(b))[0];
  return all.map(m => ({ ...m, next: m === nearest }));
}
/** Whoever sells them, or what stands in for them. */
export function mapmakerIn(game: Game): { x: number; z: number } | null { for (const { x, z } of game.land.ofKind('mapmaker')) return { x, z }; return null; }
