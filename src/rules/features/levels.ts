// XP, levels and shrines, in worlds with gear. Everything people do gives a little XP. With enough of it, a shrine that they haven't used yet takes them up a level.
// XP is only ever added up: a level is a shrine that someone has used, so what they have on top of it is never lost.
import type { Adventure } from '../adventure';
import { puzzleXp, WATCHED } from '../puzzle-xp';
import { isItemId, type RecipeId } from '../items';
import type { Thing } from '../things';
import type { Player } from '../world';
import type { Feature } from './feature';
import { BACK_AFTER_MS } from './gathering';
import { isIntro, isOnOwn } from './guide-steps';
import { BIOMES, shrineSpots } from './shrine-spots';

export const MOST_LEVEL = 10;
/** The XP that it takes to get from level 1 to 2, from 2 to 3 and so on. The first ones come quickly, and then each takes clearly more than the one before.
 * Tobias asked for 3 to 4 times as much in all as before, with the first two about the same. `npm run balance:xp` measures how much hunting gives.
 * Whoever changes this has to keep everyone's share of their next level: put the old numbers into a line of `LONGER`. */
const TAKES = [60, 150, 350, 750, 1450, 2500, 4100, 6700, 10_600] as const;
/** The XP that it takes to get from this level to the next. */
export const xpFor = (level: number): number => TAKES[level - 1] ?? TAKES.at(-1)!;
/** All the XP that it takes to get to a level from the start. */
export const xpUpTo = (level: number): number => { let sum = 0; for (let l = 1; l < level; l++) sum += xpFor(l); return sum; };
/** What people do for it. */
export type XpFor = 'gather' | 'harvest' | 'fight' | 'puzzle' | 'make';
export const XP = {
  /** For whatever grows back, and for the rare ones. */
  gather: 1, rare: 10, harvest: 3,
  enemy: 5, bellstilt: 10, boss: 100,
  /** For everyone who had a hand in one of the easiest puzzles. Harder ones give more (puzzle-xp.ts), and everyone else who plays gets half. */
  solved: 50,
  /** The first of each piece that someone makes. */
  first: 10,
  /** The first of each dish that someone cooks. There are many more of those, and they come easier. */
  dish: 5,
} as const;
const RARE: readonly string[] = ['golden_acorn'];
/** One plant gives XP this often, in milliseconds. */
const HARVEST_MS = 5 * 60_000;
/** XP is written down at most this often, because the free plan counts every write. It also is when someone leaves or levels up. */
const SAVE_MS = 10_000;
/** Whoever is this close to a puzzle as it is solved had a hand in it, unless the puzzle says who did. */
const AT_PUZZLE = 9;
/** How close to a shrine someone has to be, with some room for a message that comes late. */
const REACH = 3.4;

/** To one person: how it stands with them. gain: what they just got. */
export interface LevelNews { xp: number; /** The names of the shrines they have used. */ used: string[]; gain?: number; /** On the longer first trail: it adds up unseen until the end of that. */ later?: true }
/** To everyone: someone went up a level at a shrine. */
export interface LevelUpNews { up: number; level: number; shrine: number }

