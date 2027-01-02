// The cooking station: three ingredients go in, and some mixes make a dish. Everyone shares one recipe book, which fills up as people find mixes that work.
// A mix that doesn't work gives its ingredients back, and the book writes down that it was tried. The station grows in its place, see rules/station.ts, and then takes more kinds of dishes.
import type { Adventure, Note } from '../adventure';
import { chestsBy, stockOf, takeWith } from './storage';
import { LEAVE_REACH, PLAYER_RADIUS, USE_SLACK } from '../config';
import { isSaltCount, mostAt, oddsOf, SALT, TEACHES, type Skill } from '../cooks';
import { cookOf, KNACK, levelAt, type KnackId } from '../professions';
import { COOK_MS, DISH_IDS, DISHES, dishOf, EMPTY_BOOK, FLIP, inVersion, isDishId, isIngredient, isOnMenu, isPart, isPlain, isPlatter, isRareDish, mixKey, pairOf, plainPart, POT, VERSIONS, versionOf, type Book, type DishId, type PageFrom, type Part, type Plain, type Version } from '../dishes';
import type { FoodId } from '../food';
import { listItems, type ItemId, type Items } from '../items';
import type { Land } from '../land';
import { BASICS, bookSpot, WITH_STEP } from '../recipe-book';
import type { Spot } from '../spots';
import { goTogether, isSpice, seasonOf, TRICKS, type Season, type Seasoned, type SpiceId } from '../spices';
import { along, beside, can, spicesAt, STATION, stepOf, type How } from '../station';
import { farFrom, nearestOn, solidRadius, thingInfo, type Thing } from '../things';
import type { Named, Player } from '../world';
import { isDown } from './combat';
import type { BossKind as AnyBoss } from './bosses/boss';
import { benchSpot, putStand } from './crafting';
import type { Feature } from './feature';
import { keepsGhost } from './ghost-cook';
import { madeNewDish } from './levels';
import { season, tellSeasoned } from './seasoned';
import { hasKnack } from './skills';
import { ruinOf } from './ruin';
import { hasCook } from '../cook';
import { anyoneCooks, knowsCooking, mayCook } from './cook-stage';

/** The bosses whose pages there are. */
type BossKind = Exclude<AnyBoss, 'knightshift' | 'snufferer'>;
export type CookingNews =
  | { open: number }
  | { book: Book }
  /** Everyone's recipe book is full, so a golden ladle hangs in every pot. won: just now. */
  | { ladle: boolean; won?: true }
  /** To someone who has the recipe book. read: they opened it just now, for the first time or again. */
  | { has: true; read?: 'first' | 'again' }
  /** To each person: what they have learned about cooking. level: the one that they have just reached. */
  | { learned: number; level?: number; found?: true }
  /** To whoever cooked. dish: null when the mix gave nothing. item: what went into the bag, the best of them, and how many in all. of: how many came out in each version. pair: two of them that do go together. */
  | { done: { fire: number; dish: DishId | null; item: ItemId | null; many: number; of: { readonly [V in Version]?: number }; season: Season | null; /** What came back out of the pot because of the cook's level. */ back: Items; first: boolean; /** What this person got for making it for the first time themselves, or 0. */ xp: number; pair: Plain[] | null } }
  /** To each person: the spices on the dishes in their bag. */
  | { seasoned: Seasoned }
  /** To everyone who can cook, as they share the book: a page of a recipe turned up. by: the friend who found it. Without it, it is this person's own find. */
  | { page: DishId; by?: number }
  /** To everyone who can cook: a station has grown. */
  | { grown: { fire: number; step: number } };

const BOOK = 'cooking:book', LADLE_WON = 'cooking:ladle', hasOf = (adventure: Adventure, player: Player) => `cooking:has:${adventure.key(player)}`, skillAt = (adventure: Adventure, player: Named) => `cooking:skill:${adventure.key(player)}`, PACKED = 'cooking:packed', potOf = (adventure: Adventure, player: Player) => `cooking:pot:${adventure.key(player)}`;
interface Job { player: Player; mix: Part[]; spices: readonly SpiceId[]; /** How much spirit salt is on each dish. */ salt: number; /** How large the batch is. */ times: number; /** It was flipped in the pan at the right moment, once for all that is in it. */ well?: boolean }
/** Who cooks at which fire, in each world. Only the pot's contents are saved. */
const jobs = new WeakMap<Adventure, Map<number, Job>>();
const jobsIn = (adventure: Adventure) => { let all = jobs.get(adventure); if (!all) jobs.set(adventure, all = new Map()); return all; };

