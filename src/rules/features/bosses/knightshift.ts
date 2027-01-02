// Brightbeard: an old man, half spirit, who has guarded a city that is gone for far too long and is delighted that somebody finally wants to fight. Tobias asked for him to be a slow old man with ridiculously big weapons of light.
// Each weapon has three things of its own: how he goes after whoever he is angriest at, which is for the tank and the healer to hold out, one sudden move that carries him somewhere else, and one big attack on everybody, which people learn to dodge.
// He is beaten twice before it counts: each time he had so much fun that he is whole again, and goes harder. Nobody fights at his side.
// He waits behind the storm doors at the end of Brightbeard’s Barracks (features/late.ts), and in the combat lab (/?test=knightshift).
import { earlyHarm, LATE_XP, warnEarly } from '../late';
import type { Player } from '../../world';
import { far, round } from '../../numbers';
import { onlyOf } from '../one-attack';
import { GUARD } from './alike';
import { BOSS, Boss, steps } from './boss';
import { ahead, isIn, wayTo, type Mark, type Spot } from './marks';
import { isLight, isReadyFor, Roaming } from './roams';

export type KnightWeapon = 'sword' | 'spear' | 'bow' | 'hammer' | 'shield';
/** What he does with each weapon: at his target, to move, and to everybody. */
export const MOVES = { sword: { hits: 'slices', moves: 'dashes', big: 'clock', reach: 3.7 }, spear: { hits: 'thrusts', moves: 'leaps', big: 'rows', reach: 6 }, shield: { hits: 'bashes', moves: 'charges', big: 'closes', reach: 2.9 }, hammer: { hits: 'pounds', moves: 'bounds', big: 'quakes', reach: 3.6 }, bow: { hits: 'shots', moves: 'vaults', big: 'rains', reach: 11 } } as const satisfies Record<KnightWeapon, { hits: string; moves: string; big: string; /** From how near he begins to hit. */ reach: number }>;
const WEAPONS = Object.keys(MOVES) as KnightWeapon[];

