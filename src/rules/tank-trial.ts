// On trial, only in the lab (`&tank`, client/alone.ts): a tank whose Turtle goes off. A Finisher builds a plate, a hit breaks it, and that sets off the patches of a chain that touch the Turtle.
// It lies on the rule of patch-touch.ts, where a patch helps all it touches, and nothing costs energy there (SPIRIT.free).
import type { ItemId } from './items';
import { CHAIN, PIECES, type PieceInfo } from './patchwork';
import { CHAINED, useTouch } from './patch-touch';
import { SPIRIT } from './spirit';

/** breaks: whether a plate that breaks sets anything off. A switch on the page turns it off, to compare. */
export const TANK = { on: false, breaks: true };
/** The board that Tobias played in the last playtest: item, x, y, turn. The Turtle lies where it touches the Seed Pod as well as the shield, and Radiance, the Echo Shell and the pendant made room for it. */
export const TANK_BOARD: readonly (readonly [ItemId, number, number, number])[] = [
  ['acorn_shield', 3, 2, 3], ['leather_boots', 5, 3, 3], ['blue_pendant', 5, 1, 0], ['grasshopper', 2, 2, 0], ['turtle', 4, 3, 0], ['firecracker', 4, 2, 0], ['echo_shell', 4, 1, 0], ['radiance_patch', 5, 2, 0], ['bluebell', 0, 0, 0], ['cloth_heart', 1, 0, 0],
];
/** Call it before anything asks what a patch does. It can't be taken back on that page. */
export function useTank() {
  useTouch();
  TANK.on = true; SPIRIT.free = true;
  const all = PIECES as { [I in ItemId]?: PieceInfo };
  all.turtle = { ...all.turtle!, chain: { starts: 'breaks' } };
  // It has no rule of its own there yet, so it goes as all others of a chain.
  all.echo_shell = { ...all.echo_shell!, arrows: [] };
  (CHAINED as { [I in ItemId]?: string }).echo_shell = `Your last hit happens a second time, with ${CHAIN.echo.part * 100}% of its damage`;
}
