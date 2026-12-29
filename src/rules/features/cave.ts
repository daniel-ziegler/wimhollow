// The small caves that come up where a solved old puzzle was, see rules/cave.ts. A door opens for everyone and for good, and whoever opens the crystal inside learns for the whole group.
import type { Adventure } from '../adventure';
import { caveOf, isAt, isInside, MACHINE, TIMES } from '../cave';
import { listItems, type ItemId } from '../items';
import type { Thing } from '../things';
import type { Player } from '../world';
import { oldPuzzles, raiseCave } from './cave-doors';
import { isDown } from './combat';
import { hasWon, isPathOpen } from './ending';
import type { Feature } from './feature';
import { isOnOwn } from './guide-steps';
import { gardenFor } from './own-puzzles';
import type { Garden } from './puzzle-board';
import { teach } from './teaching';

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
/** What the machine gives everyone who has come that far, once each, also whoever comes later. */
function handOut(adventure: Adventure, player: Player, { id, cave }: Garden) {
  const note = `cave:got:${id}:${adventure.key(player)}`;
  if (!cave?.gives || adventure.recall(note) || isOnOwn(adventure, player) || (cave.after && !hasWon(adventure, player))) return;
  adventure.remember(note, true);
  adventure.give(player, cave.gives);
  for (const [item] of listItems(cave.gives) as [ItemId, number][]) adventure.news('bag', { got: item }, player);
}
/** The crystal has whirled, and gives what it kept. */
function give(adventure: Adventure, there: Thing, { cave }: Garden) {
  const player = adventure.players.get(Number(there.state.by)) ?? [...adventure.players.values()][0]!;
  adventure.change(there, { given: true });
  // The screens show what comes now as what this person found.
  adventure.news('bag', { solved: player.id });
  teach(adventure, cave!.place, player);
}
function step(adventure: Adventure, plan: Garden) {
  const { id, cave } = plan, garden = adventure.thingsOf('garden').find(t => t.state.board === id);
  if (!garden) return;
  if (cave!.after) {
    const waits = !isPathOpen(adventure);
    if (garden.state.waits !== waits) adventure.change(garden, { waits });
    if (waits) return;
  }
  const there = caveOf(adventure.thingsOf('spirit_cave'), id);
  if (there) {
    if (!there.state.open && waited(adventure, id, 'open', TIMES.rises)) adventure.change(there, { open: true });
    else if (there.state.read && !there.state.given && adventure.players.size && waited(adventure, id, 'give', TIMES.whirls)) give(adventure, there, plan);
    if (there.state.given) {
      for (const recipe of cave!.learns ?? []) if (!adventure.knows(recipe)) adventure.learn(recipe);
      for (const player of adventure.players.values()) handOut(adventure, player, plan);
    }
    return;
  }
  if (garden.state.gone) { if (waited(adventure, id, 'rise', TIMES.sinks)) raiseCave(adventure, plan); return; }
  const solved = garden.state.solved || [...adventure.players.values()].some(p => gardenFor(adventure, p, garden).solved);
  if (solved) { if (waited(adventure, id, 'sink', TIMES.stays)) adventure.change(garden, { gone: true }); return; }
  // Once everyone has left, it goes back into the ground and waits at its sign again, with the fence as it was.
  if (garden.state.up === false || [...adventure.players.values()].some(p => isAt(plan, p))) { if (waitingIn(adventure).get(id)?.for === 'sleep') waitingIn(adventure).delete(id); return; }
  if (waited(adventure, id, 'sleep', TIMES.leaves)) adventure.change(garden, { up: false });
}

export const cave: Feature = {
  gear: true,
  step(adventure) { for (const plan of oldPuzzles(adventure)) step(adventure, plan); },
  ask(adventure, player, { read }) {
    if (read !== true || isDown(adventure, player)) return;
    const at = oldPuzzles(adventure).find(g => isInside(g, player)), there = at && caveOf(adventure.thingsOf('spirit_cave'), at.id);
    if (!at || !there || there.state.open !== true || there.state.read || Math.hypot(player.x - at.x, player.z - at.z) > MACHINE.reach + 1) return;
    adventure.change(there, { read: true, by: player.id });
  },
};
