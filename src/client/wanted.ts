// The wish list, on trial in the lab (`&wishes`): things that people can want, what each takes, where that is, and what is worth wanting next. Nobody has to want anything.
// What it needs from the world is in rules/features/builds.ts, and its page in client/ui/features/wanted.ts.
import { AREAS } from '../rules/areas-map';
import { BUILDS, type Build } from '../rules/builds';
import { LESSONS, priceOf } from '../rules/features/trader';
import { ITEMS, listItems, RECIPES, type ItemId, type RecipeId } from '../rules/items';
import { hasWaystones, priceOf as stonePrice, WAYSTONE_IDS, waystoneOf } from '../rules/waystones';
import { areaOf, buildsNow, knowsPiece, placesFor, seenOf, wide } from './builds';
import type { Game } from './game';
import type { Goal, Place } from './goals';
import { traderIn } from './trader';
import { waystonesOf } from './waystones';

export interface Wish {
  readonly id: string; readonly name: string; /** Its picture, or null for a waystone. */ readonly item: ItemId | null; readonly gets: string;
  readonly needs: readonly (readonly [ItemId, number])[];
  /** Who or what gives it once you have all of that. */ readonly from: 'ondalo' | 'bench';
  /** You haven't found out yet how to make it: what people read then, their goal, and where that leads. */ readonly hint?: { readonly text: string; readonly goal: string; readonly places: () => Place[] };
}
/** The wishes that you picked, and the one that has just come true. */
export const wanted = { ids: new Set<string>() };
const TOOLS: readonly (readonly [RecipeId & ItemId, string])[] = [['axe_amber', 'Cuts purple trees too, and rare finds fall out more often'], ['axe_silver', 'Cuts white birches too, and rare finds fall out much more often'], ['pick_amber', 'Fewer blows for each rock, and more rare finds'], ['pick_silver', 'Even fewer blows, and twice as many rare finds']];
/** How many waystones are offered at once. */
const STONES = 3;

/** Everything that you can want now, and don't have. */
export function wishesOf(game: Game): Wish[] {
  if (!buildsNow.on || !buildsNow.wishes) return [];
  const { bag, recipes } = game, all: Wish[] = [];
  const button = priceOf('homeward_button', bag), pack = priceOf('deeper_backpack', bag);
  if (pack) all.push({ id: `backpack-${bag.deeper_backpack ?? 0}`, name: ITEMS.deeper_backpack.name, item: 'deeper_backpack', gets: 'Nine more spaces for everything you carry', needs: listItems(pack), from: 'ondalo' });
  if (button) all.push({ id: 'button', name: ITEMS.homeward_button.name, item: 'homeward_button', gets: 'Takes you home from anywhere', needs: listItems(button), from: 'ondalo' });
  for (const build of BUILDS as readonly Build[]) for (const { piece, as } of seenOf(game, build)) {
    if (as === 'yours') continue;
    all.push({ id: piece.patch, name: ITEMS[piece.patch].name, item: piece.patch, gets: piece.gets, needs: listItems(RECIPES[piece.patch].needs), from: 'bench', ...(!knowsPiece(game, piece) && { hint: { text: piece.hint, goal: piece.goal, places: () => areaOf(piece.area) } }) });
  }
  for (const [tool, gets] of TOOLS) if (!bag[tool] && recipes.has(tool) && !(tool === 'axe_amber' && bag.axe_silver) && !(tool === 'pick_amber' && bag.pick_silver)) all.push({ id: tool, name: ITEMS[tool].name, item: tool, gets, needs: listItems(RECIPES[tool].needs), from: 'bench' });
  if (!recipes.has('spirit_lamp')) all.push({ id: 'spirit_lamp', name: ITEMS.spirit_lamp.name, item: 'spirit_lamp', gets: 'How to build a lamp whose light keeps enemies away', needs: listItems(LESSONS.spirit_lamp), from: 'ondalo' });
  if (hasWaystones(game.land.map)) {
    const { bought } = waystonesOf(game), cost = (id: (typeof WAYSTONE_IDS)[number]) => stonePrice(id).glowcap!;
    // One that you picked stays, also when a cheaper one comes up.
    const open = WAYSTONE_IDS.filter(id => !waystoneOf(id).free && !waystoneOf(id).mountain && !bought.has(id)).sort((a, b) => cost(a) - cost(b));
    for (const id of open.filter((id, i) => i < STONES || wanted.ids.has(`stone-${id}`))) all.push({ id: `stone-${id}`, name: waystoneOf(id).name, item: null, gets: 'Travel there from your map, as often as you like', needs: listItems(stonePrice(id)), from: 'ondalo' });
  }
  return all;
}
export const hasOf = (game: Game, item: ItemId, of: number) => Math.min(of, game.bag[item] ?? 0);
export const missingOf = (game: Game, { needs }: Wish) => needs.filter(([item, of]) => hasOf(game, item, of) < of);
export const isReady = (game: Game, wish: Wish) => !wish.hint && !missingOf(game, wish).length;
/** How much of it you have, from 0 to 1. */
const shareOf = (game: Game, wish: Wish) => (wish.hint ? 0 : wish.needs.reduce((sum, [item, of]) => sum + hasOf(game, item, of) / of, 0) / wish.needs.length);

