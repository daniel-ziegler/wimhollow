// The crow that gives hints. It sits beside a puzzle, and its first hint there is free. For each one after that it takes a rare find, from anyone, and everyone who shares the puzzle sees the answer.
// The first time that someone finds what it eats, a crow comes by and says what it is for (client/ui/features/crow.ts).
// At a fence garden it marks one furrow of the answer for good, with small pegs. The free hint is the next move from where the fence is right so far, and each paid one lies far from all that is known (`nextClue`).
// At the cairns it shows one next move from the stones as they lie. If they can't be won from there it shakes its head, takes back the moves since they still could, and shows the next one from there.
// Taking back costs nothing, and neither does a hint that it has shown for those stones before. So an acorn always buys a new move.
// At a fence garden, `again` starts the puzzle over and the hint comes in the same step, so nobody pays for one without the other. The browser asks people first.
import { isEachOwn, isUp } from '../cave';
import type { Adventure } from '../adventure';
import { chance } from '../forest';
import { spotAt } from '../hollow';
import { partsOf } from '../hollow-wide';
import type { ItemId } from '../items';
import type { Land } from '../land';
import type { Scenery } from '../map';
import type { Thing } from '../things';
import type { Player } from '../world';
import { after, allowed, isWon, move as moved, movesText, readMoves, STEPS, type Move, type Stones } from './cairn-stones';
import { beside, boardOf, cairnsIn, cairnsSpot, placeOf } from './cairns';
import { changeGarden, changeStones, gardenFor, hasSolved, sharing, stonesFor } from './own-puzzles';
import clues from './garden-clues.json';
import type { Feature } from './feature';
import type { Spot } from './gathering-spots';
import { fenceText, GARDENS, lineBetween, reachOf, readFence, toLand, type Garden } from './puzzle-board';
import { gardensOf, isCairnPlace, stepsAt, type CairnPlace } from './puzzle-places';
import { far } from '../numbers';

/** What it eats in each place. */
export const FOOD = { garden: 'golden_acorn', cairns: 'golden_acorn' } as const satisfies Record<string, ItemId>;

/**
 * `answer` is the only fence that works, corner by corner. A board that changes needs a new one, or the crow lies.
 * `order` is only for hints that were given before 30 December 2026, which are saved as how many there were: then the crow went through this list, and its first marks were crossed twigs where no fence goes.
 * Never change it, or people's marks move. A new garden needs none. Those of more-gardens.json are in garden-clues.json.
 */
export const CLUES: { readonly [garden: string]: { readonly answer: readonly number[]; readonly order?: readonly number[] } } = {
  pen: { answer: [10, 8, 3, 0, 1, 2, 5, 6, 12], order: [9, 2, 16, 18, 10, 3, 0, 1, 8, 12, 5] },
  glen: { answer: [11, 4, 3, 2, 9, 17, 5, 1, 0, 6], order: [8, 16, 18, 10, 24, 1, 4, 7, 11, 12, 14, 20, 22, 28, 6, 0, 5, 23, 13, 2, 3, 15] },
  ...clues,
};
/** The furrows of each garden's answer, from the start post on. The crow is drawn in every picture and asks for them. */
const ways = new WeakMap<Garden['board'], readonly number[]>();
function wayOf({ id, board }: Garden): readonly number[] {
  let way = ways.get(board);
  if (!way) { const answer = CLUES[id]?.answer ?? []; ways.set(board, way = answer.slice(1).map((c, i) => lineBetween(board, answer[i]!, c))); }
  return way;
}
export interface Clue { line: number; /** Whether the fence goes there. */ fence: boolean }
/** The marks in a garden, in the order they came. `given` is what its state has in `clues`: the furrows as text, or a number from before, see `order`. */
export function cluesIn(garden: Garden, given: unknown): Clue[] {
  const way = wayOf(garden), lines = typeof given === 'string' ? given.split(',').filter(Boolean).map(Number) : (CLUES[garden.id]?.order ?? []).slice(0, Math.max(0, Number(given) || 0));
  return lines.filter(line => garden.board.lines[line]).map(line => ({ line, fence: way.includes(line) }));
}
export const cluesText = (clues: readonly Clue[]) => clues.map(c => c.line).join();
/** Whether it still has something to show there. */
export const hasClue = (garden: Garden, given: unknown) => { const marks = cluesIn(garden, given); return wayOf(garden).some(line => !marks.some(m => m.line === line)); };
/**
 * The furrow that it marks next, for someone whose fence stands like this. null: all of the answer is marked.
 * The first one is the next move after what is right so far. After that Becca wants places further on that people wouldn't come to soon: the one furthest along the fence from where it is right so far,
 * from every mark and from its end. That is the middle of the longest stretch nobody knows. What they have drawn already comes last, because it would tell them little.
 */
