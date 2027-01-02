// The patchwork on trial where patches set each other off (src/rules/new-board.ts): a board where everything touches must come to an end after each Shift, or the server would never rest.
import { expect, test } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { boardWith, type Row } from '../src/rules/features/build';
import { landedAt, startNewBoard } from '../src/rules/features/new-board';
import { lay, liftPockets } from '../src/rules/features/patchwork';
import { LANDS } from '../src/rules/lands';
import { World } from '../src/rules/world';

test('one Shift sets off each patch once, and a shell repeats it once', () => {
  startNewBoard();
  let now = 1e12, went = 0;
  const skip = () => {}, valley = LANDS['valley-1'](), world = new World({ ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [], empty: true } as never), adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: () => 0.5, cleared: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip }, tell(m: { t: string; feature?: string; news?: unknown }) { if (m.t === 'news' && m.feature === 'newBoard') went += (m.news as { went: number[] }).went.length; } } as never, true, true);
  const player = world.join('You', 0 as never); adventure.joined(player);
  // Turtles in rings around the pendant, so that there are many ways around, and a shell at the pendant and at a patch.
  const rows: Row[] = [['moonsliver', 0, 0, 0], ['leather_boots', 5, 0, 0], ['blue_pendant', 3, 3, 0]];
  for (const [x, y] of [[2, 2], [3, 2], [4, 2], [2, 3], [4, 3], [2, 4], [4, 4], [3, 5], [2, 5]] as const) rows.push(['crow_feather', x, y, 0]);
  rows.push(['echo_shell', 3, 4, 3], ['echo_shell', 5, 3, 2]);
  adventure.give(player, { needle: 1, moonsliver: 1, leather_boots: 1, blue_pendant: 1, crow_feather: 9, echo_shell: 2 });
  liftPockets(adventure, player, 24); lay(adventure, player, boardWith(rows, 24));
  const rests = () => { went = 0; for (let i = 0; i < 400; i++) { now += 50; world.step(50); adventure.step(); } return went; };
  rests(); landedAt(adventure, player, player);
  const first = rests();
  expect(first).toBeGreaterThan(9); expect(first).toBeLessThanOrEqual(2 * 9 + 2 * 2 + 2);
  expect(rests()).toBe(0);
});
