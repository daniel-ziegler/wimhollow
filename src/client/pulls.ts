// Who pulls which plant out of the ground right now, as this browser knows it. The ring (ui/features/pulling.ts), the plants (view/features/gathering.ts and farming.ts) and people's bodies (view/features/pulling.ts) all look here.
import type { PullNews } from '../rules/features/pulling';
import { isRooted, PULL } from '../rules/pulling';
import type { Thing } from '../rules/things';
import type { Game } from './game';
import { clamp } from '../rules/numbers';

/** since: by this page's clock. let: when they let go of it, and it sinks back. out: when it came out. */
export interface Pull { thing: number; since: number; let?: number; out?: number }
/** How long a plant sinks back that was let go, and how long people stay bent over one that is out, in milliseconds. */
export const SINKS_MS = 220, RISES_MS = 260;

class Pulls {
  /** Whether plants are pulled in this world. */
  on = false;
  readonly by = new Map<number, Pull>();
  /** Those that are pulled, or sink back. */
  private readonly hands = new Map<number, number>();
  /** How many times you let go by yourself and the server hasn't answered yet. Its answer isn't about a plant that you have taken hold of again since. */
  asked = 0;
  constructor(private readonly game: Game) {}
  welcome() { this.on = false; this.asked = 0; this.by.clear(); this.hands.clear(); }
  begin(who: number, thing: number) {
    // Your own began with the key already.
    const mine = this.by.get(who);
    if (mine?.thing === thing && !mine.let && !mine.out) return;
    if (mine && !mine.out && this.hands.get(mine.thing) === who) this.hands.delete(mine.thing);
    this.by.set(who, { thing, since: performance.now() }); this.hands.set(thing, who);
  }
  letGo(who: number, thing?: number) { const mine = this.by.get(who); if (mine && !mine.let && !mine.out && (thing === undefined || mine.thing === thing)) mine.let = performance.now(); }
  hear(news: PullNews) {
    if ('on' in news) { this.on = news.on; return; }
    if ('pulls' in news) { if (news.who !== this.game.you) this.begin(news.who, news.pulls); }
    else if ('drops' in news) { if (news.who === this.game.you && this.asked > 0) this.asked--; else this.letGo(news.who, news.drops); }
    else { if (news.who === this.game.you) this.asked = 0; const mine = this.by.get(news.who); if (mine?.thing === news.out) mine.out = performance.now(); else if (news.who !== this.game.you || !this.mine) this.by.set(news.who, { thing: news.out, since: performance.now() - PULL.takes, out: performance.now() }); this.hands.set(news.out, news.who); }
  }
  /** What you pull right now. */
  get mine(): Pull | null { const mine = this.by.get(this.game.you); return mine && !mine.let && !mine.out ? mine : null; }
  takes(thing: Thing): boolean { return this.on && isRooted(thing); }
  /** Who pulls this, or has just pulled it out. */
  handOn(thing: number): number | undefined { return this.hands.get(thing); }
  frame(now: number) {
    for (const [who, { thing, let: gone, out }] of this.by) if ((gone && now - gone > SINKS_MS) || (out && now - out > 1000)) { this.by.delete(who); if (this.hands.get(thing) === who) this.hands.delete(thing); }
  }
  /** How a plant stands that somebody pulls, or null for any other: how far up it is, from 0 to 1, how much it is stretched, and which way it leans and how far. */
  stateOf(thing: number, now = performance.now()): { up: number; long: number; way: number; lean: number; done: number } | null {
    const who = this.hands.get(thing), pull = who === undefined ? undefined : this.by.get(who), by = who === undefined ? undefined : this.game.people.get(who)?.shown, at = this.game.land.things.get(thing);
    if (!pull || pull.thing !== thing || !by) return null;
    const ms = (pull.let ?? pull.out ?? now) - pull.since, done = clamp(ms / PULL.takes), back = pull.let ? 1 - clamp((now - pull.let) / SINKS_MS) : 1, tug = tugAt(done);
    const way = at ? Math.atan2(by.x - at.x, by.z - at.z) : 0;
    return { done, up: (0.35 * done + 0.65 * done ** 4) * back, long: (0.16 * tug * (0.4 + done)) * back, way: way + 0.5 * Math.sin(done * 9), lean: (0.1 + 0.28 * tug) * (0.35 + 0.65 * done) * back };
  }
}
/** Four tugs in one pull, each harder than the one before: from 0 to 1 and back. */
export const TUGS = 4;
export const tugAt = (done: number): number => { const k = (done * TUGS) % 1; return done >= 1 ? 1 : k < 0.6 ? Math.sin(k / 0.6 * Math.PI / 2) : Math.cos((k - 0.6) / 0.4 * Math.PI / 2); };

const all = new WeakMap<Game, Pulls>();
export const pullsOf = (game: Game): Pulls => all.get(game) ?? all.set(game, new Pulls(game)).get(game)!;
