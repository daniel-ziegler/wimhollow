// Where a seed or workbench in hand would go. The screen (ui/features/placing.ts) works it out for each picture,
// the drawing (view/features/placing.ts) shows it there, and adventuring.ts puts it there on a click or tap.
import { USE_REACH } from '../rules/config';
import { cropFrom, cropOf, isRipe, PLANTER_SEEDS } from '../rules/crops';
import { canoeSpot } from '../rules/features/canoe';
import { lacksForRoom, onlyInRooms } from '../rules/rooms';
import { chestSpot, placeFor } from '../rules/features/building-plan';
import { benchSpot, whyNotStand } from '../rules/features/crafting';
import { emptyPlanterAt, fitSpot, goldenSpot, growingSpot, needsPlanter, planterSpot, plotSpot, rowAngle, rowSpot, rowWays, shadeSpot, whyNotHere } from '../rules/features/farming';
import { hasRoom } from '../rules/features/cooking';
import { NOT_BUILDING } from '../rules/features/in-combat';
import { BUILDS, ROTATES } from '../rules/features/placing';
import { chainSpot } from '../rules/features/rain-chain';
import { whyNotPlant } from '../rules/features/plants';
import type { ItemId } from '../rules/items';
import { FITS, isRow, ROW_IDS } from '../rules/planters';
import type { Thing } from '../rules/things';
import type { Spot } from '../rules/spots';
import { STATION } from '../rules/station';
import { fightOf } from './fight';
import type { Game } from './game';

export interface Ghost extends Spot { item: ItemId; allowed: boolean; /** Why it can't go there, in words, for what stands on the ground. */ why?: string; /** The same as a whole sentence, which stands alone. */ says?: string; /** For a cooking fire: whether the last step of the station has room there too. */ grows?: boolean; /** How it is turned, in radians, if the place says so or someone rotated it. */ way?: number; /** Where the mouse asked for it. */ wish?: Spot; /** How far to the side of where you look it is, in radians, when no mouse asks. */ aside?: number }
/** One item is in hand, so there is one of these. */
export const placing: { ghost: Ghost | null; /** Where it is drawn, see `glide`. */ shown: Spot | null; /** Puts the drawing there. The screens come after the drawings in each picture, so it would be a picture late if it looked by itself. */ moved?: (to: Spot) => void } = { ghost: null, shown: null };

/** How each item that people rotate is turned, in eighths. Only they turn it, and the next one of its kind stands the same way. */
const ways: { [I in ItemId]?: number } = {};
export const wayOf = (item: ItemId) => ways[item] ?? 0;
export const canRotate = (item: ItemId) => ROTATES[item] !== undefined;
export const rotate = (item: ItemId) => { ways[item] = (wayOf(item) + (ROTATES[item] ?? 0)) % 8; };

/** How quickly it catches up after a hop to another spot, in milliseconds. */
const FOLLOWS = 90;
let before: { ghost: Ghost; me: Spot } | null = null;
/** Brings the see-through thing to its place for this picture. It goes along exactly with the mouse or whoever carries it, and stands still where its place does. Only what is left, such as a hop around a bush, is evened out. */
export function glide(game: Game, elapsed: number) {
  const { ghost, shown } = placing, me = { ...at(game) };
  if (!ghost) { placing.shown = before = null; return; }
  if (!shown || before?.ghost.item !== ghost.item) placing.shown = { x: ghost.x, z: ghost.z };
  else {
    const since = (to: Spot, from: Spot) => ({ x: to.x - from.x, z: to.z - from.z }), went = since(ghost, before.ghost), off = (a: Spot) => Math.hypot(went.x - a.x, went.z - a.z);
    const ways = [{ x: 0, z: 0 }, since(me, before.me), ...(ghost.wish && before.ghost.wish ? [since(ghost.wish, before.ghost.wish)] : [])];
    const along = ways.reduce((best, way) => (off(way) < off(best) ? way : best)), left = Math.exp(-elapsed / FOLLOWS);
    placing.shown = { x: ghost.x + (shown.x + along.x - ghost.x) * left, z: ghost.z + (shown.z + along.z - ghost.z) * left };
  }
  before = { ghost, me };
  placing.moved?.(placing.shown!);
}
/** Where you are drawn. `position` moves on only with each step, 20 times a second, and what you carry would shake. */
const at = (game: Game): Spot => game.me?.shown ?? game.position;

