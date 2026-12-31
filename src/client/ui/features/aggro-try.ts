// The section "Who has aggro" of ?test=feel: your role, and a button that brings on each state.
import type { Stage } from '../../../rules/features/aggro-try';
import type { Role } from '../../allies/roles';
import type { App } from './screen';
import { button, inside, row, type marking } from './try-parts';

const SAYS = 'A red glow and the anger mark: it is after you. The glow blinks: that is about to change. Without the mark it is about to turn to you, and with it you are about to lose it.';
const BUTTONS: readonly (readonly [Stage | null, string])[] = [[null, 'The real fight'], ['each', 'All four side by side'], ['mine', 'After you'], ['losing', 'About to leave you'], ['gaining', 'About to turn to you'], ['others', 'After somebody else']];
let stage: Stage | null = null;

/** role: which one you play, or null without a group. plays: takes you into a group with this one. stands: brings enemies that only stand there, apart from each other, or those of the fight again. */
export function aggroTry(app: App, { mark, pressed }: Pick<ReturnType<typeof marking>, 'mark' | 'pressed'>, { role, plays, stands }: { role(): Role | null; plays(role: Role): void; stands(on: boolean): void }) {
  const says = document.createElement('p'); says.className = 'hint'; says.textContent = SAYS;
  const bring = (next: Stage | null) => { if (next && app.game.people.size < 2) plays(role() ?? 'damage'); if (!next !== !stage) stands(next !== null); stage = next; app.ask('testing', { aggro: next }); mark(); };
  return {
    element: inside(
      says,
      row('Bring it on', ...BUTTONS.map(([s, name]) => pressed(button(name, () => bring(s)), () => stage === s))).part,
      row('You are', ...([['tank', 'Tank'], ['damage', 'Damage'], ['healer', 'Healer']] as const).map(([r, name]) => pressed(button(name, () => { plays(r); }), () => role() === r))).part),
    /** The enemies do what they want again. */
    ends() { if (stage) { stage = null; app.ask('testing', { aggro: null }); mark(); } },
  };
}
