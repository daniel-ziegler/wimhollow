// The one list of everything to try (/?test=feel): fights and the Patchwork, camps, everything else, gathering and windows. Each line knows which page opens it.
// It has no list of its own to fill: a line goes into fresh.ts, fresh-camps.ts, fresh-rest.ts, fresh-craft.ts or fresh-screens.ts as always, and stands here by itself.
import { FRESH } from './fresh';
import { AHEAD, FRESH_CAMPS } from './fresh-camps';
import { FRESH_CRAFT } from './fresh-craft';
import { FRESH_REST } from './fresh-rest';
import { FRESH_SCREENS } from './fresh-screens';
import { FRESH_TONIGHT } from './fresh-tonight';

export type Page = 'feel' | 'camp' | 'rest' | 'craft' | 'screens' | 'tonight';
export interface Line { readonly id: string; readonly page: Page; readonly name: string; readonly line: string; readonly about?: string; readonly round?: number; readonly old?: true; /** Another line asks about it too. */ readonly within?: true; readonly quiet?: true; readonly by?: string; readonly tests?: 'running' | 'done'; readonly said?: string; readonly covers?: readonly string[]; readonly where?: 'prototype' | 'lab'; readonly folds?: true; readonly link?: { name: string; to: string } }
type Given = Omit<Line, 'page' | 'within'>;

/** What other lines of the same kind ask about too leaves "Next", so that nobody is asked twice. */
const on = (page: Page, all: readonly Given[], covered: ReadonlySet<string>): Line[] => all.map(f => ({ ...f, page, ...(covered.has(f.id) && !f.old && { old: true as const, within: true as const }) }));
const covers = (all: readonly Given[]) => new Set(all.flatMap(f => f.covers ?? []));
const isAhead = (f: { id: string }) => AHEAD.some(a => a.id === f.id), fights: readonly Given[] = [...AHEAD.flatMap(a => FRESH.filter(f => f.id === a.id)), ...FRESH.filter(f => !isAhead(f))];
/** Many lines for gathering stand in the list of everything else too, and whatever is settled there isn't asked here again. */
const craft: readonly Given[] = FRESH_CRAFT.map(f => (FRESH_REST.some(r => r.old && ((r.id === f.id && (r.round ?? 0) >= (f.round ?? 0)) || r.covers?.includes(f.id))) ? { ...f, old: true as const } : f));
const all = [
  ...on('feel', fights.filter(isAhead), covers(FRESH)), ...on('camp', FRESH_CAMPS, covers(FRESH_CAMPS)), ...on('feel', fights.filter(f => !isAhead(f)), covers(FRESH)),
  ...on('rest', FRESH_REST, covers(FRESH_REST)), ...on('craft', craft, new Set([...covers(FRESH_REST), ...covers(craft)])), ...on('screens', FRESH_SCREENS, covers(FRESH_SCREENS)), ...on('tonight', FRESH_TONIGHT, new Set()),
];
/** What matters most right now, in this order. It comes before everything else and is the number in the bar, so keep it to about eight. All others stand folded under “More, when you have time”. */
export const FIRST: readonly string[] = ['shadow-burst', 'light-shared', 'fire-ten', 'open-sides', 'quiet-enemies', 'daggers', 'knightshift', 'pandragon', 'damage-sources', 'greatbow', 'crossbow', 'elements-run'];
export const isFirst = (f: { readonly id: string }) => FIRST.includes(f.id);
/** In the order of "Next". Of two lines with one id only the newer one is here, or else the first. */
const once = all.filter((f, i) => !all.some((o, j) => o.id === f.id && ((o.round ?? 0) > (f.round ?? 0) || ((o.round ?? 0) === (f.round ?? 0) && j < i))));
export const ONE_LIST: readonly Line[] = [...FIRST.flatMap(id => once.filter(f => f.id === id)), ...once.filter(f => !isFirst(f))];

/** The address that opens a line, with the bar asking about it. */
export const linkOf = ({ id, page }: Pick<Line, 'id' | 'page'>) => (page === 'rest' || page === 'screens' || page === 'tonight' ? `/?test=${page}&item=${id}` : `/?test=${id}`);
/** Whether a line still wants an answer, by the marks of what was answered: "its-id 2" for the round 2. */
export const waitsFor = (f: Pick<Line, 'id' | 'round' | 'old'>, marks: readonly string[]) => !f.old && !marks.some(m => m.startsWith(`${f.id} `) && Number(m.slice(f.id.length + 1)) >= (f.round ?? 0));