/** An empty planter this close is near enough to ask for a seed, in tiles. */
const PLANTER_NEAR = 12;
/** Whether there is somewhere for it where you are: a canoe waits for the river, a chest for a room, and a seed that needs a planter for an empty one near by. So does a shade cover. */
export const hasPlaceFor = ({ land, position, gear }: Game, item: ItemId): boolean => {
  if (item === 'canoe') return canoeSpot(land, position.x, position.z) !== null;
  if (item === 'storage_chest') return !lacksForRoom(land, position);
  if (item === 'rain_chain') return chainSpot(land, [], position.x, position.z) !== null;
  return !needsPlanter(item, gear)
    || [...land.things.values()].some(t => t.kind === 'planter' && (item === 'heirloom_seed' ? cropOf(t) !== null : item === 'starlit_fruit' ? cropOf(t) !== null && !isRipe(t) : FITS.includes(item) || cropOf(t) === null) && Math.hypot(t.x - position.x, t.z - position.z) < PLANTER_NEAR);
};

const peopleIn = (game: Game) => [...game.people.values()].map(p => (p.id === game.you ? at(game) : p.shown));
/** What goes onto a planter jumps over to one this near to where you point, in tiles. */
const JUMPS = 1;
type Find = (land: Game['land'], x: number, z: number) => Thing | null;
function nearPlanter(game: Game, x: number, z: number, find: Find): Spot | null {
  const me = at(game);
  let best: Spot | null = null, reach = JUMPS;
  for (const t of game.land.things.values()) {
    const far = Math.hypot(t.x - x, t.z - z);
    if (t.kind === 'planter' && far < reach && Math.hypot(t.x - me.x, t.z - me.z) < USE_REACH && find(game.land, t.x, t.z) === t) { best = t; reach = far; }
  }
  return best;
}
const jump = (game: Game, x: number, z: number, find: Find) => find(game.land, x, z) ?? nearPlanter(game, x, z, find);
/** Where each item may go near a spot, by the same rules as on the server, or null. */
const PLACES: { readonly [I in ItemId]?: (game: Game, x: number, z: number, last: Spot | null) => (Spot & { way?: number }) | null } = {
  canoe: ({ land }, x, z) => canoeSpot(land, x, z),
  gem_seed: ({ land, gear }, x, z) => { const planter = emptyPlanterAt(land, x, z, 'gem'); return planter ? { x: planter.x, z: planter.z } : gear || whyNotPlant(land, x, z) ? null : { x, z }; },
  ...Object.fromEntries(PLANTER_SEEDS.map(seed => [seed, ({ land }: Game, x: number, z: number) => emptyPlanterAt(land, x, z, cropFrom(seed))])),
  shade_cover: (game, x, z) => jump(game, x, z, shadeSpot),
  heirloom_seed: (game, x, z) => jump(game, x, z, goldenSpot),
  starlit_fruit: (game, x, z) => jump(game, x, z, growingSpot),
  ...Object.fromEntries(FITS.map(item => [item, (game: Game, x: number, z: number) => jump(game, x, z, (land, x, z) => fitSpot(land, x, z, item))])),
  workbench: (game, x, z, last) => benchSpot(game.land, peopleIn(game), x, z, 'workbench', last),
  cooking_fire: (game, x, z, last) => benchSpot(game.land, peopleIn(game), x, z, 'cooking_fire', last),
  lantern: (game, x, z, last) => benchSpot(game.land, peopleIn(game), x, z, 'lantern', last),
  spirit_lamp: (game, x, z, last) => benchSpot(game.land, peopleIn(game), x, z, 'spirit_lamp', last),
  storage_chest: (game, x, z) => (lacksForRoom(game.land, placeFor('storage_chest', x, z)) ? null : chestSpot(game.land, peopleIn(game), x, z)),
  planter: (game, x, z) => planterSpot(game.land, peopleIn(game), x, z),
  garden_plot: (game, x, z) => plotSpot(game.land, peopleIn(game), x, z),
  rain_chain: (game, x, z) => chainSpot(game.land, peopleIn(game), x, z),
  ...Object.fromEntries(ROW_IDS.map(item => [item, (game: Game, x: number, z: number) => rowSpot(game.land, peopleIn(game), at(game), x, z, item, wayOf(item))])),
};
/** What says why it can't go somewhere. Seeds and shade covers only need a planter, and say what is wrong with one. */
const STANDS: readonly ItemId[] = ['workbench', 'cooking_fire', 'lantern', 'spirit_lamp', 'storage_chest', 'planter', 'garden_plot', ...ROW_IDS];
/** How far in front of you it goes when no mouse points anywhere, in tiles. */
const AHEAD: { readonly [I in ItemId]?: number } = { gem_seed: 1.15, workbench: 1.5, storage_chest: 1.4, planter: 1.3, planter_row: 1.3, long_planter: 1.3, garden_plot: 1.9, rain_chain: 1.7, cooking_fire: 1.5, lantern: 1.1, spirit_lamp: 1.2, canoe: 1.9, shade_cover: 1.15, heirloom_seed: 1.15, starlit_fruit: 1.15, ...Object.fromEntries(FITS.map(item => [item, 1.15])) };
/** Which ways to try then, from where you look, in radians. */
const ASIDE = [0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6, Math.PI];
/** A little less than the reach, so that you can still take a step before the server hears of it. */
const REACH = USE_REACH - 0.05;