export function nextClue(garden: Garden, given: unknown, fence: readonly number[]): number | null {
  const way = wayOf(garden), { answer } = CLUES[garden.id]!, marks = cluesIn(garden, given), marked = new Set(marks.map(m => m.line));
  const drawn = new Set(fence.slice(1).map((c, i) => lineBetween(garden.board, fence[i]!, c)));
  let right = 0;
  while (right < way.length && fence[right + 1] === answer[right + 1]) right++;
  if (!marks.length) return way[right] ?? null;
  const known = [right - 1, way.length, ...way.flatMap((line, i) => (marked.has(line) ? [i] : []))];
  let best: number | null = null, most = -Infinity;
  way.forEach((line, i) => {
    if (marked.has(line)) return;
    const away = Math.min(...known.map(k => Math.abs(k - i))) - (drawn.has(line) ? 100 : 0);
    // Of two in the middle, the later one.
    if (away >= most) { most = away; best = line; }
  });
  return best;
}
/** Whether the crow waits at a garden: any that can be solved now, if it has hints. `intro`: on the longer first trail no garden waits for another. */
export const waitsAt = (garden: Garden, solved: (id: string) => boolean, intro: boolean) =>
  CLUES[garden.id] !== undefined && !solved(garden.id) && (intro || garden.alone === true || GARDENS.slice(0, GARDENS.findIndex(g => g.id === garden.id)).every(g => solved(g.id)));

/** Where it sits: outside a garden, below on the left as you see it. On the right where the stone with the sign stands on the left. */
export function perchAt(garden: Garden): Spot {
  const out = (reachOf(garden) + 1) / garden.wide * 1000;
  return toLand(garden, [500 + out * (garden.cave ? 0.72 : -0.72), 500 + out * 0.69]);
}
/** And in front of the piles, below on the left, or on the right where the stone with the sign stands on the left. */
export const perchAtCairns = (cairns: Spot, old = false): Spot => beside(cairns, old ? 2.95 : -2.55, 1.95);
/** At the first cairns it is only there for the last stones. The ones before show the way by themselves. */
export const CAIRN_STEP = STEPS.length - 1;
/** Whether it gives hints for these stones: all but those that show the way by themselves, and those where it is part of the puzzle. */
export const hintsAt = (place: CairnPlace, step: number): boolean => { const stones = stepsAt(place)[step]; return stones !== undefined && (place === 'cairns1' ? step === CAIRN_STEP : !stones.warmup && !stepsAt(place).some(s => s.crow !== undefined)); };
/** What news call a place with cairns. */
export const crowAt = (place: CairnPlace) => (place === 'cairns1' ? 'cairns' : place);
/** Whether the next hint costs nothing: the first one at each puzzle, for each of those who solve it by themselves. */
export const isFree = ({ clues, hint }: Thing['state']) => !clues && !hint;

/** How the stones lie, as text. The hint is saved with it, so it shows whenever they lie that way again. */
const lying = ({ spots }: Stones) => spots.map(pile => pile.join()).join('/');
export const hintText = (stones: Stones, move: Move) => `${lying(stones)}|${move.join('')}`;
/** The move that was shown for these stones, or null. */
export function hintFor(stones: Stones, text: unknown): Move | null {
  const [where, move = ''] = String(text).split('|');
  if (where !== lying(stones) || move.length !== 3) return null;
  const by = [...move].map(Number) as unknown as Move;
  return allowed(stones, by) ? by : null;
}

/** What everyone hears: who fed it and `free` if it wanted nothing for that, or that the stones were stuck and go back to this many moves. */
export type CrowNews = { at: string } & ({ fed: number; free: boolean } | { back: number });
/** What one person hears when they come: which of its foods it has told them about. */
export interface CrowMet { met: ItemId[] }
const metNote = (adventure: Adventure, player: Player) => `crow:met:${adventure.key(player)}`;
const metBy = (adventure: Adventure, player: Player) => (adventure.recall(metNote(adventure, player)) ?? []) as ItemId[];

