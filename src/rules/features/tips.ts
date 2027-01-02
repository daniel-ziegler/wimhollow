// Which tip somebody needs: about something that they have never done, as soon as they could. The words are in rules/tips.ts.
// Everyone has their own, each comes once, and none before the first trail is behind them, because Becca wants nothing to distract people there. One at a time, with a long pause after each.
// The browser waits for a calm moment to show it, and says when it was read.
import type { Adventure } from '../adventure';
import { PLANTER_SEEDS } from '../crops';
import { dishOf, isDishId, isPart, plainPart } from '../dishes';
import { isEdible } from '../food';
import { backpacks, listItems } from '../items';
import { far } from '../numbers';
import { hasIdle } from '../patchwork';
import { isTipId, TIP_IDS, type TipId } from '../tips';
import type { Player } from '../world';
import { isUp } from '../cave';
import { hasPut, slotsLeft } from './bag';
import { knowsCooking } from './cook-stage';
import { bookOf, skillOf } from './cooking';
import { isFree, waitsAt } from './crow';
import type { Feature } from './feature';
import { needsHealing } from './food';
import { furnishedBy } from './furnishing';
import { ownStep } from './guide-steps';
import { canLevelUp, levelOf } from './levels';
import { gardenFor, hasSolved } from './own-puzzles';
import { boardOf } from './patchwork';
import { rides } from './riding';
import { reachOf } from './puzzle-board';
import { gardensOf } from './puzzle-places';

/** To one person: the tip to show at the next calm moment, or null when it is no longer needed. */
export interface TipsNews { tip: TipId | null }

/** In milliseconds: how often to look, how long after somebody comes the first may come, how long after one the next, and how long after one when they are only shown for trying. */
const LOOKS = 1000, FIRST = 60_000, PAUSE = 4 * 60_000, SHOWN = 1500;
/** In tiles: this close to a hiding place, and this far around a puzzle, which is as far as the crow listens. */
const NEAR = 16, AT_PUZZLE = 5, ON_PATH = 2;
const MINUTE = 60_000;
/** With so few slots of the inventory left somebody hears about chests and backpacks. */
const ALMOST = 4;

interface Saved { /** What they have done. */ did: TipId[]; /** The tips they have read. */ seen: TipId[] }
const noteOf = (adventure: Adventure, player: Player) => `tips:${adventure.key(player)}`;
function savedOf(adventure: Adventure, player: Player): Saved {
  const note = adventure.recall(noteOf(adventure, player)) as Partial<Saved> | undefined;
  return { did: (note?.did ?? []).filter(isTipId), seen: (note?.seen ?? []).filter(isTipId) };
}
function add(adventure: Adventure, player: Player, to: keyof Saved, id: TipId) {
  const saved = savedOf(adventure, player);
  if (!saved[to].includes(id)) adventure.remember(noteOf(adventure, player), { ...saved, [to]: [...saved[to], id] });
}

/** Whether they have met Ondalo: whoever was near it knows its waystone. */
const metTrader = (a: Adventure, p: Player) => { const lit = (a.recall(`waystones:${a.key(p)}`) as { lit?: unknown } | undefined)?.lit; return Array.isArray(lit) && lit.includes('beach'); };
const hasCooked = (a: Adventure, p: Player) => skillOf(a, p).made.length > 0;
/** The fence puzzle that they are at and haven't solved, if its crow has a free hint. 'other': one without. */
function puzzleAt(a: Adventure, p: Player): 'free' | 'other' | null {
  const garden = gardensOf(a.land.map, true).find(g => far(g, p) < reachOf(g) + AT_PUZZLE), thing = garden && a.thingsOf('garden').find(t => t.state.board === garden.id);
  if (!garden || !thing) return null;
  const state = gardenFor(a, p, thing);
  if (state.solved || !isUp(state)) return null;
  return isFree(state) && waitsAt(garden, id => hasSolved(a, p, id), a.intro) ? 'free' : 'other';
}
/** For each: how long it has to be so before the tip comes, because most people find out by themselves, and when it makes sense. What they did themselves is in `did`, and only what is known elsewhere is asked here. The first in this list wins, so those about a place come first. */
/** Riding along a path. Once the tip is there, it stays until they get off, also where the path bends away. */
const ridesPath = (a: Adventure, p: Player) => { const ride = rides.get(p); return ride !== undefined && (everyone.get(p)?.told === 'paths' || (a.land.map.wild?.path(ride.x, ride.z) ?? 99) < ON_PATH); };
const DUE: readonly (readonly [id: TipId, after: number, when: (a: Adventure, p: Player) => boolean])[] = [
  ['paths', 3000, ridesPath],
  // Right after the first hard fight, usually the one with the Seamantis. As a message it came while people still looked at their victory.
  ['heal', 1000, needsHealing],
  ['hideaway', 3000, (a, p) => a.thingsOf('hideaway').some(t => !t.state.open && far(t, p) < NEAR)],
  ['chest', 5000, (a, p) => a.hasLearned(p, 'storage_chest') && !a.bag(p).storage_chest && !hasPut(a, p, 'storage_chest') && slotsLeft(a, p) <= ALMOST],
  ['backpack', 5000, (a, p) => metTrader(a, p) && !backpacks(a.bag(p)) && slotsLeft(a, p) <= ALMOST],
  ['shrine', 1.5 * MINUTE, (a, p) => levelOf(a, p) === 1 && canLevelUp(a, p)],
  // Whoever is still trying things out finds it by themselves.
  ['gray', 2 * MINUTE, (a, p) => hasIdle(boardOf(a, p))],
  ['cook', MINUTE, (a, p) => knowsCooking(a, p) && !hasCooked(a, p) && (Boolean(a.bag(p).cooking_fire) || a.thingsOf('cooking_fire').length > 0)],
  ['plant', MINUTE, (a, p) => PLANTER_SEEDS.some(seed => a.bag(p)[seed]) && !PLANTER_SEEDS.some(seed => hasPut(a, p, seed))],
  ['hog', MINUTE / 2, (a, p) => Boolean(a.bag(p).unicorn_carrot)],
  ['eat', MINUTE, (a, p) => listItems(a.bag(p)).some(([item]) => isEdible(item) && !isDishId(item))],
  ['house', 2 * MINUTE, (a, p) => Boolean(a.bag(p).builders_wand)],
  ['mix', 2 * MINUTE, hasCooked],
  ['waystone', 2 * MINUTE, metTrader],
  ['home', 2 * MINUTE, (a, p) => Boolean(a.bag(p).homeward_button)],
  ['requests', MINUTE, (a, p) => hasCooked(a, p) && metTrader(a, p)],
  ['furniture', MINUTE, (a, p) => metTrader(a, p) && savedOf(a, p).did.includes('house') && !furnishedBy(a, p).packs.length],
];
const AT_CROW = MINUTE;

