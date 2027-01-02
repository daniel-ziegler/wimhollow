// The small caves that come up where solved puzzles were, see rules/cave.ts. Every person has their own, as they have the puzzles (own-puzzles.ts), and nobody else sees it. Once they have opened the crystal inside and stepped out, its door shuts behind them and it goes back into the ground for good.
import type { Adventure } from '../adventure';
import { CAVE, caveIn, CAVE_ROOM, goesThroughWall, gotNote, hasCave, isAt, isInside, isInWall, isOut, isUp, keepWalls, MACHINE, TIMES, type Old } from '../cave';
import { listItems, type ItemId } from '../items';
import type { Thing, ThingState } from '../things';
import type { Player } from '../world';
import { slabsUp } from './cairns';
import { clearCave, makeWay, oldPuzzles, putOut, thingOfOld } from './cave-doors';
import { isDown } from './combat';
import { hasWon, isPathOpen } from './ending';
import type { Feature } from './feature';
import { allDone, changePuzzle, puzzleFor, shareOut } from './own-puzzles';
import { clearFinds, isBuiltOn, isCairnPlace, LESSON, puzzlesAt } from './puzzle-places';
import { findInstead } from './puzzle-finds';
import { sharedTeaching, teachOwn } from './teaching';

type Waits = 'sink' | 'rise' | 'open' | 'sleep' | 'give' | 'leave';
/** Since when the world waits for what comes next at each puzzle: for it to go back to sleep because its person left, to sink for good, for the cave to come up, its door to open, or for it to go again. Starts over with the world, which only makes it take a little longer. */
const waiting = new WeakMap<Adventure, Map<string, { for: Waits; since: number }>>();
const waitingIn = (adventure: Adventure) => { let all = waiting.get(adventure); if (!all) waiting.set(adventure, all = new Map()); return all; };
function waited(adventure: Adventure, id: string, what: Waits, ms: number): boolean {
  const all = waitingIn(adventure), now = all.get(id);
  if (now?.for !== what) { all.set(id, { for: what, since: adventure.now }); return false; }
  if (adventure.now - now.since < ms) return false;
  all.delete(id);
  return true;
}
/** How often to look whether everyone is through with a puzzle, in milliseconds. */
const LOOKS = 2000, looked = new WeakMap<Adventure, number>();
/** The very first puzzle keeps its ground for whoever joins later, or they would never see a cave come up and walk into one. Not for someone who plays alone, and not where people have built there already. */
const keepsFirst = (adventure: Adventure, at: Old, thing: Thing) => !adventure.solo && thing.state.board === LESSON && !isBuiltOn(adventure, at, CAVE_ROOM);
/** One puzzle as one person has it. */
interface Mine { readonly key: string; readonly me: Player; readonly state: ThingState; change(state: ThingState): void }
const mine = (adventure: Adventure, { id }: Old, thing: Thing, me: Player): Mine => ({ key: `${id} ${adventure.key(me)}`, me, state: puzzleFor(adventure, me, thing), change(state) { changePuzzle(adventure, me, thing, state); } });
/** What the machine gives everyone who has come that far, once each, also whoever comes later. */
function handOut(adventure: Adventure, player: Player, { id, cave }: Old) {
  const note = gotNote(adventure, player, id);
  if (!cave.gives || adventure.recall(note) || (cave.after && !hasWon(adventure, player))) return;
  adventure.remember(note, true);
  adventure.give(player, cave.gives);
  for (const [item] of listItems(cave.gives) as [ItemId, number][]) adventure.news('bag', { got: item }, player);
}
/** The crystal has whirled, and gives what it kept. */
function give(adventure: Adventure, { id, cave, stones }: Old, { me, change }: Mine, as: number = CAVE.given) {
  change({ cave: as });
  // The screens show what comes now as what this person found.
  adventure.news('bag', { solved: me.id }, me);
  const learned = (cave.learns ?? []).map(recipe => adventure.learnFor(me, recipe));
  // Several stones one after another each teach something, all of it together now.
  const news = (stones && isCairnPlace(id) ? puzzlesAt(id) : [cave.place]).map(puzzle => teachOwn(adventure, me, puzzle));
  // Never an empty cave, also for whoever knows all of it already. One with something of its own gives that, but the canoe only comes to whoever has beaten the Wartlock.
  const gives = cave.gives !== undefined && (!cave.after || hasWon(adventure, me));
  if (!gives && !learned.includes(true) && !news.includes(true)) findInstead(adventure, me);
}
function step(adventure: Adventure, at: Old, own: Mine) {
  const { key, me, state } = own, cave = caveIn(state);
  if (cave >= CAVE.given) {
    for (const recipe of at.cave.learns ?? []) if (!adventure.hasLearned(me, recipe)) adventure.learnFor(me, recipe);
    handOut(adventure, me, at);
    // It stays as long as they look around in it. Then its door shuts at once, so that nobody walks back into it while it sinks.
    if (cave === CAVE.given && isOut(at, me)) own.change({ cave: CAVE.goes });
    if (cave === CAVE.goes && waited(adventure, key, 'leave', TIMES.goes)) own.change({ cave: CAVE.left });
    return;
  }
  if (cave === CAVE.whirls) { if (waited(adventure, key, 'give', TIMES.whirls)) give(adventure, at, own); return; }
  if (cave === CAVE.open) return;
  if (cave === CAVE.shut) { if (waited(adventure, key, 'open', TIMES.rises)) own.change({ cave: CAVE.open }); return; }
  if (state.gone) {
    if (!waited(adventure, key, 'rise', TIMES.sinks)) return;
    // Where people have built on its ground there is no room for a cave, so they get what it has right away.
    if (isBuiltOn(adventure, at, CAVE_ROOM)) { give(adventure, at, own, CAVE.left); return; }
    clearFinds(adventure, at, CAVE_ROOM); clearCave(adventure, at); makeWay(adventure, at, [me]);
    own.change({ cave: CAVE.shut });
    return;
  }
  if (state.solved) { if (waited(adventure, key, 'sink', TIMES.stays)) own.change({ gone: true }); return; }
  // Once they have left, it goes back into the ground and waits at its sign again, just as it was.
  if (!isUp(state) || isAt(at, me)) { if (waitingIn(adventure).get(key)?.for === 'sleep') waitingIn(adventure).delete(key); return; }
  if (waited(adventure, key, 'sleep', TIMES.leaves)) own.change({ up: false });
}

