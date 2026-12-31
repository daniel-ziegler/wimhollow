// The ghost of a cook who picked Ghost cook (rules/professions.ts). It makes the last dish that they made at their station again and again, spices and salt too, out of the chests beside it, and puts it back in there. There is nothing to set up: whoever wants another dish cooks that one once.
// It cooks as well as its cook at that station, but nobody flips the pan for it. It teaches nothing, or people would reach the last level asleep. It waits while anything is missing rather than make a worse dish, and works only while somebody plays.
import type { Adventure, Note } from '../adventure';
import { isDishId, isPart, type DishId, type Part } from '../dishes';
import { isFood } from '../food';
import { listItems, type ItemId } from '../items';
import { KNACK } from '../professions';
import { isSpice, type SpiceId } from '../spices';
import { nearestAlong, stepOf } from '../station';
import type { Thing } from '../things';
import type { Named } from '../world';
import { SALT } from '../cooks';
import { itemsOf, makes, type Put } from './cooking';
import type { Feature } from './feature';
import { putSeasons } from './seasoned';
import { hasKnack } from './skills';
import { contents, putIn, takeOut } from './storage';

interface Recipe { dish: DishId; mix: readonly Part[]; spices: readonly SpiceId[]; salt: number }
interface Ghost extends Recipe { fire: number; /** Whose it is. */ name: string }
/** To everyone: a ghost has made this at a station. */
export interface GhostNews { fire: number; item: ItemId; many: number; /** The chest that it went into. */ chest: number }
/** Saved with a world, so never rename it. The oldest first. */
const NOTE = 'cooking:ghosts';
const isGhost = (value: unknown): value is Ghost => { const one = value as Ghost | null; return !!one && typeof one.fire === 'number' && typeof one.name === 'string' && isDishId(one.dish) && Array.isArray(one.mix) && one.mix.every(isPart) && Array.isArray(one.spices) && one.spices.every(isSpice) && typeof one.salt === 'number'; };
const ghostsOf = (adventure: Adventure): Ghost[] => { const note = adventure.recall(NOTE); return Array.isArray(note) ? (note as unknown[]).filter(isGhost) : []; };
const keep = (adventure: Adventure, ghosts: readonly Ghost[]) => adventure.remember(NOTE, ghosts.length ? ghosts as unknown as Note : null);
/** How long one dish takes a ghost, in milliseconds. Only the page for trying changes it (yard-try.ts). */
export const ghostPace: { every: number } = { every: KNACK.cook.every };
/** When each cooks next, in each world. */
const nexts = new WeakMap<Adventure, Map<number, number>>();
const nextsIn = (adventure: Adventure) => { let all = nexts.get(adventure); if (!all) nexts.set(adventure, all = new Map()); return all; };

/** How long one dish takes the ghost of this cook. */
const everyOf = (adventure: Adventure, cook: Named) => ghostPace.every / (hasKnack(adventure, cook, 'busy_ghost') ? KNACK.cook.busy.faster : 1);

/** Somebody has just made this at a station. If they have a ghost, it goes there and makes the same from now on. */
export function keepsGhost(adventure: Adventure, cook: Named, fire: Thing, recipe: Recipe) {
  if (!hasKnack(adventure, cook, 'ghost_cook')) return;
  const all = ghostsOf(adventure), same = all.find(ghost => ghost.fire === fire.id && adventure.key(ghost) === adventure.key(cook));
  // One for each cook, unless they have a Ghost kitchen.
  keep(adventure, [...all.filter(ghost => ghost.fire !== fire.id && (adventure.key(ghost) !== adventure.key(cook) || hasKnack(adventure, cook, 'ghost_kitchen'))), { ...recipe, fire: fire.id, name: cook.name }]);
  if (!same) nextsIn(adventure).set(fire.id, adventure.now + everyOf(adventure, cook));
}
/** The chests that a ghost cooks from, the closest first. */
export function chestsBeside({ things }: Pick<Adventure, 'things'>, fire: Thing, reach: number = KNACK.cook.reach): Thing[] {
  const off = (chest: Thing) => { const at = nearestAlong(fire, stepOf(fire), chest); return Math.hypot(chest.x - at.x, chest.z - at.z); };
  return [...things.values()].filter(t => t.kind === 'storage_chest' && off(t) <= reach).sort((a, b) => off(a) - off(b));
}
/** What the browsers see of it in the state of its station: the dish, and what it waits for, if anything. */
function show(adventure: Adventure, fire: Thing, dish: DishId | '', whose = '', waits: ItemId | '' = '') {
  const { ghost = '', ghostOf = '', ghostWaits = '' } = fire.state;
  if (ghost !== dish || ghostOf !== whose || ghostWaits !== waits) adventure.change(fire, { ghost: dish, ghostOf: whose, ghostWaits: waits });
}

function work(adventure: Adventure, ghost: Ghost, fire: Thing) {
  const chests = chestsBeside(adventure, fire, hasKnack(adventure, ghost, 'busy_ghost') ? KNACK.cook.busy.reach : undefined), every = everyOf(adventure, ghost), { dish, mix, spices, salt } = ghost, has = (item: ItemId) => chests.reduce((sum, chest) => sum + (contents(chest)[item] ?? 0), 0);
  const needs = itemsOf([...mix, ...spices, ...Array<Put>(salt).fill(SALT.item)]), missing = chests.length ? listItems(needs).find(([item, many]) => has(item) < many)?.[0] : 'storage_chest';
  show(adventure, fire, dish, ghost.name, missing ?? '');
  const next = nextsIn(adventure), at = next.get(fire.id) ?? adventure.now + every;
  next.set(fire.id, at);
  if (missing || adventure.now < at) return;
  next.set(fire.id, adventure.now + every);
  const { came, items, seasons, back } = makes(adventure, ghost, fire, ghost), home = chests[0]!;
  for (const [item, many] of listItems(needs)) { let left = many - (back[item] ?? 0); for (const chest of chests) if (left > 0) left -= takeOut(adventure, chest, item, left); }
  for (const [item, many] of listItems(items)) { putIn(adventure, home, item, many); if (isFood(item)) putSeasons(adventure, home, item, seasons.filter(([one]) => one === item).map(([, on]) => on)); }
  adventure.news('ghostCook', { fire: fire.id, item: came[0]!, many: came.length, chest: home.id } satisfies GhostNews);
}

/** How often it looks, in milliseconds. */
const LOOKS = 1000;
const looked = new WeakMap<Adventure, number>();
export const ghostCook: Feature = {
  gear: true,
  step(adventure) {
    const { now } = adventure;
    if (!adventure.players.size || now - (looked.get(adventure) ?? -Infinity) < LOOKS) return;
    looked.set(adventure, now);
    const all = ghostsOf(adventure);
    // Whoever swapped their Ghost kitchen for something else keeps the ghost where they cooked last.
    const stay = all.filter((ghost, i) => adventure.things.get(ghost.fire)?.kind === 'cooking_fire' && hasKnack(adventure, ghost, 'ghost_cook') && (hasKnack(adventure, ghost, 'ghost_kitchen') || !all.slice(i + 1).some(later => adventure.key(later) === adventure.key(ghost) && adventure.things.get(later.fire)?.kind === 'cooking_fire')));
    if (stay.length < all.length) keep(adventure, stay);
    for (const fire of adventure.thingsOf('cooking_fire')) { const ghost = stay.find(one => one.fire === fire.id); if (ghost) work(adventure, ghost, fire); else if (fire.state.ghost) show(adventure, fire, ''); }
  },
};
