// Nothing harms whoever is at a puzzle from when it is out of the ground until they have left its cave, because Becca wants nobody to be attacked while they think, or to fall before they get what it keeps. Every enemy asks
// through isSpared (chatting.ts). Close to any puzzle enemies never go (GARDEN_PEACE in imps.ts), but its sign, and the spot from which the view moves in, lie outside of that. None lives where it could notice them there (`puzzle` in DENS).
import type { Adventure } from '../adventure';
import { CAVE, caveIn, isAt, isUp } from '../cave';
import type { Player } from '../world';
import { oldPuzzles, thingOfOld } from './cave-doors';
import { puzzleFor } from './own-puzzles';

/** Whoever swung at or hit something isn't left alone for this long after it, in milliseconds, so that nobody fights from there. */
const CALMS = 2000;
/** What was found in this step, since every enemy asks for everyone. */
const found = new WeakMap<Player, { now: number; solves: boolean }>();

function solves(adventure: Adventure, player: Player): boolean {
  const last = found.get(player), { now } = adventure;
  if (last?.now === now) return last.solves;
  const solves = oldPuzzles(adventure).some(old => {
    const thing = isAt(old, player) && thingOfOld(adventure, old), state = thing && puzzleFor(adventure, player, thing);
    return !!state && !state.waits && (state.solved || state.gone ? caveIn(state) !== CAVE.left : isUp(state));
  });
  found.set(player, { now, solves });
  return solves;
}
/** Whether they are at a puzzle of theirs, or at the cave that comes up in its place, until that is gone or they leave, and not in the middle of a fight. fought: when they last hit or swung at something. */
export const isSolving = (adventure: Adventure, player: Player, fought: number): boolean => adventure.now - fought >= CALMS && solves(adventure, player);
