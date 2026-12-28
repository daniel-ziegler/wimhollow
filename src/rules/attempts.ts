// Writes down how people go about the puzzles, move by move, so that we can look at it later and tune how hard they are.
// The game never reads it back. Whatever goes wrong here only stops the writing for a while, never a puzzle or the world.
// A puzzle takes part with `boards` in its feature, and `now`, `wrong`, `no`, `hint` and `over` where things happen. The rest is worked out here.
import type { Adventure, Note } from './adventure';
import { isOnOwn } from './features/guide-steps';
import type { Player } from './world';

/** A puzzle that is open and not solved yet. */
export interface PuzzleBoard {
  puzzle: string; board: string;
  /** Whose it is, where everyone has their own (features/own-puzzles.ts): someone's key, or '' for the group's. Left out where there is only one for everyone. */
  of?: string;
  /** Where it is, and how near someone is at it: closer than `come`, until they are farther than `go`. */
  x: number; z: number; come: number; go: number;
  /** What it looks like before the first move. Saved once, so that an attempt can be replayed after the puzzle has changed. */
  layout: unknown;
  /** The moves that stand now, from the first to the last. */
  moves: readonly Note[];
}
/**
 * [milliseconds since the attempt began, who as their number in `people`, what, and sometimes more]:
 * come (name) and go: someone is at the puzzle, or not any more. move (move): added to the moves that stand.
 * undo (n): only the first n moves stand. again: none do. wrong: finished, but not right, and the last move is taken back.
 * no (move): not allowed, so nothing happened. hint (what it showed): someone got one. full: too long, nothing after this was written down.
 */
export type AttemptEvent = [ms: number, who: number, what: 'come' | 'go' | 'move' | 'undo' | 'again' | 'wrong' | 'no' | 'hint' | 'full', more?: Note];
/** left: everyone went away. reset: with the test tools. null: it goes on right now, or the world restarted in the middle of it. */
export type Ending = 'solved' | 'left' | 'reset' | null;
export interface Attempt { puzzle: string; board: string; layout: string; began: number; ended: number | null; ending: Ending; /** The moves that stood when it began, from an attempt before. */ start: Note[]; events: AttemptEvent[] }

/** Whoever writes it down. */
export interface AttemptKeep {
  /** Returns its number. */
  begin(attempt: Pick<Attempt, 'puzzle' | 'board' | 'layout' | 'began' | 'start'>, layout: string): number;
  events(attempt: number, part: number, events: readonly AttemptEvent[]): void;
  end(attempt: number, at: number | null, ending: Ending): void;
  failed(error: unknown): void;
}

const LOOK_MS = 500; // how often to look who is where
const WRITE_MS = 10_000; // each time is one row in the save, however much happened
const AWAY_MS = 60_000; // coming back sooner than this goes on with the same attempt
const GLANCE_MS = 15_000; // without a move, someone who stays shorter only came past
const MOST_EVENTS = 5000;
const PAUSE_MS = 10 * 60_000; // after an error

interface Open {
  puzzle: string; board: string; of?: string; layout: unknown; began: number; start: Note[];
  id: number | null; part: number; moves: Note[]; fresh: AttemptEvent[]; count: number; lastMs: number; touched: boolean; wroteAt: number;
  people: string[]; near: Set<string>;
  awaySince: number | null; ending: Ending; wroteEnding: Ending;
}
const same = (a: Note | undefined, b: Note | undefined) => JSON.stringify(a) === JSON.stringify(b);
/** A short name for a layout, which changes when anything in it does. */
export function fingerprint(text: string) {
  let a = 0x811c9dc5, b = 5381;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = (Math.imul(b, 33) + c) | 0; }
  return [a, b].map(n => (n >>> 0).toString(16).padStart(8, '0')).join('');
}

export class Attempts {
  private open: Open[] = [];
  private lookAt = 0;
  private pausedUntil = 0;

  constructor(private readonly adventure: Adventure, private readonly keep: AttemptKeep | undefined, private readonly boards: () => PuzzleBoard[]) {}