/** Not in any dish that came later either. */
const worksNot = (key: string) => !dishOf(key.split(',').filter(isPlain));
export function bookOf(adventure: Adventure): Book {
  const note = adventure.recall(BOOK) as Partial<Book> | undefined;
  return note ? { made: (note.made ?? []).filter(isOnMenu), pages: (note.pages ?? []).filter(isOnMenu), tried: (note.tried ?? []).filter(worksNot) } : EMPTY_BOOK;
}
export function writeBook(adventure: Adventure, book: Book) {
  // What left the kitchen stays written down, in case it ever comes back.
  const was = (adventure.recall(BOOK) ?? {}) as Partial<Book>, gone = (ids: readonly DishId[] = []) => ids.filter(id => isDishId(id) && !isOnMenu(id));
  adventure.remember(BOOK, { ...book, made: [...book.made, ...gone(was.made)], pages: [...book.pages, ...gone(was.pages)] } as unknown as Note);
  adventure.news('cooking', { book } as unknown as Note);
  if (!hasLadle(adventure) && isFull(book)) { adventure.remember(LADLE_WON, true); adventure.news('cooking', { ladle: true }); tellCooks(adventure, { ladle: true, won: true }); }
}
/** News that would tell of cooking whoever hasn't done the cook's quest yet. */
function tellCooks(adventure: Adventure, news: CookingNews) { for (const player of adventure.players.values()) if (knowsCooking(adventure, player)) adventure.news('cooking', news as unknown as Note, player); }
const isFull = ({ made }: Book) => DISH_IDS.every(id => made.includes(id));
/** Once won it stays, also when the game gets new dishes later. */
export const hasLadle = (adventure: Adventure) => adventure.recall(LADLE_WON) === true;
/** For pages made to try it. */
export function loseLadle(adventure: Adventure) { adventure.remember(LADLE_WON, null); adventure.news('cooking', { ladle: false }); }
/** Whatever can lie on a fire. */
export type Put = Part | SpiceId | typeof SALT.item;
export const itemsOf = (parts: readonly Put[]): Items => { const items: Items = {}; for (const one of parts) items[one] = (items[one] ?? 0) + 1; return items; };
const near = ({ land }: Adventure, fire: Thing, player: Player) => farFrom(fire, player) <= LEAVE_REACH + USE_SLACK && land.reaches(player, fire);

