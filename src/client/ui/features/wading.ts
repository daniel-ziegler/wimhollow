// In a pool of the Hot Springs nobody fights, dashes or calls the Spirit Mount. Each few steps through the water sound like a quiet drop, and getting in like a fuller one.
import { RIM } from '../../../rules/pools';
import { isFor } from '../../keys';
import { water } from '../../steed/water';
import type { StartScreen } from './screen';

/** In tiles between two drops. */
const APART = 0.85;
export const wading: StartScreen = ({ game }) => {
  const bathes = () => game.land.bathes({ ...game.position, story: 0 });
  let was = false, far = 0, last = { x: 0, z: 0 };
  return {
    frame() {
      const { x, z } = game.position, shore = game.land.shoreOfPool(x, z), wet = shore > RIM.sunk * 0.4;
      if (wet !== was) { water.step(1); far = 0; } else if (wet && (far += Math.min(1, Math.hypot(x - last.x, z - last.z))) > APART) { far = 0; water.step(0.5); }
      was = wet; last = { x, z };
    },
    press: bathes, second: bathes,
    key: code => bathes() && (code === 'Space' || code === 'Period' || code === 'Comma' || code.startsWith('Shift') || isFor(code, 'mount')),
  };
};
