// The small caves that come up where solved puzzles were, see rules/cave.ts. Every person has their own, as they have the puzzles (own-puzzles.ts), and nobody else sees it. Once they have opened the crystal inside and stepped out, its door shuts behind them and it goes back into the ground for good.
import type { Adventure } from '../adventure';
import { CAVE, caveIn, CAVE_ROOM, gotNote, hasCave, isAt, isGiven, isInside, isOut, isUp, keepWalls, MACHINE, TIMES, type Old } from '../cave';
import { listItems, type ItemId } from '../items';
import type { Thing, ThingState } from '../things';
import type { Player } from '../world';
import { BOARD, farFromNiche, NICHE_REACH, ROOM_TIMES, sideDoor, TEACHES } from '../wake-room';
import { slabsUp } from './cairns';
import { clearCave, makeWay, oldPuzzles, thingOfOld } from './cave-doors';
import { isDown } from './combat';
import { hasWon, isPathOpen } from './ending';
import type { Feature } from './feature';
import { allDone, changePuzzle, puzzleFor, shareOut } from './own-puzzles';
import { clearFinds, isBuiltOn, isCairnPlace, puzzlesAt } from './puzzle-places';
import { findInstead } from './puzzle-finds';
import { sharedTeaching, teachOwn } from './teaching';

/** The room that people might wake up in has a little door behind its puzzle in place of a cave, and everything it gives comes out of that (rules/wake-room.ts). Then the door to the next room opens for them. */
const isRoom = (adventure: Adventure) => adventure.land.map.wake === true;
function giveFromDoor(adventure: Adventure, { me, change }: Mine) {
  change({ cave: CAVE.given });
  adventure.news('bag', { solved: me.id }, me);
  for (const recipe of TEACHES) adventure.learnFor(me, recipe);
  adventure.give(me, { workbench: 1 });
  adventure.news('bag', { got: 'workbench' }, me);
}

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
  if (isRoom(adventure) && (cave || state.gone)) {
    if (cave === CAVE.none && waited(adventure, key, 'rise', TIMES.sinks)) own.change({ cave: CAVE.shut });
    if (cave === CAVE.shut && waited(adventure, key, 'open', ROOM_TIMES.opens)) own.change({ cave: CAVE.open });
    if (cave === CAVE.whirls && waited(adventure, key, 'give', ROOM_TIMES.whirls)) giveFromDoor(adventure, own);
    return;
  }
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

export const cave: Feature = {
  gear: true,
  open(adventure) { const keys = shareOut(adventure); if (keys.length) sharedTeaching(adventure, keys); },
  step(adventure) {
    const all = oldPuzzles(adventure).flatMap(at => { const thing = thingOfOld(adventure, at); return thing ? [{ at, thing }] : []; });
    if (!all.length) return;
    const looks = adventure.now - (looked.get(adventure) ?? -LOOKS) >= LOOKS; if (looks) looked.set(adventure, adventure.now);
    for (const { at, thing } of all) {
      if (looks) { const free = allDone(adventure, thing); if (thing.state.free !== free) adventure.change(thing, { free }); }
      if (!at.cave.after) continue;
      const waits = !isPathOpen(adventure);
      if (thing.state.waits !== waits) adventure.change(thing, { waits });
    }
    /** Every cave that somebody has. Enemies stay out of all of them. */
    const there: { at: Old; state: ThingState }[] = [];
    for (const player of adventure.players.values()) {
      for (const { at, thing } of all) if (!at.cave.after || !thing.state.waits) step(adventure, at, mine(adventure, at, thing, player));
      const now = all.map(({ at, thing }) => ({ at, state: puzzleFor(adventure, player, thing) }));
      if (isRoom(adventure)) { keepWalls(adventure.land, player, [], now.some(n => isGiven(n.state)) ? [] : [sideDoor()]); continue; }
      keepWalls(adventure.land, player, now, slabsUp(now));
      for (const one of now) if (hasCave(one.state) && !there.some(t => t.at === one.at)) there.push(one);
    }
    keepWalls(adventure.land, null, there);
  },
  left(adventure, player) { keepWalls(adventure.land, player, []); adventure.land.cavesOf.delete(player); },
  /** { read }: they open the crystal of the cave that they are in. */
  ask(adventure, player, { read }) {
    if (read !== true || isDown(adventure, player)) return;
    if (isRoom(adventure)) {
      const at = oldPuzzles(adventure).find(o => o.id === BOARD), thing = at && thingOfOld(adventure, at), own = thing && mine(adventure, at, thing, player);
      if (own && caveIn(own.state) === CAVE.open && farFromNiche(player) < NICHE_REACH + 0.6) own.change({ cave: CAVE.whirls, by: player.id });
      return;
    }
    const at = oldPuzzles(adventure).find(g => isInside(g, player)), thing = at && thingOfOld(adventure, at);
    if (!at || !thing || Math.hypot(player.x - at.x, player.z - at.z) > MACHINE.reach + 1) return;
    const own = mine(adventure, at, thing, player);
    if (caveIn(own.state) === CAVE.open) own.change({ cave: CAVE.whirls, by: player.id });
  },
};
