// The stone in front of an old puzzle. While the puzzle sleeps in the ground, E brings it out. After that it is a tablet: E, or a click on its button, moves the view in until you can read the stone. Walking away, or E again, moves it out.
import { FENCINGS } from '../../fencing';
import { SIGN_REACH, signOf } from '../../../rules/cave';
import { isAncient, SAYS } from '../../view/features/ancient';
import type { Offer } from './screen';
import type { App } from './screen';

const LEAVES = 0.35;
/** Something this much higher looks like so many tiles farther up the ground. */
const UP = 0.8391, MIDDLE = 0.44;
export function tabletReader(app: App) {
  let reading: { x: number; z: number } | null = null;
  /** Its garden as the world knows it, unless it is gone. */
  const stateOf = (id: string) => { for (const { state } of app.game.land.ofKind('garden')) if (state.board === id && !state.gone) return state; return null; };
  const near = () => { const me = app.game.position; return FENCINGS.find(f => isAncient(f.garden) && stateOf(f.garden.id) && Math.hypot(signOf(f.garden).x - me.x, signOf(f.garden).z - me.z) < SIGN_REACH)?.garden; };
  return {
    look() {
      const me = app.game.position, garden = reading && near();
      if (!reading || !garden || Math.hypot(me.x - reading.x, me.z - reading.z) > LEAVES) { reading = null; return null; }
      const at = signOf(garden);
      return { x: at.x - 0.669 * MIDDLE * UP, z: at.z - 0.743 * MIDDLE * UP, wide: 2.3, deep: 1.7, alone: true };
    },
    offer(): Offer | null {
      const garden = near();
      if (!garden) return null;
      const at = signOf(garden), { x, z } = app.game.position;
      if (stateOf(garden.id)?.up === false) return { word: 'Wake', name: 'Old sign', far: Math.max(0, Math.hypot(at.x - x, at.z - z) - 1), at: { x: at.x, y: 1.6, z: at.z }, use: () => app.ask('puzzle', { wake: garden.id }) };
      return { word: reading ? 'Done' : 'Read', name: `Tablet: ${SAYS.join(' ')}`, far: Math.max(0, Math.hypot(at.x - x, at.z - z) - 1), at: { x: at.x, y: reading ? 0.86 : 1.05, z: at.z }, use: () => { reading = reading ? null : { x, z }; } };
    },
  };
}
