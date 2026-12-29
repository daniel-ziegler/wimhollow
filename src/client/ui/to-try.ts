// Everything there is to try on one page, and what this browser thinks of each: not tried, tried, answered, or changed since then. The box at the top left shows it (newer.ts).
// Only the lines of client/fresh.ts or fresh-craft.ts are here, because each of them brings all it needs. What else was merged (scripts/merged.ts) has nothing but a title: "Next" onto one of those left people with the gear and enemies of the one before, so it is only told below the list (ALSO).
import { REST, TRY } from '../address';
import { FRESH, tryFresh } from '../fresh';
import { FRESH_CRAFT, tryCraft } from '../fresh-craft';
import { FRESH_REST } from '../fresh-rest';
import { doneTests, keepAnswered, takeBack } from './answered';
import { kept } from './pane';

const CRAFT = TRY.includes('show=craft');
/** Which of the three lists this page has. */
export const PAGE = REST !== null ? 'rest' : CRAFT ? 'craft' : 'feel';
const TRIED = `${PAGE}-hidden`, SAID = 'tests-said', REMEMBERS = 200;
/** Pull requests from this one on are told by themselves. */
const SINCE = 584;
export type State = 'new' | 'changed' | 'tried' | 'done';
export interface ToTry { id: string; name: string; line: string; /** What it is and what feedback would help, for whoever wants to know more. */ about: string; round: number; old: boolean; by: string; tests?: 'running' | 'done'; /** What became better after it was first merged. */ better: string; /** What was merged for it, the newest first. */ news: readonly { title: string; at: number }[]; said: string; /** Whether the normal game has it already. Only the list of everything else says so. */ where?: 'prototype' | 'lab' }
type Merge = (typeof __MERGED__)[number];

/** Whether a player can notice it here. */
export const showsHere = (m: Merge) => PAGE !== 'rest' && m.pages.includes(PAGE);
const alone = (m: Merge) => showsHere(m) && !m.brings.length && !m.betters && m.n >= SINCE;
/** Only on the lab copy: what one night brought stands first there, by topic, after what matters most right now. The Patchwork page, patches, enemies and bosses, how you move and hit, and the rest as always. */
const LAB: readonly string[] = ['ladder', 'shadow-clone', 'radiance-circles', 'energy-lines', 'energy-ring', 'stone-bounce', 'pocket-along', 'energy-ring', 'neighbors', 'clover', 'patch-types', 'bow-arms', 'build-healers', 'boom-boom', 'plain-marks', 'boots-ring', 'smooth-patchwork', 'sword-knives', 'build-moon', 'staff-twirl', 'bolt-charge', 'staff-elements', 'patch-order', 'shield-taps', 'sword-taps', 'snappy-cuts', 'shield-throw', 'patch-battery', 'patch-panel', 'patch-tips', 'patch-snap', 'patch-swap', 'patch-marks', 'patch-gear', 'thorns', 'acorn-cup', 'weapon-targets', 'kettle-drum', 'calm-radiance', 'stoked', 'opener', 'dash-chain', 'giant', 'burn', 'clocks', 'rain-barrel', 'new-cub', 'new-thistlurk', 'new-fleecer', 'new-moletain', 'new-oompaw', 'new-hive', 'new-imp', 'net-imp', 'new-totter', 'new-whirl', 'new-bellstilt', 'new-bellwether', 'gentle-first', 'groups', 'fair-camps', 'land-marks', 'slice', 'thread', 'bolt-wide', 'bolt-elements', 'spear-hold', 'sheathing', 'held-on', 'dash-combo', 'dash-flows', 'dash-turn', 'sword-hold', 'over-ground', 'no-jitter', 'bow', 'birch-bow', 'recipe-costs'];
/** The list, all in one shape. */
const LINES: readonly { id: string; name: string; line: string; about?: string; round?: number; old?: true; by?: string; tests?: 'running' | 'done'; said?: string; covers?: readonly string[]; where?: 'prototype' | 'lab' }[] = PAGE === 'rest' ? FRESH_REST : CRAFT ? FRESH_CRAFT : FRESH;
/** What another line that still waits asks about too, so that nobody is asked twice. */
const covered = new Set(LINES.filter(f => !f.old).flatMap(f => f.covers ?? []));
/** When it was new or last worth another look. What is older than the history stands behind, as in the file. */
const since = (id: string) => PAGE === 'rest' ? -LINES.findIndex(f => f.id === id) : LAB.includes(id) ? Number.MAX_SAFE_INTEGER - LAB.indexOf(id) : __MERGED__.find(m => m.raises.includes(id))?.at ?? 0;
/** The newest first, and only the newest of two lines with one id, which merging can leave behind. This order never changes while the page is open, whatever is tried or answered. */
export const LIST: readonly ToTry[] = [
  ...LINES.map(f => {
    const first = __MERGED__.findLast(m => m.brings.includes(f.id)), better = __MERGED__.find(m => m.betters === f.id && showsHere(m));
    return { at: since(f.id), id: f.id, name: f.name, line: f.line, about: f.about ?? '', round: f.round ?? 0, old: !!f.old || covered.has(f.id), ...(f.where && { where: f.where }), by: f.by ?? first?.by ?? '', ...(f.tests && { tests: f.tests }), better: better?.title ?? '', news: __MERGED__.filter(m => m.betters === f.id || m.raises.includes(f.id) || m.brings.includes(f.id)).map(m => ({ title: m.title, at: m.at })).sort((a, b) => b.at - a.at), said: f.said ?? '' };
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
const mark = (f: ToTry) => (f.round ? `${f.id} ${f.round}` : f.id);

export function stateOf(f: ToTry): State {
  const rounds = doneTests().filter(d => d.startsWith(`${f.id} `)).map(d => Number(d.slice(f.id.length + 1))), there = elsewhere.get(f.id);
  if (there) rounds.push(there.round);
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

/** What the plain link began with by itself, until somebody chooses. */
export const chosen = { id: '' };

export function attempt(f: ToTry) {
  kept.write(TRIED, [...new Set([...kept.read<string[]>(TRIED) ?? [], mark(f)])].slice(-REMEMBERS));
  // Each of these is a page of its own.
  if (PAGE === 'rest') location.assign(`/?test=rest&item=${f.id}`); else if (CRAFT) tryCraft(f.id); else tryFresh(f.id);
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
