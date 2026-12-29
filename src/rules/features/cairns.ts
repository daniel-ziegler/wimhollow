// The cairn puzzle, in the Mushroom Hollow. Everyone sees the same stones, and anyone can move them, except where puzzles lie in the ground: there each person has their own (own-puzzles.ts).
// See cairn-stones.ts for its rules. Finishing it teaches everyone the sword. Worlds with gear have more of them, each with its own stones and
// recipes: puzzle-places.ts lists them, and everything here about one of them goes by the `place` in its state.
import { placesIn, type Spot } from '../hollow';
import type { WorldMap } from '../map';
import type { Adventure } from '../adventure';
import { isEachOwn, isUp, PAST, risesOn, type CaveWalls, type Old } from '../cave';
import type { Thing, ThingState } from '../things';
import { after, allowed, DEAL, isWon, movesText, readMoves, withMove, type Move } from './cairn-stones';
import type { Feature } from './feature';
import { solvedAlone } from './levels';
import { changeStones, forgetOwn, sharing, stonesFor } from './own-puzzles';
import { CAIRN_PLACE_IDS, cairnsPlace, clearFinds, endWaiting, isBuiltOn, isCairnPlace, keepWaiting, puzzleOfStep, shrinesAside, stepsAt, type CairnPlace } from './puzzle-places';
import { teach } from './teaching';

// Right and down on the screen, along the ground, because the camera looks at the land turned by 42 degrees.
const RIGHT = [0.7431, -0.6691] as const, DOWN = [0.6691, 0.7431] as const;
/** How far apart the piles stand, and how far behind them the finished cairns. */
export const CAIRNS = { apart: 1.42, back: 2.3 } as const;
/** The middle of the piles, near the front of their open ground. Only land with the Hollow has room for them. The thing called `cairns` stands there. */
export function cairnsSpot({ wild }: WorldMap): Spot | null {
  return wild?.hollowAt ? beside(placesIn(wild.hollowAt).cairns, 0, 1.1) : null;
}
/** Enemies and buildings stay this far from the middle, so that people can think in peace. */
export const CAIRNS_REACH = 4;
/** A point beside the middle of the piles, in tiles across and down the screen. */
export const beside = (middle: Spot, across: number, down: number): Spot => ({ x: middle.x + across * RIGHT[0] + down * DOWN[0], z: middle.z + across * RIGHT[1] + down * DOWN[1] });
export function fromMiddle(middle: Spot, x: number, z: number) {
  const dx = x - middle.x, dz = z - middle.z;
  return { across: dx * RIGHT[0] + dz * RIGHT[1], down: dx * DOWN[0] + dz * DOWN[1] };
}
/** How far across the middle each slab lies. The fourth only rises for the last step. */
export const slabAcross = (slab: number) => (slab - 1.5) * CAIRNS.apart;

