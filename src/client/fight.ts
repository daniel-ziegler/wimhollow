// What this browser believes about the fight: imps a moment behind, and your own punches at once.
// view/features/combat.ts draws it, and ui/features/combat.ts has the hearts and buttons.
import { weaponOf, WEAPONS, HERO, type Weapon, type WeaponName } from '../rules/features/combat';
import { IMP_STATES, wrap, type ImpState } from '../rules/features/imps';
import { IMP_KIND_IDS, kindOf, type ImpKind } from '../rules/features/kinds';
import { PLAYER_RADIUS } from '../rules/config';
import { roam } from '../rules/features/kinds/roomy';
import { elementsOf } from './elements';
import { dashOf } from './dash';
import type { Game } from './game';

/** How far behind the news imps are shown, in milliseconds. Hides uneven arrival. */
const BEHIND = 130;
/** A press during a punch always counts: the next one begins as soon as this one is over. Longer than any punch. */
const EARLY = 1100;
/** How long a hit of yours holds the picture of your punch and of the imps. The last number is for a hit that beats one. */
const STOP = { fists: [50, 50, 90, 125], thorn_sword: [55, 60, 115, 130] } as const satisfies Record<WeaponName, readonly number[]>;
/** How long the picture holds when you are hurt, and how much longer than an imp the boss holds it. */
const OUCH = 90, HEAVY = 1.4;
/** How fast you walk during a punch. */
const SLOW = 0.6;
/** How far from you an imp has to be for a tap or key to aim at it. */
const HELP = 2.6;
/** How near something that rolls by has to be for the same help. */
const ROLLS = 2;
/** How near a boss you are in its fight, in tiles. */
const BOSS_NEAR = 16;
/** An attack pulls you only to enemies this near to your aim, in radians, and stops this far from their edge, in tiles. */
const PULLED = 0.9, APART = 0.55;
/** The pull is over this many milliseconds before a slow blow lands, so that the server has heard of it by then. */
const EARLIER = 100;

interface Sample { at: number; x: number; z: number; facing: number; state: ImpState; since: number; hp: number; mad: boolean; form: number; /** Whom it is after, or 0. */ after: number }
export interface SeenImp extends Omit<Sample, 'at'> {
  id: number; kind: ImpKind; samples: Sample[];
  /** Milliseconds since it entered its state, as shown. */
  t: number;
  speed: number;
  /** When you saw it hit, before or after the server said so, and which way. */
  hitAt: number; hitDir: number;
  /** That blow neither pushed it nor stopped it, as with fire and lightning. */ gentle?: boolean;
  /** It looks hurt, whatever it does. */ wince?: boolean;
}
/** Someone's punch. `at` is when it began, by this browser's clock. */
export interface Swing { weapon: WeaponName; dir: number; move: number; at: number; checked: boolean }
/** Things that happen in a moment. The drawing and the sounds go through these each frame. */
export type Happening =
  | { t: 'swing'; who: number; move: number; weapon: WeaponName }
  | { t: 'dash'; who: number }
  | { t: 'hit' | 'beaten'; by: number; imp: number; kind: ImpKind; x: number; z: number; dir: number; weapon: WeaponName; /** With something thrown. */ far?: boolean }
  /** A blow on the boss: one that went in, and one that its armor stopped. */
  | { t: 'thud' | 'clink'; by: number; x: number; z: number; dir: number; weapon: WeaponName; heavy: boolean }
  /** Something heavy comes down on the ground. weight: 1 for the whole boss. */
  | { t: 'drop'; x: number; z: number; weight: number }
  | { t: 'bit' | 'fell'; who: number; dir: number }
  | { t: 'woke'; who: number }
  | { t: 'cast'; who: number }
  /** A fireball that someone threw goes off. */
  | { t: 'boom'; x: number; z: number }
  /** Something heavy comes down. */
  | { t: 'slam'; x: number; z: number }
  /** The Wartlock grumbles in its shell, or bursts out of it. */
  | { t: 'grumble' | 'roar'; x: number; z: number }
  /** Something on the mountain, by the name of its sound. */
  | { t: 'crag'; sound: 'rise' | 'crumble' | 'crack' | 'note' | 'bounce' | 'bat' | 'pop'; x: number; z: number }
  /** Something that one of the later bosses does, by the name of its sound. */
  | { t: 'boss'; sound: string; x: number; z: number }
  | { t: 'tuft'; who: number; x: number; z: number }
  | { t: ImpState & ('wind' | 'pounce' | 'tired' | 'sprout' | 'lurk' | 'peek' | 'rush' | 'slash' | 'gather' | 'bounce' | 'tumble' | 'swell' | 'scoot' | 'stunned' | 'crouch' | 'spring' | 'snarl' | 'snap' | 'peel' | 'flee' | 'dress' | 'brace' | 'toot' | 'blow' | 'plug' | 'topple' | 'emerge' | 'slap' | 'dive' | 'dizzy'); kind: ImpKind; x: number; z: number };

