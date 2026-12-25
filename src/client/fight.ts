// What this browser believes about the fight: imps a moment behind, and your own punches at once.
// view/features/combat.ts draws it, and ui/features/combat.ts has the hearts and buttons.
import { weaponOf, WEAPONS, HERO, type Weapon } from '../rules/features/combat';
import { IMP, IMP_STATES, wrap, type ImpState } from '../rules/features/imps';
import type { Game } from './game';

/** How far behind the news imps are shown, in milliseconds. Hides uneven arrival. */
const BEHIND = 130;
/** A press this early still counts, once the last punch is over. */
const EARLY = 250;
/** How far from you an imp has to be for a tap or key to aim at it. */
const HELP = 2.6;

interface Sample { at: number; x: number; z: number; facing: number; state: ImpState; since: number; hp: number; mad: boolean }
export interface SeenImp extends Omit<Sample, 'at'> {
  id: number; samples: Sample[];
  /** Milliseconds since it entered its state, as shown. */
  t: number;
  speed: number;
  /** When you saw it hit, before or after the server said so, and which way. */
  hitAt: number; hitDir: number;
}
/** Someone's punch. `at` is when it began, by this browser's clock. */
export interface Swing { dir: number; move: number; at: number; checked: boolean }
/** Things that happen in a moment. The drawing and the sounds go through these each frame. */
export type Happening =
  | { t: 'swing'; who: number; move: number }
  | { t: 'hit' | 'beaten'; imp: number; x: number; z: number; dir: number }
  | { t: 'bit' | 'fell'; who: number; dir: number }
  | { t: 'woke'; who: number }
  | { t: 'tuft'; who: number; x: number; z: number }
  | { t: ImpState & ('wind' | 'pounce' | 'tired' | 'sprout'); x: number; z: number };

const num = (v: unknown): number => (typeof v === 'number' ? v : 0);

export class Fight {
  readonly imps = new Map<number, SeenImp>();
  readonly swings = new Map<number, Swing>();
  readonly down = new Set<number>();
  hearts: number = HERO.hearts;
  /** Until when nothing can hurt you, by this browser's clock. */
  safeUntil = 0;
  happened: Happening[] = [];
  private news_: Happening[] = [];
  /** The server's clock minus this one's. */
  private offset: number | null = null;
  private wish: { dir: number | null; at: number } | null = null;
  private now = 0;

  constructor(private readonly game: Game) {}

  get weapon(): Weapon { return WEAPONS[weaponOf()]; }
  get isDown() { return this.down.has(this.game.you); }
  get serverNow() { return this.now + (this.offset ?? 0); }

  welcome() { this.imps.clear(); this.swings.clear(); this.down.clear(); this.offset = null; this.wish = null; this.news_ = []; for (const p of this.game.people.values()) p.pose = null; }

  receive(news: unknown, now: number) {
    if (typeof news !== 'object' || news === null) return;
    const m = news as Record<string, unknown>, { you } = this.game;
    if (Array.isArray(m.imps)) this.snapshot(num(m.at), m.imps as number[][], now);
    else if ('swing' in m) { if (m.swing !== you) { this.swings.set(num(m.swing), { dir: num(m.dir), move: num(m.move), at: now, checked: true }); this.news_.push({ t: 'swing', who: num(m.swing), move: num(m.move) }); } }
    else if ('hit' in m) {
      const imp = this.imps.get(num(m.hit));
      if (!imp) return;
      imp.hp = num(m.hp);
      if (m.by !== you || now - imp.hitAt > 500) this.mark(imp, num(m.dir), now);
      if (!imp.hp) this.news_.push({ t: 'beaten', imp: imp.id, x: imp.x, z: imp.z, dir: num(m.dir) });
    } else if ('bit' in m) {
      const who = num(m.bit), hearts = num(m.hearts);
      if (who === you) { this.hearts = hearts; this.safeUntil = now + HERO.safe; this.wish = null; }
      if (!hearts) this.down.add(who);
      this.news_.push({ t: hearts ? 'bit' : 'fell', who, dir: num(m.dir) });
    } else if ('woke' in m) {
      const who = num(m.woke);
      this.down.delete(who);
      if (who === you) { this.hearts = num(m.hearts); this.safeUntil = now + HERO.safeAwake; }
      this.news_.push({ t: 'woke', who });
    } else if ('tuft' in m) this.news_.push({ t: 'tuft', who: num(m.tuft), x: num(m.x), z: num(m.z) });
    else if ('hearts' in m) { this.hearts = num(m.hearts); if (m.down === true) this.down.add(you); }
  }

  private snapshot(at: number, list: number[][], now: number) {
    const guess = at - now;
    this.offset ??= guess;
    // Follow late news slowly and early news quickly.
    this.offset += (guess - this.offset) * (guess > this.offset ? 0.3 : 0.02);
    const here = new Set<number>();
    for (const [id = 0, x = 0, z = 0, facing = 0, state = 0, age = 0, hp = 0, mad = 0] of list) {
      here.add(id);
      const sample: Sample = { at, x, z, facing, state: IMP_STATES[state] ?? 'idle', since: at - age, hp, mad: mad === 1 }, imp = this.imps.get(id);
      if (imp) { imp.samples.push(sample); if (imp.samples.length > 20) imp.samples.shift(); if (hp < imp.hp) imp.hp = hp; }
      else this.imps.set(id, { ...sample, id, samples: [sample], t: age, speed: 0, hitAt: -1e9, hitDir: 0 });
    }
    for (const id of this.imps.keys()) if (!here.has(id)) this.imps.delete(id);
  }

