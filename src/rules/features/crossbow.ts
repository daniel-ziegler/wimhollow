// The right click of the Rose Quartz Crossbow: you hop back from whoever comes too close and send three bolts at them on the way. It ends the winding after the huge bolt, so whoever hops then shoots again at once.
// Its bolts are in bow.ts, and what each of its shots does is in WEAPONS (combat.ts).
import type { ItemId } from '../items';
import { ABILITIES, type Ability } from './abilities';
import { HUGE, loose, might } from './bow';
import { special, WEAPONS } from './combat';
import type { Feature } from './feature';

/** far: how far the hop goes, in tiles. fan: which way the three bolts go, in radians. again: what each further one does to the same enemy. */
export const HOP = { far: 2.8, fan: [-0.17, 0, 0.17], again: 0.4 } as const;

/** The steps come from the browser, and the server lends that many tiles for them. */
const hop: Ability = {
  wait: 6000,
  use(adventure, player, { dir }, piece) {
    const { damage, reach } = WEAPONS.emberwood_crossbow.special;
    if (!special(adventure, player, dir, () => { loose(adventure, player, HOP.fan.map(a => dir + a), { damage: damage * might(adventure, player, piece), again: HOP.again, reach: reach * piece.bigger, move: HUGE.last, kind: 'fan', element: piece.element, right: true }); })) return false;
    adventure.lunge(player, HOP.far + 0.1, 20);
    return true;
  },
};
Object.assign(ABILITIES as { [I in ItemId]?: Ability }, { emberwood_crossbow: hop });

export const crossbow: Feature = { gear: true };
