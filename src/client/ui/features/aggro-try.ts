// The section "Who has aggro" of ?test=feel: the symbols to pick from, your role, and a button that brings on each state.
import type { Stage } from '../../../rules/features/aggro-try';
import { query } from '../../address';
import { aggroLook, AGGRO_WAYS, type AggroWay } from '../../aggro';
import type { Role } from '../../allies/roles';
import type { App } from './screen';
import { button, inside, row, type marking } from './try-parts';

const SAYS = 'A red glow and the symbol: it is after you. The glow blinks: that is about to change. Without the symbol it is about to turn to you, and with it you are about to lose it.';
const BUTTONS: readonly (readonly [Stage | null, string])[] = [[null, 'The real fight'], ['each', 'All four side by side'], ['mine', 'After you'], ['losing', 'About to leave you'], ['gaining', 'About to turn to you'], ['others', 'After somebody else']];
const USUAL = aggroLook.way;
let stage: Stage | null = null;
/** For the address, and nothing if it is as at first. */
export const aggroText = () => (aggroLook.way === USUAL ? '' : aggroLook.way);

/** role: which one you play, or null without a group. plays: takes you into a group with this one. stands: brings enemies that only stand there, apart from each other, or those of the fight again. */
export function aggroTry(app: App, { mark, pressed }: Pick<ReturnType<typeof marking>, 'mark' | 'pressed'>, changed: () => void, { role, plays, stands }: { role(): Role | null; plays(role: Role): void; stands(on: boolean): void }) {
  const way = query.get('aggro') ?? '';
  if (Object.hasOwn(AGGRO_WAYS, way)) aggroLook.way = way as AggroWay;
  const says = document.createElement('p'); says.className = 'hint'; says.textContent = SAYS;
  const bring = (next: Stage | null) => { if (next && app.game.people.size < 2) plays(role() ?? 'damage'); if (!next !== !stage) stands(next !== null); stage = next; app.ask('testing', { aggro: next }); mark(); };
  return {
    element: inside(
      row('Symbol', ...(Object.keys(AGGRO_WAYS) as AggroWay[]).map(w => pressed(button(AGGRO_WAYS[w], () => { aggroLook.way = w; mark(); changed(); }), () => aggroLook.way === w))).part, says,
      row('Bring it on', ...BUTTONS.map(([s, name]) => pressed(button(name, () => bring(s)), () => stage === s))).part,
      row('You are', ...([['tank', 'Tank'], ['damage', 'Damage'], ['healer', 'Healer']] as const).map(([r, name]) => pressed(button(name, () => { plays(r); }), () => role() === r))).part),
    /** The enemies do what they want again. */
    ends() { if (stage) { stage = null; app.ask('testing', { aggro: null }); mark(); } },
  };
}