interface Mine { xp: number; used: string[]; /** The XP that is written down, and when that was. */ saved: number; savedAt: number }
interface All { people: Map<string, Mine>; harvested: Map<number, number>; /** Puzzles that aren't solved yet, and who made a move in each. */ puzzles: Map<number, Set<string>>; lookedAt: number; later: boolean; /** The places of shrines are still being looked for. */ places: Generator<void, void> | null }
const worlds = new WeakMap<Adventure, All>();
const allOf = (adventure: Adventure): All => {
  let all = worlds.get(adventure);
  if (!all) worlds.set(adventure, all = { people: new Map(), harvested: new Map(), puzzles: new Map(), lookedAt: 0, later: false, places: null });
  return all;
};
function mineOf(adventure: Adventure, key: string): Mine {
  const { people } = allOf(adventure);
  let mine = people.get(key);
  if (!mine) {
    const saved = Number(adventure.recall(`levels:xp:${key}`) ?? 0), shrines = adventure.recall(`levels:shrines:${key}`), used = Array.isArray(shrines) ? shrines.map(String) : [];
    // Whoever leveled up while that took less keeps the level and begins at its start.
    people.set(key, mine = { xp: Math.max(saved, xpUpTo(levelWith(used))), used, saved, savedAt: -Infinity });
  }
  return mine;
}
/** What the levels took before, the oldest first. Never change these: they say how far someone in an older save was. */
const ONCE = { even: [60, 120, 180, 240, 300, 360, 420, 480, 540], steeper: [60, 130, 230, 400, 650, 950, 1300, 1700, 2200] } as const;
/** As much XP by the numbers `now` as this was by those of `then`: as far on the way to the same level, also for levels that still wait for a shrine. What is on top of the highest level stays as it is. */
function sameShare(xp: number, then: readonly number[], now: readonly number[]): number {
  let level = 0, over = xp, sum = 0;
  while (level < then.length && over >= then[level]!) { over -= then[level]!; sum += now[level]!; level++; }
  // A tiny bit more, because a share such as 59/60 may come out just below a whole number.
  return sum + (level < then.length ? Math.floor(over / then[level]! * now[level]! + 1e-6) : over);
}
/** Each once for each world, in this order, whenever levels began to take more. So whoever was ready for the next level, or halfway there, still is. The first is from when a level took 50 XP more than the one before. */
const LONGER: readonly { readonly note: string; readonly now: (xp: number) => number }[] = [
  { note: 'levels:longer', now: xp => Math.ceil(xp * 6 / 5) },
  { note: 'levels:steeper', now: xp => sameShare(xp, ONCE.even, ONCE.steeper) },
  { note: 'levels:steepest', now: xp => sameShare(xp, ONCE.steeper, TAKES) },
];
function keepShare(adventure: Adventure) {
  for (const { note, now } of LONGER) {
    if (adventure.recall(note)) continue;
    adventure.remember(note, true);
    for (const key of adventure.noted('levels:xp:')) { const xp = Number(adventure.recall(`levels:xp:${key}`) ?? 0); if (xp > 0) adventure.remember(`levels:xp:${key}`, now(xp)); }
  }
}
function save(adventure: Adventure, key: string, mine: Mine) {
  mine.savedAt = adventure.now;
  if (mine.xp === mine.saved) return;
  mine.saved = mine.xp;
  adventure.remember(`levels:xp:${key}`, mine.xp);
}
const levelWith = (used: readonly string[]) => Math.min(MOST_LEVEL, 1 + used.length);
/** Levels come once the longer first trail is over, for the world and for them. */
const isLater = (adventure: Adventure, player: Player) => isIntro(adventure) || isOnOwn(adventure, player);
const waited = new WeakSet<Player>();
const tell = (adventure: Adventure, player: Player, { xp, used }: Mine, gain?: number) => adventure.news('levels', { xp, used: [...used], ...(gain && { gain }), ...(isLater(adventure, player) && { later: true as const }) } satisfies LevelNews, player);