const REACH = 5; // tiles from the edge of a garden
const CAIRNS_REACH = 9, LONGEST = 80;
const isMove = (value: unknown): value is Move => Array.isArray(value) && value.length === 3 && value.every(n => Number.isInteger(n) && n >= 0 && n <= 9);

function feedAtGarden(adventure: Adventure, player: Player, garden: Garden, clues: unknown, again: boolean) {
  const things = adventure.thingsOf('garden'), thing = things.find(t => t.state.board === garden.id);
  // Two people can feed it at once. The second one's acorn is not for the hint that both saw missing.
  const state = thing && gardenFor(adventure, player, thing);
  if (!thing || !state || !isUp(state) || clues !== state.clues || far(player, garden) > reachOf(garden) + REACH) return;
  if (!waitsAt(garden, id => hasSolved(adventure, player, id), adventure.intro)) return;
  // Also with `again` it goes by the fence that stood there, so that it marks where that went wrong, or a place that wasn't drawn.
  const fence = readFence(garden.board, state.fence), line = nextClue(garden, state.clues, fence), clears = again && fence.length > 1;
  if (line === null) return;
  const free = isFree(state);
  if (!free && !adventure.take(player, { [FOOD.garden]: 1 })) return;
  if (clears) adventure.attempts.now(player, 'fence', garden.id, []);
  // How people did without hints and with ten of them says different things about a puzzle, so each is written down.
  adventure.attempts.hint(player, 'fence', garden.id, { line, fence: true });
  for (const p of sharing(adventure, player)) adventure.news('crow', { at: garden.id, fed: player.id, free }, p);
  changeGarden(adventure, player, thing, { clues: cluesText([...cluesIn(garden, state.clues), { line, fence: true }]), ...(clears && { fence: fenceText([garden.board.start]) }) });
}
/** The browser looks for the way, because that takes too long for the server. `way` is every move until it's won, and playing it through is quick. `back`: how many moves stand, if the stones can't be won with all of them. */
function feedAtCairns(adventure: Adventure, player: Player, thing: Thing, made: unknown, way: unknown, back: unknown) {
  const state = stonesFor(adventure, player, thing), place = placeOf(thing), at = crowAt(place), step = stepsAt(place)[Number(state.step)]!, who = isEachOwn(adventure) ? sharing(adventure, player) : [...adventure.players.values()];
  const tell = (news: CrowNews) => { for (const p of who) adventure.news('crow', news, p); };
  if (state.solved || !isUp(state) || !hintsAt(place, Number(state.step)) || far(player, thing) > CAIRNS_REACH) return;
  const moves = readMoves(step, state.moves), goesBack = Number.isInteger(back) && Number(back) >= 0 && Number(back) < moves.length, kept = goesBack ? moves.slice(0, Number(back)) : moves, stones = after(step, kept);
  if (made !== moves.length || (back !== undefined && !goesBack) || (!goesBack && hintFor(stones, state.hint))) return;
  if (!Array.isArray(way) || !way.length || way.length > LONGEST) return;
  let then = stones;
  for (const by of way) { if (!isMove(by) || !allowed(then, by)) return; then = moved(step, then, by); }
  if (!isWon(then)) return;
  if (goesBack) {
    adventure.attempts.hint(player, 'cairns', boardOf({ state }), 'stuck');
    adventure.attempts.now(player, 'cairns', boardOf({ state }), kept.map(m => [...m]));
    tell({ at, back: kept.length });
    changeStones(adventure, player, thing, { moves: movesText(kept) });
    if (hintFor(stones, state.hint)) return;
  }
  const free = isFree(state);
  if (!free && !adventure.take(player, { [FOOD.cairns]: 1 })) return;
  adventure.attempts.hint(player, 'cairns', boardOf({ state }), [...way[0] as Move]);
  tell({ at, fed: player.id, free });
  changeStones(adventure, player, thing, { hint: hintText(stones, way[0] as Move) });
}

