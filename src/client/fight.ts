// What this browser believes about the fight: imps a moment behind, and your own punches at once.
// view/features/combat.ts draws it, and ui/features/combat.ts has the hearts and buttons.
import { weaponOf, WEAPONS, HERO, type Weapon, type WeaponName } from '../rules/features/combat';
import { IMP, IMP_STATES, wrap, type ImpState } from '../rules/features/imps';
import { dashOf } from './dash';
import type { Game } from './game';

/** How far behind the news imps are shown, in milliseconds. Hides uneven arrival. */
const BEHIND = 130;
/** A press during a punch always counts: the next one begins as soon as this one is over. Longer than any punch. */
const EARLY = 800;
/** How long a hit of yours holds the picture of your punch and of the imp. */
const STOP = [35, 35, 75, 100];
/** How fast you walk during a punch. */
const SLOW = 0.6;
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
export interface Swing { weapon: WeaponName; dir: number; move: number; at: number; checked: boolean }
/** Things that happen in a moment. The drawing and the sounds go through these each frame. */
export type Happening =
  | { t: 'swing'; who: number; move: number }
  | { t: 'dash'; who: number }
  | { t: 'hit' | 'beaten'; by: number; imp: number; x: number; z: number; dir: number }
  /** A blow on the boss: one that went in, and one that its armor stopped. */
  | { t: 'thud' | 'clink'; by: number; x: number; z: number; dir: number }
  | { t: 'bit' | 'fell'; who: number; dir: number }
  | { t: 'woke'; who: number }
  | { t: 'tuft'; who: number; x: number; z: number }
  | { t: ImpState & ('wind' | 'pounce' | 'tired' | 'sprout'); x: number; z: number };

const num = (v: unknown): number => (typeof v === 'number' ? v : 0);

export class Fight {
  readonly imps = new Map<number, SeenImp>();
  readonly swings = new Map<number, Swing>();
  readonly down = new Set<number>();
  /** The way each person last punched. They go on facing it until they walk. */
  readonly looks = new Map<number, number>();
  hearts: number = HERO.hearts;
  /** Until when nothing can hurt you, by this browser's clock. */
  safeUntil = 0;
  happened: Happening[] = [];
  private news_: Happening[] = [];
  /** The server's clock minus this one's. */
  private offset: number | null = null;
  /** When you last asked for a punch. */
  private wish: number | null = null;
  /** What the server says a punch of yours hit, while the fist is still on its way. It shows when the fist lands. */
  private answers: Record<string, unknown>[] = [];
  private stop: { left: number; imp: SeenImp | null } | null = null;
  private now = 0;

  constructor(private readonly game: Game) {}

  /** The boss, while there is one. Its own drawing keeps this up to date. */
  boss: { x: number; z: number; radius: number } | null = null;

  /** What you fight with. */
  get weapon(): WeaponName { return weaponOf(this.game.bag); }
  private moveOf(swing: Swing) { return (WEAPONS[swing.weapon] as Weapon).moves[swing.move]!; }
  get isDown() { return this.down.has(this.game.you); }
  get serverNow() { return this.now + (this.offset ?? 0); }

  welcome() { this.imps.clear(); this.swings.clear(); this.looks.clear(); this.down.clear(); this.offset = null; this.wish = null; this.stop = null; this.answers = []; this.news_ = []; for (const p of this.game.people.values()) p.pose = null; }

  receive(news: unknown, now: number) {
    if (typeof news !== 'object' || news === null) return;
    const m = news as Record<string, unknown>, { you } = this.game;
    if (Array.isArray(m.imps)) this.snapshot(num(m.at), m.imps as number[][], now);
    else if ('swing' in m) { if (m.swing !== you) { this.looks.set(num(m.swing), num(m.dir)); this.swings.set(num(m.swing), { weapon: m.weapon === 'thorn_sword' ? 'thorn_sword' : 'fists', dir: num(m.dir), move: num(m.move), at: now, checked: true }); this.news_.push({ t: 'swing', who: num(m.swing), move: num(m.move) }); } }
    else if ('hit' in m) {
      const imp = this.imps.get(num(m.hit)), mine = m.by === you ? this.swings.get(you) : undefined;
      if (!imp) return;
      if (mine && !mine.checked) { this.answers.push(m); return; }
      imp.hp = num(m.hp);
      if (m.by !== you || now - imp.hitAt > 500) this.mark(imp, num(m.dir), num(m.by), now);
      if (!imp.hp) this.news_.push({ t: 'beaten', by: num(m.by), imp: imp.id, x: imp.x, z: imp.z, dir: num(m.dir) });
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
      if (imp) { imp.samples.push(sample); if (imp.samples.length > 20) imp.samples.shift(); if (hp < imp.hp && !this.answers.some(m => m.hit === id)) imp.hp = hp; }
      else this.imps.set(id, { ...sample, id, samples: [sample], t: age, speed: 0, hitAt: -1e9, hitDir: 0 });
    }
    for (const id of this.imps.keys()) if (!here.has(id)) this.imps.delete(id);
  }

  private mark(imp: SeenImp, dir: number, by: number, now: number) {
    imp.hitAt = now; imp.hitDir = dir;
    this.news_.push({ t: 'hit', by, imp: imp.id, x: imp.x, z: imp.z, dir });
  }

