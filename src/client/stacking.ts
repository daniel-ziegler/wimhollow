// The cairn puzzle in this browser: the stones as you move them, ahead of the server, and stones that show the way by themselves.
// The screen (ui/features/cairns.ts) moves them, and the drawing (view/features/cairns.ts) shows them.
import { after, allowed, fresh, isWon, landed, lastGood, liftable, locks, movesText, perched, readMoves, showing, solve, withMove, type Move, type Step, type Stones } from '../rules/features/cairn-stones';
import { hintsAt } from '../rules/features/crow';
import { CAIRN_PLACE_IDS, stepsAt, type CairnPlace } from '../rules/features/puzzle-places';

/** Stones off the top of a pile. */
export interface Lifted { from: number; count: number }
/** Something to act out once: a new lock, a move that isn't allowed, a nudge toward the next move, or the crow keeping its slab. */
export interface Act { what: 'lock' | 'no' | 'hop' | 'mine'; stones: number[]; began: number }

const TAUGHT_STEPS = 2; // of the first place, whose last step is to be found alone. Elsewhere only warm-ups teach
const IDLE_MS = 14000, LAND_MS = 300, FINISH_MS = 900, NEXT_MS = 1900;
const SHAKE_MS = 750, BACK_MS = 420, BACK_ALL_MS = 2600; // moves that the crow takes back: after its head shake, one after the other, and all of them within this time
const CALL_MS = 2600; // how often a whole cairn on top of other stones asks for a slab of its own

export class Stacking {
  constructor(readonly place: CairnPlace) { this.shown = fresh(this.steps[0]!); }
  get steps(): readonly Step[] { return stepsAt(this.place); }
  step = 0;
  solved = false;
  /** Whether you are close enough for the closer view. */
  near = false;
  /** What is drawn. It can be a little behind or ahead of the moves, while stones land or show the way. */
  shown: Stones;
  held: Lifted | null = null;
  hover: Lifted | null = null;
  /** How far the hand has dragged the held stones, in tiles across and up the screen. */
  drag: { across: number; up: number } | null = null;
  /** Whether the stones are moving by themselves. */
  demo = false;
  acts: Act[] = [];
  /** The next step can't be won from here, so undoing is worth a look. */
  stuck = false;
  /** The move that the crow showed for the stones as they lie, see ui/features/crow.ts. */
  tip: Move | null = null;
  /** The crow said that it takes moves back, so the next change shows them going back one by one. */
  takesBack = false;
  /** Whether they are on their way back. */
  goesBack = false;
  private good: { text: string; found: ReturnType<typeof lastGood> } | null = null;
  private moves: Move[] = [];
  private saved = '';
  /** Moves already shown here that the server hasn't confirmed yet. */
  private waiting: { text: string; until: number }[] = [];
  private plan: { at: number; run: () => void }[] = [];
  private idleAt = Infinity;
  private callAt = 0;
  private now = 0;

  get board(): Step { return this.steps[this.step]!; }
  /** Whether the crow gives hints for these stones. */
  get hasHints() { return hintsAt(this.place, this.step); }
  get stones(): Stones { return after(this.board, this.moves); }
  stonesAfter(n: number): Stones { return after(this.board, this.moves.slice(0, n)); }
  get count() { return this.moves.length; }
  /** How many of the moves stand before the stones were lost, and the way on from there. */
  get lastGood() { const text = `${this.step}/${movesText(this.moves)}`; if (this.good?.text !== text) this.good = { text, found: lastGood(this.board, this.moves) }; return this.good.found; }
  /** Whether these stones teach how it goes, and hint at the next move when nobody touches them. */
  private get shows() { return (this.place === 'cairns1' && this.step < TAUGHT_STEPS) || this.board.warmup === true; }
  /** Whether they play their first moves by themselves. Only until somebody has won their first stones, here or anywhere else. */
  private get demos() { return this.shows && !Object.values(STACKINGS).some(s => s.solved || s.step > 0); }

  forget() { this.saved = ''; this.waiting = []; this.plan = []; this.held = this.hover = this.drag = null; this.demo = this.stuck = this.takesBack = this.goesBack = false; this.acts = []; this.moves = []; }