/** A page of a recipe from this place that nobody knows yet, at random. For bosses, chests and other finds. by: who found it. Returns what it was, or null if there is none left, or if none of those who found it on their way can cook yet. What a boss had is never lost like that. */
export function findPage(adventure: Adventure, from: PageFrom, ...by: readonly Player[]): DishId | null {
  // Nobody hears of recipes before the cook in the Hollow has taught somebody. What a boss had waits until then.
  if (!anyoneCooks(adventure)) {
    if (from !== 'forest' && from !== 'hollow' && from !== 'mountain') adventure.remember(KEPT, [...keptPages(adventure), from]);
    return null;
  }
  if (by.length && (from === 'forest' || from === 'hollow' || from === 'mountain') && !by.some(player => knowsCooking(adventure, player))) return null;
  const left = unknown(adventure).filter(id => DISHES[id].page === from);
  return foundPage(adventure, left[Math.floor(adventure.random() * left.length)], ...by);
}
const KEPT = 'cooking:kept-pages', keptPages = (adventure: Adventure) => { const kept = adventure.recall(KEPT); return Array.isArray(kept) ? kept as PageFrom[] : []; };
/** Those that bosses had before anyone could cook. by: who can now. */
export function findKeptPages(adventure: Adventure, by: Player) {
  const kept = keptPages(adventure);
  if (!kept.length) return;
  adventure.remember(KEPT, null);
  for (const from of kept) findPage(adventure, from, by);
}
const OWES = 'cooking:owes';
/** The page of a boss. Whoever has no station yet couldn't do anything with it, so then it comes with the first one. Where there is a cook, `findPage` keeps it for the riddle instead. */
export function bossPage(adventure: Adventure, boss: BossKind, by: readonly Player[]) { if (hasCook(adventure.land.map) || adventure.thingsOf('cooking_fire').length) findPage(adventure, boss, ...by); else adventure.remember(OWES, [...owed(adventure), boss]); }
const owed = (adventure: Adventure): BossKind[] => { const note = adventure.recall(OWES); return Array.isArray(note) ? (note as BossKind[]) : []; };
const unknown = (adventure: Adventure) => { const book = bookOf(adventure); return DISH_IDS.filter(id => !book.made.includes(id) && !book.pages.includes(id)); };
/** A page that somebody gives away: first of a mix that no page in the world tells of, and then of one that people find while they explore. What bosses have stays theirs. null too if `by` can't cook yet. */
export function anyPage(adventure: Adventure, by?: Player): DishId | null {
  if (by && !knowsCooking(adventure, by)) return null;
  const left = unknown(adventure).filter(id => !isPlatter(id));
  return foundPage(adventure, left.find(id => !DISHES[id].page) ?? left.find(id => DISHES[id].page === 'forest' || DISHES[id].page === 'hollow' || DISHES[id].page === 'mountain'), ...(by ? [by] : []));
}
function foundPage(adventure: Adventure, dish: DishId | undefined, ...by: readonly Player[]): DishId | null {
  if (!dish) return null;
  const book = bookOf(adventure);
  writeBook(adventure, { ...book, pages: [...book.pages, dish] });
  for (const player of adventure.players.values()) if (knowsCooking(adventure, player)) adventure.news('cooking', { page: dish, ...adventure.finderFor(player, by) } satisfies CookingNews, player);
  return dish;
}

export const hasBook = (adventure: Adventure, player: Player) => adventure.recall(hasOf(adventure, player)) === true;
/** Puts these into the book, unless they are in it. */
function addPages(adventure: Adventure, pages: readonly DishId[]) {
  const book = bookOf(adventure), more = pages.filter(id => !book.made.includes(id) && !book.pages.includes(id));
  if (more.length) writeBook(adventure, { ...book, pages: [...book.pages, ...more] });
}
/** This person has the recipe book from now on, with the easy dishes in it. Returns whether that is new. */
export function giveBook(adventure: Adventure, player: Player): boolean {
  if (adventure.recall(hasOf(adventure, player))) return false;
  addPages(adventure, BASICS);
  adventure.remember(hasOf(adventure, player), true);
  handBook(adventure, player);
  return true;
}
/** The book is a thing of their own in the bag. People who had read it before that was so get it too. */
function handBook(adventure: Adventure, player: Player) { if (hasBook(adventure, player) && !adventure.bag(player).recipe_book) adventure.give(player, { recipe_book: 1 }); }
/** Puts the book beside the ruin, also in worlds from before there was one. Where there is a cook, it comes from them. */
function layBook(adventure: Adventure) {
  if (hasCook(adventure.land.map)) { for (const book of adventure.thingsOf('recipe_book')) adventure.remove(book); return; }
  const ruin = ruinOf(adventure.thingsOf('ruin'));
  if (!ruin || [...adventure.thingsOf('recipe_book')].length) return;
  const at = bookSpot(adventure.land, ruin);
  if (!at) return;
  adventure.clearGround(at.x, at.z);
  adventure.add('recipe_book', at.x, at.z);
}

export function skillOf(adventure: Adventure, player: Named): Skill {
  const note = adventure.recall(skillAt(adventure, player)) as Partial<Skill> | undefined;
  return { learned: Number(note?.learned) || 0, made: (note?.made ?? []).filter(isDishId) };
}
/** found: this was their first dish. */
export function setSkill(adventure: Adventure, player: Player, to: Skill, found = false) {
  const { learned } = skillOf(adventure, player), before = levelAt('cooking', learned), level = levelAt('cooking', to.learned);
  adventure.remember(skillAt(adventure, player), to as unknown as Note);
  adventure.news('cooking', { learned: to.learned, ...(level > before && { level }), ...(found && { found }) }, player);
}

