// The crow that gives hints. It sits beside a puzzle and takes one rare find for each hint, from anyone, and everyone sees the answer.
// At a fence garden it marks one furrow for good: crossed twigs where the fence doesn't go, or small pegs where it does.
// At the cairns it shows one next move from the stones as they lie. If they can't be won from there it takes nothing, and says so.
import type { Adventure } from '../adventure';
import { chance } from '../forest';
import { FAMILIES, spotAt } from '../hollow';
import { FAMILIES_BEYOND } from '../hollow-beyond';
import type { ItemId } from '../items';
import type { Land } from '../land';
import type { Scenery } from '../map';
import type { Thing } from '../things';
import type { Player } from '../world';
import { after, allowed, isWon, move as moved, readMoves, STEPS, type Move, type Stones } from './cairn-stones';
import { beside, boardOf } from './cairns';
import type { Feature } from './feature';
import type { Spot } from './gathering-spots';
import { GARDENS, lineBetween, reachOf, toLand, type Garden } from './puzzle-board';

/** What it eats in each place. */
export const FOOD = { garden: 'golden_acorn', cairns: 'rose_truffle' } as const satisfies Record<string, ItemId>;

/**
 * The furrows that it marks, one for each acorn, by their number in the board's `lines`. `answer` is the only fence that works, corner by corner, and says which marks are pegs.
 * The order decides how strong the hints are. First come furrows without a fence, chosen so that every acorn saves some work and none gives much away. At the last garden
 * someone who starts to draw and backs out at each dead end has 321 stretches to try, and after each acorn 217, 212, 110, 56, 26, 24, 16, 8, 2 and 0. Pegs come only after
 * those, because some of them give everything away. A board that changes needs a new list, and `clues` in saved worlds only counts how many were given.
 */
export const CLUES: { readonly [garden: string]: { readonly answer: readonly number[]; readonly order: readonly number[] } } = {
  pen: { answer: [10, 8, 3, 0, 1, 2, 5, 6, 12], order: [9, 2, 16, 18, 10, 3, 0, 1, 8, 12, 5] },
  grove: {
    answer: [26, 19, 20, 27, 9, 10, 11, 18, 16, 17, 22, 25, 8, 7, 6, 5, 12, 13, 21, 15, 14, 4, 3, 0],
    order: [16, 2, 11, 19, 18, 43, 37, 13, 1, 0, 3, 35, 39, 9, 10, 38, 20, 17, 25, 31, 22, 7, 6, 5, 36, 42, 32, 41, 12, 40, 24, 15, 14],
  },
};
export interface Clue { line: number; /** Whether the fence goes there. */ fence: boolean }
/** The marks in a garden, in the order they came. */
export function cluesIn({ id, board }: Garden, count: unknown): Clue[] {
  const known = CLUES[id];
  if (!known) return [];
  const fence = new Set(known.answer.slice(1).map((c, i) => lineBetween(board, known.answer[i]!, c)));
  return known.order.slice(0, Math.max(0, Number(count) || 0)).map(line => ({ line, fence: fence.has(line) }));
}
/** Whether the crow waits at a garden: the one that is being solved, if it has hints. */
export const waitsAt = (garden: Garden, solved: (id: string) => boolean) =>
  CLUES[garden.id] !== undefined && !solved(garden.id) && GARDENS.slice(0, GARDENS.indexOf(garden)).every(g => solved(g.id));

/** Where it sits: outside a garden, below on the left as you see it. */
export function perchAt(garden: Garden): Spot {
  const out = (reachOf(garden) + 1) / garden.wide * 1000;
  return toLand(garden, [500 - out * 0.72, 500 + out * 0.69]);
}
/** And in front of the piles, below on the left. */
export const perchAtCairns = (cairns: Spot): Spot => beside(cairns, -2.55, 1.95);
/** It is only there for the last stones. The ones before show the way by themselves. */
export const CAIRN_STEP = STEPS.length - 1;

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

/** What everyone hears: who fed it, or that the stones are stuck and it wanted nothing. */
export type CrowNews = { at: string } & ({ fed: number } | { stuck: true });