/** A canoe lies well out on the water, so the river can be within reach and its place not. The server refuses it from so far, and nobody could get in from there. */
const TO_BOAT = USE_REACH + 0.5;
const canoeWords = ({ land }: Game, me: Spot, pointed: Spot) => (!canoeSpot(land, pointed.x, pointed.z) ? 'It only goes on the river' : land.map.wild!.shore(me.x, me.z) < 0.9 ? 'Too far out here. Try further along the bank' : 'Walk closer to the water');

/** Toward a point on the ground, but never further than you reach. */
export function ghostAt(game: Game, item: ItemId, to: Spot): Ghost {
  const ghost = freeGhost(game, item, to);
  return BUILDS.has(item) && fightOf(game).inCombat ? { ...ghost, allowed: false, grows: undefined, why: NOT_BUILDING, says: NOT_BUILDING } : ghost;
}
function freeGhost(game: Game, item: ItemId, { x, z }: Spot): Ghost {
  const me = at(game), far = Math.hypot(x - me.x, z - me.z), k = far > REACH ? REACH / far : 1, to = { x: me.x + (x - me.x) * k, z: me.z + (z - me.z) * k };
  const turned = canRotate(item) && { way: isRow(item) ? rowAngle(rowWays(me, to, wayOf(item))[0]!) : wayOf(item) * Math.PI / 4 };
  if (game.position.story) return { item, ...to, ...turned, allowed: false, wish: to, why: 'it needs the ground' };
  const { ghost } = placing, last = ghost?.item === item && ghost.allowed && Math.hypot(ghost.x - me.x, ghost.z - me.z) < USE_REACH + 0.3 ? ghost : null, place = PLACES[item]?.(game, to.x, to.z, last), goes = item === 'canoe' && place && Math.hypot(place.x - me.x, place.z - me.z) > TO_BOAT ? null : place;
  // Nobody plants through a wall.
  const shut = goes && needsPlanter(item, game.gear) && !game.land.reaches(game.position, goes), spot = shut ? null : goes;
  const planter = shut ? 'a wall is in between' : !spot && needsPlanter(item, game.gear) ? whyNotHere(game.land, to.x, to.z, item) : null;
  const lacks = !spot && item === 'storage_chest' ? lacksForRoom(game.land, placeFor('storage_chest', to.x, to.z)) : null;
  return { item, ...turned, ...(spot ?? to), allowed: Boolean(spot), ...(lacks && { says: onlyInRooms(lacks) }), ...(!spot && item === 'canoe' && { says: canoeWords(game, me, { x, z }) }), wish: to, ...(spot && item === 'cooking_fire' && { grows: hasRoom(game.land, spot, STATION.length) }), ...(planter && { why: planter }), ...(!spot && STANDS.includes(item) && { why: whyNotStand(game.land, peopleIn(game), to.x, to.z, item === 'cooking_fire' || item === 'lantern' || item === 'spirit_lamp' ? item : 'workbench') }) };
}
/** In front of you, or beside you when there is no room. */
export function ghostAhead(game: Game, item: ItemId): Ghost {
  const { facing } = game.position, { x, z } = at(game), far = AHEAD[item] ?? 1.2;
  const beside = (aside: number): Ghost => ({ ...ghostAt(game, item, { x: x + Math.sin(facing + aside) * far, z: z + Math.cos(facing + aside) * far }), wish: undefined, aside });
  const ahead = beside(0), was = placing.ghost?.item === item && placing.ghost.allowed ? placing.ghost.aside ?? 0 : 0;
  if (ahead.allowed) return ahead;
  // Rather on the side where it was, or it would swing around you as you walk.
  for (const aside of ASIDE.toSorted((a, b) => Math.abs(a - was) - Math.abs(b - was) || Math.abs(a) - Math.abs(b))) {
    const ghost = beside(aside);
    if (ghost.allowed) return ghost;
  }
  return ahead;
}