/** This person made this dish, or so many of it at once, and learns from each. first: whether it is new to everyone, and then the book has it from now on. xp: what they got if it is new to them. */
export function madeDish(adventure: Adventure, player: Player, dish: DishId, times = 1): { first: boolean; xp: number } {
  const { learned, made } = skillOf(adventure, player), own = made.includes(dish);
  setSkill(adventure, player, { learned: learned + (own ? TEACHES.again : TEACHES.first) + (times - 1) * TEACHES.again, made: own ? made : [...made, dish] }, learned === 0);
  const book = bookOf(adventure), first = !book.made.includes(dish);
  if (first) writeBook(adventure, { ...book, made: [...book.made, dish] });
  return { first, xp: own ? 0 : madeNewDish(adventure, player) };
}

/** On pages made to try it, every dish comes out delicious. */
const lucky = new WeakSet<Adventure>();
export const alwaysBoost = (adventure: Adventure, on: boolean) => { if (on) lucky.add(adventure); else lucky.delete(adventure); };
/** What comes out: the dish, now and then a tasty one, and very rarely a delicious one. More often the further the station has grown and the better its cook, and after a flip at the right moment or a salad chopped on the beat (`well`). */
export function luckOf(adventure: Adventure, player: Named, fire: Thing, dish: DishId, { well = false, spices = 0, salt = 0 }: { well?: boolean | undefined; spices?: number; salt?: number } = {}): FoodId {
  const best = () => (hasKnack(adventure, player, 'exquisite') && adventure.random() < KNACK.cook.exquisite ? 'exquisite' : 'delicious');
  if (lucky.has(adventure)) return inVersion(dish, best());
  const { learned } = skillOf(adventure, player), { tasty, delicious } = oddsOf(stepOf(fire), learned, hasLadle(adventure), { well, spices, salt }), roll = adventure.random();
  return inVersion(dish, roll < delicious ? best() : isRareDish(dish) || roll < delicious + tasty ? 'tasty' : 'plain');
}

/** What a cook's level and knacks leave on a dish that came out like this, besides its spices. */
export function seasonBy(adventure: Adventure, cook: Named, item: FoodId, spices: readonly SpiceId[] = []): Season | undefined {
  const has = (id: KnackId) => hasKnack(adventure, cook, id);
  return seasonOf(spices, cookOf(skillOf(adventure, cook).learned).lasts + (has('slow_cooking') && versionOf(item) !== 'plain' ? KNACK.cook.slow * 100 : 0), has('strong_spices') ? KNACK.cook.strong * 100 : 0);
}
/** Whether a dish brings another one just like it. The two knacks for it add up. */
export const isDoubled = (adventure: Adventure, cook: Named) => { const helpings = (['another_one', 'third_helping'] as const).filter(id => hasKnack(adventure, cook, id)).length; return helpings > 0 && adventure.random() < helpings * KNACK.cook.another; };
export interface Made { /** Every dish that came out. */ came: FoodId[]; items: Items; /** What is on each dish that has anything on it. */ seasons: [FoodId, Season][]; /** What wasn't used up. */ back: Items }
/** What so many of a dish become, for whoever cooks them or whoever's ghost does. Each dish has its own luck. */
export function makes(adventure: Adventure, cook: Named, fire: Thing, { dish, mix, spices, salt, times = 1, well }: { dish: DishId; mix: readonly Part[]; spices: readonly SpiceId[]; salt: number; times?: number; well?: boolean | undefined }): Made {
  const made: Made = { came: [], items: {}, seasons: [], back: {} }, each = mix.every(isIngredient) ? 1 : 2, plants = mix.filter(isIngredient), { back } = cookOf(skillOf(adventure, cook).learned), saves = hasKnack(adventure, cook, 'saved_spices');
  const left = (one: Put) => { made.back[one] = (made.back[one] ?? 0) + 1; };
  for (let i = 0; i < times; i++) {
    const one = luckOf(adventure, cook, fire, dish, { well, spices: spices.length, salt }), many = each * (isDoubled(adventure, cook) ? 2 : 1), on = seasonBy(adventure, cook, one, spices);
    made.items[one] = (made.items[one] ?? 0) + many;
    for (let n = 0; n < many; n++) { made.came.push(one); if (on) made.seasons.push([one, on]); }
    if (plants.length && adventure.random() < back) left(plants[Math.floor(adventure.random() * plants.length)]!);
    if (saves && spices.length + salt > 0 && adventure.random() < KNACK.cook.saves) for (const put of [...spices, ...Array<Put>(salt).fill(SALT.item)]) left(put);
  }
  return made;
}

