// The section "Damage numbers" of ?test=feel: ways to show where damage comes from, and a button that sets off each source.
import type { SetsOff } from '../../../rules/features/sources-try';
import { query } from '../../address';
import { BIRTHS, BUSY, FRIENDS, SOURCES, WAYS, type Birth, type Busy, type Friends, type Way } from './damage-sources';
import type { App } from './screen';
import { button, inside, row, type marking } from './try-parts';

const SAYS: Readonly<Record<Way, string>> = {
  joined: 'Every number begins where the blow lands and jumps to the place of its source. The letters say what it was, without signs.',
  both: 'A sign and a path of its own for each source.',
  signs: 'All numbers rise over the head. The sign and the color say where they come from.',
  paths: 'No signs. Where a number starts and how it moves says where it comes from.',
  places: 'No signs. Your hits are over the head, elements at the right, patches at the left and friends at the feet.',
  before: 'Every number has the color of your weapon, and burns are added up to whole numbers.',
};
/** How often a button does it, and how many milliseconds apart. */
const TIMES: Partial<Record<SetsOff, number>> = { swing: 3, shadow: 3, radiance: 2, ally: 3 }, EVERY = 420;
const BUTTONS: readonly (readonly [SetsOff, string])[] = [['swing', 'Your hits'], ['ability', 'An ability'], ['fire', 'Burn'], ['shadow', 'Shadow'], ['lightning', 'Lightning'], ['radiance', 'Radiance'], ['patch', 'A patch'], ['food', 'Food'], ['ally', 'A friend']];
const textOf = () => `${SOURCES.way},${SOURCES.friends}${SOURCES.busy === 'all' && SOURCES.birth === 'pile' ? '' : `,${SOURCES.busy}`}${SOURCES.birth === 'pile' ? '' : `,${SOURCES.birth}`}`, USUAL = textOf();
/** "signs,all" for the address, and nothing if it is as in the game. */
export const sourceText = () => { const text = textOf(); return text === USUAL ? '' : text; };

const births = () => (Object.keys(BIRTHS) as Birth[]);
const BIRTH_SAYS: Readonly<Record<Birth, string>> = { pile: 'Over the head and on up. Quick hits overlap, the newest in front.', near: 'On the enemy, where you hit it.', beat: 'One larger number for each enemy. The next one takes its place.', over: 'Each new number pushes the older ones up.' };
/** Only the ways of a hit, for the panel of a camp: whether the address asks for it with &numbers. */
export function numbersTry(make: (text: string, act: () => void) => HTMLButtonElement): HTMLElement | null {
  if (!query.has('numbers')) return null;
  const picks = document.createElement('div'), title = document.createElement('b'), says = document.createElement('p'), all = births().map(b => ({ b, button: make(BIRTHS[b], () => { SOURCES.birth = b; press(); }) }));
  const press = () => { for (const { b, button: to } of all) to.setAttribute('aria-pressed', String(SOURCES.birth === b)); says.textContent = BIRTH_SAYS[SOURCES.birth]; };
  const given = query.get('numbers') ?? ''; if (Object.hasOwn(BIRTHS, given)) SOURCES.birth = given as Birth;
  picks.className = 'picks'; title.className = 'strength'; title.textContent = 'Damage numbers'; picks.append(title, ...all.map(a => a.button), says); press();
  return picks;
}

/** invites: brings friends if nobody is there. */
export function sourceTry(app: App, { marks, mark, pressed }: Pick<ReturnType<typeof marking>, 'marks' | 'mark' | 'pressed'>, changed: () => void, invites: () => void): HTMLElement {
  const [way = '', friends = '', busy = '', birth = ''] = (query.get('source') ?? '').split(',');
  if (Object.hasOwn(WAYS, way)) SOURCES.way = way as Way;
  if (Object.hasOwn(FRIENDS, friends)) SOURCES.friends = friends as Friends;
  if (Object.hasOwn(BUSY, busy)) SOURCES.busy = busy as Busy;
  if (Object.hasOwn(BIRTHS, birth)) SOURCES.birth = birth as Birth;
  const says = document.createElement('p'); says.className = 'hint'; marks.push(() => { says.textContent = SAYS[SOURCES.way]; });
  const off = (what: SetsOff) => {
    if (what === 'ally' && app.game.people.size < 2) invites();
    for (let i = 0; i < (TIMES[what] ?? 1); i++) window.setTimeout(() => app.ask('testing', { setsOff: what }), (what === 'ally' ? 200 : 0) + i * EVERY);
  };
  return inside(
    row('Where damage comes from', ...(Object.keys(WAYS) as Way[]).map(w => pressed(button(WAYS[w], () => { SOURCES.way = w; mark(); changed(); }), () => SOURCES.way === w))).part, says,
    row('How the number of a hit moves', ...births().map(b => pressed(button(BIRTHS[b], () => { SOURCES.birth = b; SOURCES.way = 'joined'; mark(); changed(); }), () => SOURCES.birth === b))).part,
    row('When you hit many enemies', ...(Object.keys(BUSY) as Busy[]).map(b => pressed(button(BUSY[b], () => { SOURCES.busy = b; if (b !== 'all') SOURCES.way = 'joined'; mark(); changed(); }), () => SOURCES.busy === b))).part,
    row('Set one off', ...BUTTONS.map(([what, name]) => button(name, () => { off(what); })), button('All at once', () => { for (const [what] of BUTTONS) off(what); })).part,
    row('Numbers of your friends', ...(Object.keys(FRIENDS) as Friends[]).map(f => pressed(button(FRIENDS[f], () => { SOURCES.friends = f; mark(); changed(); }), () => SOURCES.friends === f))).part,
  );
}