const REACH = 9; // tiles from the middle
/** From how near the view moves in, in tiles from the middle, and from how far it goes back. */
export const COME = 5.6, GO = 6.4;
export const placeOf = ({ state }: Pick<Thing, 'state'>): CairnPlace => (isCairnPlace(state.place) ? state.place : 'cairns1');
/** The round stones that the piles stand on where they come out of the ground: their middle lies between the piles and the finished cairns behind them. */
export const oldCairns = (map: WorldMap): readonly Old[] => { let all = known.get(map); if (!all) known.set(map, all = CAIRN_PLACE_IDS.flatMap((place): Old[] => { const at = cairnsPlace(map, place) ?? (place === 'cairns1' ? cairnsSpot(map) : null); return at ? [{ id: place, ...beside(at, 0, -BEHIND), wide: ROUND, deep: ROUND, cave: { board: place, place }, stones: true }] : []; })); return all; };
const known = new WeakMap<WorldMap, readonly Old[]>(), ROUND = (3.75 - PAST) * 2;
/** How far behind the piles that middle is. */
export const BEHIND = 0.9;
/** What attempts call a step: 1 is the first. Those of the other places have its name in front. */
export const boardOf = (thing: Pick<Thing, 'state'>) => `${placeOf(thing) === 'cairns1' ? '' : `${placeOf(thing)} `}${Number(thing.state.step) + 1}`;
export const cairnsIn = (things: Iterable<Thing>, place: CairnPlace = 'cairns1'): Thing | undefined => { for (const t of things) if (t.kind === 'cairns' && placeOf(t) === place) return t; return undefined; };
/** Changes with the stones of a place, so that a swapped board starts over by itself. The first place counts by hand, see DEAL. */
const dealOf = (place: CairnPlace) => (place === 'cairns1' ? DEAL : [...JSON.stringify(stepsAt(place))].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 1_000_003, 7));
/** Lays the slabs that this step needs, and takes away what it doesn't. Where the stones come out of the ground each person has their own, which `slabsUp` makes solid and the drawing of the stones shows, so none are things there. */
function laySlabs(adventure: Adventure, middle: Spot, step: number, place: CairnPlace) {
  const { small = [] } = stepsAt(place)[step]!, spots = risesOn(adventure.land.map) ? [] : stepsAt(place)[step]!.spots, laid = adventure.thingsOf('cairn_slab').filter(s => placeOf(s) === place);
  for (const slab of laid.slice(spots.length)) adventure.remove(slab);
  spots.forEach((_, i) => {
    const slab = laid[i], isSmall = small.includes(i);
    if (!slab) { const { x, z } = beside(middle, slabAcross(i), 0); adventure.add('cairn_slab', x, z, { small: isSmall, place }); }
    else if ((slab.state.small === true) !== isSmall) adventure.change(slab, { small: isSmall });
  });
}
export const showSlabs = (adventure: Adventure, piles: Thing) => laySlabs(adventure, piles, Number(piles.state.step), placeOf(piles));
/** The slabs of the stones that are out of the ground for one person, which nobody walks through. */
export const slabsUp = (all: readonly { readonly at: Old; readonly state: ThingState }[]): CaveWalls[] => all.flatMap(({ at, state }) => {
  if (!at.stones || !isUp(state)) return [];
  const middle = beside(at, 0, BEHIND), spots = stepsAt(at.id as CairnPlace)[Number(state.step)]?.spots ?? [];
  return [{ ...middle, reach: 4.6, solids: spots.map((_, i) => ({ ...beside(middle, slabAcross(i), 0), radius: 0.5 })) }];
});
/** Starts every cairn puzzle over for everyone. */
export function topple(adventure: Adventure) {
  for (const place of CAIRN_PLACE_IDS) endWaiting(adventure, place);
  if (isEachOwn(adventure)) forgetOwn(adventure, 'cairns');
  for (const thing of [...adventure.thingsOf('cairns')]) {
    adventure.attempts.over('cairns', boardOf(thing), 'reset');
    adventure.change(thing, { step: 0, moves: '', solved: false, hint: '', gone: false, up: !risesOn(adventure.land.map), cave: 0 });
    showSlabs(adventure, thing);
  }
}
/** Lays the piles of a place, and makes room around them. */
function build(adventure: Adventure, place: CairnPlace, middle: Spot, state: Thing['state'] = { deal: dealOf(place), place, up: !risesOn(adventure.land.map) }) {
  showSlabs(adventure, adventure.add('cairns', middle.x, middle.z, state));
  for (let across = -4; across <= 4; across++) for (let down = -4; down <= 2; down++) {
    const { x, z } = beside(middle, across, down);
    adventure.clearGround(x, z);
  }
}
/** Brings the piles of a place to where this land has them now, just as they are. Where something is built, they wait until it is gone. */
function move(adventure: Adventure, built: Thing, place: CairnPlace, at: Spot) {
  const { state } = built, waits = isBuiltOn(adventure, at, CAIRNS_REACH);
  for (const slab of adventure.thingsOf('cairn_slab')) if (placeOf(slab) === place) adventure.remove(slab);
  adventure.remove(built);
  if (waits) keepWaiting(adventure, place, state);
  else settle(adventure, place, at, state);
}
/** Lays the piles of a place on ground that people have played on. `state`: how they were elsewhere, which only counts for the same stones. */
function settle(adventure: Adventure, place: CairnPlace, at: Spot, state?: Thing['state']) {
  clearFinds(adventure, at, CAIRNS_REACH);
  shrinesAside(adventure, at, CAIRNS_REACH + 2);
  build(adventure, place, at, state?.deal === dealOf(place) ? state : undefined);
}
/** The places that only worlds with gear have. */
function openMore(adventure: Adventure) {
  if (!adventure.land.map.wild?.hollowWider) return;
  for (const place of CAIRN_PLACE_IDS) {
    const at = cairnsPlace(adventure.land.map, place), built = cairnsIn(adventure.thingsOf('cairns'), place), deal = dealOf(place);
    if (!at) continue;
    if (!built) {
      if (!isBuiltOn(adventure, at, CAIRNS_REACH)) settle(adventure, place, at, endWaiting(adventure, place));
      continue;
    }
    if (built.x !== at.x || built.z !== at.z) { move(adventure, built, place, at); continue; }
    if (built.state.deal !== deal) adventure.change(built, { deal, step: 0, moves: '', solved: false, hint: '', gone: false, cave: 0 });
    if (!built.state.solved || risesOn(adventure.land.map)) showSlabs(adventure, built);
  }
}
const isMove = (value: unknown): value is Move => Array.isArray(value) && value.length === 3 && value.every(n => Number.isInteger(n) && n >= 0 && n <= 9);