export const levelOf = (adventure: Adventure, player: Player): number => levelWith(mineOf(adventure, adventure.key(player)).used);
/** For pages made for trying: they are at least at this level, without any shrine. */
export function lift(adventure: Adventure, player: Player, level: number) {
  const mine = mineOf(adventure, adventure.key(player));
  while (levelWith(mine.used) < Math.min(level, MOST_LEVEL)) mine.used.push(`lifted${mine.used.length}`);
  mine.xp = Math.max(mine.xp, xpUpTo(levelWith(mine.used)));
  tell(adventure, player, mine);
}
/** How many pockets someone's board has: 2 to begin with, and one more for each level. */
export const pocketsOf = (adventure: Adventure, player: Player): number => 1 + levelOf(adventure, player);
/** Whether someone has the XP for their next level, and a shrine left for it. */
export function canLevelUp(adventure: Adventure, player: Player): boolean {
  if (!adventure.gear || isLater(adventure, player)) return false;
  const { xp, used } = mineOf(adventure, adventure.key(player)), level = levelWith(used);
  return level < MOST_LEVEL && xp >= xpUpTo(level + 1) && adventure.thingsOf('shrine').some(s => !used.includes(nameOf(s)));
}
/** Whether someone has leveled up at this shrine. */
export const hasUsed = (adventure: Adventure, player: Player, shrine: Thing): boolean => mineOf(adventure, adventure.key(player)).used.includes(nameOf(shrine));
/** Call this wherever someone earns XP. Without gear it does nothing, and on the longer first trail neither: that brought enough for three levels at once, so the first one meant nothing. */
export function gainXp(adventure: Adventure, player: Player, amount: number, _why: XpFor): void {
  if (!adventure.gear || !(amount > 0) || isLater(adventure, player)) return;
  const mine = mineOf(adventure, adventure.key(player));
  mine.xp += amount;
  // What comes only now and then is written down at once, or a restart of the world within the next seconds would take it back.
  if (amount >= XP.solved) save(adventure, adventure.key(player), mine);
  tell(adventure, player, mine, amount);
}
/** Someone made something. The first of each kind gives XP. */
export function madeFirst(adventure: Adventure, player: Player, recipe: RecipeId): void {
  if (!adventure.gear) return;
  const note = `levels:made:${adventure.key(player)}`, before = adventure.recall(note), made = Array.isArray(before) ? before : [];
  if (made.includes(recipe)) return;
  adventure.remember(note, [...made, recipe]);
  gainXp(adventure, player, XP.first, 'make');
}
/** Someone cooked a dish that they hadn't cooked before. Returns the XP that they see: none on the longer first trail, where it adds up unseen. */
export function madeNewDish(adventure: Adventure, player: Player): number {
  gainXp(adventure, player, XP.dish, 'make');
  return adventure.gear && !isLater(adventure, player) ? XP.dish : 0;
}
/** Someone picked what a plant or planter gives. The same one gives XP again only after a while. */
export function gainHarvestXp(adventure: Adventure, player: Player, plant: number): void {
  const { harvested } = allOf(adventure);
  if (adventure.now - (harvested.get(plant) ?? -Infinity) < HARVEST_MS) return;
  harvested.set(plant, adventure.now);
  gainXp(adventure, player, XP.harvest, 'harvest');
}
/** Call this for each move someone makes in a puzzle. Once its thing says `solved`, the XP comes by itself: the most for whoever made a move, and half of it for the others. */
export function madeMove(adventure: Adventure, player: Player, puzzle: Thing): void {
  if (adventure.gear) allOf(adventure).puzzles.get(puzzle.id)?.add(adventure.key(player));
}

/** Solved by someone who went by themselves, who got their XP then. So nobody gets any for it now. */
export function solvedBefore(adventure: Adventure, puzzle: Thing): void { allOf(adventure).puzzles.delete(puzzle.id); }
/** What solving a puzzle gives someone who goes by themselves. */
export const solvedAlone = (adventure: Adventure, player: Player, puzzle: Thing) => gainXp(adventure, player, puzzleXp(puzzle, XP.solved), 'puzzle');

/** For pages where a level-up is tried: they are at this level, with all the XP for the next, and have used no shrine that still stands. */
export function readyAt(adventure: Adventure, player: Player, level: number): void {
  const key = adventure.key(player), used = Array.from({ length: level - 1 }, (_, i) => `before${i}`), xp = xpUpTo(level + 1) + 10;
  allOf(adventure).people.set(key, { xp, used, saved: xp, savedAt: adventure.now });
  tell(adventure, player, mineOf(adventure, key));
}

const nameOf = (shrine: Thing) => String(shrine.state.name);
/** Works for every thing that has `solved` in its state, so new puzzles need nothing. */
function watchPuzzles(adventure: Adventure) {
  const { puzzles } = allOf(adventure);
  for (const thing of adventure.things.values()) {
    const { solved } = thing.state;
    if (solved === false && !puzzles.has(thing.id)) puzzles.set(thing.id, new Set());
    if (solved !== true) continue;
    const movers = puzzles.get(thing.id);
    if (!movers) continue;
    puzzles.delete(thing.id);
    for (const player of adventure.players.values()) {
      const helped = movers.size ? movers.has(adventure.key(player)) : Math.hypot(player.x - thing.x, player.z - thing.z) < AT_PUZZLE;
      gainXp(adventure, player, puzzleXp(thing, XP.solved) * (helped ? 1 : WATCHED), 'puzzle');
    }
  }
}

