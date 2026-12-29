// Only for a page that runs by itself (?test=rising): the old puzzle that comes out of the ground, in a meadow, with buttons for all that it does.
import type { Adventure } from '../adventure';
import { CAVE, CAVES, type Cave, isGiven, signOf } from '../cave';
import { leaveCaves } from './cave-doors';
import { far } from '../numbers';
import type { Player } from '../world';
import { allFences, holds, fenceText, reachOf } from './puzzle-board';
import { changeGarden, gardenFor } from './own-puzzles';
import { puzzle } from './puzzle';
import { markTaught } from './teaching';
import { gardensOf } from './puzzle-places';

export const RISING = ['wake', 'under', 'solve', 'again'] as const;
export type Rising = (typeof RISING)[number];
export const isRising = (value: unknown): value is Rising => RISING.includes(value as Rising);
/** What the crystal gives here, one each time that someone starts over. A world with so few puzzles knows them all from the beginning, so it forgets them before anyone comes. */
const GIVES = ['storage_chest', 'sun_catcher', 'rain_chain', 'moonlight', 'reed_cloth'] as const, gave = new WeakSet<Adventure>();
export const forgetForRising = (adventure: Adventure) => { for (const recipe of GIVES) adventure.forget(recipe); };
const [{ board: BOARD, place: PLACE }] = CAVES as [Cave];
const solves = new WeakMap<Adventure, { player: Player; at: number }>();

/** null: for someone who just came. */
export function tryRising(adventure: Adventure, player: Player, what: Rising | null) {
  const garden = gardensOf(adventure.land.map, true).find(g => g.id === BOARD)!, { board } = garden, sign = signOf(garden);
  let thing = adventure.thingsOf('garden').find(t => t.state.board === garden.id);
  const start = () => {
    leaveCaves(adventure);
    const none = { fence: fenceText([board.start]), solved: false, gone: false, up: false, clues: 0, cave: CAVE.none };
    thing ??= adventure.add('garden', garden.x, garden.z, { board: garden.id, ...none });
    changeGarden(adventure, player, thing, none);
    // The cave would teach everything that is left in a world with so few puzzles. Here it is one recipe, see GIVES.
    markTaught(adventure, player, PLACE);
    for (let x = -4.5; x <= 4.5; x += 0.9) for (let z = -4.5; z <= 4.5; z += 0.9) adventure.clearGround(garden.x + x, garden.z + z);
    adventure.moveTo(player, sign.x + 1.39, sign.z - 0.78);
  };
  const state = () => gardenFor(adventure, player, thing!);
  if (what === null || what === 'again' || !thing || state().gone || state().solved) start();
  if (!thing || what === null || what === 'again') return;
  if (what === 'wake' || what === 'under') {
    if (state().up) start();
    if (what === 'under') adventure.moveTo(player, garden.x + 1.87, garden.z + 0.2);
    changeGarden(adventure, player, thing, { up: true });
    return;
  }
  // It comes up first.
  if (!state().up) { changeGarden(adventure, player, thing, { up: true }); solves.set(adventure, { player, at: adventure.now + 4500 }); return; }
  if (far(player, garden) > reachOf(garden) + 1.4) adventure.moveTo(player, garden.x + 4.45, garden.z + 0.16);
  puzzle.ask!(adventure, player, { garden: garden.id, fence: [...allFences(board)].find(f => holds(board, f)), done: true });
}
/** Call it for every step. */
export function keepRising(adventure: Adventure) {
  const soon = solves.get(adventure);
  if (soon && adventure.now > soon.at) { solves.delete(adventure); tryRising(adventure, soon.player, 'solve'); }
  const there = adventure.thingsOf('garden').find(t => t.state.board === BOARD), [you] = adventure.players.values();
  if (!there || !you || !isGiven(gardenFor(adventure, you, there))) { gave.delete(adventure); return; }
  const next = GIVES.find(r => !adventure.knows(r));
  if (next && !gave.has(adventure)) { gave.add(adventure); adventure.learnAll(next); }
}