const num = (v: unknown): number => (typeof v === 'number' ? v : 0);
const weaponIn = (m: Record<string, unknown>): WeaponName => (m.weapon === 'thorn_sword' ? 'thorn_sword' : 'fists');

export class Fight {
  readonly imps = new Map<number, SeenImp>();
  readonly swings = new Map<number, Swing>();
  readonly down = new Set<number>();
  private readonly armed = new Map<number, WeaponName>();
  /** The way each person last punched. They go on facing it until they walk, or with a mouse until the blow is over. */
  readonly looks = new Map<number, number>();
  health: number = HERO.health;
  /** The most health you can have. */
  most: number = HERO.health;
  /** When each person was last hurt, and which way it pushed them. */
  readonly hurts = new Map<number, { at: number; dir: number }>();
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
  private stop: { left: number; imps: SeenImp[] } | null = null;
  private now = 0;

  constructor(private readonly game: Game) {}

  /** How much of its usual pull each weapon has, and from how far. Sliders in dev mode change it, for this browser only. */
  readonly pull = { fists: 1, thorn_sword: 1, from: 1 };

  /** The boss, while there is one. Its own drawing keeps this up to date. */
  boss: { name: 'wartlock' | 'seamantis'; x: number; z: number; radius: number; /** Whether it sits in its shell, before the fight. */ resting: boolean } | null = null;

  /** What you fight with. */
  get weapon(): WeaponName { return weaponOf(this.game.worn); }
  /** What someone holds. Yours changes with your bag at once. */
  weaponOf(who: number): WeaponName { return who === this.game.you ? this.weapon : this.armed.get(who) ?? 'fists'; }
  private moveOf(swing: Swing) { return (WEAPONS[swing.weapon] as Weapon).moves[swing.move]!; }
  /** What someone's last punch does. */
  private blowOf(who: number) { const swing = this.swings.get(who); return swing ? this.moveOf(swing) : { damage: 1, push: 0 }; }
  /** Whether the picture of the fight holds still just now, because of a blow. */
  get frozen() { return this.stop !== null; }
  get isDown() { return this.down.has(this.game.you); }
  get serverNow() { return this.now + (this.offset ?? 0); }

  welcome() { this.imps.clear(); this.swings.clear(); this.looks.clear(); this.down.clear(); this.armed.clear(); this.hurts.clear(); this.offset = null; this.wish = null; this.stop = null; this.answers = []; this.news_ = []; for (const p of this.game.people.values()) p.pose = null; }

  receive(news: unknown, now: number) {
    if (typeof news !== 'object' || news === null) return;
    const m = news as Record<string, unknown>, { you } = this.game;
    if (Array.isArray(m.imps)) this.snapshot(num(m.at), m.imps as number[][], now);
    else if ('armed' in m) this.armed.set(num(m.armed), weaponIn(m));
    else if ('swing' in m) {
      if (m.swing === you) return;
      const who = num(m.swing), weapon = weaponIn(m), dir = num(m.dir), move = num(m.move);
      this.looks.set(who, dir); this.swings.set(who, { weapon, dir, move, at: now, checked: true });
      this.news_.push({ t: 'swing', who, move, weapon });
    }
    else if ('hit' in m) {
      const imp = this.imps.get(num(m.hit)), mine = m.by === you ? this.swings.get(you) : undefined;
      if (!imp) return;
      if (mine && !mine.checked && m.far !== true) { this.answers.push(m); return; }
      imp.hp = num(m.hp);
      if (m.by !== you || now - imp.hitAt > 500) this.mark(imp, num(m.dir), num(m.by), now, m.far === true);
      if (!imp.hp) this.news_.push({ t: 'beaten', by: num(m.by), imp: imp.id, kind: imp.kind, x: imp.x, z: imp.z, dir: num(m.dir), weapon: this.weaponOf(num(m.by)) });
    } else if ('bit' in m) {
      const who = num(m.bit), health = num(m.health);
      this.hurts.set(who, { at: now, dir: num(m.dir) });
      if (who === you) { this.health = health; this.safeUntil = now + HERO.safe; this.wish = null; this.stop = { left: OUCH, imps: [] }; }
      if (!health) this.down.add(who);
      this.news_.push({ t: health ? 'bit' : 'fell', who, dir: num(m.dir) });
    } else if ('drained' in m) {
      const who = num(m.drained), health = num(m.health);
      if (who === you) this.health = health;
      if (!health) { this.down.add(who); this.news_.push({ t: 'fell', who, dir: 0 }); }
    } else if ('woke' in m) {
      const who = num(m.woke);
      this.down.delete(who);
      if (who === you) { this.health = num(m.health); this.safeUntil = now + HERO.safeAwake; }
      this.news_.push({ t: 'woke', who });
    } else if ('tuft' in m) this.news_.push({ t: 'tuft', who: num(m.tuft), x: num(m.x), z: num(m.z) });
    else if ('most' in m) { this.health = num(m.health); this.most = num(m.most); if (m.down === true) this.down.add(you); }
  }

