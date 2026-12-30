// The section "Who has aggro" of ?test=feel: three ways to show it, your role, and a button that brings on each state.
import type { Stage } from '../../../rules/features/aggro-try';
import { query } from '../../address';
import { aggroLook, AGGRO_WAYS, type AggroWay } from '../../aggro';
import type { Role } from '../../allies/roles';
import type { App } from './screen';
import { button, inside, row, type marking } from './try-parts';

const SAYS: Readonly<Record<AggroWay, string>> = {
  frame: 'Border: it is after you. Arrows in: it is about to turn to you. Arrows out: you are about to lose it.',
  eye: 'Open eye: it is after you. Opening, arrow in: it is about to turn to you. Closing, arrow out: you are about to lose it.',
  line: 'Small arrow under the bar: it is after you. The line grows toward you: it is about to turn to you. It draws back: you are about to lose it.',
  before: 'Only the red line of the game now, for everyone’s enemies.',
};
const COLORS = 'Orange: do something. A tank holds on, everyone else holds back. Pale yellow: all is well. No sign: not your concern.';
const BUTTONS: readonly (readonly [Stage | null, string])[] = [[null, 'The real fight'], ['each', 'All four side by side'], ['mine', 'After you'], ['losing', 'About to leave you'], ['gaining', 'About to turn to you'], ['others', 'After somebody else']];
const USUAL = aggroLook.way;
let stage: Stage | null = null;
/** For the address, and nothing if it is as at first. */
export const aggroText = () => (aggroLook.way === USUAL ? '' : aggroLook.way);

/** role: which one you play, or null without a group. plays: takes you into a group with this one. stands: brings enemies that only stand there, apart from each other, or those of the fight again. */
export function aggroTry(app: App, { marks, mark, pressed }: Pick<ReturnType<typeof marking>, 'marks' | 'mark' | 'pressed'>, changed: () => void, { role, plays, stands }: { role(): Role | null; plays(role: Role): void; stands(on: boolean): void }) {
  const way = query.get('aggro') ?? '';
  if (Object.hasOwn(AGGRO_WAYS, way)) aggroLook.way = way as AggroWay;
  const says = document.createElement('p'), colors = document.createElement('p'); says.className = colors.className = 'hint'; colors.textContent = COLORS;
  marks.push(() => { says.textContent = SAYS[aggroLook.way]; colors.hidden = aggroLook.way === 'before'; });
  const bring = (next: Stage | null) => { if (next && app.game.people.size < 2) plays(role() ?? 'damage'); if (!next !== !stage) stands(next !== null); stage = next; app.ask('testing', { aggro: next }); mark(); };
  return {
    element: inside(
      row('How it shows', ...(Object.keys(AGGRO_WAYS) as AggroWay[]).map(w => pressed(button(AGGRO_WAYS[w], () => { aggroLook.way = w; mark(); changed(); }), () => aggroLook.way === w))).part, says, colors,
      row('Bring it on', ...BUTTONS.map(([s, name]) => pressed(button(name, () => bring(s)), () => stage === s))).part,
      row('You are', ...([['tank', 'Tank'], ['damage', 'Damage'], ['healer', 'Healer']] as const).map(([r, name]) => pressed(button(name, () => { plays(r); }), () => role() === r))).part),
    /** The enemies do what they want again. */
    ends() { if (stage) { stage = null; app.ask('testing', { aggro: null }); mark(); } },
  };
}