/** What someone has on the fire, by station, because they can cook at several at once. Older saves have one list without its station. */
function potsOf(adventure: Adventure, player: Player): Record<string, string[]> {
  const pots = adventure.recall(potOf(adventure, player));
  return Array.isArray(pots) ? { older: pots as string[] } : pots && typeof pots === 'object' ? { ...pots as Record<string, string[]> } : {};
}
function keepPot(adventure: Adventure, player: Player, fire: Thing, pot: string[] | null) {
  const pots = potsOf(adventure, player);
  if (pot) pots[fire.id] = pot; else delete pots[fire.id];
  adventure.remember(potOf(adventure, player), Object.keys(pots).length ? pots : null);
}

function start(adventure: Adventure, player: Player, fire: Thing, mix: Part[], spices: readonly SpiceId[], salt: number, where: How, wants: number) {
  const dish = dishOf(mix.map(plainPart)), step = stepOf(fire), how = dish ? DISHES[dish].how : where, times = dish ? Math.max(1, Math.min(wants, mostAt(step, skillOf(adventure, player).learned))) : 1;
  if (how === 'board' || !can(step, how) || spices.length > spicesAt(step) || !goTogether(spices, hasKnack(adventure, player, 'two_tricks') ? TRICKS.most : TRICKS.first) || (how !== 'oven' && !mix.every(isIngredient))) return;
  const once = [...mix, ...spices], salts = Array<Put>(salt).fill(SALT.item), all = Array.from({ length: times }, (): Put[] => [...once, ...salts]).flat();
  if (fire.state.mix || isDown(adventure, player) || !near(adventure, fire, player) || !takeWith(adventure, player, itemsOf(all), chestsBy(adventure.land, fire))) return;
  const { quick } = cookOf(skillOf(adventure, player).learned);
  // Whatever happens until it is done, nothing is lost.
  keepPot(adventure, player, fire, all);
  jobsIn(adventure).set(fire.id, { player, mix, spices, salt, times });
  adventure.change(fire, { mix: once.join(), dish: dish ?? '', how, quick, until: adventure.now + COOK_MS / quick, by: player.id });
}
/** Its cook flipped the pan. Only the right moment changes anything, and only once. */
function flip(adventure: Adventure, player: Player, fire: Thing) {
  const job = jobsIn(adventure).get(fire.id), quick = Number(fire.state.quick) || 1, off = adventure.now - Number(fire.state.until) + (COOK_MS - FLIP.at) / quick;
  if (job?.player === player && fire.state.how === 'pan' && off >= -FLIP.good - FLIP.slack && off <= FLIP.good + FLIP.slack) job.well = true;
}
function finish(adventure: Adventure, fire: Thing) {
  const job = jobsIn(adventure).get(fire.id);
  jobsIn(adventure).delete(fire.id);
  adventure.change(fire, { mix: '', dish: '', until: 0 });
  if (!job) return;
  const { player, mix, spices, salt, times } = job, plain = mix.map(plainPart), dish = dishOf(plain), book = bookOf(adventure), { first, xp } = dish ? madeDish(adventure, player, dish, times) : { first: false, xp: 0 }, key = mixKey(plain);
  const { came, items: out, seasons, back } = dish ? makes(adventure, player, fire, { dish, mix, spices, salt, times, well: job.well }) : { came: [], items: {}, seasons: [], back: {} };
  const of: { [V in Version]?: number } = {};
  for (const one of came) of[versionOf(one)] = (of[versionOf(one)] ?? 0) + 1;
  const item = VERSIONS.flatMap(version => came.filter(one => versionOf(one) === version))[0] ?? null, best = item && seasons.find(([one]) => one === item)?.[1];
  keepPot(adventure, player, fire, null);
  adventure.give(player, dish ? out : itemsOf([...mix, ...spices, ...Array<Put>(salt).fill(SALT.item)]));
  for (const [one, on] of seasons) season(adventure, player, one, [on]);
  if (listItems(back).length) adventure.give(player, back);
  if (dish) keepsGhost(adventure, player, fire, { dish, mix, spices, salt });
  if (!dish && !book.tried.includes(key)) writeBook(adventure, { ...book, tried: [...book.tried, key] });
  adventure.news('cooking', { done: { fire: fire.id, dish, item, many: came.length, of, season: best ?? null, back, first, xp, pair: dish ? null : pairOf(plain, book.made) } }, player);
}