  private snapshot(at: number, list: number[][], now: number) {
    const guess = at - now;
    this.offset ??= guess;
    // Follow late news slowly and early news quickly.
    this.offset += (guess - this.offset) * (guess > this.offset ? 0.3 : 0.02);
    const here = new Set<number>();
    for (const [id = 0, x = 0, z = 0, facing = 0, state = 0, age = 0, hp = 0, mad = 0, kind = 0, form = 0, after = 0] of list) {
      here.add(id);
      const sample: Sample = { at, x, z, facing, state: IMP_STATES[state] ?? 'idle', since: at - age, hp, mad: mad === 1, form, after }, imp = this.imps.get(id);
      if (imp) { imp.samples.push(sample); if (imp.samples.length > 20) imp.samples.shift(); if (form !== imp.samples.at(-2)?.form || hp !== imp.hp && !this.answers.some(m => m.hit === id)) imp.hp = hp; }
      else this.imps.set(id, { ...sample, id, kind: IMP_KIND_IDS[kind] ?? 'imp', samples: [sample], t: age, speed: 0, hitAt: -1e9, hitDir: 0 });
    }
    for (const id of this.imps.keys()) if (!here.has(id)) this.imps.delete(id);
  }

  private mark(imp: SeenImp, dir: number, by: number, now: number, far = false) {
    // It bounces off a kind that is hard on this side.
    const { damage, push } = this.blowOf(by);
    if (kindOf(imp).takes?.(imp, dir, { damage, push, far }) === 0) { imp.hitAt = now; imp.hitDir = dir; this.news_.push({ t: 'clink', by, x: imp.x - Math.sin(dir) * kindOf(imp).target, z: imp.z - Math.cos(dir) * kindOf(imp).target, dir, weapon: this.weaponOf(by), heavy: false }); return; }
    imp.hitAt = now; imp.hitDir = dir; imp.gentle = this.game.gear && (far || !!elementsOf(this.game).calm(by));
    this.news_.push({ t: 'hit', by, imp: imp.id, kind: imp.kind, x: imp.x, z: imp.z, dir, weapon: this.weaponOf(by), far });
  }

  /** Call once per drawn frame, before drawing. */
  frame(now: number, elapsedMs: number) {
    this.now = now;
    if (this.stop) {
      const held = Math.min(elapsedMs, this.stop.left), mine = this.swings.get(this.game.you);
      if (mine) mine.at += held;
      for (const imp of this.stop.imps) imp.hitAt += held;
      if ((this.stop.left -= elapsedMs) <= 0) this.stop = null;
    }
    const at = this.serverNow - BEHIND;
    for (const imp of this.imps.values()) this.show(imp, at, elapsedMs);
    for (const [who, swing] of this.swings) {
      const move = this.moveOf(swing);
      if (!swing.checked && now - swing.at >= move.contact) {
        swing.checked = true;
        const answers = who === this.game.you ? this.answers : [], known = answers.flatMap(m => this.imps.get(num(m.hit)) ?? []);
        const imps = (known.length ? known : this.reachable(swing)).filter(imp => now - imp.hitAt > 120);
        for (const imp of imps) this.mark(imp, swing.dir, who, now);
        if (imps.length) this.stop = { left: STOP[swing.weapon][imps.some(imp => imp.hp <= move.damage) ? 3 : swing.move]!, imps };
        this.answers = [];
        for (const answer of answers) this.receive(answer, now);
      }
      if (now - swing.at > move.time + 500) this.swings.delete(who);
    }
    for (const [id, person] of this.game.people) {
      if (!this.looks.has(id) || this.busy(id, now)) continue;
      if (person.walking || (id === this.game.you ? this.game.face !== null : person.aims)) this.looks.delete(id);
    }
    this.happened = this.news_; this.news_ = [];
  }

