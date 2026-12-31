// The right click of the Nightglass Daggers: you are gone, and come out behind the enemy that you meant with both blades from above. With nobody there you only step ahead.
// The steps come from the browser, as for the leap of the Wooden Sword, and go right through whoever stands there. Nothing can hurt you on the way. The stab is `special` in WEAPONS (combat.ts).
import type { Adventure } from '../adventure';
import type { ItemId } from '../items';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { flurry, keepSafe, weaponOf, WEAPONS } from './combat';
import type { Feature } from './feature';
import { wornBy } from './gear';

/** Distances in tiles, times in milliseconds. sees: how far away the enemy may be, up to its edge. homes: how far beside the mouse it may be, in radians. behind: how far past its edge you come out. alone: how far you go with nobody there.  safe: how long nothing hurts you. */
export const VANISH = { sees: 4.5, homes: 0.6, behind: 0.75, alone: 2.5, safe: 260 };
/** The furthest that anybody goes, past the largest enemy. */
const MOST = 9;

const going = new WeakMap<Adventure, Map<Player, number>>();
const goingIn = (adventure: Adventure) => going.get(adventure) ?? going.set(adventure, new Map()).get(adventure)!;
const vanish: Ability = {
  wait: 500,
  use(adventure, player, { dir, power }) {
    const all = goingIn(adventure), far = Math.min(MOST, all.get(player) ?? VANISH.alone);
    all.delete(player);
    if (!flurry(adventure, player, dir, [WEAPONS.nightglass_daggers.moves.length], () => 0, () => 0, power)) return false;
    adventure.lunge(player, far + 0.1, 20); keepSafe(adventure, player, VANISH.safe);
    return true;
  },
};
Object.assign(ABILITIES as { [I in ItemId]?: Ability }, { nightglass_daggers: vanish });

export const daggers: Feature = {
  gear: true,
  left(adventure, player) { goingIn(adventure).delete(player); },
  /** How far they go. The press itself comes right after this. */
  ask(adventure, player, { far }) { if (typeof far === 'number' && far >= 0 && weaponOf(wornBy(adventure, player)) === 'nightglass_daggers') goingIn(adventure).set(player, far); },
};
