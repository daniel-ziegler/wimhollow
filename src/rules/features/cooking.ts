// The cooking fire: three ingredients go in, and some mixes make a dish. Everyone shares one recipe book, which fills up as people find mixes that work.
// A mix that doesn't work gives its ingredients back, and the book writes down that it was tried.
import type { Adventure, Note } from '../adventure';
import { USE_REACH, USE_SLACK } from '../config';
import { COOK_MS, DISH_IDS, DISHES, dishOf, EMPTY_BOOK, isDishId, isIngredient, mixKey, pairOf, POT, type Book, type DishId, type Ingredient, type PageFrom } from '../dishes';
import type { Items } from '../items';
import type { Thing } from '../things';
import type { Player } from '../world';
import { isDown } from './combat';
import { putStand } from './crafting';
import type { Feature } from './feature';

export type CookingNews =
  | { open: number }
  | { book: Book }
  /** To whoever cooked. dish: null when the mix gave nothing. pair: two of them that do go together. */
  | { done: { fire: number; dish: DishId | null; first: boolean; pair: Ingredient[] | null } }
  /** To everyone: a page of a recipe turned up. */
  | { page: DishId };

const BOOK = 'cooking:book', potOf = (adventure: Adventure, player: Player) => `cooking:pot:${adventure.key(player)}`;
interface Job { player: Player; mix: Ingredient[] }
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
const itemsOf = (mix: readonly Ingredient[]): Items => { const items: Items = {}; for (const one of mix) items[one] = (items[one] ?? 0) + 1; return items; };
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

function start(adventure: Adventure, player: Player, fire: Thing, mix: Ingredient[]) {
  const dish = dishOf(mix);
  if (dish && DISHES[dish].chopped) return;
  if (fire.state.mix || isDown(adventure, player) || !near(fire, player) || !adventure.take(player, itemsOf(mix))) return;
  // Whatever happens until it is done, nothing is lost.
  adventure.remember(potOf(adventure, player), mix);
  jobsIn(adventure).set(fire.id, { player, mix });
  adventure.change(fire, { mix: mix.join(), dish: dish ?? '', until: adventure.now + COOK_MS, by: player.id });
}
function finish(adventure: Adventure, fire: Thing) {
  const job = jobsIn(adventure).get(fire.id);
  jobsIn(adventure).delete(fire.id);
  adventure.change(fire, { mix: '', dish: '', until: 0 });
  if (!job) return;
  const { player, mix } = job, dish = dishOf(mix), book = bookOf(adventure), first = dish !== null && madeDish(adventure, dish), key = mixKey(mix);
  adventure.remember(potOf(adventure, player), null);
  adventure.give(player, dish ? { [dish]: 1 } : itemsOf(mix));
  if (!dish && !book.tried.includes(key)) writeBook(adventure, { ...book, tried: [...book.tried, key] });
  adventure.news('cooking', { done: { fire: fire.id, dish, first, pair: dish ? null : pairOf(mix, book.made) } }, player);
}

export const cooking: Feature = {
  gear: true,
  // A pot that was on the fire when the world stopped goes out. Its cook gets everything back below.
  open(adventure) { for (const fire of adventure.thingsOf('cooking_fire')) if (fire.state.mix) adventure.change(fire, { mix: '', dish: '', until: 0 }); },
  joined(adventure, player) {
    adventure.news('cooking', { book: bookOf(adventure) } as unknown as Note, player);
    const pot = adventure.recall(potOf(adventure, player));
    if (!Array.isArray(pot)) return;
    adventure.remember(potOf(adventure, player), null);
    adventure.give(player, itemsOf(pot.filter(isIngredient)));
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
  /** { fire, mix } cooks. */
  ask(adventure, player, { fire: id, mix }) {
    const fire = typeof id === 'number' ? adventure.things.get(id) : undefined;
    if (fire?.kind === 'cooking_fire' && Array.isArray(mix) && mix.length === POT && mix.every(isIngredient)) start(adventure, player, fire, mix);
  },
};
