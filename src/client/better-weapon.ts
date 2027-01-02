// One goal that leads to a better weapon, from around level 6 and once the old spirit on its stump is known: someone playing alone kept the Wooden Sword until level 6, because nothing said that there are others.
// It only shows the way. What a map costs and what opens it stands in rules/weapon-maps.ts, and nothing waits for it.
import { AREAS } from '../rules/areas-map';
import { CLIMB_AREAS } from '../rules/climb';
import { isTreasure } from '../rules/features/camp-grounds/treasures';
import { itemInfo, listItems, RECIPES, type ItemId, type Items, type RecipeId } from '../rules/items';
import { fromMountain } from '../rules/mountain';
import { SPIRIT_NAME } from '../rules/stump-spirit';
import { isMapId, WEAPON_MAPS, type MapId } from '../rules/weapon-maps';
import type { Role } from '../rules/first-role';
import { placesFor } from './builds';
import { leanOf } from './first-role';
import type { Game } from './game';
import type { Goal, Place } from './goals';
import { standingOf } from './levels';
import { mistOf } from './mist';
import { spiritIn, spiritStageOf } from './stump-spirit';
import { placeName, stepOf } from './weapon-maps';

const FROM = 6;
/** What suits how someone fights, one step after the other: the wooden ones, which someone alone can finish before the mountain, and then the silver ones. Before the mist is gone nobody has the iron nugget of the Silver Sword, because only the Grumpeaks up there drop it. */
const STEPS: { readonly [R in Role]: readonly (readonly RecipeId[])[] } = {
  fighter: [['greatsword', 'willow_bow'], ['moonsliver', 'edelweiss_spear', 'storm_staff', 'frostfang', 'ramhorn_bow']],
  protector: [[], ['silver_shield', 'moonsliver']],
  supporter: [[], ['cloud_staff']],
};
/** The weapon that the goal is about, so that it doesn't become another one while people gather for it. */
const about = new WeakMap<Game, RecipeId>();
type How = 'make' | 'buy' | 'find';
/** Whether the mist on the mountain is gone. Before that the story leads there, and nothing else does. */
const isOpen = (game: Game) => mistOf(game).clearedAt !== null;
/** Only a big camp or a large trade gives treasures, which takes someone alone far too long for their next weapon. So then it is about one that needs none, unless they have it already or know nothing else. */
const isTooFar = (game: Game, needs: Items) => game.people.size < 2 && lacksFor(game, needs).some(([item]) => isTreasure(item));
const howFor = (game: Game, id: RecipeId, level: number): How | 'wait' | null => {
  const { needs } = RECIPES[id];
  if (id === 'moonsliver') return !isOpen(game) || !game.bag.thorn_sword ? null : game.recipes.has(id) ? 'make' : 'find';
  if (game.recipes.has(id)) return 'make';
  if (!isMapId(id)) return null;
  const step = stepOf(game, id), { level: from, biome, price } = WEAPON_MAPS[id];
  if (step === 'own') return 'wait';
  if (from > level || isTooFar(game, needs) || isTooFar(game, price)) return null;
  return step === 'sold' ? 'buy' : step === 'far' && (AREAS.some(a => a.id === biome) || isOpen(game)) ? 'find' : null;
};
/** What is closest to done comes first. Of two as close it is the Silver Sword, which needs no map. */
const ORDER: readonly How[] = ['make', 'buy', 'find'];
function lacksFor(game: Game, price: Items) { return listItems(price).flatMap(([item, of]) => { const more = of - (game.bag[item] ?? 0); return more > 0 ? [[item, more] as const] : []; }); }
/** The middle of the nearest part of the area where it is taught. */
function areaFor(game: Game, id: MapId): Place[] {
  const { biome } = WEAPON_MAPS[id];
  if (biome && biome in CLIMB_AREAS) { const { u, v } = CLIMB_AREAS[biome as keyof typeof CLIMB_AREAS]; return [{ ...fromMountain(u, v), wide: 6, deep: 4, tall: 0.8, count: 9 }]; }
  const { x, z } = game.position, far = ([ax, az]: readonly [number, number, number]) => Math.hypot(ax - x, az - z), spot = [...AREAS.find(a => a.id === biome)?.spots ?? []].sort((a, b) => far(a) - far(b))[0];
  return spot ? [{ x: spot[0], z: spot[1], wide: 6, deep: 4, tall: 0.8, count: 9 }] : [];
}
/** bench: the nearest workbench, where weapons are made. */
export function weaponGoal(game: Game, bench: () => Place[]): Goal[] {
  const spirit = spiritIn(game), { level } = standingOf(game), role = leanOf(game)?.role ?? (game.worn.weapon ? 'fighter' : null);
  if (!spirit || !role || level < FROM || spiritStageOf(game) !== 'done') return [];
  const steps = STEPS[role], has = (id: RecipeId) => Boolean(game.bag[RECIPES[id].makes]), now = steps.findLastIndex(ids => ids.some(has));
  // The Silver Sword hardly hits harder than the Wooden Greatsword or the Wooden Bow, so it is only for whoever has neither.
  const open = steps.flatMap((ids, tier) => (tier > now ? ids.filter(id => id !== 'moonsliver' || now < 0).map(id => ({ id, tier, how: howFor(game, id, level) })) : []));
  // A map that they bought has a goal of its own.
  if (open.some(({ how }) => how === 'wait')) return [];
  const found = open.flatMap(({ id, tier, how }) => (how && how !== 'wait' ? [{ id, tier, how }] : [])), rank = (o: { id: RecipeId; how: How }) => (o.how === 'make' && isTooFar(game, RECIPES[o.id].needs) ? ORDER.length : 0) + ORDER.indexOf(o.how) - (o.id === about.get(game) ? 0.5 : o.id === 'moonsliver' ? 0.25 : 0);
  const best = found.sort((a, b) => rank(a) - rank(b))[0];
  if (!best) return [];
  const { id, tier, how } = best, { name } = itemInfo(RECIPES[id].makes), names = { [name]: RECIPES[id].makes as ItemId }, goal = { names, done: false, id: `better-${how}-${id}`, dismissAs: `better-weapon-${tier}`, aside: true } as const;
  about.set(game, id);
  if (how === 'make') {
    const still = lacksFor(game, RECIPES[id].needs), made = () => has(id);
    return [{ ...goal, crafts: [id], short: `Craft the ${name}`, ...(still.length ? { text: `Gather for a better weapon: the ${name}`, still } : { text: `Craft the ${name} at a workbench` }), reached: made, places: still.length ? () => [] : bench }];
  }
  // Whoever finds silver knows the recipe.
  if (!isMapId(id)) return [{ ...goal, names: { silver: 'dawnsilver' }, text: 'Mine silver for a better weapon', reached: () => game.recipes.has(id), places: () => placesFor(game, 'dawnsilver') }];
  const map: MapId = id, moved = (from: string) => () => stepOf(game, map) !== from;
  if (how === 'find') return [{ ...goal, names: {}, text: `Explore ${placeName(map).replace(/^The /, 'the ')} for a better weapon`, reached: moved('far'), places: () => areaFor(game, map) }];
  const still = lacksFor(game, WEAPON_MAPS[map].price);
  return [{ ...goal, map, short: `Buy the map to the ${name}`, ...(still.length ? { text: `Gather for a better weapon: the map to the ${name}`, still } : { text: `Buy the map to the ${name} from ${SPIRIT_NAME}` }), reached: moved('sold'), places: () => (still.length ? [] : [{ x: spirit.x, z: spirit.z, wide: 4.2, deep: 2.8, tall: 2.4, count: 7, front: 2 }]) }];
}