/** Everything to tune about his fight, in seconds and tiles. What has three numbers is for his three stages. */
export const WATCH = {
  health: 3500, radius: 0.75, body: 0.5, stagger: 930,
  /** He walks slowly up to whoever is close. From `far` away he runs, faster than people do. */
  walks: { speed: 2.9, far: 5.5, hurries: 5.6, rests: 0.3, /** With the hammer, which he drags behind him. */ drags: 0.85 },
  /** From the end of one big attack to the next, and from one sudden move to the next. In between he hits whoever he is after. first: how long after he got up. */
  big: { first: 7, every: [7.5, 6.5, 5.5] }, moves: { first: 3.5, every: [6.5, 5.6, 4.8] },
  /** Between all that he jumps without hurting anybody: up to whoever is `near` or further beyond his reach, at most once in `again` seconds, and after a round of blows this often (chance) to another side of them. So the tank has to turn him again. */
  pounces: { near: 1.5, again: 4, chance: 0.5, around: [0.9, 1.7], crouch: 0.2, flies: 0.44, most: 8, ends: 0.12 },
  /** A new weapon after each big attack this often, and always after the second. lasts: how long he takes to draw it out of the light. */
  draws: { chance: 0.7, lasts: 0.95 },
  /** How much more his hits at whoever he is after hurt than their numbers say. The tank and the healer have to hold that out. */
  firm: 1.6,
  /** How much harder each stage hits, and how much harder he hits two, three, and four or more people, who have healing and shields. */
  harder: [1, 1.12, 1.25], group: [1, 1.45, 2.2, 2.5],
  /** With fewer than four people it has only this share of its health, because they lack a tank or somebody who heals. */
  few: [0.6, 0.7, 1, 1],
  /** Beaten, but not for good: he lies there until `lies`, says what fun that was, is whole again at `whole`, and gets up. turns: when he changes, after he began to get up. */
  back: { lies: 1.7, whole: 4.4, turns: 0.7, rises: 1.7 },

  /** The hammer at his target: from the right, from the left, and then straight down, which tears the ground open far behind them. still: for how long before each he no longer turns. */
  pounds: { lands: [1.05, 2.15, 3.5], still: 0.3, steps: [1.3, 1.3, 2], /** How far each of the first two pulls him along behind it, and for how long. */ pulls: 0.9, pulled: 0.32, radius: [4.8, 4.8, 7.5], arc: [1.2, 1.2, 0.36], hurts: [60, 60, 88], ends: 0.95 },
  /** He jumps onto somebody, hammer first. `times` in a row. */
  bounds: { crouch: 0.45, flies: 0.75, every: 1.55, times: [1, 2, 3], radius: 3.4, hurts: 40, ends: 0.7 },
  /** Away from him as fast as you can, and then the ground breaks in lines, first here and then between them: step from one side to the other. */
  quakes: { lands: 2.3, radius: 8.5, hurts: 54, waves: [2, 3, 4], first: 0.95, every: 0.78, lines: 12, long: 15, wide: 0.42, cracks: 27, ends: 0.9 },

  /** The bow at his target: each arrow goes through everybody behind them too. Nothing on the ground shows it, only how he aims. From his second stage on, the last is three at once. fans: how far apart those are. */
  shots: { lands: [0.6, 1.02, 1.44, 1.86, 2.55], still: 0.2, long: 14, wide: 0.42, fans: 0.3, hurts: [27, 27, 27, 27, 44], ends: 0.3 },
  /** After that he hops back from whoever is this near, and shoots on. */
  hops: { near: 7.5, crouch: 0.12, flies: 0.34, back: 4, ends: 0.1 },
  /** He jumps back, away from everybody, and shoots five at once as he lands. From his second stage on he shoots into the gaps too. */
  vaults: { /** He does it more often than his other moves. */ every: [5, 4.4, 3.8], crouch: 0.2, flies: 0.6, back: 6.5, aims: 0.85, again: 0.65, fans: 0.34, long: 15, wide: 0.45, hurts: 34, ends: 0.6 },
  /** He shoots up into the sky, and it rains arrows on everybody. shows: how long each shows before. more: how many come down beside people each time. */
  rains: { first: 1.9, every: 0.62, shows: 1.05, times: [5, 6, 8], radius: 1.9, more: 3, around: 6, hurts: 27, ends: 0.8 },

  /** The sword at his target: three quick cuts in front of him, and then once all the way around, which is for everybody who stands close. */
  slices: { lands: [0.68, 1.26, 1.84, 2.9], still: 0.3, steps: [1, 1, 2.2], radius: 4.6, arc: 1.1, spin: 4.5, hurts: [34, 34, 39, 60], ends: 0.65 },
  /** One long dash after another, straight through somebody and everybody behind them. */
  dashes: { aims: 0.8, runs: 0.2, every: 1.15, times: [1, 2, 3], long: 10, wide: 0.95, hurts: 38, ends: 0.6 },
  /** The blade goes around him like the hand of a clock. Step through behind it: from his second stage on it stops after a round and comes back, and in the third there are two hands, across from each other. shows: how long each hour shows before. */
  clock: { blades: 12, first: 1.6, every: [0.3, 0.27, 0.25], shows: 1.2, radius: 12, rounds: [1, 2, 2], hands: [1, 1, 2], turns: 0.75, hurts: 40, ends: 0.9 },

  /** The spear at his target: three stabs that go far through them, and then a wide sweep at the length of its shaft. */
  thrusts: { lands: [0.68, 1.13, 1.58, 2.62], still: 0.26, steps: [0.9, 0.7, 0.7], long: 8.5, wide: 0.5, radius: 6.4, arc: 1.4, hurts: [36, 36, 36, 55], ends: 0.65 },
  /** High up, and down onto whoever is furthest away. Then the ground breaks in a cross from there. */
  leaps: { crouch: 0.35, flies: 0.9, every: 2.6, times: [1, 1, 2], radius: 2.7, hurts: 40, shows: 0.8, lines: [4, 6, 8], long: 9, wide: 0.42, cracks: 28, ends: 0.6 },
  /** Spears of light fly over the whole ground side by side. Step from where it is safe now to where they have just been. From the second stage on they come from the side too. apart: from one to the next. wide: to each side. */
  rows: { first: 2, every: 1, waves: [3, 4, 6], many: 9, apart: 3.8, wide: 1.05, long: 32, hurts: 36, ends: 0.9 },

  /** The shield at his target: two blows that push them away, and then its edge comes down. */
  bashes: { lands: [0.74, 1.4, 2.45], still: 0.3, steps: [1.4, 1.4, 1.2], radius: [3.8, 3.8, 5], arc: [1.15, 1.15, 0.6], hurts: [36, 36, 62], push: [2.2, 2.2, 1], ends: 0.7 },
  /** Behind his shield, straight on, and whoever is in the way flies. */
  charges: { aims: 0.95, runs: 0.42, every: 1.75, times: [1, 1, 2], long: 11, wide: 1.35, hurts: 42, ends: 0.7 },
  /** His light burns everything, but not whoever is close to him. Then it goes the other way around. true: close to him is safe. near: how far that reaches. */
  closes: { first: 2.6, every: 1.35, turns: [[true, false], [true, false, true], [true, false, true, false]], radius: 14, near: 3.4, bursts: 4.4, hurts: 58, ends: 0.9 },
} as const;
/** from: the stage that the next fight begins with, and weapon: the only one that he uses, or all of them, for the buttons of the lab. */
export const SHIFT: { from: number; weapon: KnightWeapon | null } = { from: 1, weapon: null };
const TAU = Math.PI * 2;
/** 1 to 3. */
const stageNow = (stage: number) => Math.min(3, Math.max(1, Math.round(stage)));