export const crow: Feature = {
  joined(adventure, player) { adventure.news('crow', { met: metBy(adventure, player) }, player); },
  /** { garden, clues, again }: ask it for a hint there, after these, and with `again` start that puzzle over first. { place, made, way, back }: at the cairns, after so many moves. { met }: it has told them what this food is for. */
  ask(adventure, player, { garden: id, clues, place = 'cairns1', made, way, back, again, met }) {
    const food = Object.values(FOOD).find(item => item === met), before = food && metBy(adventure, player);
    if (food) { if (!before!.includes(food)) adventure.remember(metNote(adventure, player), [...before!, food]); return; }
    const garden = gardensOf(adventure.land.map, adventure.gear).find(g => g.id === id), thing = isCairnPlace(place) ? cairnsIn(adventure.thingsOf('cairns'), place) : undefined;
    if (garden) feedAtGarden(adventure, player, garden, clues, again === true);
    else if (thing && way !== undefined) feedAtCairns(adventure, player, thing, made, way, back);
  },
};

// ---- where its food lies ----
const ACORNS = 6, ACORN_GAP = 9, ACORN_NEAR = 7, ACORN_FAR = 34;
const TRUFFLES = 5, TRUFFLES_CLOSE = 3, TRUFFLE_GAP = 9;
/** In tiles: the close ones lie at least this far from the cairns, so that they are still something to find, and from the Wartlock's home. */
const CLOSE_FROM = 12, OFF_BOSS = 12;
/** Spread out, taking what comes first. */
function apart(spots: readonly Spot[], most: number, gap: number): Spot[] {
  const kept: Spot[] = [];
  for (const spot of spots) if (kept.length < most && kept.every(k => far(k, spot) >= gap)) kept.push(spot);
  return kept;
}
/** Under a few old oaks around the first garden, on the side that you look from. */
export function acornSpots(land: Land, keepOut: readonly (Spot & { radius: number })[], hides: (s: Scenery, x: number, z: number) => boolean): Spot[] {
  const { scenery } = land.map, middle = GARDENS[0]!, spots: (Spot & { order: number })[] = [];
  for (const tree of scenery) {
    const away = far(tree, middle);
    if (tree.kind !== 'oak' || away < ACORN_NEAR || away > ACORN_FAR) continue;
    const angle = Math.PI / 4 + (chance(tree.id, 7, 31) - 0.5) * 0.9, out = tree.radius + 0.8, x = tree.x + Math.cos(angle) * out, z = tree.z + Math.sin(angle) * out;
    if (!land.isFree(x, z, 0.35) || keepOut.some(g => far(g, { x, z }) < g.radius + 0.5) || scenery.some(s => s !== tree && hides(s, x, z))) continue;
    spots.push({ x, z, order: chance(tree.id, 7, 32) });
  }
  return apart(spots.sort((a, b) => a.order - b.order), ACORNS, ACORN_GAP).map(({ x, z }) => ({ x, z }));
}
type Hides = (s: Scenery, x: number, z: number) => boolean;
/** Nobody sees one that lies behind the great vine. */
export const behindVine = ({ map }: Land, { x, z }: Spot, hides: Hides) => map.scenery.some(s => s.kind === 'vine' && hides(s, x, z));
/** Beside the mushroom families of the Hollow, a little farther out than the glowcaps: some all over it, then a few in plain sight, as close to the cairns as they may be. */
export function truffleSpots(land: Land, hides: Hides, most = TRUFFLES, mostClose = TRUFFLES_CLOSE): Spot[] {
  const all: Spot[] = [], found: Spot[] = [], cairns = cairnsSpot(land.map), { boss } = land.map;
  for (const { at, families } of partsOf(land.map.wild)) for (const [r, u] of families) {
    const free = ([[-2.2, -1.9], [2.3, -1.7], [0.6, -2.7]] as const).map(([dr, du]) => spotAt(at, r + dr, u + du)).filter(({ x, z }) => land.isFree(x, z, 0.35));
    all.push(...free); if (free.length) found.push(free[0]!);
  }
  const spread = apart(found.map((spot, i) => ({ spot, order: chance(i, 7, 33) })).sort((a, b) => a.order - b.order).map(f => f.spot).filter(s => !behindVine(land, s, hides)), most, TRUFFLE_GAP);
  if (!cairns) return spread;
  const close = all.filter(s => far(s, cairns) >= CLOSE_FROM && (!boss || far(s, boss) >= OFF_BOSS) && !land.map.scenery.some(tree => hides(tree, s.x, s.z))).sort((a, b) => far(a, cairns) - far(b, cairns));
  return apart([...spread, ...close], spread.length + mostClose, TRUFFLE_GAP);
}