  /** Call once per drawn frame, before drawing. */
  frame(now: number, elapsedMs: number) {
    this.now = now;
    if (this.stop) {
      const held = Math.min(elapsedMs, this.stop.left), mine = this.swings.get(this.game.you);
      if (mine) mine.at += held;
      if (this.stop.imp) this.stop.imp.hitAt += held;
      if ((this.stop.left -= elapsedMs) <= 0) this.stop = null;
    }
    const at = this.serverNow - BEHIND;
    for (const imp of this.imps.values()) this.show(imp, at, elapsedMs);
    for (const [who, swing] of this.swings) {
      const move = this.moveOf(swing);
      if (!swing.checked && now - swing.at >= move.contact) {
        swing.checked = true;
        const answers = who === this.game.you ? this.answers : [], imp = this.imps.get(num(answers[0]?.hit)) ?? this.reachable(swing);
        if (imp && now - imp.hitAt > 120) { this.mark(imp, swing.dir, who, now); this.stop = { left: STOP[imp.hp <= move.damage ? 3 : swing.move]!, imp }; }
        this.answers = [];
        for (const answer of answers) this.receive(answer, now);
      }
      if (now - swing.at > move.time + 500) this.swings.delete(who);
    }
    for (const [id, person] of this.game.people) if (person.walking && !this.busy(id, now)) this.looks.delete(id);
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

  /** For the boss's drawing: how long until a blow of this person lands, in milliseconds. */
  untilContact(who: number, now: number) { const swing = this.swings.get(who); return swing ? Math.max(0, swing.at + this.moveOf(swing).contact - now) : 0; }
  /** A blow landed on the boss. */
  struck(by: number, x: number, z: number, dir: number, blocked: boolean) {
    this.news_.push({ t: blocked ? 'clink' : 'thud', by, x, z, dir });
    const mine = by === this.game.you ? this.swings.get(by) : undefined;
    if (mine && !blocked) this.stop = { left: STOP[mine.move]!, imp: null };
  }

  private standing(imp: SeenImp) { return imp.hp > 0 && imp.state !== 'dead' && imp.state !== 'sprout'; }
  /** The imp that a punch this way would touch, as you see it. */
  private reachable({ dir, weapon }: Swing): SeenImp | null {
    const me = this.game.position, { reach, arc } = WEAPONS[weapon];
    let best: SeenImp | null = null, least = reach + IMP.radius + 0.1;
    for (const imp of this.imps.values()) {
      const dx = imp.x - me.x, dz = imp.z - me.z, gap = Math.hypot(dx, dz);
      if (this.standing(imp) && gap < least && Math.abs(wrap(Math.atan2(dx, dz) - dir)) <= arc) { best = imp; least = gap; }
    }
    return best;
  }
  /** The closest standing enemy to a point. angry: only one that isn't wandering peacefully. */
  nearest(x: number, z: number, within: number, angry = false): { x: number; z: number } | null {
    let best: { x: number; z: number } | null = null;
    for (const imp of this.imps.values()) { const gap = Math.hypot(imp.x - x, imp.z - z); if (this.standing(imp) && gap < within && !(angry && imp.state === 'idle')) { best = imp; within = gap; } }
    if (this.boss && Math.hypot(this.boss.x - x, this.boss.z - z) - this.boss.radius < within) best = this.boss;
    return best;
  }

  /** Whether this person is in the middle of a punch. */
  busy(who: number, now: number): boolean {
    const swing = this.swings.get(who);
    return swing !== undefined && now < swing.at + this.moveOf(swing).time;
  }
  get pace() { return this.busy(this.game.you, this.now) ? SLOW : 1; }

  /** Someone dashes, which cuts their punch short. */
  dashed(who: number, now: number) {
    this.swings.delete(who); this.looks.delete(who);
    if (who === this.game.you) { const { answers } = this; this.answers = []; for (const answer of answers) this.receive(answer, now); }
    this.news_.push({ t: 'dash', who });
  }

  /** Asks for a punch. */
  want(now: number) { this.wish = now; }

  /** Starts the punch you asked for, as soon as you are free to. at: where the mouse points, or null to go for whatever is near.
   * Returns what to send to the server. */
  punch(now: number, at: { x: number; z: number } | null): { punch: number; seen: number } | null {
    const { wish } = this, { you, position } = this.game, last = this.swings.get(you);
    if (wish === null) return null;
    if (now - wish > EARLY || this.isDown) { this.wish = null; return null; }
    if (dashOf(this.game).active) return null;
    const over = last ? last.at + this.moveOf(last).time : -1e9;
    if (now < over) return null;
    this.wish = null;
    let dir = at && Math.hypot(at.x - position.x, at.z - position.z) > 0.2 ? Math.atan2(at.x - position.x, at.z - position.z) : this.looks.get(you) ?? position.facing;
    // A little help with aiming. With keys it looks further to the sides, and all around for the boss or an imp in reach.
    const imp = this.nearest(position.x, position.z, HELP);
    if (imp) { const to = Math.atan2(imp.x - position.x, imp.z - position.z); const close = Math.hypot(imp.x - position.x, imp.z - position.z) < WEAPONS[this.weapon].reach + IMP.radius; if (Math.abs(wrap(to - dir)) < (at ? 0.8 : close || imp === this.boss ? 4 : 1.9)) dir = to; }
    const move = now <= over + HERO.chain ? (last!.move + 1) % WEAPONS[this.weapon].moves.length : 0;
    this.looks.set(you, dir);
    this.swings.set(you, { weapon: this.weapon, dir, move, at: now, checked: false });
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
