// The small cave that a solved puzzle opens, see rules/cave.ts. The door opens for everyone and for good, and whoever reads the old machine inside learns for the whole group.
import type { Adventure } from '../adventure';
import { AT, caveOf, fromCave, INSIDE, isInside, MACHINE, MOUTH, OPENED_BY } from '../cave';
import { isDown } from './combat';
import type { Feature } from './feature';
import { gardenFor } from './own-puzzles';
import { clearFinds, isBuiltOn, shrinesAside } from './puzzle-places';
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

/** Since when nobody is in the cave any more. */
const emptySince = new WeakMap<Adventure, number>();
export const cave: Feature = {
  gear: true,
  open(adventure) {
    if (!adventure.land.map.divided || adventure.land.map.empty || caveOf(adventure.thingsOf('spirit_cave')) || !gardenOf(adventure)) return;
    // Where people have built something the puzzle goes on teaching by itself.
    if (isBuiltOn(adventure, AT, 5.5)) return;
    clearFinds(adventure, AT, 5);
    shrinesAside(adventure, AT, 5.5);
    for (let x = -4.2; x <= 4.2; x += 0.9) for (let z = -4.2; z <= 3.6; z += 0.9) { const at = fromCave(x, z); adventure.clearGround(at.x, at.z); }
    const door = fromCave(0, MOUTH.z);
    adventure.add('spirit_cave', door.x, door.z);
    for (const { x, z, wide } of solids()) { const at = fromCave(x, z); adventure.add('cave_stone', at.x, at.z, { wide }); }
  },
  step(adventure) {
    const there = caveOf(adventure.thingsOf('spirit_cave')), garden = there && gardenOf(adventure);
    if (!there || !garden) return;
    if (!there.state.open) {
      if (garden.state.solved || [...adventure.players.values()].some(p => gardenFor(adventure, p, garden).solved)) adventure.change(there, { open: true });
      return;
    }
    if (!there.state.read || garden.state.gone) return;
    // The puzzle goes once everyone is out again, so that they see it.
    if ([...adventure.players.values()].some(isInside)) { emptySince.delete(adventure); return; }
    const since = emptySince.get(adventure) ?? adventure.now;
    emptySince.set(adventure, since);
    if (adventure.now - since > 700) { emptySince.delete(adventure); adventure.change(garden, { gone: true }); }
  },
  ask(adventure, player, { read }) {
    const there = caveOf(adventure.thingsOf('spirit_cave'));
    if (read !== true || !there || there.state.open !== true || there.state.read || isDown(adventure, player) || Math.hypot(player.x - AT.x, player.z - AT.z) > MACHINE.reach + 1 || !isInside(player)) return;
    adventure.change(there, { read: true });
    // The screens show what comes now as what this person found.
    adventure.news('bag', { solved: player.id });
    teach(adventure, OPENED_BY.place, player);
  },
};
