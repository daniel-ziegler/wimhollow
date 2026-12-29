// The cave that a solved puzzle opens: the view shows the door as it opens, comes closer while you are inside, and shows the puzzle as it sinks. E at the old machine learns what it knows.
import { AT, caveOf, fromCave, isInside, MACHINE, OPENED_BY } from '../../../rules/cave';
import { fightOf } from '../../fight';
import type { StartScreen } from './screen';

/** Milliseconds. The door waits until the puzzle has let go of the view. */
const DOOR = { from: 2000, to: 5600 }, SINKS = { from: 300, to: 4000 };
/** Whoever is farther away isn't shown either. */
const NEAR = 18;

export const cave: StartScreen = app => {
  const { game } = app;
  /** Whether each was so when you last looked, and when it came to that while you were here. */
  const door = { was: true, at: -Infinity }, garden = { was: true, at: -Infinity };
  let looking = false;
  const notes = (one: typeof door, is: boolean, now: number) => { if (is && !one.was) one.at = now; one.was = is; };
  const during = (one: typeof door, { from, to }: typeof DOOR, now: number) => now > one.at + from && now < one.at + to;
  const thing = () => caveOf(game.land.ofKind('spirit_cave'));
  return {
    welcome() { door.was = garden.was = true; door.at = garden.at = -Infinity; },
    frame(now) {
      const there = thing(), puzzle = there && [...game.land.ofKind('garden')].find(t => t.state.board === OPENED_BY.board);
      notes(door, there?.state.open === true, now); notes(garden, puzzle?.state.gone === true, now);
      const { x, z } = game.position, close = there !== null && Math.hypot(x - AT.x, z - AT.z) < NEAR && !fightOf(game).fighting(now);
      const look = there && game.me && isInside({ x, z }) ? { ...fromCave(0, -0.7), wide: 9, deep: 8.2 }
        : close && during(door, DOOR, now) ? { ...fromCave(0, 0.6), wide: 11, deep: 9 }
          : close && puzzle && during(garden, SINKS, now) ? { x: puzzle.x, z: puzzle.z, wide: 11, deep: 9 } : null;
      if (look) app.look(look); else if (looking) app.look(null);
      looking = look !== null;
    },
    offer() {
      const there = thing(), { x, z } = game.position, far = Math.hypot(x - AT.x, z - AT.z);
      if (!there || there.state.read || !there.state.open || far > MACHINE.reach || !isInside({ x, z })) return null;
      return { word: 'Learn', name: 'Old knowledge', far: Math.max(0, far - 1), at: { x: AT.x, y: 2.3, z: AT.z }, use: () => app.ask('cave', { read: true }) };
    },
  };
};