export class Knightshift extends Boss {
  readonly kind = 'knightshift';
  readonly name = 'Brightbeard';
  readonly alone = WATCH.health; readonly radius = WATCH.radius; readonly body = WATCH.body;
  protected override readonly pace = 1; protected override readonly bar = WATCH.stagger;
  protected override get lies() { return GUARD.stunned; }
  /** Whoever is ready for him wakes him by coming near. */
  protected readonly key = null;
  protected override canWake(p: Player) { return isReadyFor(this.adventure, p); }
  protected lockedFor(p: Player) { return `“${this.roams.sentTo(p)}”`; }
  /** Before a fight he is out in the world. */
  private readonly roams = new Roaming(this.adventure, this, this.home);
  protected override strolls() { return this.roams.tick(this.people); }
  protected override get abroad() { return this.act === 'home' && this.roams.out; }
  protected override get busy() { return this.roams.news !== null; }
  protected readonly gift = null;
  protected override readonly late = 'knightshift';
  protected override readonly speaks = false;
  protected override readonly xp = LATE_XP.knightshift;
  /** 1, 2 or 3. */
  stage = 1;
  weapon: KnightWeapon = 'hammer';
  /** How many blows, jumps or waves of this attack have begun. */
  private begun = 0;
  /** How many big attacks he did with this weapon, and when the next one and the next move come. */
  private bigs = 0; private bigAt = 0; private moveAt = 0; /** He takes another weapon next. */ private swaps = false;

  protected override firmFor(here: readonly Player[]) { return WATCH.few[Math.min(4, Math.max(1, here.length)) - 1]!; }
  /** He goes after people in his own way, see `stalks`. */
  protected override get chases() { return false; }
  protected override get light() { return this.flight !== null || this.abroad; }
  private of<T>(all: readonly T[]) { return all[this.stage - 1]!; }

  /** In the lab he can be called while he is out. */
  override rouse() { if (this.abroad) this.roams.return(0); super.rouse(); }
  protected override wakes() {
    warnEarly(this.adventure, this.here.filter(p => far(p, this) < BOSS.sees), this.name);
    this.stage = stageNow(SHIFT.from); this.weapon = this.other(null); this.begins('rises');
  }
  /** It is the last time that he falls. */
  override dazes() { this.stage = 3; return super.dazes(); }
  protected override hurt(p: Player, damage: number, from: Spot, push: number) { return super.hurt(p, Math.round(damage * earlyHarm(this.adventure, p) * (this.act === MOVES[this.weapon].hits ? WATCH.firm : 1) * this.of(WATCH.harder) * WATCH.group[Math.min(4, Math.max(1, this.crowd)) - 1]!), from, push); }

  /** Any weapon but this one. */
  private other(than: KnightWeapon | null): KnightWeapon {
    if (SHIFT.weapon) return SHIFT.weapon;
    const all = WEAPONS.filter(w => w !== than);
    return all[Math.floor(this.adventure.random() * all.length)]!;
  }
  protected choices(): Record<string, number> { return { stalks: 1 }; }
  /** After everything that he does he goes after somebody again. */
  protected override done() {
    const { big, moves } = WATCH;
    if (this.act === MOVES[this.weapon].big) { this.bigAt = this.step + steps(this.of(big.every)); this.moveAt = this.step + steps(moves.first); }
    if (onlyOf(this.adventure, this.kind)) super.done(2);
    else if (this.act === MOVES[this.weapon].hits && this.weapon !== 'bow' && !this.swaps && this.target && this.adventure.random() < WATCH.pounces.chance) { this.around = this.adventure.random() < 0.5 ? -1 : 1; this.begin('pounces'); }
    else this.begin('stalks');
  }

