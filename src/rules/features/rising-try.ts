// Only for a page that runs by itself (?test=rising): the old puzzle that comes out of the ground, in a meadow, with buttons for all that it does.
import type { Adventure } from '../adventure';
import { OPENED_BY } from '../cave';
import type { Player } from '../world';
import { allFences, holds, isFinished, fenceText, reachOf } from './puzzle-board';
import { puzzle } from './puzzle';
import { gardensOf } from './puzzle-places';

export const RISING = ['under', 'beside', 'mice', 'solve'] as const;
export type Rising = (typeof RISING)[number];
export const isRising = (value: unknown): value is Rising => RISING.includes(value as Rising);
/** Milliseconds: until it comes up again, and how long a solved one stays. */
const AGAIN = 3300, STAYS = 5200;
const comes = new WeakMap<Adventure, { up: number; down: number }>();

/** null: for someone who just came. */
export function tryRising(adventure: Adventure, player: Player, what: Rising | null) {
  const garden = gardensOf(adventure.land.map, true).find(g => g.id === OPENED_BY.board)!, { board } = garden, none = { fence: fenceText([board.start]), solved: false, gone: false, up: false, clues: 0 };
  let thing = adventure.thingsOf('garden').find(t => t.state.board === garden.id);
  if (what === 'mice' || what === 'solve') {
    if (!thing?.state.up || thing.state.solved || thing.state.gone) return;
    const fence = what === 'solve' ? [...allFences(board)].find(f => holds(board, f)) : wrongFence(board);
    if (Math.hypot(player.x - garden.x, player.z - garden.z) > reachOf(garden) + 1.4) adventure.moveTo(player, garden.x + 4.45, garden.z + 0.16);
    puzzle.ask!(adventure, player, { garden: garden.id, fence, done: true });
    return;
  }
  const wasUp = thing?.state.up === true && !thing.state.gone;
  // It teaches nothing here, so that no recipe's card gets in the way.
  adventure.remember(`teaches:${OPENED_BY.place}`, true);
  if (thing) adventure.change(thing, none); else thing = adventure.add('garden', garden.x, garden.z, { board: garden.id, ...none });
  for (let x = -3.6; x <= 3.6; x += 0.9) for (let z = -3.6; z <= 3.6; z += 0.9) adventure.clearGround(garden.x + x, garden.z + z);
  const at = what === 'beside' ? { x: garden.x + 4.45, z: garden.z + 0.16 } : { x: garden.x + 1.87, z: garden.z + 0.2 };
  adventure.moveTo(player, at.x, at.z);
  comes.set(adventure, { up: adventure.now + (wasUp ? AGAIN : 1500), down: Infinity });
}
/** A finished fence that lets the mice through. */
function wrongFence(board: ReturnType<typeof gardensOf>[number]['board']): number[] | undefined {
  const next = (c: number) => board.lines.flatMap(l => (l.a === c ? [l.b] : l.b === c ? [l.a] : [])), all: number[][] = [[board.start]];
  for (let fence = all.shift(); fence; fence = all.shift()) {
    if (isFinished(board, fence)) { if (!holds(board, fence)) return fence; continue; }
    for (const c of next(fence.at(-1)!)) if (!fence.includes(c)) all.push([...fence, c]);
  }
  return undefined;
}
/** Call it for every step. */
export function keepRising(adventure: Adventure) {
  const when = comes.get(adventure), thing = adventure.thingsOf('garden').find(t => t.state.board === OPENED_BY.board);
  if (!when || !thing) return;
  if (adventure.now > when.up) { when.up = Infinity; adventure.change(thing, { up: true }); }
  if (thing.state.solved && !thing.state.gone) { if (when.down === Infinity) when.down = adventure.now + STAYS; else if (adventure.now > when.down) { when.down = Infinity; adventure.change(thing, { gone: true }); } }
}
