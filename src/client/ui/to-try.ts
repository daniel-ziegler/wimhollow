// Everything there is to try on one page, and what this browser thinks of each: not tried, tried, answered, or changed since then. The box at the top left shows it (newer.ts).
// The lines are those of client/one-list.ts, because each of them brings all it needs. What else was merged (scripts/merged.ts) has nothing but a title: "Next" onto one of those left people with the gear and enemies of the one before, so it is only told below the list (ALSO).
import { CHOSEN, IN_COMBAT, IN_SHORT, REST, TRY } from '../address';
import { tryFresh } from '../fresh';
import { tryCraft } from '../fresh-craft';
import { GIVEN } from '../given';
import { linkOf, ONE_LIST, type Line } from '../one-list';
import { inList, inOrder } from '../phone-list';
import { doneTests, keepAnswered, takeBack, without } from './answered';
import { kept } from './pane';

/** Which kind of page this is. The list is the same on all of them. */
export const PAGE = IN_COMBAT ? 'camp' : IN_SHORT ? IN_SHORT : REST !== null ? 'rest' : TRY.includes('show=craft') ? 'craft' : 'feel';
/** Whether this page can set a line up itself. Any other is a page of its own. */
const here = (f: ToTry) => !!without.loads?.has(f.id) || (REST === null && f.page === PAGE);
/** Where a line is, or null if this page sets it up itself. */
export const pageOf = (f: ToTry) => (here(f) ? null : linkOf(f));
const TRIED = 'list-hidden', SAID = 'tests-said', REMEMBERS = 200;
/** Pull requests from this one on are told by themselves. */
const SINCE = 584;
export type State = 'new' | 'changed' | 'tried' | 'done';
export interface ToTry { id: string; page: Line['page']; name: string; line: string; /** What it is and what feedback would help, for whoever wants to know more. */ about: string; link?: { name: string; to: string }; round: number; old: boolean; /** Another line asks about it too, so it isn't waiting by itself. */ within?: true; /** Nobody has to answer it right now (quiet.ts). */ quiet?: true; by: string; folds?: true; tests?: 'running' | 'done'; /** What became better after it was first merged. */ better: string; /** What was merged for it, the newest first. */ news: readonly { title: string; at: number }[]; said: string; /** Whether the normal game has it already. Only the list of everything else says so. */ where?: 'prototype' | 'lab' }
type Merge = (typeof __MERGED__)[number];

/** Whether a player can notice it here. */
export const showsHere = (m: Merge) => m.pages.some(p => p === (PAGE === 'camp' ? 'feel' : PAGE));
const alone = (m: Merge) => showsHere(m) && !m.brings.length && !m.betters && m.n >= SINCE;
/** Everything, in the order of one-list.ts. This order never changes while the page is open, whatever is tried or answered. */
export const LIST: readonly ToTry[] = ONE_LIST.map(f => {
  const first = __MERGED__.findLast(m => m.brings.includes(f.id)), better = __MERGED__.find(m => m.betters === f.id && showsHere(m));
  return { id: f.id, page: f.page, name: f.name, line: f.line, about: f.about ?? '', round: f.round ?? 0, old: !!f.old, ...(f.within && { within: f.within }), ...(f.quiet && { quiet: f.quiet }), ...(f.where && { where: f.where }), ...(f.folds && { folds: f.folds }), ...(f.link && { link: f.link }), by: f.by ?? first?.by ?? '', ...(f.tests && { tests: f.tests }), better: better?.title ?? '', news: __MERGED__.filter(m => m.betters === f.id || m.raises.includes(f.id) || m.brings.includes(f.id)).map(m => ({ title: m.title, at: m.at })).sort((a, b) => b.at - a.at), said: f.said ?? '' };
});

/** What was merged without a line of its own: by whom, and called what. Nobody is asked about it. */
export const ALSO: readonly { title: string; by: string }[] = __MERGED__.filter(alone);