  protected override begins(act: string) {
    const { big, moves } = WATCH;
    this.begun = 0;
    // Everybody else has to begin with his first stage.
    if (act === 'home') this.stage = 1;
    // A stun holds everything up. Otherwise his next big attack would be due by the time it is over, with everybody close.
    if (act === 'stunned') { const lies = steps(this.lies); this.bigAt += lies; this.moveAt += lies; }
    if (act === 'rises') { this.bigs = 0; this.swaps = false; this.bigAt = this.step + steps(big.first); this.moveAt = this.step + steps(moves.first); }
    for (const w of WEAPONS) if (act === MOVES[w].hits || act === MOVES[w].moves || act === MOVES[w].big) this.weapon = w;
    if (act === MOVES[this.weapon].big) { this.bigs++; this.swaps = !SHIFT.weapon && (this.bigs > 1 || this.adventure.random() < WATCH.draws.chance); this.bigAt = Infinity; }
    if (act === MOVES[this.weapon].moves) this.moveAt = this.step + steps(this.of(act === 'vaults' ? WATCH.vaults.every : moves.every));
    if (act === 'draws') { this.weapon = this.other(this.weapon); this.bigs = 0; this.swaps = false; this.did(`draws ${this.weapon}`); }
    if (act === 'pounds') this.pound(0);
    if (act === 'shots') this.shoot(0);
    if (act === 'slices') this.slice(0);
    if (act === 'thrusts') this.thrust(0);
    if (act === 'bashes') this.bash(0);
    if (act === 'clock') this.hand = { way: round((this.target ? wayTo(this, this.target) : this.facing) + Math.PI / 2), side: this.adventure.random() < 0.5 ? -1 : 1 };
    if (act === 'rows') this.across = round(this.adventure.random() * Math.PI);
  }

  // ---- After somebody ----
  private stalks(now: number) {
    const { walks } = WATCH, { hits, moves, big, reach } = MOVES[this.weapon], who = this.goal();
    if (!who) { this.last = ''; this.begin('wait'); return; }
    this.target = who;
    const away = far(this, who);
    this.look(0.14);
    if (now < walks.rests) return;
    if (this.swaps) { this.begin('draws'); return; }
    if (this.step >= this.bigAt) { this.begin(big); return; }
    if (this.step >= this.moveAt) { this.begin(moves); return; }
    if (away < reach) { this.begin(hits); return; }
    if (this.weapon !== 'bow' && away > reach + WATCH.pounces.near && this.isReady('pounces')) { this.around = 0; this.begin('pounces'); return; }
    this.go(this.toward(who), (away > walks.far ? walks.hurries : walks.speed) * (this.weapon === 'hammer' ? walks.drags : 1));
  }
  /** Which way around somebody he jumps, or 0 for straight up to them. */
  private around = 0;
  /** Lunges along with a blow, and never through anybody. In his windup he stands still. */
  private stepIn(left: number, long: number) { if (left > 0.04 && left < 0.17 && this.target && far(this, this.target) > 1.7) this.go(this.facing, long / 0.15); }

  // ---- The hammer ----
  private pound(n: number) {
    const { lands, radius, arc, hurts } = WATCH.pounds;
    this.warn({ shape: 'wedge', x: 0, z: 0, way: 0, radius: radius[n]!, arc: arc[n]! }, lands[n]! - (lands[n - 1] ?? 0), m => {
      this.hurtIn(m, hurts[n]!, n === 2 ? 1.8 : 0.4); this.did(`pound${n}`, this, this.facing);
      if (n < 2) this.pound(n + 1);
    }, { turns: true, swing: true, shows: false });
  }
  private wave(n: number, shows: number) {
    const { lines, long, wide, cracks } = WATCH.quakes; const start = this.facing + (n % 2) * Math.PI / lines;
    this.lines(Array.from({ length: lines }, (_, i) => start + i * Math.PI * 2 / lines), { long, wide, hurts: cracks }, shows, () => this.did('cracks', this, start));
  }
  /** Several lines from where he stands, each of which hurts somebody only once, also where they meet. */
  private lines(ways: readonly number[], { long, wide, hurts }: { long: number; wide: number; hurts: number }, shows: number, then: () => void) {
    const hit = new Set<Player>();
    ways.forEach((way, i) => this.warn({ shape: 'lane', x: round(this.x), z: round(this.z), way: round(way), long, wide }, shows, m => {
      for (const p of this.people) if (!hit.has(p) && isIn(m, p)) { hit.add(p); this.hurt(p, hurts, this, 0.6); }
      if (!i) then();
    }, { look: 'slash' }));
  }

