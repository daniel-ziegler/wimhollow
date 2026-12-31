// Attacks that only the body announces: with this on, the ordinary attacks of a kind have no red mark on the ground, and only its big one keeps it.
// Without a mark people need a little longer to see a swing coming, so it draws back for longer, and rests that much shorter: it attacks as often as before.
// The big ones show for longer too, so that they are a bit easier to get away from.
// The kinds in SETTLED have it everywhere. The others of TOLD wait until they were tried: only the combat lab turns them on (ui/features/tells-knobs.ts).
import type { Imp } from '../imps';
import { isScary } from './dread';
import type { ImpKind } from './index';
import { FORGET } from './ranks';

/** The kinds that all of this is about so far, and those of them that have it in the game. */
const TOLD: ReadonlySet<ImpKind> = new Set<ImpKind>(['imp', 'cub', 'totter', 'thistlurk', 'moletain', 'netter', 'huffball', 'barkguard']);
const SETTLED: ReadonlySet<ImpKind> = new Set<ImpKind>(['imp', 'cub', 'totter', 'thistlurk', 'moletain', 'netter', 'huffball', 'barkguard']);
/** game: only SETTLED. swing: all of TOLD. marked: none, as it was before. The last two are for the lab. */
export type Shows = 'game' | 'swing' | 'marked';
export const TELLS: { shows: Shows } = { shows: 'game' };
/** Whether the swing alone announces the ordinary attacks of this kind. */
export const tells = (kind: ImpKind): boolean => (TELLS.shows === 'game' ? SETTLED.has(kind) : TELLS.shows === 'swing' && TOLD.has(kind));
/** Times in milliseconds, on top of what each kind has.
 * imp: `again` for every slash after the first, which shows long enough already. It stands still and doesn't turn for `lock` longer before each.
 * cub: `wind` for a plain slash. An Elite's draws back longer as it is (`drawn` in place of it). `rend` for its last, big one, of which it stands still for `lock` longer.
 * totter: a slam after the first comes at least so late (`least`), however strong the tower is. `sweep` for the big one all around it. One that slams three times rests for `rests` less. */
// (thistlurk: it draws back for `wind` longer, stands still and doesn't turn for `lock` more of that, and rests that much less. rock: how much longer a Snare imp holds its rock up.)
// (huffball: each sting after the first draws back for `next` longer, and it rests that much less, but never less by more than `most`.)
export const LONGER = { huffball: { next: 170, most: 400 }, thistlurk: { wind: 130, lock: 40 }, rock: { wind: 120 }, imp: { again: 100, lock: 60 }, cub: { wind: 170, drawn: 60, rend: 150, lock: 60 }, totter: { least: 430, sweep: 200, rests: 300 } };
export function useTells(shows: Shows) { if (TELLS.shows !== shows) { TELLS.shows = shows; for (const forget of FORGET) forget(); } }
/** `ms` for a kind whose swings announce themselves, and nothing for the others. */
export const longer = (kind: ImpKind, ms: number): number => (tells(kind) ? ms : 0);

/** How fast the kinds with such swings fight. Each number is so many times what it was before (`today`).
 * winds: how long they draw back. rests: how long they catch their breath. chases: how fast they come after you. A swing itself stays as fast, so that it still snaps.
 * hits: how much an ordinary hit takes, so that slower ones wear people down about as much. big: only every so many rounds of an Elite end in its big attack.
 * strides: how often it steps or bounds as it comes, and how high (`bounds`), for the drawing. */
export const PACES = {
  today: { winds: 1, rests: 1, chases: 1, hits: 1, big: 1, strides: 1, bounds: 1 },
  slower: { winds: 1.2, rests: 1.3, chases: 0.94, hits: 1.18, big: 2, strides: 0.85, bounds: 1.2 },
  slowest: { winds: 1.45, rests: 1.7, chases: 0.88, hits: 1.4, big: 3, strides: 0.7, bounds: 1.4 },
};
export type PaceId = keyof typeof PACES;
export const isPace = (id: string | undefined): id is PaceId => id !== undefined && Object.hasOwn(PACES, id);
/** null: as in the game, where SETTLED fight a little slower. The lab gives all of TOLD one pace. */
export const PACE: { now: PaceId | null } = { now: null };
const paceIn = (kind: ImpKind) => PACES[TOLD.has(kind) ? PACE.now ?? (SETTLED.has(kind) ? 'slower' : 'today') : 'today'];
/** The Barkguard draws back for long enough as it is, and turns as it does: any longer, and nobody alone gets behind it. When it comes more slowly, it runs people over more often. So it only rests for longer. */
export const tempoOf = (kind: ImpKind) => (kind === 'barkguard' ? { ...PACES.today, rests: paceIn(kind).rests } : paceIn(kind));
/** The `form` of the cub's big slash, REND in thistle-cub.ts. */
const TEARS = 1;
/** A slam takes a lot as it is, so it gains only this part of `hits`. */
const SLAMS = 0.5;
/** Attacks that keep their mark, of the kinds that have both: a whirl of an Elite's, which comes back, one from far away, a charge, and a leap. */
const isBig = (imp: Imp) => (imp.kind === 'thistlurk' && (isScary(imp) || !!imp.memory.closing)) || ((imp.kind === 'moletain' || imp.kind === 'huffball') && imp.state === 'spring');
/** So many times as much for what it hits with right now. */
export const weightOf = (imp: Imp): number => (isBig(imp) || (imp.kind === 'cub' && imp.form === TEARS) || (imp.kind === 'totter' && isScary(imp) && (imp.memory.slams ?? 0) > 1) ? 1 : 1 + (tempoOf(imp.kind).hits - 1) * (imp.kind === 'totter' ? SLAMS : 1));
/** Whether the round that it is in ends with its big attack. Call `rounds` once as each begins. */
export const endsBig = (imp: Imp): boolean => (imp.memory.rounds ?? 1) % tempoOf(imp.kind).big === 0;
export const rounds = (imp: Imp) => { imp.memory.rounds = (imp.memory.rounds ?? 0) + 1; };
