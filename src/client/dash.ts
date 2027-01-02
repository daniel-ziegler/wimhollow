// Your dash, at once in this browser. The server counts the charges again, see World.
import { DASH, RUN, STEP_MS } from '../rules/config';
import { itemInfo, type Dashing } from '../rules/items';
import { flitting } from '../rules/spirit';
import type { Move } from '../rules/land';
import type { Game } from './game';

/** A press this long before you can dash still counts. */
const EARLY = 180;

export class Dash {
  /** 1 is one dash ready. It is as full as the boots allow at first. */
  charge = Infinity;
  /** You are in a Flit (Shift with the White Spirit Pendant): how many more dashes your boots hold for it, or 0, and until when. flew: the last dash began in one. */
  flies = 0; flew = false;
  private flits = -1e9;
  private wish = -1e9;
  private next = 0;
  private way: Move = { dx: 0, dz: 1 };
  /** With a Simmering Pot on the boots: how many steps of the run are still to come, and whether its first is among them. */
  private runs = 0;
  private fresh = false;
  /** When the last one began and when it is over, as you see it. */
  began = -1e9; ends = -1e9;

  /** When the dashes end whose tip the server hasn't told yet. */
  private tips: number[] = [];
  /** The server says what your oldest dash set off at its tip: when you are there, as you see it. */
  tip(now: number): number { this.tips = this.tips.filter(at => at > now - 1000); return this.tips.shift() ?? now; }

  /** What the board makes of the boots, in worlds with gear, from the server. */
  given: Dashing | null = null;
  /** Whether you ever dashed, from the server. Null until it has said so. */
  known: boolean | null = null;

  constructor(private readonly game: Pick<Game, 'worn'>) {}

  /** What your boots let you do, with your Flit, or null without any. */
  get boots(): Dashing | null { const { boots } = this.game.worn, dash = boots ? this.given ?? itemInfo(boots).dash ?? null : null; return dash && this.flies ? flitting(dash, this.flies) : dash; }
  /** You have boots and never dashed: a sign over them says how, see bag.ts. */
  get calls() { return this.known === false && this.boots !== null; }
  get active() { return this.next > 0; }
  /** You asked for one, and it begins with your next step. */
  comes(now: number) { return !this.next && this.boots !== null && !this.boots.runs && now - this.wish <= EARLY && this.can; }
  /** You pressed for a dash or a run, and your boots can. */
  wanted(now: number) { return !this.next && this.boots !== null && now - this.wish <= EARLY && this.can; }
  private get can() { return this.charge >= 1 - 1e-6; }
  flit(now: number, many: number, ms: number) { const has = Math.min(this.boots?.charges ?? 0, this.charge); this.flies = many; this.flits = now + ms; this.charge = Math.min(this.boots?.charges ?? 0, has + many); }
  endFlit() { this.flies = 0; }
  welcome() { this.endFlit(); this.charge = Infinity; this.given = null; this.known = null; this.next = this.runs = 0; this.wish = -1e9; this.tips = []; }
  want(now: number) { this.wish = now; }
  /** No dash and no run from here on, such as on the Spirit Mount. */
  rest() { this.next = this.runs = 0; this.fresh = false; this.wish = -1e9; }
  frame(elapsedMs: number, now = performance.now()) { if (this.flies && now > this.flits) this.endFlit(); const { boots } = this; if (boots) this.charge = Math.min(boots.charges, this.charge + elapsedMs / boots.recharge); }

  /** Starts the dash you asked for, if you can, or the run in its place. Without a move it goes where you face. */
  start(now: number, move: Move | null, facing: number): boolean {
    const { boots } = this;
    if (!boots || this.next || now - this.wish > EARLY || !this.can) return false;
    this.known = true;
    this.wish = -1e9; this.began = now; this.flew = this.flies > 0;
    this.charge = Math.min(boots.charges, this.charge) - 1;
    if (boots.runs) { this.runs = RUN.steps; this.fresh = true; this.ends = now + RUN.steps * STEP_MS; return true; }
    this.next = 1; this.ends = now + DASH.steps.length * STEP_MS; this.tips.push(this.ends);
    const dir = move && Math.hypot(move.dx, move.dz) > 0.01 ? Math.atan2(move.dx, move.dz) : facing;
    this.way = { dx: Math.round(Math.sin(dir) * 1000) / 1000, dz: Math.round(Math.cos(dir) * 1000) / 1000 };
    return true;
  }
  /** Your own step, as one of the run while that goes on. It goes on by time, also while you stand still. */
  running(now: number, move: Move | null): Move | null {
    if (!this.runs || now >= this.ends) { this.runs = 0; return move; }
    this.runs--;
    // The first is sent even without a direction, because the server begins to count with it.
    if (this.fresh) { this.fresh = false; return { ...(move ?? { dx: 0, dz: 0 }), run: 1 }; }
    return move && { ...move, run: 2 };
  }
  /** The steps that are still to come. */
  get left(): Move[] { return this.next ? DASH.steps.slice(this.next - 1).map((_, i) => ({ ...this.way, dash: this.next + i })) : []; }
  /** The next step of the dash. */
  step(): Move {
    const move = { ...this.way, dash: this.next };
    this.next = this.next < DASH.steps.length ? this.next + 1 : 0;
    return move;
  }
}

const dashes = new WeakMap<Game, Dash>();
/** The screens and the fight share one. */
export function dashOf(game: Game): Dash {
  let dash = dashes.get(game);
  if (!dash) dashes.set(game, dash = new Dash(game));
  return dash;
}