export const cairns: Feature = {
  seen: { cairns: stonesFor },
  open(adventure) {
    const middle = cairnsSpot(adventure.land.map), built = cairnsIn(adventure.thingsOf('cairns')), steps = stepsAt('cairns1');
    // Finished before it taught anything.
    if (built?.state.solved && !adventure.gear) adventure.learn('thorn_sword');
    // The last step has other stones than when these moves were made. Solved stays solved.
    if (built && built.state.deal !== DEAL) adventure.change(built, built.state.step === steps.length - 1 && !built.state.solved ? { moves: '', deal: DEAL } : { deal: DEAL });
    if (built && (!built.state.solved || risesOn(adventure.land.map))) showSlabs(adventure, built);
    if (!built && middle) build(adventure, 'cairns1', middle);
    if (adventure.gear) openMore(adventure);
  },
  boards(adventure) {
    return adventure.thingsOf('cairns').flatMap(thing => {
      const one = (state: ThingState, of?: string) => {
        const step = stepsAt(placeOf(thing))[Number(state.step)];
        return !step || state.solved || !isUp(state) ? [] : [{ puzzle: 'cairns', board: boardOf({ state }), ...(of !== undefined && { of }), x: thing.x, z: thing.z, come: COME, go: GO, layout: step, moves: readMoves(step, state.moves).map(m => [...m]) }];
      };
      return isEachOwn(adventure) ? [...adventure.players.values()].flatMap(p => one(stonesFor(adventure, p, thing), adventure.key(p))) : one(thing.state);
    });
  },
  /** { place, step, at } say which stones the browser saw: where, the step, and how many moves were made. Then { move }, { undo } or { again }. With { no } the move wasn't allowed there. */
  ask(adventure, player, { place = 'cairns1', step, at, move, undo, again, no }) {
    if (!isCairnPlace(place)) return;
    const thing = cairnsIn(adventure.thingsOf('cairns'), place), steps = stepsAt(place), state = thing && stonesFor(adventure, player, thing);
    if (!thing || !state || state.solved || !isUp(state) || step !== state.step || Math.hypot(player.x - thing.x, player.z - thing.z) > REACH) return;
    const now = steps[Number(step)]!;
    let moves = readMoves(now, state.moves);
    // Someone else was quicker. Their move is on its way to this browser.
    if (at !== moves.length) return;
    const { attempts } = adventure, board = boardOf({ state }), change = (to: ThingState) => changeStones(adventure, player, thing, to);
    if (undo === true || again === true) {
      const left = again === true ? [] : moves.slice(0, -1);
      if (moves.length) { attempts.now(player, 'cairns', board, left.map(m => [...m])); change({ moves: movesText(left) }); }
      return;
    }
    if (no === true) { if (isMove(move) && !allowed(after(now, moves), move)) attempts.no(player, 'cairns', board, [...move]); return; }
    if (!isMove(move) || !allowed(after(now, moves), move)) return;
    moves = withMove(now, moves, move);
    attempts.now(player, 'cairns', board, moves.map(m => [...m]));
    if (isWon(after(now, moves))) { attempts.over('cairns', board, 'solved', isEachOwn(adventure) ? player : undefined); for (const one of isEachOwn(adventure) ? sharing(adventure, player) : adventure.players.values()) adventure.news('bag', { solved: player.id }, one); }
    if (!isWon(after(now, moves))) change({ moves: movesText(moves) });
    else if (state.step === steps.length - 1) {
      change({ moves: movesText(moves), solved: true });
      if (isEachOwn(adventure)) solvedAlone(adventure, player, thing);
      if (!adventure.gear) adventure.learn('thorn_sword');
    } else {
      const next = Number(step) + 1;
      change({ step: next, moves: '' });
      laySlabs(adventure, thing, next, place);
    }
    // Where the stones leave a cave, that gives it.
    const puzzle = adventure.gear && !isEachOwn(adventure) && isWon(after(now, moves)) && puzzleOfStep(place, Number(step));
    if (puzzle) teach(adventure, puzzle, player);
  },
};