  // ---- The bow ----
  private shoot(n: number) {
    const { lands, long, wide, fans, hurts } = WATCH.shots, last = n === lands.length - 1, ways = last && this.stage > 1 ? [-fans, 0, fans] : [0], hit = new Set<Player>();
    for (const way of ways) this.warn({ shape: 'lane', x: 0, z: 0, way, long, wide }, lands[n]! - (lands[n - 1] ?? 0), m => {
      for (const p of this.people) if (!hit.has(p) && isIn(m, p)) { hit.add(p); this.hurt(p, hurts[n]!, this, last ? 1 : 0.3); }
      if ('way' in m) this.did('arrow', this, m.way);
      if (!way && !last) this.shoot(n + 1);
    }, { turns: true, swing: true, shows: false });
  }
  /** Where he jumps back to: away from his target, or to the side where there is no room. */
  private behind(back: number): Spot {
    const { land } = this.adventure, away = this.target ? wayTo(this.target, this) : this.facing + Math.PI;
    const room = (way: number) => { let long = 0; while (long < back) { const p = ahead(this, way, long + 0.5); if (!land.isFree(p.x, p.z, 1.1) || far(p, this.home) > BOSS.chase.reach - 2) break; long += 0.5; } return long; };
    const best = [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1].map(off => ({ way: away + off, long: room(away + off) - Math.abs(off) })).reduce((a, b) => (b.long > a.long ? b : a));
    return ahead(this, best.way, back);
  }
  private volley(shows: number, gaps: boolean) {
    const { fans, long, wide, hurts } = WATCH.vaults, ways = (gaps ? [-1.5, -0.5, 0.5, 1.5] : [-2, -1, 0, 1, 2]).map(n => this.facing + n * fans);
    this.lines(ways, { long, wide, hurts }, shows, () => ways.forEach(way => this.did('arrow', this, way)));
  }
  private drops() {
    const { shows, radius, more, around, hurts } = WATCH.rains, { people } = this, spots: Spot[] = people.map(p => ({ x: p.x, z: p.z }));
    for (let i = 0; i < more && people.length; i++) spots.push(ahead(people[Math.floor(this.adventure.random() * people.length)]!, this.adventure.random() * Math.PI * 2, 2.5 + this.adventure.random() * (around - 2.5)));
    // Two that lie in each other would only hurt twice.
    const kept = spots.filter((s, i) => !spots.slice(0, i).some(o => far(o, s) < radius));
    for (const s of kept) this.warn({ shape: 'spot', x: round(s.x), z: round(s.z), radius }, shows, m => { this.hurtIn(m, hurts, 0.3, m); this.did('drops', m); });
  }

  // ---- The sword ----
  /** Which way the first hour points, and which way around it goes. */
  private hand = { way: 0, side: 1 };
  private slice(n: number) {
    const { lands, radius, arc, spin, hurts } = WATCH.slices, last = n === 3, mark: Mark = last ? { shape: 'spot', x: round(this.x), z: round(this.z), radius: spin } : { shape: 'wedge', x: 0, z: 0, way: 0, radius, arc };
    this.warn(mark, lands[n]! - (lands[n - 1] ?? 0), m => { this.hurtIn(m, hurts[n]!, last ? 1.4 : 0.3); this.did(`slice${n}`, this, this.facing); if (!last) this.slice(n + 1); }, { turns: !last, swing: !last, shows: false });
  }
  private hour(n: number) {
    const { blades, shows, radius, hurts, hands } = WATCH.clock, { way, side } = this.hand, at = n < blades ? n : 2 * blades - 1 - n, many = this.of(hands);
    for (let i = 0; i < many; i++) this.warn({ shape: 'wedge', x: round(this.x), z: round(this.z), way: round(way + side * at * TAU / blades + i * Math.PI), radius, arc: Math.PI / blades }, shows, m => { this.hurtIn(m, hurts, 0.6); if ('way' in m) this.did('hour', this, m.way); });
  }
  /** Straight at somebody, whom nobody should stand behind: shows for `aims`, and then he is through. */
  private straight(n: number, { aims, runs, every, long, wide, hurts }: { aims: number; runs: number; every: number; long: number; wide: number; hurts: number }, did: string, push: number) {
    if (this.begun === n && this.at(n * every + 0.05)) {
      this.begun++; this.pick(); if (this.target) this.facing = wayTo(this, this.target);
      this.warn({ shape: 'lane', x: round(this.x), z: round(this.z), way: round(this.facing), long, wide }, aims + runs * 0.4 - 0.05, m => this.hurtIn(m, hurts, push), { look: 'slash' });
    }
    if (this.at(n * every + aims)) { this.did(did, this, this.facing); this.fly(ahead(this, this.facing, long - 1), runs, long - 1); }
  }