const REACH = 5; // tiles from the edge of a garden
const CAIRNS_REACH = 9, LONGEST = 80;
const isMove = (value: unknown): value is Move => Array.isArray(value) && value.length === 3 && value.every(n => Number.isInteger(n) && n >= 0 && n <= 9);
const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

function feedAtGarden(adventure: Adventure, player: Player, garden: Garden, clues: unknown) {
  const things = adventure.thingsOf('garden'), thing = things.find(t => t.state.board === garden.id);
  // Two people can feed it at once. The second one's acorn is not for the hint that both saw missing.
  if (!thing || clues !== thing.state.clues || far(player, garden) > reachOf(garden) + REACH) return;
  const given = Number(thing.state.clues);
  if (!waitsAt(garden, id => things.find(t => t.state.board === id)?.state.solved === true) || given >= CLUES[garden.id]!.order.length) return;
  if (!adventure.take(player, { [FOOD.garden]: 1 })) return;
  // How people did without hints and with ten of them says different things about a puzzle, so each is written down.
  adventure.attempts.hint(player, 'fence', garden.id, { ...cluesIn(garden, given + 1).at(-1)! });
  adventure.news('crow', { at: garden.id, fed: player.id });
  adventure.change(thing, { clues: given + 1 });
}
/** The browser looks for the way, because that takes too long for the server. `way` is every move until it's won, and playing it through is quick. */
function feedAtCairns(adventure: Adventure, player: Player, thing: Thing, made: unknown, way: unknown) {
  if (thing.state.solved || thing.state.step !== CAIRN_STEP || far(player, thing) > CAIRNS_REACH) return;
  const step = STEPS[CAIRN_STEP]!, moves = readMoves(step, thing.state.moves), stones = after(step, moves);
  if (made !== moves.length || hintFor(stones, thing.state.hint)) return;
  if (way === null) { adventure.attempts.hint(player, 'cairns', boardOf(thing), 'stuck'); adventure.news('crow', { at: 'cairns', stuck: true }); return; }
  if (!Array.isArray(way) || !way.length || way.length > LONGEST) return;
  let then = stones;
  for (const by of way) { if (!isMove(by) || !allowed(then, by)) return; then = moved(step, then, by); }
  if (!isWon(then) || !adventure.take(player, { [FOOD.cairns]: 1 })) return;
  adventure.attempts.hint(player, 'cairns', boardOf(thing), [...way[0] as Move]);
  adventure.news('crow', { at: 'cairns', fed: player.id });
  adventure.change(thing, { hint: hintText(stones, way[0] as Move) });
}

export const crow: Feature = {
  /** { garden, clues }: feed it there, after so many hints. { made, way }: feed it at the cairns, after so many moves. */
  ask(adventure, player, { garden: id, clues, made, way }) {
    const garden = GARDENS.find(g => g.id === id), thing = adventure.thingsOf('cairns')[0];
    if (garden) feedAtGarden(adventure, player, garden, clues);
    else if (thing && way !== undefined) feedAtCairns(adventure, player, thing, made, way);
  },
};

// ---- where its food lies ----
const ACORNS = 6, ACORN_GAP = 9, ACORN_NEAR = 7, ACORN_FAR = 34;
const TRUFFLES = 5, TRUFFLE_GAP = 9;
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
/** Beside the mushroom families of the Hollow, a little farther out than the glowcaps. */
export function truffleSpots(land: Land): Spot[] {
  const { hollowAt, hollowBeyond } = land.map.wild ?? {}, found: Spot[] = [];
  if (hollowAt) for (const [middle, families] of [[hollowAt, FAMILIES], [hollowBeyond, FAMILIES_BEYOND]] as const) for (const [r, u] of middle ? families : [])
    for (const [dr, du] of [[-2.2, -1.9], [2.3, -1.7], [0.6, -2.7]] as const) { const spot = spotAt(middle!, r + dr, u + du); if (land.isFree(spot.x, spot.z, 0.35)) { found.push(spot); break; } }
  return apart(found.map((spot, i) => ({ spot, order: chance(i, 7, 33) })).sort((a, b) => a.order - b.order).map(f => f.spot), TRUFFLES, TRUFFLE_GAP);
}