  private show(imp: SeenImp, at: number, elapsedMs: number) {
    const s = imp.samples, was = imp.state, { x, z } = imp;
    while (s.length > 1 && s[1]!.at <= at) s.shift();
    const from = s[0]!, to = s[1], share = to && to.at > from.at ? Math.max(0, Math.min(1, (at - from.at) / (to.at - from.at))) : 0;
    imp.x = from.x + ((to?.x ?? from.x) - from.x) * share;
    imp.z = from.z + ((to?.z ?? from.z) - from.z) * share;
    this.yield(imp);
    imp.facing = from.facing + wrap((to?.facing ?? from.facing) - from.facing) * share;
    // A new state begins at its own moment, between two pieces of news.
    const state = to && to.since <= at ? to : from;
    imp.state = state.state; imp.since = state.since; imp.mad = state.mad; imp.form = state.form; imp.after = state.after; imp.t = Math.max(0, at - state.since);
    imp.speed += (Math.hypot(imp.x - x, imp.z - z) / Math.max(1, elapsedMs) * 1000 - imp.speed) * Math.min(1, elapsedMs / 80);
    if (imp.state !== was && imp.state !== 'sprout' && imp.state !== 'idle' && imp.state !== 'chase' && imp.state !== 'hurt' && imp.state !== 'dead') this.news_.push({ t: imp.state, kind: imp.kind, x: imp.x, z: imp.z });
  }

  /** One that is wider than people steps out of their way at once on this screen, a moment before the server's answer, so that nobody is drawn between its legs. */
  private yield(imp: SeenImp) {
    const { room, radius } = kindOf(imp);
    if (!room || imp.state === 'dead') return;
    for (const { shown } of this.game.people.values()) {
      const dx = imp.x - shown.x, dz = imp.z - shown.z, gap = Math.hypot(dx, dz), short = radius + PLAYER_RADIUS - gap;
      if (short <= 0 || gap < 1e-6) continue;
      const parts = Math.ceil(short / 0.1);
      for (let i = 0; i < parts; i++) roam(this.game.land, imp, dx / gap * short / parts, dz / gap * short / parts, room);
    }
  }

  /** The enemy that an attack this way pulls you to: the closest to where you aim, counting both the angle and how far it is. */
  private pullTarget(dir: number, from: number): { x: number; z: number; radius: number } | null {
    const { position } = this.game, foes = [...this.imps.values()].filter(imp => this.standing(imp)).map(imp => ({ x: imp.x, z: imp.z, radius: kindOf(imp).radius }));
    let best = null, least = Infinity;
    for (const foe of this.boss ? [...foes, this.boss] : foes) {
      const dx = foe.x - position.x, dz = foe.z - position.z, gap = Math.hypot(dx, dz) - foe.radius, off = Math.abs(wrap(Math.atan2(dx, dz) - dir));
      if (gap > from || off > PULLED || gap + off * 2 >= least) continue;
      least = gap + off * 2; best = { x: foe.x, z: foe.z, radius: foe.radius };
    }
    return best;
  }

  /** For the boss's drawing: how long until a blow of this person lands, in milliseconds. */
  untilContact(who: number, now: number) { const swing = this.swings.get(who); return swing ? Math.max(0, swing.at + this.moveOf(swing).contact - now) : 0; }
  /** Whether this person's blow is the last of the combo. */
  isHeavy(who: number) { return this.swings.get(who)?.move === 2; }
  /** A blow landed on the boss. */
  struck(by: number, x: number, z: number, dir: number, blocked: boolean, heavy: boolean) {
    this.news_.push({ t: blocked ? 'clink' : 'thud', by, x, z, dir, weapon: this.weaponOf(by), heavy });
    const mine = by === this.game.you ? this.swings.get(by) : undefined;
    if (mine && !blocked) this.stop = { left: STOP[mine.weapon][mine.move]! * HEAVY, imps: [] };
  }

  /** Part of the boss came down on the ground. */
  dropped(x: number, z: number, weight: number) { this.news_.push({ t: 'drop', x, z, weight }); }