  // ---- The spear ----
  /** Which way the first rows fly. */
  private across = 0;
  private thrust(n: number) {
    const { lands, long, wide, radius, arc, hurts } = WATCH.thrusts, last = n === 3;
    this.warn(last ? { shape: 'wedge', x: 0, z: 0, way: 0, radius, arc } : { shape: 'lane', x: 0, z: 0, way: 0, long, wide }, lands[n]! - (lands[n - 1] ?? 0), m => { this.hurtIn(m, hurts[n]!, last ? 1.2 : 0.3); this.did(last ? 'sweeps' : 'thrust', this, this.facing); if (!last) this.thrust(n + 1); }, { turns: true, swing: true, shows: false });
  }
  /** Rows of spears over everything. The next ones fly where these don't, and after two of them from the side. */
  private row(n: number, shows: number) {
    const { many, apart, wide, long, hurts } = WATCH.rows, way = round(this.across + (this.stage > 1 ? Math.floor(n / 2) : 0) * Math.PI / 2), hit = new Set<Player>(), off = (n % 2) * apart / 2;
    for (let i = 0; i < many; i++) {
      const at = ahead(ahead(this, way + Math.PI / 2, (i - (many - 1) / 2) * apart + off - apart / 4), way, -long / 2);
      this.warn({ shape: 'lane', x: round(at.x), z: round(at.z), way, long, wide }, shows, m => { for (const p of this.people) if (!hit.has(p) && isIn(m, p)) { hit.add(p); this.hurt(p, hurts, m, 0.4); } this.did('flies', m, way); }, { look: 'slash' });
    }
  }

  // ---- The shield ----
  private bash(n: number) {
    const { lands, radius, arc, hurts, push } = WATCH.bashes;
    this.warn({ shape: 'wedge', x: 0, z: 0, way: 0, radius: radius[n]!, arc: arc[n]! }, lands[n]! - (lands[n - 1] ?? 0), m => { this.hurtIn(m, hurts[n]!, push[n]!); this.did(`bash${n}`, this, this.facing); if (n < 2) this.bash(n + 1); }, { turns: true, swing: true, shows: n === 2 });
  }
  private burn(inside: boolean, shows: number) {
    const { radius, near, bursts, hurts } = WATCH.closes, at = { x: round(this.x), z: round(this.z) };
    this.warn(inside ? { shape: 'ring', ...at, radius, rocks: [], safe: [{ ...at, radius: near }] } : { shape: 'spot', ...at, radius: bursts }, shows, m => { this.hurtIn(m, hurts, inside ? 0.4 : 1.6); this.did(inside ? 'burns' : 'bursts', this); }, { look: inside ? 'hole' : '' });
  }

  // ---- Beaten, and what fun that was ----
  protected override revives() {
    if (this.stage >= 3) return false;
    this.call(true); this.begin('kneels'); this.did('falls');
    return true;
  }
  /** What everybody has to dodge always comes, however fast people fill his bar. */
  protected override get steady() { return this.act === MOVES[this.weapon].big || this.act === 'draws'; }
  /** What fills a part of his bar, however long it is, does half of it, as with the last Seamantis. */
  protected override shake(part: number) { super.shake(part * GUARD.sparks); }
  protected override get untouched() { return this.act === 'kneels' || this.act === 'rises'; }