  /** Takes over what the server says. */
  sync(state: Readonly<Record<string, unknown>> | undefined) {
    if (!state) return;
    const text = `${state.step}/${state.moves}/${state.solved}`;
    if (text === this.saved) return;
    const first = this.saved === '';
    this.saved = text;
    this.solved = state.solved === true;
    const back = this.takesBack;
    this.takesBack = false;
    const mine = this.waiting.findIndex(w => w.text === text);
    if (mine >= 0) { this.waiting.splice(0, mine + 1); return; }
    this.waiting = [];
    const step = Math.max(0, Math.min(this.steps.length - 1, Number(state.step) || 0));
    // Someone else made the last move of the step. Let it be seen before the next stones come.
    if (!first && step === this.step + 1) {
      const last = solve(this.board, this.stones);
      if (last?.length === 1) { this.calm(); this.show(last[0]!, () => this.begin(step)); return; }
    }
    if (first || step !== this.step) { this.begin(step, readMoves(this.steps[step]!, state.moves)); return; }
    const moves = readMoves(this.board, state.moves), one = moves.length === this.moves.length + 1 && movesText(moves.slice(0, -1)) === movesText(this.moves);
    this.calm();
    if (one) this.show(moves.at(-1)!); else if (back && moves.length < this.moves.length) this.slideBack(moves); else { this.moves = moves; this.shown = this.stones; }
  }
  /** The stones go back to where these moves leave them, one move after the other. Whoever touches them has them there at once. */
  private slideBack(moves: Move[]) {
    const was = this.moves, each = Math.min(BACK_MS, BACK_ALL_MS / (was.length - moves.length));
    this.shown = this.stones; this.moves = moves; this.goesBack = true;
    for (let n = was.length - 1, i = 0; n >= moves.length; n--, i++) { const stones = after(this.board, was.slice(0, n)); this.later(SHAKE_MS + i * each, () => { this.shown = stones; }); }
    this.later(SHAKE_MS + (was.length - moves.length) * each + 200, () => { this.goesBack = false; });
  }
  private begin(step: number, moves: Move[] = []) {
    this.step = step; this.moves = moves; this.calm();
    // Solved stays solved, even if its moves were saved under older rules.
    this.shown = this.solved ? { spots: this.board.spots.map(() => []), gone: Array.from({ length: this.board.marks }, (_, i) => i) } : this.stones;
    this.idleAt = moves.length || !this.demos ? this.now + IDLE_MS : this.now + 1300;
  }

  /** Puts everything down and stops what was going on. */
  private calm() { this.plan = []; this.demo = this.stuck = this.goesBack = false; this.held = this.hover = this.drag = null; this.idleAt = this.now + IDLE_MS; }
  private later(ms: number, run: () => void) { this.plan.push({ at: this.now + ms, run }); }
  private act(what: Act['what'], stones: number[], ms = 0) { this.acts.push({ what, stones, began: this.now + ms }); }

  /** Shows a move: the stones land, lock, and a finished cairn goes to its place. */
  private show(by: Move, next?: () => void) {
    const half = landed(this.stones, by), pile = half.spots[by[2]]!, at = pile.length - by[1];
    this.moves = withMove(this.board, this.moves, by); this.shown = half;
    const end = this.stones, finished = end.gone.length > half.gone.length;
    if (finished || locks(pile[at]!, pile[at - 1])) this.act('lock', pile.slice(-liftable(pile)), LAND_MS - 60);
    this.callAt = this.now + FINISH_MS;
    if (finished) this.later(FINISH_MS, () => { this.shown = end; });
    if (next) this.later(FINISH_MS + NEXT_MS, next);
  }

