// The stone in front of an old puzzle. While the puzzle sleeps in the ground, E there brings it out. After that the stone says what to do by itself, as soon as the view has moved in (view/features/rising.ts).
import { isUp, SIGN_REACH, signOf } from '../../../rules/cave';
import { oldOn, oldStates } from '../../old-puzzles';
import { SAYS } from '../../view/features/ancient';
import { plainWords } from '../plain-words';
import type { App, Offer } from './screen';

export const wakeOffer = (app: App) => (): Offer | null => {
  const { x, z } = app.game.position;
  for (const old of oldOn(app.game.land.map)) {
    const at = signOf(old), far = Math.hypot(at.x - x, at.z - z);
    if (far >= SIGN_REACH) continue;
    const state = oldStates(app.game).get(old.id);
    if (state && state.up === false && !state.gone && !state.waits) return { word: 'Wake', name: 'Old sign', far: Math.max(0, far - 1), at: { x: at.x, y: 1.6, z: at.z }, through: true, use: () => app.ask('puzzle', { wake: old.id }) };
  }
  return null;
};

/** While the view is at a puzzle, a button in the corner shows what its stone says in plain letters. Call the answer for every picture. */
export function signWords(app: App) {
  const plain = plainWords(), both = document.createElement('div');
  both.id = 'sign-words'; both.hidden = true; both.append(plain.button, plain.card);
  document.getElementById('hud')!.append(both);
  return () => {
    const { x, z } = app.game.position, far = (o: { x: number; z: number }) => Math.hypot(o.x - x, o.z - z), states = document.body.classList.contains('at-garden') ? oldStates(app.game) : null;
    const old = states && oldOn(app.game.land.map).filter(o => { const state = states.get(o.id); return state && isUp(state) && !state.solved && !state.gone && far(o) < 14; }).sort((a, b) => far(a) - far(b))[0];
    both.hidden = !old;
    if (old) plain.show((old.stones ? SAYS.stones : SAYS.fence).join(' ')); else plain.hide();
  };
}
