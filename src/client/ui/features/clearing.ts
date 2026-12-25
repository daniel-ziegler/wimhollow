// The clearing with the last garden. Treetops cover it until the garden before is solved. Then the view goes there, and they part.
import { reachOf, type Garden } from '../../../rules/features/puzzle-board';
import { CLEARING } from '../../../rules/grove-land';
import type { Scenery } from '../../../rules/map';
import type { Look } from '../../view/view';
import type { App } from './screen';

/** From far out, with the forest all around. A narrow screen shows less of it, so that the garden stays big enough. */
const FAR_OUT: Look = { x: CLEARING.x, z: CLEARING.z, wide: 13, deep: 33, pace: 420 };
const FILM = { starts: 1900, parts: 3300, ends: 8600, pace: 620 }; // from the moment the garden before is solved
const PART_MS = 1900, LATER_MS = 230; // how long each tree takes, and how much later the next row goes
const SEEN_FROM = 15; // tiles from the garden before. Whoever is farther away keeps their own view

interface Tree extends Scenery { /** Its row, counted from the outside, and the way it goes. */ row: number; side: -1 | 1 }
/** Rows of oaks whose tops cover the clearing on the screen. A treetop shows this far above its trunk. */
const TOP = 5.24;
const TREES: readonly Tree[] = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].flatMap((column, i) => [-2, -1, 0, 1, 2].flatMap((line, k): Tree[] => {
  const size = 1.12 + ((i * 3 + k * 5) % 4) * 0.05, right = column * 3.5 + (k % 2 ? 0.7 : -0.5), down = line * 4.1 + (i % 2 ? 0.9 : -0.6);
  if (Math.hypot(right, down) > CLEARING.reach + 1.6) return [];
  const trunk = down + TOP * size;
  return [{ id: i * 7 + k, kind: 'oak', x: CLEARING.x + right * 0.7431 + trunk * 0.6691, z: CLEARING.z - right * 0.6691 + trunk * 0.7431, radius: 0, size, row: 2.5 - Math.abs(column), side: column < 0 ? -1 : 1 }];
}));
/** Where a tree is, this long after they began to part: it shakes, moves aside and is gone between the others. */
function parted(tree: Tree, ms: number): Tree | null {
  const t = (ms - tree.row * LATER_MS) / PART_MS;
  if (t >= 1) return null;
  const go = Math.max(0, (t - 0.2) / 0.8), far = go * go * (3 - 2 * go) * (5 + tree.row * 3.4), shake = ms > 0 ? Math.sin(ms / 38 + tree.id) * 0.07 * Math.min(1, ms / 200) * (1 - go) : 0, right = tree.side * far + shake;
  return { ...tree, x: tree.x + right * 0.7431, z: tree.z - right * 0.6691, size: tree.size * (1 - Math.max(0, (go - 0.6) / 0.4) ** 2 * 0.97) };
}

export function clearing(app: App, last: Garden, before: Garden) {
  let solvedAt: number | null = null, filming = false, shown: 'none' | 'all' | 'moving' = 'none';
  return {
    welcome() { solvedAt = null; filming = false; shown = 'none'; app.shelter([]); },
    /** The garden before was just solved. */
    opens(now: number) {
      const { x, z } = app.game.position;
      solvedAt = now; filming = Math.hypot(x - before.x, z - before.z) < SEEN_FROM;
    },
    /** Where to look, if it isn't at yourself. `open`: the garden before is solved. `done`: this one is too. */
    frame(now: number, open: boolean, done: boolean): Look | null {
      if (!open) { if (shown !== 'all') { shown = 'all'; app.shelter(TREES); } }
      else if (shown !== 'none') {
        const ms = solvedAt === null ? Infinity : now - solvedAt - FILM.parts, trees = TREES.flatMap(t => parted(t, ms) ?? []);
        if (ms > 0) { app.shelter(trees); shown = trees.length ? 'moving' : 'none'; }
      }
      const since = solvedAt === null ? Infinity : now - solvedAt, { x, z } = app.game.position;
      if (filming && since < FILM.ends) return since < FILM.starts ? null : { ...FAR_OUT, pace: FILM.pace };
      filming = false;
      return open && !done && Math.hypot(x - last.x, z - last.z) < CLEARING.reach ? FAR_OUT : null;
    },
    /** Whether the view belongs to the film right now. */
    get filming() { return filming; },
  };
}
/** You see the last garden from far out until you are right beside it. */
export const nearEnough = (garden: Garden, here: boolean) => reachOf(garden) + (garden.chest ? (here ? 1.7 : 0.8) : here ? 2.2 : 1.6);
