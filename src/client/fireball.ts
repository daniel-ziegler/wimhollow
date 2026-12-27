// What this browser believes about fireballs: when yours is ready again, and who is throwing one.
// view/features/fireball.ts draws it, and ui/features/fireball.ts has the button.
import { FIREBALL, hasFireball } from '../rules/features/fireball';
import { fightOf } from './fight';
import type { Game } from './game';

/** A press this long before it is ready still counts. */
const EARLY = 400;
/** How near to where the mouse points an enemy has to be to aim at it. */
const HELP = 1;

export class Fireballs {
  /** When each person last threw one, and which way. */
  readonly casts = new Map<number, { at: number; dir: number }>();
  private readyAt = 0;
  /** How long the last one took to be ready again. A board can make it quicker. */
  private every: number = FIREBALL.every;
  private wish: { at: number; to: { x: number; z: number } | null } | null = null;

  constructor(private readonly game: Game) {}

  get has() { return hasFireball(this.game.worn); }
  /** How far it is on its way to the next one. 1 is ready. */
  charge(now: number) { return Math.max(0, Math.min(1, 1 - (this.readyAt - now) / this.every)); }
  welcome() { this.casts.clear(); this.readyAt = 0; this.wish = null; }
  /** The server says when the next one is ready. */
  wait(ms: number, now: number) { this.every = ms; this.readyAt = now + ms; }

  /** Asks for one. to: where the mouse points, or null to go for whatever is near. */
  want(now: number, to: { x: number; z: number } | null) { if (this.has) this.wish = { at: now, to }; }
  /** Throws the one you asked for as soon as it is ready. Returns what to send to the server. */
  throw(now: number): { cast: number } | null {
    const { wish, game: { you, position: me } } = this, fight = fightOf(this.game);
    if (!wish) return null;
    if (now - wish.at > EARLY || !this.has || fight.isDown) { this.wish = null; return null; }
    if (now < this.readyAt) return null;
    this.wish = null;
    const { to } = wish, foe = to ? fight.nearest(to.x, to.z, HELP) : fight.nearest(me.x, me.z, FIREBALL.range), at = foe ?? to;
    const dir = at && Math.hypot(at.x - me.x, at.z - me.z) > 0.2 ? Math.atan2(at.x - me.x, at.z - me.z) : fight.looks.get(you) ?? me.facing;
    this.readyAt = now + this.every;
    this.cast(you, dir, now);
    return { cast: Math.round(dir * 1000) / 1000 };
  }
  cast(who: number, dir: number, now: number) {
    const fight = fightOf(this.game);
    this.casts.set(who, { at: now, dir });
    fight.looks.set(who, dir);
    fight.note({ t: 'cast', who });
  }
}

const all = new WeakMap<Game, Fireballs>();
/** The drawing and the button share one. */
export const fireballsOf = (game: Game): Fireballs => all.get(game) ?? all.set(game, new Fireballs(game)).get(game)!;