  private mark(imp: SeenImp, dir: number, now: number) {
    imp.hitAt = now; imp.hitDir = dir;
    this.news_.push({ t: 'hit', imp: imp.id, x: imp.x, z: imp.z, dir });
  }

  /** Call once per drawn frame, before drawing. */
  frame(now: number, elapsedMs: number) {
    this.now = now;
    const at = this.serverNow - BEHIND;
    for (const imp of this.imps.values()) this.show(imp, at, elapsedMs);
    for (const [who, swing] of this.swings) {
      const move = this.weapon.moves[swing.move]!;
      if (!swing.checked && now - swing.at >= move.contact) {
        swing.checked = true;
        const imp = this.reachable(swing.dir);
        if (imp && now - imp.hitAt > 150) this.mark(imp, swing.dir, now);
      }
      if (now - swing.at > move.time + 500) this.swings.delete(who);
    }
    this.happened = this.news_; this.news_ = [];
  }

  private show(imp: SeenImp, at: number, elapsedMs: number) {
    const s = imp.samples, was = imp.state, { x, z } = imp;
    while (s.length > 1 && s[1]!.at <= at) s.shift();
    const from = s[0]!, to = s[1], share = to && to.at > from.at ? Math.max(0, Math.min(1, (at - from.at) / (to.at - from.at))) : 0;
    imp.x = from.x + ((to?.x ?? from.x) - from.x) * share;
    imp.z = from.z + ((to?.z ?? from.z) - from.z) * share;
    imp.facing = from.facing + wrap((to?.facing ?? from.facing) - from.facing) * share;
    // A new state begins at its own moment, between two pieces of news.
    const state = to && to.since <= at ? to : from;
    imp.state = state.state; imp.since = state.since; imp.mad = state.mad; imp.t = Math.max(0, at - state.since);
    imp.speed += (Math.hypot(imp.x - x, imp.z - z) / Math.max(1, elapsedMs) * 1000 - imp.speed) * Math.min(1, elapsedMs / 80);
    if (imp.state !== was && (imp.state === 'wind' || imp.state === 'pounce' || imp.state === 'tired')) this.news_.push({ t: imp.state, x: imp.x, z: imp.z });
  }

  private standing(imp: SeenImp) { return imp.hp > 0 && imp.state !== 'dead' && imp.state !== 'sprout'; }
  /** The imp that a punch this way would touch, as you see it. */
  private reachable(dir: number): SeenImp | null {
    const me = this.game.position;
    let best: SeenImp | null = null, least = this.weapon.reach + IMP.radius + 0.1;
    for (const imp of this.imps.values()) {
      const dx = imp.x - me.x, dz = imp.z - me.z, gap = Math.hypot(dx, dz);
      if (this.standing(imp) && gap < least && Math.abs(wrap(Math.atan2(dx, dz) - dir)) <= this.weapon.arc) { best = imp; least = gap; }
    }
    return best;
  }
  /** The closest standing imp to a point. angry: only one that isn't wandering peacefully. */
  nearest(x: number, z: number, within: number, angry = false): SeenImp | null {
    let best: SeenImp | null = null;
    for (const imp of this.imps.values()) { const gap = Math.hypot(imp.x - x, imp.z - z); if (this.standing(imp) && gap < within && !(angry && imp.state === 'idle')) { best = imp; within = gap; } }
    return best;
  }

  /** Asks for a punch. dir: where to, or null for whatever is near. */
  want(dir: number | null) { this.wish = { dir, at: performance.now() }; }

  /** Starts the punch you asked for if you are free to. Returns what to send to the server. */
  punch(now: number): { punch: number; seen: number } | null {
    const { wish } = this, { you, position } = this.game, last = this.swings.get(you);
    if (!wish) return null;
    if (now - wish.at > EARLY || this.isDown) { this.wish = null; return null; }
    const over = last ? last.at + this.weapon.moves[last.move]!.time : -1e9;
    if (now < over) return null;
    this.wish = null;
    let dir = wish.dir ?? position.facing;
    // A little help with aiming.
    const imp = this.nearest(position.x, position.z, HELP);
    if (imp) { const to = Math.atan2(imp.x - position.x, imp.z - position.z); if (wish.dir === null || Math.abs(wrap(to - dir)) < 0.7) dir = to; }
    const move = now <= over + HERO.chain ? (last!.move + 1) % this.weapon.moves.length : 0;
    this.swings.set(you, { dir, move, at: now, checked: false });
    this.news_.push({ t: 'swing', who: you, move });
    return { punch: Math.round(dir * 100) / 100, seen: Math.round(this.serverNow - BEHIND) };
  }
}

const fights = new WeakMap<Game, Fight>();
/** The drawing and the screens share one. */
export function fightOf(game: Game): Fight {
  let fight = fights.get(game);
  if (!fight) fights.set(game, fight = new Fight(game));
  return fight;
}
