// The cooking fire: three ingredients go in, and some mixes make a dish. Everyone shares one recipe book, which fills up as people find mixes that work.
// A mix that doesn't work gives its ingredients back, and the book writes down that it was tried.
import type { Adventure, Note } from '../adventure';
import { chanceOf, dishesIn, FINE, FIRST_KITCHEN, isSpice, isTrack, KITCHEN, learns, levelOf, plateOf, spicesIn, starsOf, TRACKS, type Kitchen, type Plate, type SpiceId } from '../buffs';
import { USE_REACH, USE_SLACK } from '../config';
import { COOK_MS, DISH_IDS, DISHES, dishOf, EMPTY_BOOK, isDishId, isIngredient, mixKey, pairOf, POT, type Book, type DishId, type Ingredient, type PageFrom } from '../dishes';
import { isItemId, type ItemId, type Items } from '../items';
import type { Thing } from '../things';
import type { Player } from '../world';
import { isDown } from './combat';
import { putStand } from './crafting';
import type { Feature } from './feature';
import { addPlates } from './plates';

export type CookingNews =
  | { open: number }
  | { book: Book }
  /** To whoever cooked. dish: null when the mix gave nothing. pair: two of them that do go together. */
  | { done: { fire: number; dish: DishId | null; first: boolean; pair: Ingredient[] | null; /** Only with a kitchen: how it was cooked, how many there are, and the new cooking level, if it went up. */ plate?: Plate; many?: number; up?: number } }
  /** The kitchen that everyone shares, and how much this person has learned about cooking. */
  | { kitchen: Kitchen } | { skill: number }
  /** To everyone: a page of a recipe turned up. */
  | { page: DishId };

const BOOK = 'cooking:book', potOf = (adventure: Adventure, player: Player) => `cooking:pot:${adventure.key(player)}`;
/** items: what really went in, where a finer ingredient stands for a plain one of `mix`. */
interface Job { player: Player; mix: Ingredient[]; items: ItemId[]; spices: SpiceId[] }
/** Who cooks at which fire, in each world. Only the pot's contents are saved. */
const jobs = new WeakMap<Adventure, Map<number, Job>>();
const jobsIn = (adventure: Adventure) => { let all = jobs.get(adventure); if (!all) jobs.set(adventure, all = new Map()); return all; };

export function bookOf(adventure: Adventure): Book {
  const note = adventure.recall(BOOK) as Partial<Book> | undefined;
  return note ? { made: (note.made ?? []).filter(isDishId), pages: (note.pages ?? []).filter(isDishId), tried: note.tried ?? [] } : EMPTY_BOOK;
}
export function writeBook(adventure: Adventure, book: Book) {
  adventure.remember(BOOK, book as unknown as Note);
  adventure.news('cooking', { book } as unknown as Note);
}
const itemsOf = (mix: readonly ItemId[]): Items => { const items: Items = {}; for (const one of mix) items[one] = (items[one] ?? 0) + 1; return items; };
const near = (fire: Thing, player: Player) => Math.hypot(fire.x - player.x, fire.z - player.z) <= USE_REACH + USE_SLACK;

/** A page of a recipe from this place that nobody knows yet, at random. For bosses, chests and other finds. Returns what it was, or null if there is none left. */
export function findPage(adventure: Adventure, from: PageFrom): DishId | null {
  const book = bookOf(adventure), left = DISH_IDS.filter(id => DISHES[id].page === from && !book.made.includes(id) && !book.pages.includes(id));
  const dish = left[Math.floor(adventure.random() * left.length)];
  if (!dish) return null;
  writeBook(adventure, { ...book, pages: [...book.pages, dish] });
  adventure.news('cooking', { page: dish });
  return dish;
}

/** Somebody made this dish. Returns whether it is new, and then the book has it from now on. */
export function madeDish(adventure: Adventure, dish: DishId): boolean {
  const book = bookOf(adventure), first = !book.made.includes(dish);
  if (first) writeBook(adventure, { ...book, made: [...book.made, dish] });
  return first;
}

// ---- the kitchen and the cooking level, see rules/buffs.ts ----
const HOME = 'cooking:kitchen', skillNote = (adventure: Adventure, player: Player) => `cooking:skill:${adventure.key(player)}`;
export const kitchenOf = (adventure: Adventure): Kitchen => ({ ...FIRST_KITCHEN, ...(adventure.recall(HOME) as Partial<Kitchen> | undefined) });
export function writeKitchen(adventure: Adventure, kitchen: Kitchen) { adventure.remember(HOME, { ...kitchen }); adventure.news('cooking', { kitchen: { ...kitchen } }); }
export const skillOf = (adventure: Adventure, player: Player) => Number(adventure.recall(skillNote(adventure, player)) ?? 0);
export function writeSkill(adventure: Adventure, player: Player, xp: number) { adventure.remember(skillNote(adventure, player), xp); adventure.news('cooking', { skill: xp }, player); }
/** The next step of the station or the tools, for everyone. */
function improve(adventure: Adventure, player: Player, fire: Thing, track: keyof Kitchen) {
  const kitchen = kitchenOf(adventure), step = TRACKS[track][kitchen[track] + 1];
  if (!step || isDown(adventure, player) || !near(fire, player) || !adventure.take(player, step.needs)) return;
  writeKitchen(adventure, { ...kitchen, [track]: kitchen[track] + 1 });
  adventure.say(player, `${step.name}: ${step.does}`);
}
/** The plain ingredient that something counts as in the pot, or null for what doesn't belong in there. */
const plainOf = (item: unknown): Ingredient | null => (isIngredient(item) ? item : KITCHEN.on && isItemId(item) ? FINE[item]?.as ?? null : null);

