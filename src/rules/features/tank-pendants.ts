// On trial, only in the lab (`&tank=pendants`, rules/tank-trial.ts): three pendants without energy, whose Shift plays into a tank's plates and Finishers.
// Whatever patch touches the pendant goes off with Shift as well, as with any other pendant (chains.ts).
import { RELEASES, type Energy } from '../spirit';
import { PENDANTS, SHIFTS, TANK } from '../tank-trial';
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { buildOf, used } from './build';
import { showSweeps } from './buckle';
import { enemiesNear, harm, isDown } from './combat';
import type { Feature } from './feature';
import { breakPlate, givePlate, platesOf, TOUGH } from './tough';

/** Plates that break one after another, so that each can be seen and sets off the patches by itself. */
const breaking = new WeakMap<Player, { left: number; next: number }>();
const DOES: Record<Energy, (adventure: Adventure, player: Player) => boolean> = {
  blue(adventure, player) {
    for (let i = platesOf(player); i < TOUGH.plates.most; i++) givePlate(adventure, player, SHIFTS.part);
    return true;
  },
  yellow(adventure, player) {
    const left = platesOf(player);
    if (!left) { adventure.say(player, 'You have no plates to break.'); return false; }
    breaking.set(player, { left, next: adventure.now });
    return true;
  },
  white(adventure, player) {
    const { weapon } = buildOf(adventure, player).slots;
    if (!weapon) { adventure.say(player, 'Encore needs a weapon.'); return false; }
    if (weapon.plates) givePlate(adventure, player, weapon.plates);
    used(adventure, player, 'weapon');
    return true;
  },
};
/** Call it once, before the world starts. It can't be taken back on that page. */
export function usePendants() {
  TANK.pendants = true;
  for (const kind of Object.keys(PENDANTS) as Energy[]) {
    const { name, wait } = PENDANTS[kind];
    Object.assign(RELEASES[kind], { name, wait, costs: 0 });
    (ABILITIES as Record<string, Ability>)[`${kind}_pendant`] = { get wait() { return RELEASES[kind].wait; }, use: (adventure, player) => DOES[kind](adventure, player) };
  }
}
export const tankPendants: Feature = {
  gear: true,
  left(_, player) { breaking.delete(player); },
  step(adventure) {
    if (!TANK.pendants) return;
    for (const player of adventure.players.values()) {
      const has = breaking.get(player);
      if (!has || adventure.now < has.next) continue;
      if (isDown(adventure, player) || !has.left || !breakPlate(adventure, player)) { breaking.delete(player); continue; }
      has.left--; has.next = adventure.now + SHIFTS.apart;
      showSweeps(adventure, { by: player.id, x: player.x, z: player.z, dir: player.facing, reach: SHIFTS.reach, arc: Math.PI, heals: false }, []);
      for (const who of enemiesNear(adventure, player, SHIFTS.reach)) harm(adventure, player, who, SHIFTS.damage);
    }
  },
};