  private standing(imp: SeenImp) { return imp.hp > 0 && imp.state !== 'dead' && imp.state !== 'sprout'; }
  /** The imps that a punch this way would touch, as you see them. */
  private reachable(swing: Swing): SeenImp[] {
    const { dir, weapon } = swing, me = this.game.position, { arc, most } = WEAPONS[weapon], reach = this.moveOf(swing).reach ?? WEAPONS[weapon].reach, found: { imp: SeenImp; gap: number }[] = [];
    for (const imp of this.imps.values()) {
      const dx = imp.x - me.x, dz = imp.z - me.z, gap = Math.hypot(dx, dz);
      if (this.standing(imp) && gap < reach + kindOf(imp).target + 0.1 && Math.abs(wrap(Math.atan2(dx, dz) - dir)) <= arc) found.push({ imp, gap });
    }
    return found.sort((a, b) => a.gap - b.gap).slice(0, most).map(f => f.imp);
  }
  /** The closest standing enemy to a point. angry: only one that isn't wandering peacefully or lying in wait. */
  nearest(x: number, z: number, within: number, angry = false): SeenImp | Fight['boss'] {
    let best: SeenImp | Fight['boss'] = null;
    for (const imp of this.imps.values()) { const gap = Math.hypot(imp.x - x, imp.z - z); if (this.standing(imp) && gap < within && !(angry && (imp.state === 'idle' || imp.state === 'lurk'))) { best = imp; within = gap; } }
    if (this.boss && Math.hypot(this.boss.x - x, this.boss.z - z) - this.boss.radius < within) best = this.boss;
    return best;
  }

  /** Things that roll by and can be knocked back. Whoever draws them keeps this up to date. */
  rolling: readonly { x: number; z: number }[] = [];
  /** The closest of those, if one is in reach. */
  rollsBy(x: number, z: number): { x: number; z: number } | null {
    let best: { x: number; z: number } | null = null, within = ROLLS;
    for (const at of this.rolling) { const gap = Math.hypot(at.x - x, at.z - z); if (gap < within) { best = at; within = gap; } }
    return best;
  }

  /** Whether an enemy is after this person, or a boss fights near them. */
  hunted(who: number, x: number, z: number): boolean {
    for (const imp of this.imps.values()) if (imp.after === who && this.standing(imp)) return true;
    return this.boss !== null && Math.hypot(this.boss.x - x, this.boss.z - z) < BOSS_NEAR;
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

  /** For whatever else belongs to a fight. */
  note(happening: Happening) { this.news_.push(happening); }

  /** Asks for a punch. */
  want(now: number) { this.wish = now; }

  /** Starts the punch you asked for, as soon as you are free to. at: where the mouse points, or null to go for whatever is near.
   * Returns what to send to the server. */
  punch(now: number, at: { x: number; z: number } | null): { punch: number; seen: number; pull?: readonly [number, number] } | null {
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
    if (imp) { const to = Math.atan2(imp.x - position.x, imp.z - position.z); const close = Math.hypot(imp.x - position.x, imp.z - position.z) < WEAPONS[this.weapon].reach + ('kind' in imp ? kindOf(imp).target : imp.radius); if (Math.abs(wrap(to - dir)) < (at ? 0.8 : close || imp === this.boss ? 4 : 1.9)) dir = to; }
    const ball = imp ? null : this.rollsBy(position.x, position.z);
    if (ball) { const to = Math.atan2(ball.x - position.x, ball.z - position.z); if (Math.abs(wrap(to - dir)) < (at ? 0.8 : 4)) dir = to; }
    const move = now <= over + HERO.chain ? (last!.move + 1) % WEAPONS[this.weapon].moves.length : 0;
    this.looks.set(you, dir);
    this.swings.set(you, { weapon: this.weapon, dir, move, at: now, checked: false });
    this.news_.push({ t: 'swing', who: you, move, weapon: this.weapon });
    // It pulls you to the enemy you aim at, but never into it. With nobody there you stay where you are, and it doesn't hold back anyone walking away.
    const { from } = WEAPONS[this.weapon], { pull, contact } = WEAPONS[this.weapon].moves[move]!, foe = this.pullTarget(dir, from * this.pull.from);
    const gap = foe ? Math.hypot(foe.x - position.x, foe.z - position.z) - foe.radius - APART : 0, far = Math.min(pull * this.pull[this.weapon], gap);
    const { way } = this.game, leaving = foe && way && way.dx * (foe.x - position.x) + way.dz * (foe.z - position.z) < 0;
    const pulled = foe && !leaving && far > 0.03 ? this.game.pullTo(Math.atan2(foe.x - position.x, foe.z - position.z), far, contact - EARLIER) : (this.game.stopPull(), undefined);
    return { punch: Math.round(dir * 100) / 100, seen: Math.round(this.serverNow - BEHIND), ...(pulled && { pull: pulled }) };
  }
}

const fights = new WeakMap<Game, Fight>();
/** The drawing and the screens share one. */
export function fightOf(game: Game): Fight {
  let fight = fights.get(game);
  if (!fight) fights.set(game, fight = new Fight(game));
  return fight;
}