interface Mine { /** No tip before this. */ next: number; /** Since when each makes sense. */ since: Map<TipId, number>; told: TipId | null; /** Only for trying: those that are still to be shown, whatever they have done. */ all?: TipId[] }
const everyone = new WeakMap<Player, Mine>(), looked = new WeakMap<Adventure, number>();
const mineOf = (adventure: Adventure, player: Player) => everyone.get(player) ?? everyone.set(player, { next: adventure.now + FIRST, since: new Map(), told: null }).get(player)!;

function choose(adventure: Adventure, player: Player, mine: Mine): TipId | null {
  if (mine.all) return adventure.now >= mine.next ? mine.all[0] ?? null : null;
  if (ownStep(adventure, player) !== 'done') return null;
  const { did, seen } = savedOf(adventure, player), { now } = adventure, puzzle = puzzleAt(adventure, player);
  const isDue = (id: TipId, after: number, is: boolean) => {
    if (!is) { mine.since.delete(id); return false; }
    if (!mine.since.has(id)) mine.since.set(id, now);
    return now - mine.since.get(id)! >= after;
  };
  const wants = (id: TipId) => !did.includes(id) && !seen.includes(id);
  const crow = isDue('crow', AT_CROW, wants('crow') && puzzle === 'free');
  let first: TipId | null = null;
  for (const [id, after, when] of DUE) if (isDue(id, after, wants(id) && when(adventure, player))) first ??= id;
  // It is about what they do right now, so it doesn't wait for its turn.
  if (first === 'paths') return first;
  if (now < mine.next) return null;
  // Nobody hears about anything else while they think about a puzzle.
  return puzzle ? (crow ? 'crow' : null) : first;
}

/** What somebody has done, as far as a message to another feature tells. Whoever tries it knows of it, so whether it worked doesn't matter. */
function didBy(adventure: Adventure, feature: string, ask: Readonly<Record<string, unknown>>): TipId | null {
  if (feature === 'food') return isEdible(ask.eat) ? 'eat' : null;
  if (feature === 'building') return ask.build === 'roof' ? 'house' : null;
  if (feature === 'hogs') return typeof ask.feed === 'number' ? 'hog' : null;
  if (feature === 'waystones') return typeof ask.go === 'string' ? 'waystone' : null;
  if (feature === 'homeward') return ask.go === true || ask.home ? 'home' : null;
  if (feature === 'requests') return typeof ask.bring === 'string' ? 'requests' : null;
  if (feature === 'crow') return ask.garden !== undefined || ask.place !== undefined ? 'crow' : null;
  if (feature === 'cooking' && Array.isArray(ask.mix) && ask.mix.length && ask.mix.every(isPart)) {
    const dish = dishOf(ask.mix.map(plainPart)), book = bookOf(adventure);
    return !dish || (!book.pages.includes(dish) && !book.made.includes(dish)) ? 'mix' : null;
  }
  return null;
}

export const tips: Feature = {
  gear: true,
  joined(_, player) { everyone.delete(player); },
  step(adventure) {
    if (adventure.now < (looked.get(adventure) ?? 0)) return;
    looked.set(adventure, adventure.now + LOOKS);
    for (const player of adventure.players.values()) {
      const mine = mineOf(adventure, player), tip = choose(adventure, player, mine);
      if (tip === mine.told) continue;
      mine.told = tip;
      adventure.news('tips', { tip } satisfies TipsNews, player);
    }
  },
  used(adventure, player, thing) { if (thing.kind === 'hideaway') add(adventure, player, 'did', 'hideaway'); },
  asked(adventure, player, feature, ask) { const id = didBy(adventure, feature, ask); if (id) add(adventure, player, 'did', id); },
  /** { read }: they have read this tip. { all: true }: shows every tip one after the other, only for trying. */
  ask(adventure, player, { read, all }) {
    const mine = mineOf(adventure, player);
    if (all === true && adventure.testing) { mine.all = [...TIP_IDS]; mine.next = adventure.now + SHOWN; return; }
    if (!isTipId(read) || read !== mine.told) return;
    mine.told = null;
    if (mine.all) { mine.all = mine.all.filter(id => id !== read); mine.next = adventure.now + SHOWN; return; }
    mine.next = adventure.now + PAUSE;
    add(adventure, player, 'seen', read);
  },
};
