// Your dash, at once in this browser. The server counts the charges again, see World.
import { DASH, STEP_MS } from '../rules/config';
import { itemInfo, type Dashing } from '../rules/items';
import type { Move } from '../rules/land';
import type { Game } from './game';

/** A press this long before you can dash still counts. */
const EARLY = 180;

export class Dash {
  /** 1 is one dash ready. It is as full as the boots allow at first. */
  charge = Infinity;
  private wish = -1e9;
  private next = 0;
  private way: Move = { dx: 0, dz: 1 };
  /** When the last one began and when it is over, as you see it. */
  began = -1e9; ends = -1e9;

  /** What the board makes of the boots, in worlds with gear, from the server. */
  given: Dashing | null = null;
  /** Whether you ever dashed, from the server. Null until it has said so. */
  known: boolean | null = null;

  constructor(private readonly game: Pick<Game, 'worn'>) {}

  /** What your boots let you do, or null without any. */
  get boots(): Dashing | null { const { boots } = this.game.worn; return boots ? this.given ?? itemInfo(boots).dash ?? null : null; }
  /** You have boots and never dashed: a sign over them says how, see bag.ts. */
  get calls() { return this.known === false && this.boots !== null; }
  get active() { return this.next > 0; }
  /** You asked for one, and it begins with your next step. */
  comes(now: number) { return !this.next && this.boots !== null && now - this.wish <= EARLY && this.charge >= 1 - 1e-6; }
  welcome() { this.charge = Infinity; this.given = null; this.known = null; this.next = 0; this.wish = -1e9; }
  want(now: number) { this.wish = now; }
  frame(elapsedMs: number) { const { boots } = this; if (boots) this.charge = Math.min(boots.charges, this.charge + elapsedMs / boots.recharge); }

  /** Starts the dash you asked for, if you can. Without a move it goes where you face. */
  start(now: number, move: Move | null, facing: number): boolean {
    const { boots } = this;
    if (!boots || this.next || now - this.wish > EARLY || this.charge < 1 - 1e-6) return false;
    this.known = true;
    this.wish = -1e9; this.charge = Math.min(boots.charges, this.charge) - 1; this.next = 1; this.began = now; this.ends = now + DASH.steps.length * STEP_MS;
    const dir = move && Math.hypot(move.dx, move.dz) > 0.01 ? Math.atan2(move.dx, move.dz) : facing;
    this.way = { dx: Math.round(Math.sin(dir) * 1000) / 1000, dz: Math.round(Math.cos(dir) * 1000) / 1000 };
    return true;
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
