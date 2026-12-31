// The Emberwood Greatbow, for lining enemies up: every arrow goes through everybody, as far as anyone sees, and hits harder with each one it has gone through. Trees and rocks don't stop it, only walls, shut doors and cliffs.
// Its right click looses an arrow with a wake that draws everyone beside its way into one line, for the arrows after it.
// Its arrows are in bow.ts, and what each of its shots does is in WEAPONS (combat.ts).
import type { ItemId } from '../items';
import { ABILITIES, type Ability } from './abilities';
import { aimedBy, aimsAnew, GREAT, loose, might } from './bow';
import { special, WEAPONS } from './combat';
import type { Feature } from './feature';

const draws: Ability = {
  wait: 6000,
  use(adventure, player, { dir }, piece) {
    const { damage, stagger } = WEAPONS.emberwood_greatbow.special, { reach, moves: { length } } = WEAPONS.emberwood_greatbow;
    if (!special(adventure, player, dir, () => { loose(adventure, player, [aimedBy(adventure, player) ?? dir], { damage: damage * might(adventure, player, piece), again: 1, reach, move: length - 1, kind: 'ray', element: piece.element, through: 99, heavy: true, stagger, right: true, great: { ...GREAT, wake: GREAT.wake * piece.bigger } }); })) return false;
    aimsAnew(adventure, player);
    return true;
  },
};
Object.assign(ABILITIES as { [I in ItemId]?: Ability }, { emberwood_greatbow: draws });

export const greatbow: Feature = { gear: true };