function start(adventure: Adventure, player: Player, fire: Thing, items: ItemId[], spices: SpiceId[]) {
  const mix = items.map(item => plainOf(item)!);
  const dish = dishOf(mix);
  if (dish && DISHES[dish].chopped) return;
  if (fire.state.mix || isDown(adventure, player) || !near(fire, player) || !adventure.take(player, itemsOf([...items, ...spices]))) return;
  // Whatever happens until it is done, nothing is lost.
  adventure.remember(potOf(adventure, player), [...items, ...spices]);
  jobsIn(adventure).set(fire.id, { player, mix, items, spices });
  adventure.change(fire, { mix: mix.join(), dish: dish ?? '', until: adventure.now + COOK_MS, by: player.id });
}
function finish(adventure: Adventure, fire: Thing) {
  const job = jobsIn(adventure).get(fire.id);
  jobsIn(adventure).delete(fire.id);
  adventure.change(fire, { mix: '', dish: '', until: 0 });
  if (!job) return;
  const { player, mix, items, spices } = job, dish = dishOf(mix), book = bookOf(adventure), first = dish !== null && madeDish(adventure, dish), key = mixKey(mix);
  adventure.remember(potOf(adventure, player), null);
  const kitchen = kitchenOf(adventure), many = KITCHEN.on ? dishesIn(kitchen) : 1;
  adventure.give(player, dish ? { [dish]: many } : itemsOf([...items, ...spices]));
  let more: { plate: Plate; many: number; up?: number } | null = null;
  if (KITCHEN.on && dish) {
    const xp = skillOf(adventure, player), level = levelOf(xp), well = adventure.random() < chanceOf(spices, level, kitchen), plate = plateOf(items, spices, level, well), next = xp + learns(first, spices.length, starsOf(items));
    addPlates(adventure, player, dish, plate, many);
    writeSkill(adventure, player, next);
    more = { plate, many, ...(levelOf(next) > level && { up: levelOf(next) }) };
  }
  if (!dish && !book.tried.includes(key)) writeBook(adventure, { ...book, tried: [...book.tried, key] });
  adventure.news('cooking', { done: { fire: fire.id, dish, first, pair: dish ? null : pairOf(mix, book.made), ...more } } as unknown as Note, player);
}

export const cooking: Feature = {
  gear: true,
  // A pot that was on the fire when the world stopped goes out. Its cook gets everything back below.
  open(adventure) { for (const fire of adventure.thingsOf('cooking_fire')) if (fire.state.mix) adventure.change(fire, { mix: '', dish: '', until: 0 }); },
  joined(adventure, player) {
    adventure.news('cooking', { book: bookOf(adventure) } as unknown as Note, player);
    if (KITCHEN.on) { adventure.news('cooking', { kitchen: kitchenOf(adventure) }, player); adventure.news('cooking', { skill: skillOf(adventure, player) }, player); }
    const pot = adventure.recall(potOf(adventure, player));
    if (!Array.isArray(pot)) return;
    adventure.remember(potOf(adventure, player), null);
    adventure.give(player, itemsOf(pot.filter(isItemId)));
  },
  left(adventure, player) {
    for (const [id, job] of jobsIn(adventure)) if (job.player === player) { const fire = adventure.things.get(id); if (fire) finish(adventure, fire); }
  },
  step(adventure) {
    const { now } = adventure;
    for (const id of jobsIn(adventure).keys()) { const fire = adventure.things.get(id); if (fire && now >= Number(fire.state.until)) finish(adventure, fire); }
  },
  useItem: { cooking_fire: (adventure, player, at) => putStand(adventure, player, 'cooking_fire', at) },
  use: { cooking_fire: (adventure, player, fire) => adventure.news('cooking', { open: fire.id }, player) },
  /** { fire, mix } cooks, with spices if the kitchen has room for them. { fire, improve } takes the next step of the station or the tools. */
  ask(adventure, player, { fire: id, mix, spices = [], improve: track }) {
    const fire = typeof id === 'number' ? adventure.things.get(id) : undefined;
    if (fire?.kind !== 'cooking_fire') return;
    if (KITCHEN.on && isTrack(track)) { improve(adventure, player, fire, track); return; }
    if (!Array.isArray(mix) || mix.length !== POT || !mix.every(item => plainOf(item) !== null)) return;
    const added = KITCHEN.on && Array.isArray(spices) ? spices.filter(isSpice).slice(0, spicesIn(kitchenOf(adventure))) : [];
    start(adventure, player, fire, mix as ItemId[], added);
  },
};
