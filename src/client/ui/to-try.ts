// Everything there is to try on one page, and what this browser thinks of each: not tried, tried, answered, or changed since then. The box at the top left shows it (newer.ts).
// Only the lines of client/fresh.ts or fresh-craft.ts are here, because each of them brings all it needs. What else was merged (scripts/merged.ts) has nothing but a title: "Next" onto one of those left people with the gear and enemies of the one before, so it is only told below the list (ALSO).
import { IN_COMBAT, IN_SHORT, REST, TRY } from '../address';
import { FRESH, tryFresh } from '../fresh';
import { AHEAD, FRESH_CAMPS } from '../fresh-camps';
import { FRESH_CRAFT, tryCraft } from '../fresh-craft';
import { FRESH_REST } from '../fresh-rest';
import { FRESH_SCREENS } from '../fresh-screens';
import { FRESH_TONIGHT } from '../fresh-tonight';
import { doneTests, keepAnswered, takeBack, without } from './answered';
import { kept } from './pane';

const CRAFT = TRY.includes('show=craft');
/** Which of the lists this page has. */
export const PAGE = IN_COMBAT ? 'feel' : IN_SHORT ? IN_SHORT : REST !== null ? 'rest' : CRAFT ? 'craft' : 'feel';
/** Whether each line of this list is a page of its own, and where that is. */
export const LOADS = PAGE === 'rest' || PAGE === 'screens' || PAGE === 'tonight';
export const pageOf = (id: string) => `/?test=${PAGE}&item=${id}`;
const TRIED = `${PAGE}-hidden`, SAID = 'tests-said', REMEMBERS = 200;
/** Pull requests from this one on are told by themselves. */
const SINCE = 584;
export type State = 'new' | 'changed' | 'tried' | 'done';
export interface ToTry { id: string; name: string; line: string; /** What it is and what feedback would help, for whoever wants to know more. */ about: string; link?: { name: string; to: string }; round: number; old: boolean; /** Another line asks about it too, so it isn't waiting by itself. */ within?: true; /** Nobody has to answer it right now (quiet.ts). */ quiet?: true; by: string; folds?: true; tests?: 'running' | 'done'; /** What became better after it was first merged. */ better: string; /** What was merged for it, the newest first. */ news: readonly { title: string; at: number }[]; said: string; /** Whether the normal game has it already. Only the list of everything else says so. */ where?: 'prototype' | 'lab' }
type Merge = (typeof __MERGED__)[number];

