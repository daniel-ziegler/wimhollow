// The small cave that comes up where a solved puzzle was, see rules/cave.ts. Its door opens for everyone and for good, and whoever reads the old machine inside learns for the whole group.
import type { Adventure } from '../adventure';
import type { Thing } from '../things';
import { AT, caveOf, fromCave, FRONT, hasCave, INSIDE, isInside, MACHINE, MOUTH, isAt, OPENED_BY, TIMES } from '../cave';
import { isDown } from './combat';
import type { Feature } from './feature';
import { gardenFor } from './own-puzzles';
import { gardensOf } from './puzzle-places';
import { teach } from './teaching';

/** Its walls: round spots around the room, with a gap at the door, and the machine in the middle. */
function solids(): { x: number; z: number; wide: number }[] {
  const out = [{ x: 0, z: -0.35, wide: MACHINE.radius }, ...[-1, 1].map(s => ({ x: s * (MOUTH.wide + 0.5), z: MOUTH.z + 0.05, wide: 0.5 }))];
  const many = 30;
  for (let i = 0; i < many; i++) {
    const turn = (i + 0.5) / many * Math.PI * 2, back = (1 - Math.cos(turn)) / 2, off = 0.32 - 0.4 * back * back, x = Math.sin(turn) * (INSIDE.wide + off), z = INSIDE.z + Math.cos(turn) * (INSIDE.deep + off);
    if (z < 0 || Math.abs(x) > MOUTH.wide + 0.4) out.push({ x, z, wide: 0.38 });
  }
  return out;
}
const gardenOf = (adventure: Adventure) => adventure.thingsOf('garden').find(t => t.state.board === OPENED_BY.board);

type Waits = 'sink' | 'rise' | 'open' | 'sleep' | 'give';
/** Since when the world waits for what comes next: the puzzle to go back to sleep because everyone left, the puzzle to sink for good, the cave to come up, or its door to open. Starts over with the world, which only makes it take a little longer. */
const waiting = new WeakMap<Adventure, { for: Waits; since: number }>();
function waited(adventure: Adventure, what: Waits, ms: number): boolean {
  const now = waiting.get(adventure);
  if (now?.for !== what) { waiting.set(adventure, { for: what, since: adventure.now }); return false; }
  if (adventure.now - now.since < ms) return false;
  waiting.delete(adventure);
  return true;
}
/** Comes up where the puzzle was. Whoever stands there is put beside it, never behind, where the cave would hide them. */
function rise(adventure: Adventure) {
  for (const player of adventure.players.values()) {
    const dx = player.x - AT.x, dz = player.z - AT.z, right = dx * Math.cos(FRONT) - dz * Math.sin(FRONT), down = dx * Math.sin(FRONT) + dz * Math.cos(FRONT);
    if (Math.hypot(right, down) > OUT) continue;
    const side = down < 0 ? (right < 0 ? Math.PI : 0) : Math.atan2(down, right), way = Math.min(Math.PI - 0.35, Math.max(0.35, side)), at = fromCave(Math.cos(way) * OUT, Math.sin(way) * OUT);
    adventure.moveTo(player, at.x, at.z);
  }
  for (let x = -4.2; x <= 4.2; x += 0.9) for (let z = -4.2; z <= 3.6; z += 0.9) { const at = fromCave(x, z); adventure.clearGround(at.x, at.z); }
  const door = fromCave(0, MOUTH.z);
  adventure.add('spirit_cave', door.x, door.z);
  for (const { x, z, wide } of solids()) { const at = fromCave(x, z); adventure.add('cave_stone', at.x, at.z, { wide }); }
}
/** The crystal has whirled, and gives what it kept. */
function give(adventure: Adventure, there: Thing) {
  const player = adventure.players.get(Number(there.state.by)) ?? [...adventure.players.values()][0]!;
  adventure.change(there, { given: true });
  // The screens show what comes now as what this person found.
  adventure.news('bag', { solved: player.id });
  teach(adventure, OPENED_BY.place, player);
}
/** This far from its middle nobody is in its way. */
const OUT = 4.3;
export const cave: Feature = {
  gear: true,
  step(adventure) {
    const garden = hasCave(adventure.land) && gardenOf(adventure);
    if (!garden) return;
    const there = caveOf(adventure.thingsOf('spirit_cave'));
    if (there) { if (!there.state.open && waited(adventure, 'open', TIMES.rises)) adventure.change(there, { open: true }); else if (there.state.read && !there.state.given && adventure.players.size && waited(adventure, 'give', TIMES.whirls)) give(adventure, there); return; }
    if (garden.state.gone) { if (waited(adventure, 'rise', TIMES.sinks)) rise(adventure); return; }
    const solved = garden.state.solved || [...adventure.players.values()].some(p => gardenFor(adventure, p, garden).solved);
    if (solved) { if (waited(adventure, 'sink', TIMES.stays)) adventure.change(garden, { gone: true }); return; }
    // Once everyone has left, it goes back into the ground and waits at its sign again, with the fence as it was.
    const plan = garden.state.up === false ? undefined : gardensOf(adventure.land.map, true).find(g => g.id === OPENED_BY.board);
    if (!plan || [...adventure.players.values()].some(p => isAt(plan, p))) { if (waiting.get(adventure)?.for === 'sleep') waiting.delete(adventure); return; }
    if (waited(adventure, 'sleep', TIMES.leaves)) adventure.change(garden, { up: false });
  },
  ask(adventure, player, { read }) {
    const there = caveOf(adventure.thingsOf('spirit_cave'));
    if (read !== true || !there || there.state.open !== true || there.state.read || isDown(adventure, player) || Math.hypot(player.x - AT.x, player.z - AT.z) > MACHINE.reach + 1 || !isInside(player)) return;
    adventure.change(there, { read: true, by: player.id });
  },
};
