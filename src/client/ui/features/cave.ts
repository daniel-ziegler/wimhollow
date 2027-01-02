// The cave that comes up where a solved puzzle was: the view shows the puzzle as it sinks, the cave as it comes up there, and its door as it opens, and comes closer while you are inside. E at the old machine opens its crystal, which whirls and then gives what it kept.
import { CAVE, caveIn, fromCave, hasCave, isInside, isUp, keepWalls, MACHINE, MOUTH, TIMES, type Old } from '../../../rules/cave';
import { slabsUp } from '../../../rules/features/cairns';
import type { ThingState } from '../../../rules/things';
import { fightOf } from '../../fight';
import { oldOn, oldStates } from '../../old-puzzles';
import './cave.css';
import { groundSounds } from './ground-sounds';
import type { App, Offer, StartScreen } from './screen';

/** Milliseconds: while the puzzle comes up, from when it sinks until the cave has come up in its place, from when the puzzle is solved until it sinks, and from when the cave's door opens until you see that it is open. */
const RISES = { from: 0, to: 4600 }, SINKS = { from: 0, to: 7800 }, STAYS = { from: 1200, to: 4700 }, DOOR = { from: 0, to: 2600 }, WHIRLS = { from: 0, to: TIMES.whirls + 900 };
/** Whoever is farther away isn't shown either. */
const NEAR = 18;
/** How high the sign hangs over the open door. */
const DOOR_TOP = 2.5;
/** Within so many tiles of the doorway a friend's name would lie under the sign, which then hangs so much higher. */
const IN_DOOR = 1.6, OVER_NAME = 1;

function one(app: App, at: Old) {
  const { game } = app, sounds = groundSounds();
  /** Whether each was so when you last looked, and when it came to that while you were here. */
  const door = { was: true, at: -Infinity }, garden = { was: true, at: -Infinity }, solved = { was: true, at: -Infinity }, wakes = { was: true, at: -Infinity }, reads = { was: true, at: -Infinity };
  const notes = (one: typeof door, is: boolean, now: number) => { if (is && !one.was) one.at = now; one.was = is; };
  const during = (one: typeof door, { from, to }: { from: number; to: number }, now: number) => now > one.at + from && now < one.at + to;
  return {
    welcome() { sounds.welcome(); door.was = garden.was = solved.was = wakes.was = reads.was = true; door.at = garden.at = solved.at = wakes.at = reads.at = -Infinity; },
    /** What the view should show for it, or null. */
    look(now: number, state: ThingState | undefined) {
      const cave = hasCave(state) ? caveIn(state) : 0, open = cave >= CAVE.open;
      notes(door, open, now); notes(reads, cave >= CAVE.whirls, now); notes(garden, state?.gone === true, now); notes(wakes, state !== undefined && isUp(state), now); notes(solved, state?.solved === true, now);
      const { x, z } = game.position, far = Math.hypot(x - at.x, z - at.z), close = far < NEAR && !fightOf(game).inCombat;
      sounds.frame(state, far);
      return open && game.me && isInside(at, { x, z }) ? during(reads, WHIRLS, now) ? { ...fromCave(at, 0, -1.15), wide: 6.6, deep: 6 } : { ...fromCave(at, 0, -0.7), wide: 9, deep: 8.2 }
        : close && during(door, DOOR, now) ? { ...fromCave(at, 0, 0.3), wide: 11.5, deep: 9.5 }
          : close && state && (during(garden, SINKS, now) || during(solved, STAYS, now) || during(wakes, RISES, now)) ? { ...fromCave(at, 0, 0.3), wide: 11.5, deep: 9.5 } : null;
    },
    offer(state: ThingState | undefined): Offer | null {
      const { x, z } = game.position, far = Math.hypot(x - at.x, z - at.z);
      if (caveIn(state) !== CAVE.open || far > MACHINE.reach || !isInside(at, { x, z })) return null;
      return { word: 'Open', name: 'Old crystal', far: Math.max(0, far - 1), at: { x: at.x, y: 2.3, z: at.z }, use: () => app.ask('cave', { read: true }) };
    },
  };
};
export const cave: StartScreen = app => {
  /** Made once the land is there. */
  let caves: (ReturnType<typeof one> & { at: Old })[] = [], of: unknown = null, looking = false;
  const sign = document.createElement('button'); sign.type = 'button';
  sign.id = 'cave-sign'; sign.className = 'over'; sign.textContent = 'Walk in'; sign.hidden = true;
  document.getElementById('hud')!.prepend(sign);
  let asks: Old | null = null, lift = 0;
  // It looks like a button, so that a finger or a click on it walks in, up to the crystal.
  sign.addEventListener('click', () => { if (asks) app.walkTo(fromCave(asks, 0, MOUTH.z + 1.2), fromCave(asks, 0, 1.35)); sign.blur(); });
  /** Over the open door of every cave whose crystal still waits: newcomers took the dark doorway for a shut one, and somebody who knew caves thought that a puzzle had given nothing. */
  function invite(states: ReadonlyMap<string, ThingState>) {
    const me = app.game.position, open = caves.find(({ at }) => caveIn(states.get(at.id)) === CAVE.open && Math.hypot(at.x - me.x, at.z - me.z) < NEAR);
    asks = open?.at ?? null;
    // Above the name of a friend who stands in the doorway.
    const door = open && fromCave(open.at, 0, MOUTH.z), friend = !!door && [...app.game.people.values()].some(p => p.id !== app.game.you && Math.hypot(p.shown.x - door.x, p.shown.z - door.z) < IN_DOOR);
    lift += ((friend ? OVER_NAME : 0) - lift) * 0.15;
    app.pin(sign, open && !isInside(open.at, me) && !fightOf(app.game).inCombat ? { ...fromCave(open.at, 0, MOUTH.z), y: DOOR_TOP + lift } : null);
  }
  const all = () => { const { map } = app.game.land; if (of !== map) { of = map; caves = oldOn(map).map(at => ({ at, ...one(app, at) })); } return caves; };
  return {
    welcome() { for (const c of all()) c.welcome(); },
    frame(now) {
      let look: ReturnType<(typeof caves)[number]['look']> = null;
      if (!all().length) return;
      const states = oldStates(app.game);
      for (const c of all()) look = c.look(now, states.get(c.at.id)) ?? look;
      // This page walks by itself, so it needs their walls too.
      const there = caves.flatMap(({ at }) => { const state = states.get(at.id); return state ? [{ at, state }] : []; });
      keepWalls(app.game.land, null, there, slabsUp(there));
      if (look) app.look(look); else if (looking) app.look(null);
      looking = look !== null;
      invite(states);
    },
    offer() { if (!all().length) return null; const states = oldStates(app.game); for (const c of all()) { const offer = c.offer(states.get(c.at.id)); if (offer) return offer; } return null; },
  };
};