/** Whether a player can notice it here. */
export const showsHere = (m: Merge) => PAGE !== 'rest' && PAGE !== 'screens' && PAGE !== 'tonight' && m.pages.includes(PAGE);
const alone = (m: Merge) => showsHere(m) && !m.brings.length && !m.betters && m.n >= SINCE;
/** Only on the lab copy: what one night brought stands first there, by topic, after what matters most right now. The Patchwork page, patches, enemies and bosses, how you move and hit, and the rest as always. */
const LAB: readonly string[] = ['rank-looks', 'fire-plants', 'fire-split', 'whirl-rally', 'turn-slowly', 'tougher', 'radiance-circles', 'wind-boots', 'net-corner', 'lurk-first', 'silver-arc', 'smash-recovers', 'sheathed-clear', 'wind-holds', 'shadow-top', 'rain-barrel', 'patch-tips', 'windows', 'ladder', 'shadow-clone', 'energy-lines', 'energy-ring', 'stone-bounce', 'pocket-along', 'neighbors', 'clover', 'patch-types', 'bow-arms', 'build-healers', 'boom-boom', 'plain-marks', 'boots-ring', 'smooth-patchwork', 'sword-knives', 'build-moon', 'staff-twirl', 'bolt-charge', 'staff-elements', 'patch-order', 'shield-taps', 'sword-taps', 'snappy-cuts', 'shield-throw', 'patch-battery', 'patch-panel', 'patch-snap', 'patch-swap', 'patch-marks', 'patch-gear', 'thorns', 'acorn-cup', 'weapon-targets', 'kettle-drum', 'calm-radiance', 'stoked', 'opener', 'dash-chain', 'giant', 'burn', 'clocks', 'new-cub', 'new-thistlurk', 'new-fleecer', 'new-moletain', 'new-oompaw', 'new-hive', 'new-imp', 'net-imp', 'new-totter', 'new-whirl', 'new-bellstilt', 'new-bellwether', 'gentle-first', 'groups', 'fair-camps', 'land-marks', 'slice', 'thread', 'bolt-wide', 'bolt-elements', 'spear-hold', 'sheathing', 'held-on', 'dash-combo', 'dash-flows', 'dash-turn', 'sword-hold', 'over-ground', 'no-jitter', 'bow', 'birch-bow', 'recipe-costs'];
/** The lines for gathering and crafting. Many stand in the list of everything else too, and whatever is settled there isn't asked here again. */
const CRAFTS = FRESH_CRAFT.map(f => (FRESH_REST.some(r => r.old && ((r.id === f.id && (r.round ?? 0) >= (f.round ?? 0)) || r.covers?.includes(f.id))) ? { ...f, old: true as const } : f));
/** The list, all in one shape. */
const LINES: readonly { id: string; name: string; line: string; about?: string; round?: number; old?: true; by?: string; tests?: 'running' | 'done'; said?: string; covers?: readonly string[]; where?: 'prototype' | 'lab'; folds?: true; quiet?: true; link?: { name: string; to: string } }[] = PAGE === 'rest' ? FRESH_REST : PAGE === 'screens' ? FRESH_SCREENS : PAGE === 'tonight' ? FRESH_TONIGHT : CRAFT ? CRAFTS : [...AHEAD.flatMap(a => FRESH.filter(f => f.id === a.id)), ...FRESH_CAMPS, ...FRESH.filter(f => !AHEAD.some(a => a.id === f.id))];
/** What another line asks about too, or has asked, so that nobody is asked twice. */
const covered = new Set(LINES.flatMap(f => f.covers ?? []));
/** Down to this line of fresh.ts the lab shows its order, because what is new here was never merged. What LAB names comes after. */
const TOP = PAGE === 'feel' ? LINES.findIndex(f => f.id === 'patch-tips') : 0;
/** When it was new or last worth another look. What is older than the history stands behind, as in the file. */
const since = (id: string) => LOADS ? -LINES.findIndex(f => f.id === id) : LINES.findIndex(f => f.id === id) < TOP ? Number.MAX_SAFE_INTEGER - LINES.findIndex(f => f.id === id) : LAB.includes(id) ? Number.MAX_SAFE_INTEGER - TOP - LAB.indexOf(id) : __MERGED__.find(m => m.raises.includes(id))?.at ?? 0;
/** The newest first, and only the newest of two lines with one id, which merging can leave behind. This order never changes while the page is open, whatever is tried or answered. */
export const LIST: readonly ToTry[] = [
  ...LINES.map(f => {
    const first = __MERGED__.findLast(m => m.brings.includes(f.id)), better = __MERGED__.find(m => m.betters === f.id && showsHere(m));
    return { at: since(f.id), id: f.id, name: f.name, line: f.line, about: f.about ?? '', round: f.round ?? 0, old: !!f.old || covered.has(f.id), ...(covered.has(f.id) && !f.old && { within: true as const }), ...(f.quiet && { quiet: f.quiet }), ...(f.where && { where: f.where }), ...(f.folds && { folds: f.folds }), ...(f.link && { link: f.link }), by: f.by ?? first?.by ?? '', ...(f.tests && { tests: f.tests }), better: better?.title ?? '', news: __MERGED__.filter(m => m.betters === f.id || m.raises.includes(f.id) || m.brings.includes(f.id)).map(m => ({ title: m.title, at: m.at })).sort((a, b) => b.at - a.at), said: f.said ?? '' };
  }),
].filter((f, i, all) => !all.some((o, j) => o.id === f.id && (o.round > f.round || (o.round === f.round && j < i)))).sort((a, b) => b.at - a.at);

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
  return (there && (!here || there.round > here.round) ? there.words : here?.words) ?? f.said;
}
/** Those that wait for an answer, in the order of the list. */
export const waiting = (): ToTry[] => LIST.filter(f => stateOf(f) !== 'done');