/** Where everyone was a step ago, and which caves stood there for them. */
const before = new WeakMap<Player, { x: number; z: number; caves: ReadonlySet<Old> }>();
/** Farther in one step is a way home or the like, which may begin in a cave. Nobody gets into one by less than the second but on foot. */
const TAKEN = { out: 6, in: 1.5 };
/** The door is the only way in and out. The walls see to that (Land.walk), and whoever still got through one, or into it, stands in front of the door again. Their puzzle stays as it is. */
function keepToDoor(adventure: Adventure, player: Player, all: readonly { at: Old; state: ThingState }[]) {
  const was = before.get(player), caves = new Set<Old>();
  for (const { at, state } of all) {
    if (!hasCave(state)) continue;
    caves.add(at);
    if (Math.hypot(player.x - at.x, player.z - at.z) > TAKEN.out) continue;
    const shut = caveIn(state) === CAVE.shut || caveIn(state) === CAVE.goes, inside = isInside(at, player), far = was ? Math.hypot(player.x - was.x, player.z - was.z) : 0;
    if ((shut && inside && !isOut(at, player)) || isInWall(at, shut, player) || (was?.caves.has(at) && far < (inside ? TAKEN.in : TAKEN.out) && goesThroughWall(at, was, player))) putOut(adventure, at, player);
  }
  before.set(player, { x: player.x, z: player.z, caves });
}

export const cave: Feature = {
  gear: true,
  open(adventure) { const keys = shareOut(adventure); if (keys.length) sharedTeaching(adventure, keys); },
  step(adventure) {
    const all = oldPuzzles(adventure).flatMap(at => { const thing = thingOfOld(adventure, at); return thing ? [{ at, thing }] : []; });
    if (!all.length) return;
    const looks = adventure.now - (looked.get(adventure) ?? -LOOKS) >= LOOKS; if (looks) looked.set(adventure, adventure.now);
    for (const { at, thing } of all) {
      if (looks) { const free = allDone(adventure, thing) && !keepsFirst(adventure, at, thing); if (thing.state.free !== free) adventure.change(thing, { free }); }
      if (!at.cave.after) continue;
      const waits = !isPathOpen(adventure);
      if (thing.state.waits !== waits) adventure.change(thing, { waits });
    }
    /** Every cave that somebody has. Enemies stay out of all of them. */
    const there: { at: Old; state: ThingState }[] = [];
    for (const player of adventure.players.values()) {
      for (const { at, thing } of all) if (!at.cave.after || !thing.state.waits) step(adventure, at, mine(adventure, at, thing, player));
      const now = all.map(({ at, thing }) => ({ at, state: puzzleFor(adventure, player, thing) }));
      keepWalls(adventure.land, player, now, slabsUp(now));
      keepToDoor(adventure, player, now);
      for (const one of now) if (hasCave(one.state) && !there.some(t => t.at === one.at)) there.push(one);
    }
    keepWalls(adventure.land, null, there);
  },
  left(adventure, player) { before.delete(player); keepWalls(adventure.land, player, []); adventure.land.cavesOf.delete(player); },
  /** { read }: they open the crystal of the cave that they are in. */
  ask(adventure, player, { read }) {
    if (read !== true || isDown(adventure, player)) return;
    const at = oldPuzzles(adventure).find(g => isInside(g, player)), thing = at && thingOfOld(adventure, at);
    if (!at || !thing || Math.hypot(player.x - at.x, player.z - at.z) > MACHINE.reach + 1) return;
    const own = mine(adventure, at, thing, player);
    if (caveIn(own.state) === CAVE.open) own.change({ cave: CAVE.whirls, by: player.id });
  },
};