// ---- how it grows ----

/** Whether a station of this step has room here. fire: the one that stands here already. The browser asks too, to say so before anyone tries. */
export function hasRoom(land: Land, at: Spot, step: number, fire?: Thing): boolean {
  const points = along(at, step), clear = (p: Spot) => land.isFree(p.x, p.z, 0.45);
  // Itself is never in its way.
  if (fire) land.deleteThing(fire.id);
  const free = points.every(clear);
  if (fire) land.putThing(fire);
  return free && [...land.things.values()].every(t => t === fire || t.kind === 'loot' || thingInfo(t.kind).grid === 'floor' || points.every(p => { const n = nearestOn(t, p); return Math.hypot(n.x - p.x, n.z - p.z) > 0.55 + solidRadius(t); }));
}
/** Why it can't grow yet, or null when it can. */
export type NotYet = 'grown' | 'dishes' | 'items' | 'room' | 'busy';
export function whyNotGrow(land: Land, fire: Thing, bag: Readonly<Items>, made: number): NotYet | null {
  const next = STATION[stepOf(fire)];
  if (!next) return 'grown';
  if (made < next.dishes) return 'dishes';
  if (listItems(next.needs).some(([item, many]) => (bag[item] ?? 0) < many)) return 'items';
  if (fire.state.mix) return 'busy';
  return hasRoom(land, fire, stepOf(fire) + 1, fire) ? null : 'room';
}
/** Whoever stands where it is now steps in front of it, and nothing tall grows through it. */
function settle(adventure: Adventure, fire: Thing) {
  for (const p of along(fire, stepOf(fire))) adventure.clearGround(p.x, p.z);
  for (const player of adventure.players.values()) if (farFrom(fire, player) < solidRadius(fire) + PLAYER_RADIUS) {
    const to = [1.25, 1.6, -1.6].map(ahead => beside(fire, 0, ahead)).find(p => adventure.land.isFree(p.x, p.z));
    if (to) adventure.moveTo(player, to.x, to.z);
  }
}
function grow(adventure: Adventure, player: Player, fire: Thing) {
  const step = stepOf(fire) + 1;
  const chests = chestsBy(adventure.land, fire);
  if (isDown(adventure, player) || !near(adventure, fire, player) || whyNotGrow(adventure.land, fire, stockOf(adventure.bag(player), chests), bookOf(adventure).made.length) || !takeWith(adventure, player, STATION[step - 1]!.needs, chests)) return;
  adventure.change(fire, { step });
  settle(adventure, fire);
  addPages(adventure, WITH_STEP.slice(0, step).flat());
  tellCooks(adventure, { grown: { fire: fire.id, step } });
}