/** Once for each world and biome. On the longer first trail only at its end, because nobody could use one before. It rests again and again, because finding their places takes up to half a second for each biome. */
function* placeShrines(adventure: Adventure): Generator<void, void> {
  if (isIntro(adventure)) {
    for (const old of adventure.thingsOf('shrine')) adventure.remove(old);
    for (const { id } of BIOMES) if (adventure.recall(`levels:placed:${id}`)) adventure.remember(`levels:placed:${id}`, false);
    return;
  }
  for (const biome of BIOMES) {
    const note = `levels:placed:${biome.id}`;
    // One that is noted but has none is looked at again: the Hollow of the divided land got none for a while, because its bridges weren't counted as ground.
    if ((adventure.recall(note) && adventure.thingsOf('shrine').some(s => nameOf(s).startsWith(biome.id))) || !biome.has(adventure.land)) continue;
    (yield* shrineSpots(adventure, biome, adventure.thingsOf('shrine'))).forEach(({ x, z }, i) => {
      for (const [dx, dz] of [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]] as const) adventure.clearGround(x + dx, z + dz);
      adventure.add('shrine', x, z, { name: `${biome.id}${i + 1}` });
    });
    adventure.remember(note, true);
    yield;
  }
}

export const levels: Feature = {
  gear: true,
  open(adventure) { keepShare(adventure); for (const work = placeShrines(adventure); !work.next().done;); watchPuzzles(adventure); },
  joined(adventure, player) { tell(adventure, player, mineOf(adventure, adventure.key(player))); },
  left(adventure, player) { const key = adventure.key(player); save(adventure, key, mineOf(adventure, key)); },
  step(adventure) {
    const all = allOf(adventure), { now } = adventure;
    // A little in each step, so that the world doesn't stop when the trail is done.
    if (all.places?.next().done) all.places = null;
    if (now - all.lookedAt < 250) return;
    all.lookedAt = now;
    const later = isIntro(adventure);
    if (all.later && !later) all.places = placeShrines(adventure); // from the next step on, because much else happens in this step
    for (const player of adventure.players.values()) if (isLater(adventure, player)) waited.add(player); else if (waited.delete(player)) tell(adventure, player, mineOf(adventure, adventure.key(player)));
    all.later = later;
    watchPuzzles(adventure);
    for (const [key, mine] of all.people) if (mine.xp !== mine.saved && now - mine.savedAt >= SAVE_MS) save(adventure, key, mine);
  },
  // These run after the features that give the items, so what was taken is already on its way back.
  used(adventure, player, { id, kind, state: { item, gone } }) {
    if (kind === 'pickup' && (gone || !adventure.things.has(id)) && isItemId(item) && BACK_AFTER_MS[item]) gainXp(adventure, player, RARE.includes(item) ? XP.rare : XP.gather, 'gather');
    if (kind === 'gem_plant') gainHarvestXp(adventure, player, id);
  },
  /** { shrine }: they want to level up there. { xp }: from the test tools. */
  ask(adventure, player, { shrine, xp }) {
    if (adventure.testing && typeof xp === 'number' && Number.isInteger(xp) && xp > 0 && xp <= 1000) gainXp(adventure, player, xp, 'fight');
    const thing = typeof shrine === 'number' ? adventure.things.get(shrine) : undefined;
    if (thing?.kind !== 'shrine' || Math.hypot(thing.x - player.x, thing.z - player.z) > REACH || !adventure.land.reaches(player, thing)) return;
    const key = adventure.key(player), mine = mineOf(adventure, key), level = levelWith(mine.used);
    if (mine.used.includes(nameOf(thing)) || level >= MOST_LEVEL || mine.xp < xpUpTo(level + 1)) return;
    mine.used.push(nameOf(thing));
    save(adventure, key, mine);
    adventure.remember(`levels:shrines:${key}`, [...mine.used]);
    tell(adventure, player, mine);
    adventure.news('levels', { up: player.id, level: level + 1, shrine: thing.id } satisfies LevelUpNews);
  },
};