  protected run(now: number) {
    const { back, draws, pounces, pounds, bounds, quakes, shots, hops, vaults, rains, slices, dashes, clock, thrusts, leaps, rows, bashes, charges, closes } = WATCH;
    const { act } = this;
    switch (act) {
      case 'stalks': this.stalks(now); break;
      case 'draws': this.look(0.1); if (now >= draws.lasts) this.done(); break;
      case 'kneels':
        if (now > back.lies) this.health = Math.min(this.full, round(Math.max(this.health, this.full * (now - back.lies) / (back.whole - back.lies))));
        if (now >= back.whole) { this.health = this.full; this.stage++; this.weapon = this.other(this.weapon); this.begin('rises'); this.did('rises'); }
        break;
      case 'rises': this.look(0.1); if (now >= back.rises) this.done(); break;
      case 'pounds': {
        const next = pounds.lands.findIndex(t => now < t), left = next < 0 ? 0 : pounds.lands[next]! - now;
        if (next >= 0) { if (left > pounds.still) this.look(next === 2 ? 0.14 : 0.24); this.stepIn(left, pounds.steps[next]!); }
        // The weight of the hammer takes him along.
        const past = next > 0 ? now - pounds.lands[next - 1]! : -1;
        if (past > 0 && past < pounds.pulled && this.target && far(this, this.target) > 1.7) this.go(this.facing, pounds.pulls / pounds.pulled);
        if (now >= pounds.lands[2] + pounds.ends) this.done();
        break;
      }
      case 'pounces': {
        const { around, crouch, flies, most, ends, again } = pounces, { target } = this;
        this.look(0.3);
        if (target && this.at(crouch)) {
          const off = this.around * (around[0] + this.adventure.random() * (around[1] - around[0]));
          this.did('hop'); this.wait('pounces', again); this.fly(ahead(target, wayTo(target, this) + off, MOVES[this.weapon].reach * 0.68), flies, most);
        }
        if (this.at(crouch + flies)) this.did('hop');
        if (now >= crouch + flies + ends) this.begin('stalks');
        break;
      }
      case 'bounds': {
        const { crouch, flies, every, radius, hurts } = bounds, times = this.of(bounds.times), began = (this.begun - 1) * every;
        if (this.begun < times && this.at(this.begun * every + 0.05)) {
          this.pick(); const at = this.target ?? this, spot: Mark = { shape: 'spot', x: round(at.x), z: round(at.z), radius }; this.begun++; this.lands = spot;
          this.warn(spot, crouch + flies - 0.05, m => { this.hurtIn(m, hurts, 1.6, m); this.did('bump', m); });
        }
        if (this.begun && now < began + crouch) this.face(wayTo(this, this.lands), 0.3);
        if (this.begun && this.at(began + crouch)) { this.did('springs'); this.fly(this.lands, flies, 13); }
        if (now >= (times - 1) * every + crouch + flies + bounds.ends) this.done();
        break;
      }
      case 'quakes': {
        const { lands, radius, hurts, first, every } = quakes, waves = this.of(quakes.waves);
        if (this.at(0.05)) this.warn({ shape: 'spot', x: round(this.x), z: round(this.z), radius }, lands - 0.05, m => { this.hurtIn(m, hurts, 2); this.did('quake', this); });
        // The lines show as soon as the ground has stopped shaking, so that people see where to stand.
        if (this.begun < waves && this.at(this.begun ? lands + first + (this.begun - 1) * every + 0.05 : lands + 0.05)) { const n = this.begun++; this.wave(n, n ? every - 0.05 : first - 0.05); }
        if (now >= lands + first + (waves - 1) * every + quakes.ends) this.done();
        break;
      }
      case 'slices': case 'thrusts': case 'bashes': {
        const { lands, still, steps: walks, ends } = act === 'slices' ? slices : act === 'thrusts' ? thrusts : bashes, next = lands.findIndex(t => now < t), left = next < 0 ? 0 : lands[next]! - now;
        // All the way around needs no aim.
        if (next >= 0 && !(act === 'slices' && next === 3)) { if (left > still) this.look(0.26); this.stepIn(left, walks[next] ?? 0); }
        if (now >= lands.at(-1)! + ends) this.done();
        break;
      }
      case 'dashes': case 'charges': {
        const all = act === 'dashes' ? dashes : charges, times = this.of(all.times);
        for (let n = 0; n < times; n++) this.straight(n, all, act === 'dashes' ? 'dashed' : 'charged', act === 'dashes' ? 0.8 : 3);
        if (now >= (times - 1) * all.every + all.aims + all.runs + all.ends) this.done();
        break;
      }
      case 'clock': {
        const { blades, first, every: all, shows, rounds, turns } = clock, every = this.of(all), strikes = blades * this.of(rounds), lands = (n: number) => first + n * every + (n < blades ? 0 : turns);
        if (this.begun < strikes && this.at(Math.max(0.05, lands(this.begun) - shows))) this.hour(this.begun++);
        if (now >= lands(strikes - 1) + clock.ends) this.done();
        break;
      }
      case 'leaps': {
        const { crouch, flies, every, radius, hurts, shows } = leaps, times = this.of(leaps.times), began = (this.begun - 1) * every;
        if (this.begun < times && this.at(this.begun * every + 0.05)) {
          const near = this.people.filter(p => far(p, this) < 13), at = near.reduce<Player | null>((a, b) => (a && far(a, this) > far(b, this) ? a : b), null) ?? this.target ?? this, spot: Mark = { shape: 'spot', x: round(at.x), z: round(at.z), radius }; this.begun++; this.lands = spot;
          this.warn(spot, crouch + flies - 0.05, m => {
            this.hurtIn(m, hurts, 1.4, m); this.did('pierces', m);
            const { lines, long, wide, cracks } = leaps, many = this.of(lines), from = this.facing; this.lines(Array.from({ length: many }, (_, i) => from + i * TAU / many), { long, wide, hurts: cracks }, shows, () => this.did('splits', this, from));
          });
        }
        if (this.begun && now < began + crouch) this.face(wayTo(this, this.lands), 0.4);
        if (this.begun && this.at(began + crouch)) { this.did('springs'); this.fly(this.lands, flies, 13); }
        if (now >= (times - 1) * every + crouch + flies + shows + leaps.ends) this.done();
        break;
      }
      case 'rows': {
        const { first, every } = rows, waves = this.of(rows.waves);
        if (this.begun < waves && this.at(this.begun ? first + (this.begun - 1) * every + 0.05 : 0.05)) { const n = this.begun++; this.row(n, n ? every - 0.05 : first - 0.05); }
        if (now >= first + (waves - 1) * every + rows.ends) this.done();
        break;
      }
      case 'closes': {
        const { first, every } = closes, turns = this.of(closes.turns);
        if (this.begun < turns.length && this.at(this.begun ? first + (this.begun - 1) * every + 0.05 : 0.05)) { const n = this.begun++; this.burn(turns[n]!, n ? every - 0.05 : first - 0.05); }
        if (now >= first + (turns.length - 1) * every + closes.ends) this.done();
        break;
      }
      case 'shots': {
        const next = shots.lands.findIndex(t => now < t);
        if (next >= 0 && shots.lands[next]! - now > shots.still) this.look(0.3);
        if (now >= shots.lands.at(-1)! + shots.ends) { if (!onlyOf(this.adventure, this.kind) && !this.swaps && this.step < Math.min(this.bigAt, this.moveAt) && this.target && far(this, this.target) < hops.near) this.begin('hops'); else this.done(); }
        break;
      }
      case 'hops': {
        this.look(0.4);
        if (this.at(hops.crouch)) { this.did('hop'); this.fly(this.behind(hops.back), hops.flies, hops.back); }
        if (now >= hops.crouch + hops.flies + hops.ends) this.begin('shots');
        break;
      }
      case 'vaults': {
        const { crouch, flies, aims, again } = vaults, down = crouch + flies, more = this.stage > 1;
        if (this.at(crouch)) { this.did('springs'); this.fly(this.behind(vaults.back), flies, vaults.back); }
        this.look(0.35 * (now < down ? 1 : 0));
        if (this.at(down + 0.1)) this.volley(aims, false);
        if (more && this.at(down + 0.1 + aims + 0.05)) this.volley(again, true);
        if (now >= down + 0.1 + aims + (more ? again : 0) + vaults.ends) this.done();
        break;
      }
      case 'rains': {
        const { first, every, shows } = rains, times = this.of(rains.times);
        this.look(0.05);
        if (this.at(first - shows)) this.did('skyward');
        if (this.begun < times && this.at(first + this.begun * every - shows)) { this.begun++; this.drops(); }
        if (now >= first + (times - 1) * every + rains.ends) this.done();
        break;
      }
    }
  }
  /** Where he comes down. */
  private lands: Spot = { x: 0, z: 0 };
  protected override more() { const roams = this.act === 'home' ? this.roams.news : null; return { ...(roams && { roams, ...(isLight(roams) && { runs: true }) }), stage: this.stage, weapon: roams ? 'sword' : this.weapon, begun: this.begun, ...(this.act === 'clock' && { hand: [round(this.hand.way - this.facing), this.hand.side] }) }; }
}