/** Steps of stations that somebody packed up, the furthest first. In the bag they are all the same item. */
const packedIn = (adventure: Adventure) => ((adventure.recall(PACKED) ?? []) as number[]);
export function packed(adventure: Adventure, fire: Thing) { if (stepOf(fire) > 1) adventure.remember(PACKED, [...packedIn(adventure), stepOf(fire)].sort((a, b) => b - a)); }
function put(adventure: Adventure, player: Player, at: Spot) {
  const [step = 1, ...rest] = packedIn(adventure), spot = benchSpot(adventure.land, adventure.players.values(), at.x, at.z, 'cooking_fire');
  if (step > 1 && spot && !hasRoom(adventure.land, spot, step)) { adventure.say(player, `Your ${STATION[step - 1]!.name} needs more open ground than this.`); return; }
  const before = new Set(adventure.thingsOf('cooking_fire').map(t => t.id));
  putStand(adventure, player, 'cooking_fire', at);
  if (owed(adventure).length && adventure.thingsOf('cooking_fire').length) { for (const boss of owed(adventure)) findPage(adventure, boss, player); adventure.remember(OWES, null); }
  const fire = step > 1 ? adventure.thingsOf('cooking_fire').find(t => !before.has(t.id)) : undefined;
  if (!fire) return;
  adventure.remember(PACKED, rest);
  adventure.change(fire, { step });
  settle(adventure, fire);
}

export const cooking: Feature = {
  gear: true,
  // A pot that was on the fire when the world stopped goes out. Its cook gets everything back below.
  open(adventure) {
    layBook(adventure);
    if (isFull(bookOf(adventure))) adventure.remember(LADLE_WON, true);
    for (const fire of adventure.thingsOf('cooking_fire')) if (fire.state.mix) adventure.change(fire, { mix: '', dish: '', until: 0 });
  },
  joined(adventure, player) {
    handBook(adventure, player);
    adventure.news('cooking', { ladle: hasLadle(adventure) }, player);
    adventure.news('cooking', { book: bookOf(adventure) } as unknown as Note, player);
    if (adventure.recall(hasOf(adventure, player))) adventure.news('cooking', { has: true }, player);
    adventure.news('cooking', { learned: skillOf(adventure, player).learned }, player);
    tellSeasoned(adventure, player);
    const pot = Object.values(potsOf(adventure, player)).flat();
    if (!pot.length) return;
    adventure.remember(potOf(adventure, player), null);
    adventure.give(player, itemsOf(pot.filter((one): one is Put => isPart(one) || isSpice(one) || one === SALT.item)));
  },
  left(adventure, player) {
    for (const [id, job] of jobsIn(adventure)) if (job.player === player) { const fire = adventure.things.get(id); if (fire) finish(adventure, fire); }
  },
  step(adventure) {
    const { now } = adventure;
    for (const id of jobsIn(adventure).keys()) { const fire = adventure.things.get(id); if (fire && now >= Number(fire.state.until)) finish(adventure, fire); }
  },
  useItem: { cooking_fire: put },
  use: {
    // Whoever never came past the book by the ruin has it from their first cooking station.
    cooking_fire(adventure, player, fire) { if (!mayCook(adventure, player)) return; if (giveBook(adventure, player)) adventure.news('cooking', { has: true }, player); addPages(adventure, WITH_STEP.slice(0, stepOf(fire)).flat()); adventure.news('cooking', { open: fire.id }, player); },
    recipe_book: (adventure, player) => adventure.news('cooking', { has: true, read: giveBook(adventure, player) ? 'first' : 'again' }, player),
  },
  /** { fire, mix } cooks, with a list of spices as `season`, so much spirit `salt` on each dish, `times` for a batch of that many, and `where` for a mix that may be nothing: what is a dish always goes where that is made. { flip } flips what is in its pan. { grow } makes that station grow by a step. */
  ask(adventure, player, { fire: id, mix, season: with_, salt = 0, grow: which, where, times, flip: pan }) {
    if (!knowsCooking(adventure, player)) return;
    const at = (what: unknown) => { const thing = typeof what === 'number' ? adventure.things.get(what) : undefined; return thing?.kind === 'cooking_fire' ? thing : undefined; };
    // Pages from before there were three kinds of spice send just one.
    const spices: unknown[] = with_ === undefined ? [] : Array.isArray(with_) ? with_ : [with_];
    const fire = at(id), grows = at(which), fries = at(pan);
    if (grows) grow(adventure, player, grows);
    else if (fries) flip(adventure, player, fries);
    else if (fire && Array.isArray(mix) && mix.length === POT && mix.every(isPart) && spices.every(isSpice) && isSaltCount(salt)) start(adventure, player, fire, mix, spices, salt, where === 'pan' || where === 'oven' ? where : 'pot', Number.isInteger(times) ? times as number : 1);
  },
};
