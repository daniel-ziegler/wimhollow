// The cave that comes up where a solved puzzle was: the view shows the puzzle as it sinks, the cave as it comes up there, and its door as it opens, and comes closer while you are inside. E at the old machine opens its crystal, which whirls and then gives what it kept.
import { AT, caveOf, fromCave, isInside, MACHINE, OPENED_BY, TIMES } from '../../../rules/cave';
import { fightOf } from '../../fight';
import type { StartScreen } from './screen';

/** Milliseconds: while the puzzle comes up, from when it sinks until the cave has come up in its place, from when the puzzle is solved until it sinks, and from when the cave's door opens until you see that it is open. */
const RISES = { from: 0, to: 4600 }, SINKS = { from: 0, to: 7800 }, STAYS = { from: 1200, to: 4700 }, DOOR = { from: 0, to: 2600 }, WHIRLS = { from: 0, to: TIMES.whirls + 900 };
/** Whoever is farther away isn't shown either. */
const NEAR = 18;

export const cave: StartScreen = app => {
  const { game } = app;
  /** Whether each was so when you last looked, and when it came to that while you were here. */
  const door = { was: true, at: -Infinity }, garden = { was: true, at: -Infinity }, solved = { was: true, at: -Infinity }, wakes = { was: true, at: -Infinity }, reads = { was: true, at: -Infinity };
  let looking = false;
  const notes = (one: typeof door, is: boolean, now: number) => { if (is && !one.was) one.at = now; one.was = is; };
  const during = (one: typeof door, { from, to }: { from: number; to: number }, now: number) => now > one.at + from && now < one.at + to;
  const thing = () => caveOf(game.land.ofKind('spirit_cave'));
  return {
    welcome() { door.was = garden.was = solved.was = wakes.was = reads.was = true; door.at = garden.at = solved.at = wakes.at = reads.at = -Infinity; },
    frame(now) {
      const there = thing(), puzzle = [...game.land.ofKind('garden')].find(t => t.state.board === OPENED_BY.board);
      notes(door, there?.state.open === true, now); notes(reads, there?.state.read === true, now); notes(garden, puzzle?.state.gone === true, now); notes(wakes, puzzle !== undefined && puzzle.state.up !== false, now); notes(solved, puzzle?.state.solved === true, now);
      const { x, z } = game.position, close = Math.hypot(x - AT.x, z - AT.z) < NEAR && !fightOf(game).fighting(now);
      const look = there?.state.open && game.me && isInside({ x, z }) ? during(reads, WHIRLS, now) ? { ...fromCave(0, -1.15), wide: 6.6, deep: 6 } : { ...fromCave(0, -0.7), wide: 9, deep: 8.2 }
        : close && during(door, DOOR, now) ? { ...fromCave(0, 0.3), wide: 11.5, deep: 9.5 }
          : close && puzzle && (during(garden, SINKS, now) || during(solved, STAYS, now) || during(wakes, RISES, now)) ? { ...fromCave(0, 0.3), wide: 11.5, deep: 9.5 } : null;
      if (look) app.look(look); else if (looking) app.look(null);
      looking = look !== null;
    },
    offer() {
      const there = thing(), { x, z } = game.position, far = Math.hypot(x - AT.x, z - AT.z);
      if (!there || there.state.read || !there.state.open || far > MACHINE.reach || !isInside({ x, z })) return null;
      return { word: 'Open', name: 'Old crystal', far: Math.max(0, far - 1), at: { x: AT.x, y: 2.3, z: AT.z }, use: () => app.ask('cave', { read: true }) };
    },
  };
};