  // ---- for puzzles ----
  // Call these before the puzzle itself changes: an attempt can begin with one, and starts from what `boards` says then.
  /** These are the moves that stand now. What was added or taken back since the last call is found out here. ago: how many milliseconds ago it was. */
  now(player: Player, puzzle: string, board: string, moves: readonly Note[], ago = 0) {
    this.safely(() => {
      const one = this.at(player, puzzle, board);
      if (!one) return;
      let kept = 0;
      while (kept < one.moves.length && kept < moves.length && same(one.moves[kept], moves[kept])) kept++;
      if (kept < one.moves.length) { if (kept) this.add(one, player, 'undo', kept, ago); else this.add(one, player, 'again', undefined, ago); }
      for (const move of moves.slice(kept)) this.add(one, player, 'move', move, ago);
      one.moves = [...moves];
    });
  }
  /** It was finished and isn't right, so the last move is taken back. */
  wrong(player: Player, puzzle: string, board: string) {
    this.safely(() => { const one = this.at(player, puzzle, board); if (one) { this.add(one, player, 'wrong'); one.moves.pop(); } });
  }
  /** Someone tried a move that isn't allowed. */
  no(player: Player, puzzle: string, board: string, move: Note) {
    this.safely(() => { const one = this.at(player, puzzle, board); if (one) this.add(one, player, 'no', move); });
  }
  /** Someone got a hint. shown: whatever says what it gave away. */
  hint(player: Player, puzzle: string, board: string, shown: Note) {
    this.safely(() => { const one = this.at(player, puzzle, board); if (one) this.add(one, player, 'hint', shown); });
  }
  /** Solved, or started over from outside. */
  over(puzzle: string, board: string, ending: 'solved' | 'reset', by?: Player) { this.safely(() => { const one = by ? this.find(puzzle, board, this.whose(by)) : this.find(puzzle, board); if (one) this.close(one, ending); }); }

  // ---- for the adventure ----
  step() {
    const { now } = this.adventure;
    if (now < this.lookAt && this.lookAt - now <= LOOK_MS) return;
    this.lookAt = now + LOOK_MS;
    this.safely(() => {
      this.dropOld();
      for (const board of this.boards()) for (const player of this.adventure.players.values()) {
        if (board.of !== undefined && board.of !== this.whose(player)) continue;
        const one = this.find(board.puzzle, board.board, board.of), key = this.adventure.key(player), here = one?.near.has(key) ?? false;
        const near = Math.hypot(player.x - board.x, player.z - board.z) < (here ? board.go : board.come);
        if (near && !here) this.arrive(one ?? this.begin(board), player);
        else if (!near && here) this.leave(one!, player);
      }
      for (const one of this.open) if (one.fresh.length && now - one.wroteAt >= WRITE_MS) this.write(one);
    });
  }
  left(player: Player) { this.safely(() => { const key = this.adventure.key(player); for (const one of this.open) if (one.near.has(key)) this.leave(one, player); }); }
  /** Writes down what is still waiting. */
  flush() { this.safely(() => { for (const one of this.open) this.write(one); }); }
  /** The whole world is reset. */
  end() { this.safely(() => { for (const one of [...this.open]) this.close(one, 'reset'); }); }

  // ---- inside ----
  private safely(work: () => void) {
    if (!this.keep || this.adventure.now < this.pausedUntil) return;
    try { work(); } catch (error) {
      this.open = [];
      this.pausedUntil = this.adventure.now + PAUSE_MS;
      this.keep.failed(error);
    }
  }
  private whose(player: Player) { return isOnOwn(this.adventure, player) ? this.adventure.key(player) : ''; }
  private find(puzzle: string, board: string, of?: string) { return this.open.find(o => o.puzzle === puzzle && o.board === board && (o.of ?? '') === (o.of === undefined ? '' : of ?? '')); }
  private dropOld() { this.open = this.open.filter(o => o.awaySince === null || this.adventure.now - o.awaySince < AWAY_MS); }
  private begin({ puzzle, board, of, layout, moves }: PuzzleBoard): Open {
    const { now } = this.adventure, one: Open = {
      puzzle, board, ...(of !== undefined && { of }), layout, began: now, start: [...moves], id: null, part: 0, moves: [...moves], fresh: [], count: 0, lastMs: 0, touched: false, wroteAt: now,
      people: [], near: new Set(), awaySince: null, ending: null, wroteEnding: null,
    };
    this.open.push(one);
    return one;
  }
  /** The attempt that this person is part of. */
  private at(player: Player, puzzle: string, board: string): Open | undefined {
    this.dropOld();
    const of = this.whose(player);
    let one = this.find(puzzle, board, of);
    if (!one) { const found = this.boards().find(b => b.puzzle === puzzle && b.board === board && (b.of === undefined || b.of === of)); if (!found) return undefined; one = this.begin(found); }
    if (!one.near.has(this.adventure.key(player))) this.arrive(one, player);
    return one;
  }
  private arrive(one: Open, player: Player) {
    one.near.add(this.adventure.key(player));
    one.awaySince = null; one.ending = null;
    this.add(one, player, 'come', player.name);
  }
  private leave(one: Open, player: Player) {
    this.add(one, player, 'go');
    one.near.delete(this.adventure.key(player));
    if (one.near.size) return;
    // It may go on if someone comes back soon. The world can stop at any time from now on, so it is written down as over.
    one.awaySince = this.adventure.now; one.ending = 'left';
    this.write(one);
  }
  private add(one: Open, player: Player, what: AttemptEvent[2], more?: Note, ago = 0) {
    if (what !== 'come' && what !== 'go') one.touched = true;
    if (one.count > MOST_EVENTS) return;
    if (one.count++ === MOST_EVENTS) { what = 'full'; more = undefined; }
    const key = this.adventure.key(player);
    let who = one.people.indexOf(key);
    if (who < 0) who = one.people.push(key) - 1;
    const ms = one.lastMs = Math.max(one.lastMs, Math.round(this.adventure.now - one.began - ago));
    one.fresh.push(more === undefined ? [ms, who, what] : [ms, who, what, more]);
  }
  private write(one: Open) {
    const { now } = this.adventure, keep = this.keep!;
    if (one.id === null) {
      if (!one.touched && (one.awaySince ?? now) - one.began < GLANCE_MS) return;
      const { puzzle, board, began, start } = one, layout = JSON.stringify(one.layout);
      one.id = keep.begin({ puzzle, board, layout: fingerprint(layout), began, start }, layout);
    }
    if (one.fresh.length) keep.events(one.id, one.part++, one.fresh);
    one.fresh = []; one.wroteAt = now;
    if (one.ending !== one.wroteEnding) keep.end(one.id, one.ending && (one.awaySince ?? now), one.ending);
    one.wroteEnding = one.ending;
  }
  private close(one: Open, ending: 'solved' | 'reset') {
    this.open = this.open.filter(o => o !== one);
    // They went away, and it was started over later.
    if (one.awaySince !== null && ending === 'reset') return;
    one.ending = ending;
    this.write(one);
  }
}