/** What somebody said elsewhere, such as in the project's chat, and Claude wrote down for them (docs/notes.md). */
const elsewhere = new Map<string, { round: number; words: string }>();
export function saidElsewhere(all: readonly { id: string; title: string; line: string; who: string }[], me: string) {
  elsewhere.clear();
  for (const { id, title, line, who } of all) if (id.startsWith('said-') && (!who || who.toLowerCase() === me.toLowerCase())) elsewhere.set(id.slice(5), { round: Number(title) || 0, words: line });
}
/** Comments that an entry answers, so that both stand in one place: the list. */
export const heard = new Map<string, { text: string; answer: string }>();
const words = () => kept.read<Record<string, { round: number; words: string }>>(SAID) ?? {};
const mark = (f: { id: string; round?: number }) => (f.round ? `${f.id} ${f.round}` : f.id);

/** The rounds of it that were answered, here or elsewhere. */
function answersOf(id: string): number[] {
  const there = elsewhere.get(id);
  return [...doneTests().filter(d => d.startsWith(`${id} `)).map(d => Number(d.slice(id.length + 1))), ...(there ? [there.round] : [])];
}
export function stateOf(f: ToTry): State {
  const rounds = answersOf(f.id);
  if (f.old || rounds.some(r => r >= f.round)) return 'done';
  if ((kept.read<string[]>(TRIED) ?? []).includes(mark(f))) return 'tried';
  return rounds.length || f.said ? 'changed' : 'new';
}
/** What was said about it last, or nothing if that isn't known. */
export function saidOf(f: ToTry): string {
  const here = words()[f.id], there = elsewhere.get(f.id);
  return (there && (!here || there.round > here.round) ? there.words : here?.words) ?? (GIVEN.some(([id, round, good]) => good && id === f.id && round >= f.round) ? 'Feels good' : f.said);
}
/** Those that wait for an answer, in the order of the list: on a phone only what can be tried there. */
export const waiting = (): ToTry[] => inOrder(LIST.filter(f => inList(f) && stateOf(f) !== 'done'));

/** What came into the list since this browser last had it open, as marks. */
const SEEN = 'list-seen', ARRIVED = 'list-arrived', seen = kept.read<string[]>(SEEN), arrived = new Set([...kept.read<string[]>(ARRIVED) ?? [], ...(seen ? LIST.map(mark).filter(m => !seen.includes(m)) : [])].filter(m => LIST.some(f => mark(f) === m)));
kept.write(ARRIVED, [...arrived]); kept.write(SEEN, LIST.map(mark));
/** Came after this browser first had the list, and wasn't tried yet. It is next, wherever people are in the list. */
export const isArrival = (f: ToTry) => arrived.has(mark(f)) && ['new', 'changed'].includes(stateOf(f));

/** What the plain link began with by itself, until somebody chooses. */
export const chosen = { id: CHOSEN };

export function attempt(f: ToTry) {
  kept.write(TRIED, [...new Set([...kept.read<string[]>(TRIED) ?? [], mark(f)])].slice(-REMEMBERS));
  const there = pageOf(f);
  if (there) location.assign(there); else if (without.loads?.has(f.id)) without.loads.go(f.id); else if (PAGE === 'craft') tryCraft(f.id); else tryFresh(f.id);
}
export function keepSaid(f: ToTry, said: string) {
  kept.write(SAID, Object.fromEntries([...Object.entries(words()).filter(([id]) => id !== f.id), [f.id, { round: f.round, words: said.slice(0, 200) }]].slice(-REMEMBERS)));
  keepAnswered(`${f.id} ${f.round}`);
}
/** As it was before the last answer, with what had been said then. */
export function unsay(f: ToTry, before: string) {
  const rest = Object.entries(words()).filter(([id]) => id !== f.id);
  kept.write(SAID, Object.fromEntries(before && before !== f.said ? [...rest, [f.id, { round: f.round - 1, words: before }]] : rest));
  takeBack(`${f.id} ${f.round}`);
}