type Asks = { id: string; name: string; round?: number; old?: true; covers?: readonly string[] };
/** Those of another list that wait for an answer. */
function unanswered(all: readonly Asks[]): Asks[] {
  const asked = new Set(all.flatMap(f => f.covers ?? []));
  return all.filter(f => !f.old && !asked.has(f.id) && !answersOf(f.id).some(r => r >= (f.round ?? 0)));
}
/** The other list, for whoever goes through both. Answers count in either. */
const theirs = PAGE === 'rest' ? [...FRESH_CAMPS, ...FRESH] : PAGE === 'feel' || PAGE === 'screens' || PAGE === 'tonight' ? FRESH_REST : null;
export const OTHER = theirs && { name: PAGE === 'rest' ? 'Combat and Patchwork' : 'Everything else', link: PAGE === 'rest' ? '/?test=feel' : '/?test=rest', page: PAGE === 'rest' ? 'feel' as const : 'rest' as const,
  has: (id: string, round: number) => theirs.some(f => f.id === id && (f.round ?? 0) >= round),
  waiting: () => unanswered(theirs) };

/** Every list but this one, with what waits there. The one of tonight only repeats lines of the others. */
export const ELSEWHERE = ([
  ['feel', 'Combat and Patchwork', [...FRESH_CAMPS, ...FRESH]], ['rest', 'Everything else', FRESH_REST], ['craft', 'Gathering and crafting', CRAFTS], ['screens', 'Windows and menus', FRESH_SCREENS],
] as const).filter(([page]) => page !== PAGE).map(([page, name, all]) => ({ name, link: `/?test=${page}`, waiting: () => unanswered(all) }));

/** What came into a list since this browser last had it open, as marks. Without that, on the first time, it is what nobody tried above the lowest one that was tried. */
function cameInto(page: string, all: readonly { id: string; round?: number }[], inOrder: boolean): string[] {
  const seen = kept.read<string[]>(`${page}-seen`), tried = kept.read<string[]>(`${page}-hidden`) ?? [], marks = all.map(mark);
  if (seen) return marks.filter(m => !seen.includes(m));
  return inOrder ? marks.slice(0, Math.max(0, marks.findLastIndex(m => tried.includes(m)))).filter(m => !tried.includes(m)) : [];
}
const ARRIVED = `${PAGE}-arrived`, arrived = new Set([...kept.read<string[]>(ARRIVED) ?? [], ...cameInto(PAGE, LIST, true)].filter(m => LIST.some(f => mark(f) === m)));
kept.write(ARRIVED, [...arrived]); kept.write(`${PAGE}-seen`, LIST.map(mark));
/** Came after this browser first had the list, and wasn't tried yet. It is next, wherever people are in the list. */
export const isArrival = (f: ToTry) => arrived.has(mark(f)) && ['new', 'changed'].includes(stateOf(f));
/** The same for the other list, until people open that one. */
const cameThere = OTHER && theirs ? new Set(cameInto(OTHER.page, theirs, OTHER.page === 'rest')) : new Set<string>();
export const newThere = () => (OTHER?.waiting() ?? []).filter(f => cameThere.has(mark(f))).map(f => f.name);

/** What the plain link began with by itself, until somebody chooses. */
export const chosen = { id: '' };

export function attempt(f: ToTry) {
  kept.write(TRIED, [...new Set([...kept.read<string[]>(TRIED) ?? [], mark(f)])].slice(-REMEMBERS));
  // Each of these is a page of its own.
  if (without.loads?.has(f.id)) without.loads.go(f.id); else if (LOADS) location.assign(pageOf(f.id)); else if (IN_COMBAT || FRESH_CAMPS.some(c => c.id === f.id)) location.assign(`/?test=${f.id}`); else if (CRAFT) tryCraft(f.id); else tryFresh(f.id);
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