const away = (game: Game, p: { x: number; z: number }) => Math.hypot(p.x - game.position.x, p.z - game.position.z);
/** Where it goes on: the nearest place with something that is missing, or whoever gives it to you. */
function nextStep(game: Game, wish: Wish): { item: ItemId | null; place: Place | null } {
  if (wish.hint) return { item: null, place: wish.hint.places()[0] ?? null };
  const near = missingOf(game, wish).map(([item]) => ({ item, place: placesFor(game, item)[0] ?? null })).sort((a, b) => (a.place ? away(game, a.place) : Infinity) - (b.place ? away(game, b.place) : Infinity))[0];
  if (near) return near;
  const ondalo = traderIn(game), benches = [...game.land.things.values()].filter(t => t.kind === 'workbench').sort((a, b) => away(game, a) - away(game, b)), at = wish.from === 'ondalo' ? ondalo : benches[0];
  return { item: null, place: at ? { x: at.x, z: at.z, ...wide } : null };
}
/** One goal for each wish that you picked, and its place on the map. */
export const wishGoals = (game: Game): Goal[] => wishesOf(game).filter(w => wanted.ids.has(w.id)).map((wish): Goal => {
  const { item } = nextStep(game, wish), of = wish.needs.find(([id]) => id === item)?.[1] ?? 0;
  const text = wish.hint ? wish.hint.goal : item ? `${wish.name}: find ${ITEMS[item].name}` : wish.from === 'ondalo' ? `${wish.name}: go to Ondalo` : `Craft your ${wish.name}`;
  return {
    text, done: false, id: `wish-${wish.id}${wish.hint ? '-hint' : ''}`, chosen: true, ...(item && { names: { [ITEMS[item].name]: item }, count: `${hasOf(game, item, of)}/${of}` }),
    reached: () => (wish.hint ? !wishesOf(game).some(w => w.id === wish.id && w.hint) : !wishesOf(game).some(w => w.id === wish.id)), places: () => { const { place } = nextStep(game, wish); return place ? [place] : []; },
  };
});

/** What one thing is good for that you have just got, in words, by the start of its id. */
const LEADS: readonly (readonly [from: string, to: string, why: string])[] = [
  ['axe_amber', 'shadow_patch', 'Your new axe shakes Owl feathers loose more often.'], ['shadow_patch', 'wind_patch', 'Wind makes your shadow stronger.'], ['wind_patch', 'night_owl', 'The next piece of your shadow build.'],
  ['button', 'backpack', 'Carry more home each time.'], ['backpack', 'pick_amber', 'Room for much more stone and amber.'], ['stone-', 'button', 'Out by waystone, and home by button.'],
];
/** Up to three things worth wanting next, and why: what the last one helps with, what you have most of already, and what is close. Never one that you picked already. */
export function offersAfter(game: Game, from: string | null, many = 3): { wish: Wish; why: string }[] {
  const open = wishesOf(game).filter(w => !wanted.ids.has(w.id)).map(wish => {
    const lead = LEADS.find(([a, b]) => from?.startsWith(a) && wish.id.startsWith(b)), share = shareOf(game, wish), { item, place } = nextStep(game, wish), far = place ? away(game, place) : Infinity, missing = missingOf(game, wish);
    const area = place && AREAS.find(a => a.spots.some(([x, z, r]) => Math.hypot(x - place.x, z - place.z) < r));
    const why = lead?.[2] ?? (isReady(game, wish) ? 'You have everything for it.' : wish.hint ? wish.hint.text : missing.length === 1 ? `Only ${ITEMS[item!].name} is missing.` : far < 40 ? `${ITEMS[item!].name} is close by.` : area ? `Starts in ${area.name.replace(/^The /, 'the ')}.` : `You have some of it already.`);
    return { wish, why, score: (lead ? 1 : 0) + share + (far < 40 ? 0.2 : 0) };
  }).sort((a, b) => b.score - a.score);
  // Three different kinds of things, so that it is a real choice.
  const kindOf = ({ id }: Wish) => (id.startsWith('stone-') ? 'stone' : /^(axe|pick)/.test(id) ? 'tool' : BUILDS.some(b => b.pieces.some(p => p.patch === id)) ? 'patch' : id), seen = new Set<string>();
  return open.filter(({ wish }) => !seen.has(kindOf(wish)) && seen.add(kindOf(wish))).slice(0, many);
}
