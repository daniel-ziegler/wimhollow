// The cave that comes up where a solved puzzle was: the view shows the puzzle as it sinks, the cave as it comes up there, and its door as it opens, and comes closer while you are inside. E at the old machine opens its crystal, which whirls and then gives what it kept.
import { caveOf, fromCave, isInside, MACHINE, TIMES } from '../../../rules/cave';
import type { Garden } from '../../../rules/features/puzzle-board';
import { gardensOf } from '../../../rules/features/puzzle-places';
import { fightOf } from '../../fight';
import type { App, Offer, StartScreen } from './screen';

/** Milliseconds: while the puzzle comes up, from when it sinks until the cave has come up in its place, from when the puzzle is solved until it sinks, and from when the cave's door opens until you see that it is open. */
const RISES = { from: 0, to: 4600 }, SINKS = { from: 0, to: 7800 }, STAYS = { from: 1200, to: 4700 }, DOOR = { from: 0, to: 2600 }, WHIRLS = { from: 0, to: TIMES.whirls + 900 };
/** Whoever is farther away isn't shown either. */
const NEAR = 18;

function one(app: App, at: Garden) {
  const { game } = app;
  /** Whether each was so when you last looked, and when it came to that while you were here. */
  const door = { was: true, at: -Infinity }, garden = { was: true, at: -Infinity }, solved = { was: true, at: -Infinity }, wakes = { was: true, at: -Infinity }, reads = { was: true, at: -Infinity };
  const notes = (one: typeof door, is: boolean, now: number) => { if (is && !one.was) one.at = now; one.was = is; };
  const during = (one: typeof door, { from, to }: { from: number; to: number }, now: number) => now > one.at + from && now < one.at + to;
  const thing = () => caveOf(game.land.ofKind('spirit_cave'), at.id);
  return {
    welcome() { door.was = garden.was = solved.was = wakes.was = reads.was = true; door.at = garden.at = solved.at = wakes.at = reads.at = -Infinity; },
    /** What the view should show for it, or null. */
    look(now: number) {
      const there = thing(), puzzle = [...game.land.ofKind('garden')].find(t => t.state.board === at.id);
      notes(door, there?.state.open === true, now); notes(reads, there?.state.read === true, now); notes(garden, puzzle?.state.gone === true, now); notes(wakes, puzzle !== undefined && puzzle.state.up !== false, now); notes(solved, puzzle?.state.solved === true, now);
      const { x, z } = game.position, close = Math.hypot(x - at.x, z - at.z) < NEAR && !fightOf(game).fighting(now);
      return there?.state.open && game.me && isInside(at, { x, z }) ? during(reads, WHIRLS, now) ? { ...fromCave(at, 0, -1.15), wide: 6.6, deep: 6 } : { ...fromCave(at, 0, -0.7), wide: 9, deep: 8.2 }
        : close && during(door, DOOR, now) ? { ...fromCave(at, 0, 0.3), wide: 11.5, deep: 9.5 }
          : close && puzzle && (during(garden, SINKS, now) || during(solved, STAYS, now) || during(wakes, RISES, now)) ? { ...fromCave(at, 0, 0.3), wide: 11.5, deep: 9.5 } : null;
    },
    offer(): Offer | null {
      const there = thing(), { x, z } = game.position, far = Math.hypot(x - at.x, z - at.z);
      if (!there || there.state.read || !there.state.open || far > MACHINE.reach || !isInside(at, { x, z })) return null;
      return { word: 'Open', name: 'Old crystal', far: Math.max(0, far - 1), at: { x: at.x, y: 2.3, z: at.z }, use: () => app.ask('cave', { read: true }) };
    },
  };
};
export const cave: StartScreen = app => {
  /** Made once the land is there. */
  let caves: ReturnType<typeof one>[] = [], of: unknown = null, looking = false;
  const all = () => { const { map } = app.game.land; if (of !== map) { of = map; caves = gardensOf(map, true).filter(g => g.cave).map(g => one(app, g)); } return caves; };
  return {
    welcome() { for (const c of all()) c.welcome(); },
    frame(now) {
      let look: ReturnType<(typeof caves)[number]['look']> = null;
      for (const c of all()) look = c.look(now) ?? look;
      if (look) app.look(look); else if (looking) app.look(null);
      looking = look !== null;
    },
    offer() { for (const c of all()) { const offer = c.offer(); if (offer) return offer; } return null; },
  };
};
