// The small caves that come up where solved puzzles were, see rules/cave.ts. A door opens for good, and whoever opens the crystal inside learns for the whole group.
// Along the first trail everyone solves the fence gardens by themselves, so each of them has caves of their own too, which nobody else sees.
import type { Adventure } from '../adventure';
import { CAVE, caveIn, CAVE_ROOM, gotNote, isAt, isInside, isUp, keepWalls, MACHINE, TIMES, type Old } from '../cave';
import { listItems, type ItemId } from '../items';
import type { Thing, ThingState } from '../things';
import type { Player } from '../world';
import { showSlabs } from './cairns';
import { clearCave, makeWay, oldFor, oldPuzzles, thingOfOld } from './cave-doors';
import { isDown } from './combat';
import { hasWon, isPathOpen } from './ending';
import type { Feature } from './feature';
import { isOnOwn } from './guide-steps';
import { changeGarden } from './own-puzzles';
import { clearFinds, isBuiltOn, isCairnPlace, puzzlesAt } from './puzzle-places';
import { teach, teachOwn } from './teaching';

type Waits = 'sink' | 'rise' | 'open' | 'sleep' | 'give';
/** Since when the world waits for what comes next at each puzzle: for it to go back to sleep because everyone left, to sink for good, for the cave to come up, or its door to open. Starts over with the world, which only makes it take a little longer. */
const waiting = new WeakMap<Adventure, Map<string, { for: Waits; since: number }>>();
const waitingIn = (adventure: Adventure) => { let all = waiting.get(adventure); if (!all) waiting.set(adventure, all = new Map()); return all; };
function waited(adventure: Adventure, id: string, what: Waits, ms: number): boolean {
  const all = waitingIn(adventure), now = all.get(id);
  if (now?.for !== what) { all.set(id, { for: what, since: adventure.now }); return false; }
  if (adventure.now - now.since < ms) return false;
  all.delete(id);
  return true;
}
/** One puzzle as some people see it: everyone who shares it, or one person who goes along the first trail by themselves. */
interface Seen { readonly key: string; readonly people: readonly Player[]; readonly own: Player | null; readonly state: ThingState; change(state: ThingState): void }
function seenBy(adventure: Adventure, { id, stones }: Old, thing: Thing): Seen[] {
  const all = [...adventure.players.values()], alone = stones ? [] : all.filter(p => isOnOwn(adventure, p));
  return [{ key: id, people: all.filter(p => !alone.includes(p)), own: null, state: thing.state, change(state) { adventure.change(thing, state); if (stones) showSlabs(adventure, thing); } },
    ...alone.map((own): Seen => ({ key: `${id} ${adventure.key(own)}`, people: [own], own, state: oldFor(adventure, own, thing), change(state) { changeGarden(adventure, own, thing, state); } }))];
}
/** What the machine gives everyone who has come that far, once each, also whoever comes later. */
function handOut(adventure: Adventure, player: Player, { id, cave }: Old) {
  const note = gotNote(adventure, player, id);
  if (!cave.gives || adventure.recall(note) || (cave.after && !hasWon(adventure, player))) return;
  adventure.remember(note, true);
  adventure.give(player, cave.gives);
  for (const [item] of listItems(cave.gives) as [ItemId, number][]) adventure.news('bag', { got: item }, player);
}
/** The crystal has whirled, and gives what it kept. */
function give(adventure: Adventure, { id, cave, stones }: Old, seen: Seen, as: number = CAVE.given) {
  const by = seen.people.find(p => p.id === Number(seen.state.by)) ?? seen.people[0]!;
  seen.change({ cave: as });
  // The screens show what comes now as what this person found.
  for (const player of seen.people) adventure.news('bag', { solved: by.id }, player);
  if (seen.own) { for (const recipe of cave.learns ?? []) adventure.learnFor(seen.own, recipe); teachOwn(adventure, seen.own, cave.place); return; }
  // Several stones one after another each teach something, all of it together now.
  for (const puzzle of stones && isCairnPlace(id) ? puzzlesAt(id) : [cave.place]) teach(adventure, puzzle, by);
}
function step(adventure: Adventure, at: Old, seen: Seen) {
  const { key, people, state } = seen, cave = caveIn(state);
  if (cave >= CAVE.given) {
    if (!seen.own) for (const recipe of at.cave.learns ?? []) if (!adventure.knows(recipe)) adventure.learn(recipe);
    for (const player of people) handOut(adventure, player, at);
    return;
  }
  if (cave === CAVE.whirls) { if (people.length && waited(adventure, key, 'give', TIMES.whirls)) give(adventure, at, seen); return; }
  if (cave === CAVE.open) return;
  if (cave === CAVE.shut) { if (waited(adventure, key, 'open', TIMES.rises)) seen.change({ cave: CAVE.open }); return; }
  if (state.gone) {
    if (!people.length || !waited(adventure, key, 'rise', TIMES.sinks)) return;
    // Where people have built on its ground there is no room for a cave, so they get what it has right away.
    if (isBuiltOn(adventure, at, CAVE_ROOM)) { give(adventure, at, seen, CAVE.unseen); return; }
    clearFinds(adventure, at, CAVE_ROOM); clearCave(adventure, at); makeWay(adventure, at, people);
    seen.change({ cave: CAVE.shut });
    return;
  }
  if (state.solved) { if (waited(adventure, key, 'sink', TIMES.stays)) seen.change({ gone: true }); return; }
  // Once everyone has left, it goes back into the ground and waits at its sign again, just as it was.
  if (!isUp(state) || people.some(p => isAt(at, p))) { if (waitingIn(adventure).get(key)?.for === 'sleep') waitingIn(adventure).delete(key); return; }
  if (waited(adventure, key, 'sleep', TIMES.leaves)) seen.change({ up: false });
}

export const cave: Feature = {
  gear: true,
  step(adventure) {
    const all = oldPuzzles(adventure).flatMap(at => { const thing = thingOfOld(adventure, at); return thing ? [{ at, thing }] : []; });
    if (!all.length) return;
    for (const { at, thing } of all) {
      if (at.cave.after) {
        const waits = !isPathOpen(adventure);
        if (thing.state.waits !== waits) adventure.change(thing, { waits });
        if (waits) continue;
      }
      for (const seen of seenBy(adventure, at, thing)) step(adventure, at, seen);
    }
    keepWalls(adventure.land, null, all.map(({ at, thing }) => ({ at, state: thing.state })));
    for (const player of adventure.players.values()) {
      if (isOnOwn(adventure, player)) keepWalls(adventure.land, player, all.map(({ at, thing }) => ({ at, state: oldFor(adventure, player, thing) }))); else if (adventure.land.cavesOf.has(player)) letGo(adventure, player);
    }
  },
  left(adventure, player) { letGo(adventure, player); },
  /** { read }: they open the crystal of the cave that they are in. */
  ask(adventure, player, { read }) {
    if (read !== true || isDown(adventure, player)) return;
    const at = oldPuzzles(adventure).find(g => isInside(g, player)), thing = at && thingOfOld(adventure, at), seen = thing && seenBy(adventure, at, thing).find(s => s.people.includes(player));
    if (!at || !seen || caveIn(seen.state) !== CAVE.open || Math.hypot(player.x - at.x, player.z - at.z) > MACHINE.reach + 1) return;
    seen.change({ cave: CAVE.whirls, by: player.id });
  },
};
/** They have the walls that everyone has from now on. */
const letGo = (adventure: Adventure, player: Player) => { keepWalls(adventure.land, player, []); adventure.land.cavesOf.delete(player); };