// ---- reading it ----
export interface AttemptSummary {
  people: string[];
  /** Time counts only while someone was at the puzzle. */
  seconds: number; secondsToFirstMove: number | null; longestPauseSeconds: number;
  moves: number; undos: number; startedAgain: number; wrong: number; notAllowed: number; hints: number;
  /** Moves that led to a position where this attempt had been before, such as the same dead end again. */
  sameAgain: number;
}
/** An attempt in a few numbers. */
export function summarize({ start, events, ended, began }: Pick<Attempt, 'start' | 'events' | 'ended' | 'began'>): AttemptSummary {
  const people: string[] = [], near = new Set<number>(), count = { move: 0, undo: 0, again: 0, wrong: 0, no: 0, hint: 0 };
  let moves = [...start], last = 0, here = 0, played = 0, first: number | null = null, pause = 0, sameAgain = 0;
  const seen = new Set([JSON.stringify(moves)]), pass = (ms: number) => { if (near.size) here += ms - last; last = ms; };
  for (const [ms, who, what, more] of events) {
    pass(ms);
    if (what === 'come') { near.add(who); people[who] = String(more); continue; }
    if (what === 'go') { near.delete(who); continue; }
    if (what === 'full') continue;
    count[what]++;
    first ??= here;
    pause = Math.max(pause, here - played); played = here;
    if (what === 'move') {
      moves.push(more!);
      const key = JSON.stringify(moves);
      if (seen.has(key)) sameAgain++;
      seen.add(key);
    } else if (what === 'undo') moves = moves.slice(0, Number(more));
    else if (what === 'again') moves = [];
    else if (what === 'wrong') moves.pop();
  }
  if (ended !== null) pass(Math.max(last, ended - began));
  pause = Math.max(pause, here - played);
  const seconds = (ms: number) => Math.round(ms / 100) / 10;
  return { people, seconds: seconds(here), secondsToFirstMove: first === null ? null : seconds(first), longestPauseSeconds: seconds(pause),
    moves: count.move, undos: count.undo, startedAgain: count.again, wrong: count.wrong, notAllowed: count.no, hints: count.hint, sameAgain };
}
/** Where the server hands them out, to whoever has the family code. */
export const ATTEMPTS_PATH = '/api/attempts';
/** What the server hands out: everything, for everyone who played. */
export interface AttemptExport {
  world: string; made: string;
  /** How many of the oldest attempts were let go to make room. */
  letGo: number;
  layouts: { [fingerprint: string]: { puzzle: string; board: string; layout: unknown } };
  attempts: (Omit<Attempt, 'began' | 'ended'> & { id: number; began: string; ended: string | null; summary: AttemptSummary })[];
}
