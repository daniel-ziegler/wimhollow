// The stone in front of an old puzzle. While the puzzle sleeps in the ground, E there brings it out. After that the stone says what to do by itself, as soon as the view has moved in (view/features/rising.ts).
import { SIGN_REACH, signOf } from '../../../rules/cave';
import { oldOn, oldStates } from '../../old-puzzles';
import { groundAt } from '../../view/mountain/ground';
import type { App, Offer } from './screen';

export const wakeOffer = (app: App) => (): Offer | null => {
  const { x, z } = app.game.position;
  for (const old of oldOn(app.game.land.map)) {
    const at = signOf(old), far = Math.hypot(at.x - x, at.z - z);
    if (far >= SIGN_REACH) continue;
    const state = oldStates(app.game).get(old.id);
    if (state && state.up === false && !state.gone && !state.waits) return { word: 'Wake', name: 'Old sign', far: Math.max(0, far - 1), at: { x: at.x, y: 1.6 + groundAt(at.x, at.z), z: at.z }, through: true, use: () => app.ask('puzzle', { wake: old.id }) };
  }
  return null;
};
