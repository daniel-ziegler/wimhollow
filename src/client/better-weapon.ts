// One goal that leads to a better weapon, from around level 5 and once the old spirit on its stump is known: someone playing alone kept the Wooden Sword until level 6, because nothing said that there are others.
// It only shows the way. What a map costs and what opens it stands in rules/weapon-maps.ts, and nothing waits for it.
import { AREAS } from '../rules/areas-map';
import { itemInfo, listItems, RECIPES, type ItemId, type Items, type RecipeId } from '../rules/items';
import { SPIRIT_NAME } from '../rules/stump-spirit';
import { isMapId, WEAPON_MAPS, type MapId } from '../rules/weapon-maps';
import type { Role } from '../rules/first-role';
import { leanOf } from './first-role';
import type { Game } from './game';
import type { Goal, Place } from './goals';
import { standingOf } from './levels';
import { spiritIn, spiritStageOf } from './stump-spirit';
import { placeName, stepOf } from './weapon-maps';

const FROM = 5;
/** What suits how someone fights, one step after the other: the wooden ones, which take little, and then the silver ones. The Silver Sword has no map: whoever finds silver knows it. Nothing but healing staffs for who heals, so the first of those is on the mountain. */
const STEPS: { readonly [R in Role]: readonly (readonly RecipeId[])[] } = {
  fighter: [['greatsword', 'willow_bow'], ['moonsliver', 'storm_staff', 'frostfang', 'ramhorn_bow', 'edelweiss_spear']],
  protector: [[], ['silver_shield']],
  supporter: [[], ['cloud_staff']],
};
/** The weapon that the goal is about, so that it doesn't become another one while people gather for it. */
const about = new WeakMap<Game, RecipeId>();
type How = 'make' | 'buy' | 'find';
const howFor = (game: Game, id: RecipeId, level: number): How | 'wait' | null => {
  if (game.recipes.has(id)) return 'make';
  if (!isMapId(id)) return null;
  const step = stepOf(game, id);
  if (step === 'own') return 'wait';
  if (WEAPON_MAPS[id].level > level) return null;
  // Areas behind the mist are for the story to open.
  return step === 'sold' ? 'buy' : step === 'far' && AREAS.some(a => a.id === WEAPON_MAPS[id].biome) ? 'find' : null;
};
const ORDER: readonly How[] = ['make', 'buy', 'find'];
function lacksFor(game: Game, price: Items) { return listItems(price).flatMap(([item, of]) => { const more = of - (game.bag[item] ?? 0); return more > 0 ? [[item, more] as const] : []; }); }
/** The middle of the nearest part of the area where it is taught. */
function areaFor(game: Game, id: MapId): Place[] {
  const { x, z } = game.position, far = ([ax, az]: readonly [number, number, number]) => Math.hypot(ax - x, az - z), spot = [...AREAS.find(a => a.id === WEAPON_MAPS[id].biome)?.spots ?? []].sort((a, b) => far(a) - far(b))[0];
  return spot ? [{ x: spot[0], z: spot[1], wide: 6, deep: 4, tall: 0.8, count: 9 }] : [];
}
/** bench: the nearest workbench, where weapons are made. */
export function weaponGoal(game: Game, bench: () => Place[]): Goal[] {
  const spirit = spiritIn(game), { level } = standingOf(game), role = leanOf(game)?.role ?? (game.worn.weapon ? 'fighter' : null);
  if (!spirit || !role || level < FROM || spiritStageOf(game) !== 'done') return [];
  const steps = STEPS[role], has = (id: RecipeId) => Boolean(game.bag[RECIPES[id].makes]), now = steps.findLastIndex(ids => ids.some(has));
  const open = steps.flatMap((ids, tier) => (tier > now ? ids.map(id => ({ id, tier, how: howFor(game, id, level) })) : []));
  // A map that they bought has a goal of its own.
  if (open.some(({ how }) => how === 'wait')) return [];
  const found = open.flatMap(({ id, tier, how }) => (how && how !== 'wait' ? [{ id, tier, how }] : [])), rank = (o: { id: RecipeId; how: How }) => ORDER.indexOf(o.how) - (o.id === about.get(game) ? 0.5 : 0);
  const best = found.sort((a, b) => rank(a) - rank(b))[0];
  if (!best) return [];
  const { id, tier, how } = best, { name } = itemInfo(RECIPES[id].makes), names = { [name]: RECIPES[id].makes as ItemId }, goal = { names, done: false, id: `better-${how}-${id}`, dismissAs: `better-weapon-${tier}`, aside: true } as const;
  about.set(game, id);
  if (how === 'make') {
    const still = lacksFor(game, RECIPES[id].needs), made = () => has(id);
    return [{ ...goal, crafts: [id], short: `Craft the ${name}`, ...(still.length ? { text: `Gather for a better weapon: the ${name}`, still } : { text: `Craft the ${name} at a workbench` }), reached: made, places: still.length ? () => [] : bench }];
  }
  const map = id as MapId, moved = (from: string) => () => stepOf(game, map) !== from;
  if (how === 'find') return [{ ...goal, names: {}, text: `Explore ${placeName(map).replace(/^The /, 'the ')} for a better weapon`, reached: moved('far'), places: () => areaFor(game, map) }];
  const still = lacksFor(game, WEAPON_MAPS[map].price);
  return [{ ...goal, map, short: `Buy the map to the ${name}`, ...(still.length ? { text: `Gather for a better weapon: the map to the ${name}`, still } : { text: `Buy the map to the ${name} from ${SPIRIT_NAME}` }), reached: moved('sold'), places: () => (still.length ? [] : [{ x: spirit.x, z: spirit.z, wide: 4.2, deep: 2.8, tall: 2.4, count: 7, front: 2 }]) }];
}
