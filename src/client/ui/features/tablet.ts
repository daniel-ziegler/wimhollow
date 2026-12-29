// The stone in front of an old puzzle. While the puzzle sleeps in the ground, E there brings it out. After that the stone says what to do by itself, as soon as the view has moved in (view/features/puzzle.ts).
import { FENCINGS } from '../../fencing';
import { SIGN_REACH, signOf } from '../../../rules/cave';
import { isAncient } from '../../view/features/ancient';
import type { App, Offer } from './screen';

export const wakeOffer = (app: App) => (): Offer | null => {
  const { x, z } = app.game.position;
  for (const { garden } of FENCINGS) {
    if (!isAncient(garden)) continue;
    const at = signOf(garden), far = Math.hypot(at.x - x, at.z - z);
    if (far < SIGN_REACH && [...app.game.land.ofKind('garden')].some(({ state }) => state.board === garden.id && state.up === false && !state.gone && !state.waits)) return { word: 'Wake', name: 'Old sign', far: Math.max(0, far - 1), at: { x: at.x, y: 1.6, z: at.z }, use: () => app.ask('puzzle', { wake: garden.id }) };
  }
  return null;
};