  /** Your own move. Returns false if it isn't allowed. */
  go(by: Move): boolean {
    const pile = this.stones.spots[by[0]]!;
    this.calm();
    this.shown = this.stones;
    // The stone that it doesn't fit on shakes with it, so that people see which two are meant.
    if (!allowed(this.stones, by)) { this.act('no', [...pile.slice(-by[1]), ...(this.stones.spots[by[2]] ?? []).slice(-1)]); if (by[2] === this.stones.crow) this.act('mine', []); return false; }
    const before = this.step, won = isWon(after(this.board, [...this.moves, by])), last = before === this.steps.length - 1;
    this.show(by, won && !last ? () => this.begin(before + 1) : undefined);
    this.wait(won && !last ? `${before + 1}//false` : `${before}/${movesText(this.moves)}/${won}`);
    if (won && last) this.solved = true;
    return true;
  }
  back(all: boolean) {
    this.calm(); this.acts = [];
    this.moves = all ? [] : this.moves.slice(0, -1);
    this.shown = this.stones;
    this.wait(`${this.step}/${movesText(this.moves)}/false`);
  }
  private wait(text: string) { this.waiting.push({ text, until: this.now + 3000 }); }
  /** Whether stones may be moved right now. */
  get ready() { return this.near && !this.solved && !isWon(this.stones); }

  /** Lifts, or puts down with null. */
  lift(what: Lifted | null) { this.calm(); this.shown = this.stones; this.held = what; }
  /** Someone wants the stones under the crow. It shakes its head. */
  keep() { this.calm(); this.act('mine', []); }
  /** Ends the stones' own show. Returns false if there was none. */
  endDemo() { if (!this.demo) return false; this.calm(); this.shown = this.stones; return true; }

  /** From the start, a few allowed moves until stones have locked and moved as one. Then everything slides back. */
  private startDemo() {
    this.demo = true;
    const past = [this.shown];
    let at = 0;
    const then = (ms: number, run: () => void) => { this.later(at, run); at += ms; };
    for (const by of showing(this.board)) {
      then(850, () => { this.held = { from: by[0], count: by[1] }; });
      then(1050, () => {
        this.held = null; this.shown = landed(this.shown, by); past.push(this.shown);
        const pile = this.shown.spots[by[2]]!, low = pile.length - by[1];
        if (locks(pile[low]!, pile[low - 1])) this.act('lock', pile.slice(-liftable(pile)), LAND_MS - 60);
      });
    }
    at += 500;
    for (let n = showing(this.board).length; n > 0; n--) then(480, () => { this.shown = past[n - 1]!; });
    then(0, () => { this.demo = false; this.idleAt = this.now + IDLE_MS; });
  }
  /** Whole cairns that still stand on other stones. */
  get perched(): number[][] { return this.ready && !this.demo ? this.shown.spots.filter(pile => perched(this.board, pile)).map(pile => pile.slice(-this.board.sizes)) : []; }
  private nudge() {
    const way = solve(this.board, this.stones);
    // The last step doesn't show the next move: thinking is the point of it.
    if (!way) this.stuck = true;
    else if (way[0] && this.shows) this.act('hop', this.stones.spots[way[0][0]]!.slice(-way[0][1]));
  }

  frame(now: number) {
    this.now = now;
    for (const due of this.plan.filter(p => p.at <= now)) if (this.plan.includes(due)) { this.plan.splice(this.plan.indexOf(due), 1); due.run(); }
    this.acts = this.acts.filter(a => now - a.began < 1200);
    // The server didn't take a move: go back to what it last said.
    if (this.waiting.some(w => w.until < now)) { const [step, moves] = this.saved.split('/'); this.waiting = []; this.begin(Number(step), readMoves(this.steps[Number(step)]!, moves)); }
    if (!this.ready || this.held || this.plan.length) { if (!this.near && this.demo) this.endDemo(); if (!this.near || this.held) this.idleAt = Math.max(this.idleAt, now + (this.near || !(this.moves.length || this.demos) ? IDLE_MS : 900)); return; }
    if (now >= this.callAt) { this.callAt = now + CALL_MS; for (const cairn of this.perched) this.act('hop', cairn); }
    if (now < this.idleAt) return;
    this.idleAt = now + IDLE_MS;
    if (!this.moves.length && this.demos) this.startDemo(); else this.nudge();
  }
}
/** One for each place that can have cairns. */
export const STACKINGS = Object.fromEntries(CAIRN_PLACE_IDS.map(place => [place, new Stacking(place)])) as Record<CairnPlace, Stacking>;
/** The one that you are closest to. */
export let stacking = STACKINGS.cairns1;
export const goTo = (place: CairnPlace) => { stacking = STACKINGS[place]; };
