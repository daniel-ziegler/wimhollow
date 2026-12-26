// The cairn puzzle, in the Mushroom Hollow. Everyone sees the same stones, and anyone can move them.
// See cairn-stones.ts for its rules. Finishing it teaches everyone the sword.
import { placesIn, type Spot } from '../hollow';
import type { WorldMap } from '../map';
import type { Adventure } from '../adventure';
import type { Thing } from '../things';
import { after, allowed, DEAL, isWon, MOST_MOVES, movesText, readMoves, STEPS, type Move } from './cairn-stones';
import type { Feature } from './feature';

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
/** What attempts call a step: 1 is the first. */
export const boardOf = (thing: Thing) => String(Number(thing.state.step) + 1);
const cairnsIn = (adventure: Adventure): Thing | undefined => adventure.thingsOf('cairns')[0];
/** Lays the slabs that this step needs, and takes away what it doesn't. */
function laySlabs(adventure: Adventure, middle: Spot, step: number) {
  const { spots, small = [] } = STEPS[step]!, laid = adventure.thingsOf('cairn_slab');
  for (const slab of laid.slice(spots.length)) adventure.remove(slab);
  spots.forEach((_, i) => {
    const slab = laid[i], isSmall = small.includes(i);
    if (!slab) { const { x, z } = beside(middle, slabAcross(i), 0); adventure.add('cairn_slab', x, z, { small: isSmall }); }
    else if ((slab.state.small === true) !== isSmall) adventure.change(slab, { small: isSmall });
  });
}
/** Starts the whole puzzle over for everyone. */
export function topple(adventure: Adventure) {
  const thing = cairnsIn(adventure);
  if (!thing) return;
  adventure.attempts.over('cairns', boardOf(thing), 'reset');
  laySlabs(adventure, thing, 0);
  adventure.change(thing, { step: 0, moves: '', solved: false, hint: '' });
}
const isMove = (value: unknown): value is Move => Array.isArray(value) && value.length === 3 && value.every(n => Number.isInteger(n) && n >= 0 && n <= 9);

export const cairns: Feature = {
  open(adventure) {
    const middle = cairnsSpot(adventure.land.map), built = cairnsIn(adventure);
    // Finished before it taught anything.
    if (built?.state.solved) adventure.learn('thorn_sword');
    // The last step has other stones than when these moves were made. Solved stays solved.
    if (built && built.state.deal !== DEAL) adventure.change(built, built.state.step === STEPS.length - 1 && !built.state.solved ? { moves: '', deal: DEAL } : { deal: DEAL });
    if (built && !built.state.solved) laySlabs(adventure, built, Number(built.state.step));
    if (built || !middle) return;
    adventure.add('cairns', middle.x, middle.z, { deal: DEAL });
    laySlabs(adventure, middle, 0);
    for (let across = -4; across <= 4; across++) for (let down = -4; down <= 2; down++) {
      const { x, z } = beside(middle, across, down);
      adventure.clearGround(x, z);
    }
  },
  boards(adventure) {
    const thing = cairnsIn(adventure), step = thing && STEPS[Number(thing.state.step)];
    if (!step || thing.state.solved) return [];
    return [{ puzzle: 'cairns', board: boardOf(thing), x: thing.x, z: thing.z, come: COME, go: GO, layout: step, moves: readMoves(step, thing.state.moves).map(m => [...m]) }];
  },
  /** { step, at } say which stones the browser saw: the step, and how many moves were made. Then { move }, { undo } or { again }. With { no } the move wasn't allowed there. */
  ask(adventure, player, { step, at, move, undo, again, no }) {
    const thing = cairnsIn(adventure);
    if (!thing || thing.state.solved || step !== thing.state.step || Math.hypot(player.x - thing.x, player.z - thing.z) > REACH) return;
    const now = STEPS[Number(step)]!, moves = readMoves(now, thing.state.moves);
    // Someone else was quicker. Their move is on its way to this browser.
    if (at !== moves.length) return;
    const { attempts } = adventure, board = boardOf(thing);
    if (undo === true || again === true) {
      const left = again === true ? [] : moves.slice(0, -1);
      if (moves.length) { attempts.now(player, 'cairns', board, left.map(m => [...m])); adventure.change(thing, { moves: movesText(left) }); }
      return;
    }
    if (no === true) { if (isMove(move) && !allowed(after(now, moves), move)) attempts.no(player, 'cairns', board, [...move]); return; }
    if (!isMove(move) || moves.length >= MOST_MOVES || !allowed(after(now, moves), move)) return;
    moves.push(move);
    attempts.now(player, 'cairns', board, moves.map(m => [...m]));
    if (isWon(after(now, moves))) attempts.over('cairns', board, 'solved');
    if (!isWon(after(now, moves))) adventure.change(thing, { moves: movesText(moves) });
    else if (thing.state.step === STEPS.length - 1) {
      adventure.change(thing, { moves: movesText(moves), solved: true });
      adventure.learn('thorn_sword');
    } else {
      const next = Number(step) + 1;
      adventure.change(thing, { step: next, moves: '' });
      laySlabs(adventure, thing, next);
    }
  },
};
