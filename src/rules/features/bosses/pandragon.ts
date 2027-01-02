// The Pandragon: half dragon, half red panda, as big as a house, and very cross that somebody woke it. It fights with its weight, with the wind that it blows, and with whatever lies and grows around it.
// It took the place of the Snufferer, whose id it keeps, because worlds have saved that: `snufferer` in the code is the Pandragon.
// One health bar. 1: just woken, on four paws. 2, from two thirds of its health: up on its hind legs, both arms raised, to look big. 3, from one third: in bloom, and in the air.
// Its front is for the tank, its tail for whoever stands behind it, and its sides are safe. What it does to whoever it is after shows nothing on the ground: its body says it. What comes
// for everybody shows in the ground itself and never as a red shape: grass and air that it breathes in, shadows, turf that trembles, and leaves (client/view/features/panda-signs.ts). Each stage has big attacks on everybody that always go the same way, which people learn.
// From the second stage on it gets hungry now and then: small red pandas run to it with snacks, and each that gets there makes it a good deal healthier. If none does, it sulks, and everybody can hit it.
// It waits behind the storm doors in the far south (features/late.ts), and in the combat lab (/?test=pandragon).
import { earlyHarm, LATE_XP, warnEarly } from '../late';
import type { Player } from '../../world';
import { addFoe, removeFoe, type Foe } from '../combat';
import { far, round } from '../../numbers';
import { moveBy } from '../crag-moves';
import { onlyOf } from '../one-attack';
import { goOn, GUARD, healthFor } from './alike';
import { BOSS, Boss, seconds, steps } from './boss';
import { ahead, isIn, wayTo, type Mark, type Rock, type Spot } from './marks';

const TAU = Math.PI * 2;
/** Everything to tune about its fight, in seconds and tiles. What has three numbers is for its three stages. */
export const PANDA = {
  health: 13100, radius: 2.1, body: 1.3, stagger: 1800,
  /** The share of its health at which the second and the third stage begin. */
  stages: [2 / 3, 1 / 3],
  walks: { speed: [2.9, 2.6, 3.4], far: 8, hurries: 5.2, rests: 0.35 },
  /** From the end of one big attack to the next, and from one sudden move to the next. In between it hits whoever it is after. first: how long after a stage began. */
  big: { first: 5.5, every: [9, 8.5, 8] }, moves: { first: 3, every: [9, 8.5, 7.5] },
  /** So many blows at whoever it is after come first after each big attack and after each sudden move, because they are what teaches people to stand beside it. waits: unless it can't reach anybody for so long. */
  between: { big: 2, move: 1, waits: 3 },
  /** How much more its hits at whoever it is after hurt than their numbers say. The tank and the healer have to hold that out. */
  firm: 1.5,
  /** How much harder each stage hits, and how much harder it hits two, three, and four or more people. */
  harder: [1, 1.1, 1.2], group: [1, 1.4, 2.4, 3.1],
  /** With fewer than four people it has only this share of its health, because they lack a tank or somebody who heals. */
  few: [0.6, 0.7, 1, 1],
  /** It rears up. turns: when it is what it becomes. */
  rears: { turns: 0.9, lasts: 2.4 },

  /** On four paws: one paw, the other, and then its tail whips around behind it, for whoever thought that it is safe there. */
  bats: { lands: [0.75, 1.35, 3], steps: [1.3, 1.3, 0], radius: [5.2, 5.2, 8.5], arc: [1, 1, 1.1], hurts: [40, 40, 62], ends: 0.85 },
  /** Low in front and its bottom in the air, it wiggles like a cat, and then it pounces on whoever it is after. */
  wiggles: { aims: 1.05, flies: 0.42, most: 7, radius: 3, hurts: 60, ends: 0.75 },
  /** On its hind legs: it claps its paws together, bumps everybody away with its belly, and comes down with both paws, far out in front. */
  swipes: { lands: [0.85, 1.75, 3.15], steps: [1.2, 2, 1.6], radius: [5.8, 4.9, 8.6], arc: [0.75, 1.1, 0.42], hurts: [44, 44, 76], push: [0.4, 2.2, 2], ends: 0.9 },
  /** In the air: it blows three quick puffs of wind and leaves, through everybody in the way, and then its tail whips around behind it. */
  lunges: { lands: [0.7, 1.15, 1.6, 3.2], long: 9.5, wide: 0.85, radius: 9, arc: 1.1, hurts: [34, 34, 34, 62], ends: 0.85 },
  /** Its tail goes straight up, and then flat down on the ground behind it, which blasts the air out far behind. */
  slaps: { lands: 1.5, radius: 11.5, arc: 0.36, hurts: 66, push: 3.4, ends: 0.9 },
  /** For how long before each of these it no longer turns, so that whoever walks gets out of it. */
  still: 0.3,

  /** It curls up, rocks back, and rolls over somebody. long: exactly one turn of its curled body, so that it never skids. parts: in how many pieces that hurts, each as it gets there. */
  rolls: { aims: 1.15, runs: 1.15, every: 2.75, times: 2, long: 15.14, wide: 1.65, hurts: 44, push: 2.4, ends: 0.95, parts: 4 },
  /** It jumps with its arms spread and comes down on its belly, and then the ground around it leaps: in under it is bad, and so is right beside it. */
  flops: { crouch: 0.6, flies: 0.95, every: 2.75, times: 2, radius: 4.6, hurts: 54, push: 1.8, grows: { after: 0.95, radius: 9, hurts: 34 }, ends: 0.8 },
  /** It dives across the ground at one after another, and where it lands the ground leaps around it. */
  dives: { aims: 0.95, runs: 0.5, every: 1.75, times: 3, long: 14, wide: 1.6, hurts: 44, push: 1.6, bursts: { after: 0.7, radius: 3.8, hurts: 32 }, ends: 0.8 },

  /** It breathes in twice, which drags everybody closer, and its cheeks get round. Then it blows wind full of leaves, each time a third of the way further around: whoever steps to where it has just blown is safe. In later stages it goes back the way it came.
   * around: how many thirds from the first way each one goes. */
  blows: { breaths: [0.8, 1.45], drags: 1, reach: 13, first: 3.4, every: 1.5, around: [[0, 1, 2], [0, 1, 2, 1, 0], [0, 1, 2, 1, 0]], radius: 13.5, arc: 0.98, hurts: 60, push: 2.4, ends: 1.1 },
  /** It drums, and stars of wind fall on everybody, again and again: keep walking, and not into your friends. */
  sprouts: { first: 1.7, every: 0.45, shows: 0.95, times: [9, 11, 15], radius: 1.7, hurts: 27, ends: 0.8 },
  /** Both arms up, and down: the turf leaps in rings around it, always in the same order. ring: how far out each reaches. order: which ring comes when. */
  stomps: { first: 2.1, every: 1.05, rings: [4.8, 8.8, 13.5], order: [[0, 1, 2], [0, 1, 2, 1, 0], [1, 0, 2, 1, 0, 2]], hurts: 46, ends: 0.9 },
  /** It whips up a storm of leaves over the whole field, and only some places stay calm. There are fewer each time, and each is near one of the last. leaps: how far away at most. from, out: how far from it, so that everybody sees them all. */
  blooms: { rises: 1, first: 3.6, every: 2.7, flowers: [3, 2, 1], safe: 2.4, from: 3.5, out: 7.5, leaps: 7, radius: 17, hurts: 78, ends: 1 },

  /** It is hungry: it sits down and calls, and small red pandas come running with snacks. first: how long after the second stage began, and every: from the end of one meal to the next. */
  hungry: { first: 5, every: [0, 38, 34], calls: 0.9, most: [3, 3, 4, 5], gives: 0.07, /** How long it chews on the last. */ chews: 1, longest: 14 },
  /** One of them. from: how far away it comes out of the bushes. */
  snacker: { health: 32, radius: 0.6, from: 12.5, comes: 0.5, speed: 1.75 },
  /** No snack at all: it lies there and sulks, and nothing protects it. */
  sulks: 5,
} as const;
/** from: the stage that the next fight begins with, for the buttons of the lab. */
export const NAP = { from: 1 };
/** Which big attacks each stage has, in turn. */
export const BIGS = [['blows', 'sprouts'], ['stomps', 'blows'], ['blooms', 'stomps', 'sprouts']] as const;
/** What it does to whoever it is after in each stage, in turn. */
export const HITS = [['bats', 'wiggles', 'slaps'], ['swipes', 'slaps'], ['lunges', 'slaps']] as const, LEAPS = ['rolls', 'flops', 'dives'] as const;
const REACH = [4.2, 4.4, 6.5];
/** The first stage in which it does something. */
const STAGE_OF: Readonly<Record<string, number>> = { swipes: 2, flops: 2, stomps: 2, hungry: 2, lunges: 3, dives: 3, blooms: 3 };
/** How far a roll is, by how much of its time is over, and the other way around. */
const eased = (t: number) => t * t * (3 - 2 * t), whenAt = (gone: number) => 0.5 - Math.sin(Math.asin(1 - 2 * gone) / 3);
const everyHit: ReadonlySet<string> = new Set(HITS.flat());
const everyBig: ReadonlySet<string> = new Set(BIGS.flat());

export interface Snacker extends Spot { id: number; facing: number; health: number; age: number; foe: Foe }

export class Pandragon extends Boss {
  readonly kind = 'snufferer';
  readonly name = 'The Pandragon';
  readonly alone = PANDA.health; readonly radius = PANDA.radius; readonly body = PANDA.body;
  protected override readonly pace = 1; protected override readonly bar = PANDA.stagger;
  protected override readonly stuns: ReadonlySet<string> = new Set(['stunned', 'sulks']);
  /** Nothing wakes it but somebody who comes close. */
  protected readonly key = null;
  protected lockedFor() { return 'It snores.'; }
  protected readonly gift = null;
  protected override readonly late = 'snufferer';
  protected override readonly speaks = false;
  protected override readonly xp = LATE_XP.snufferer;
  /** 1, 2 or 3. */
  stage = 1;
  private snackers: Snacker[] = []; private next = 1; /** How many snacks it got in this meal. */ private eaten = 0;
  /** How many blows of this attack have begun, which way the first goes, and which way around. */
  private begun = 0; private way = 0; private side = 1;
  /** When the next big attack, move and meal come, and how many big ones it did in this stage. */
  private bigAt = 0; private moveAt = 0; private mealAt = Infinity; private bigs = 0; private hits = 0; /** How many blows are still to come before anything bigger. */ private owes = 0; /** A sudden move comes before the next big attack, so that neither crowds out the other. */ private leapsNext = true;
  /** The places that stay calm in its storm. */
  private flowers: Spot[] = [];
  private lands: Spot = { x: 0, z: 0 };

  private of<T>(all: readonly T[]) { return all[this.stage - 1]!; }
  protected override firmFor(here: readonly Player[]) { return PANDA.few[Math.min(4, Math.max(1, here.length)) - 1]!; }
  /** It goes after people in its own way, see `stalks`. */
  protected override get chases() { return false; }
  protected override get light() { return this.flight !== null; }
  protected override get untouched() { return this.act === 'rears'; }
  /** What everybody has to dodge always comes, however fast people fill its bar. So does its meal. */
  protected override get steady() { return everyBig.has(this.act) || this.act === 'hungry' || this.act === 'rears'; }
  protected override get lies() { return this.act === 'sulks' ? PANDA.sulks : GUARD.stunned; }
  /** What fills a part of its bar, however long it is, does half of it, as with the other late ones. */
  protected override shake(part: number) { super.shake(part * 0.5); }
  protected override wakes() {
    warnEarly(this.adventure, this.here.filter(p => far(p, this) < BOSS.sees), this.name);
    const only = onlyOf(this.adventure, this.kind);
    this.stage = only ? STAGE_OF[only] ?? 1 : Math.min(3, Math.max(1, Math.round(NAP.from)));
    // Begun with a later stage, it has only the health that it would have by then.
    this.starts = this.stage > 1 && !only ? PANDA.stages[this.stage - 2]! : 1;
    this.plans();
  }
  private starts = 1;
  /** The stage has begun: when its first attacks come. */
  private plans() {
    this.bigs = 0; this.owes = 0; this.leapsNext = true; this.bigAt = this.step + steps(PANDA.big.first); this.moveAt = this.step + steps(PANDA.moves.first);
    this.mealAt = this.stage > 1 ? this.step + steps(this.stage === 2 ? PANDA.hungry.first : PANDA.hungry.every[2] / 2) : Infinity;
  }
  override dazes() { this.stage = 3; return super.dazes(); }
  protected override hurt(p: Player, damage: number, from: Spot, push: number) {
    const firm = everyHit.has(this.act) ? PANDA.firm : 1;
    return super.hurt(p, Math.round(damage * firm * earlyHarm(this.adventure, p) * this.of(PANDA.harder) * PANDA.group[Math.min(4, Math.max(1, this.crowd)) - 1]!), from, push);
  }

  protected choices(): Record<string, number> { return { stalks: 1 }; }
  /** After everything that it does it goes after somebody again. */
  protected override done() {
    if (everyBig.has(this.act)) { this.bigAt = this.step + steps(this.of(PANDA.big.every)); this.moveAt = Math.max(this.moveAt, this.step + steps(2)); }
    if (onlyOf(this.adventure, this.kind)) super.done(2); else this.begin('stalks');
  }
  protected override begins(act: string) {
    this.begun = 0;
    // Everybody else has to begin with its first stage.
    if (act === 'home') { this.stage = 1; this.flowers = []; }
    if (act === 'rise' && this.starts < 1) { this.health = round(this.full * this.starts); this.starts = 1; }
    if (everyBig.has(act)) { this.bigs++; this.owes = PANDA.between.big; this.leapsNext = true; this.bigAt = Infinity; this.side = this.adventure.random() < 0.5 ? -1 : 1; }
    if ((LEAPS as readonly string[]).includes(act)) { this.owes = PANDA.between.move; this.leapsNext = false; this.moveAt = this.step + steps(this.of(PANDA.moves.every)); }
    if (act === 'hungry') { this.mealAt = Infinity; this.eaten = 0; }
    if (everyHit.has(act)) { this.hits++; this.owes--; }
    if (act === 'bats' || act === 'swipes') this.bat(act, 0);
    if (act === 'lunges') this.lunge(0);
    if (act === 'slaps') { const { lands, radius, arc, hurts, push } = PANDA.slaps; this.warn({ shape: 'wedge', x: 0, z: 0, way: Math.PI, radius, arc }, lands, m => { this.hurtIn(m, hurts, push); this.did('slap', this, 'way' in m ? m.way : this.facing); }, { turns: true, swing: true, shows: false }); }
    if (act === 'blooms') this.flowers = [];
    if (act !== 'hungry') this.dismiss();
  }

  // ---- After somebody ----
  private stalks(now: number) {
    const { walks } = PANDA, who = this.goal();
    if (!who) { this.last = ''; this.begin('wait'); return; }
    this.target = who; this.look(0.13);
    if (now < walks.rests) return;
    if (this.step >= this.mealAt) { this.begin('hungry'); return; }
    const free = this.owes <= 0 || now > steps(PANDA.between.waits);
    if (free && this.step >= this.bigAt && !(this.leapsNext && this.step >= this.moveAt)) { const all: readonly string[] = BIGS[this.stage - 1]!; this.begin(all[this.bigs % all.length]!); return; }
    if (free && this.step >= this.moveAt) { this.begin(this.of(LEAPS)); return; }
    const away = far(this, who), all: readonly string[] = this.of<readonly string[]>(HITS), next = all[this.hits % all.length]!;
    // It pounces from further away than it hits.
    if (away < (next === 'wiggles' ? PANDA.wiggles.most : this.of(REACH))) { this.begin(next); return; }
    this.go(this.toward(who), away > walks.far ? walks.hurries : this.of(walks.speed));
  }
  /** Steps along with a blow, and never through anybody. */
  private stepIn(left: number, long: number) { if (left > 0.05 && left < 0.3 && this.target && far(this, this.target) > this.body + 1.1) this.go(this.facing, long / 0.25); }
  private bat(act: 'bats' | 'swipes', n: number) {
    const { lands, radius, arc, hurts } = PANDA[act], tail = act === 'bats' && n === 2;
    this.warn({ shape: 'wedge', x: 0, z: 0, way: tail ? Math.PI : 0, radius: radius[n]!, arc: arc[n]! }, lands[n]! - (lands[n - 1] ?? 0), m => {
      this.hurtIn(m, hurts[n]!, act === 'swipes' ? PANDA.swipes.push[n]! : n === 2 ? 2 : 0.4); this.did(tail ? 'tail' : `${act}${n}`, this, 'way' in m ? m.way : this.facing);
      if (n < 2) this.bat(act, n + 1);
    }, { turns: true, swing: true, shows: false });
  }
  private lunge(n: number) {
    const { lands, long, wide, radius, arc, hurts } = PANDA.lunges, last = n === 3;
    this.warn(last ? { shape: 'wedge', x: 0, z: 0, way: Math.PI, radius, arc } : { shape: 'lane', x: 0, z: 0, way: 0, long, wide }, lands[n]! - (lands[n - 1] ?? 0), m => {
      this.hurtIn(m, hurts[n]!, last ? 2 : 0.4); this.did(last ? 'tail' : 'lunge', this, last && 'way' in m ? m.way : this.facing);
      if (!last) this.lunge(n + 1);
    }, { turns: true, swing: true, shows: false });
  }
  /** Something this heavy gets going slowly and stops slowly. Its dives and jumps are as fast all the way. */
  protected override glide(t: number) { return this.act === 'rolls' ? eased(t) : t; }
  /** Straight at somebody: shows for `aims`, and then it is through. parts: how many pieces of the way hurt one after the other, as it gets to them. */
  private straight(n: number, { aims, runs, every, long, wide, hurts, push, parts = 1 }: { aims: number; runs: number; every: number; long: number; wide: number; hurts: number; push: number; parts?: number }, did: string) {
    if (this.begun === n && this.at(n * every + 0.05)) {
      this.begun++; this.pick(); if (this.target) this.facing = wayTo(this, this.target);
      const way = round(this.facing), met = new Set<number>();
      for (let i = 0; i < parts; i++) {
        const from = ahead(this, way, long * i / parts);
        this.warn({ shape: 'lane', x: round(from.x), z: round(from.z), way, long: long / parts, wide }, aims + runs * (parts > 1 ? whenAt((i + 0.35) / parts) : 0.45) - 0.05, m => { for (const p of this.people) if (!met.has(p.id) && isIn(m, p)) { met.add(p.id); this.hurt(p, hurts, this, push); } }, { shows: false });
      }
    }
    if (this.at(n * every + aims)) { this.did(did, this, this.facing); this.fly(ahead(this, this.facing, long - 1), runs, long - 1); }
  }

  // ---- The big ones ----
  private blow(n: number, shows: number) {
    const { around, radius, arc, hurts, push } = PANDA.blows, way = round(this.way + this.side * this.of(around)[n]! * TAU / 3);
    this.warn({ shape: 'wedge', x: round(this.x), z: round(this.z), way, radius, arc }, shows, m => { this.facing = way; this.hurtIn(m, hurts, push); this.did('blows', this, way); }, { look: 'breath' });
  }
  private sprout() {
    const { shows, radius, hurts } = PANDA.sprouts, spots: Spot[] = [];
    // Two that lie in each other would only hurt twice.
    for (const p of this.people) if (far(p, this) < 18 && !spots.some(s => far(s, p) < radius * 0.8)) spots.push({ x: p.x, z: p.z });
    for (const s of spots) this.warn({ shape: 'spot', x: round(s.x), z: round(s.z), radius }, shows, m => { this.hurtIn(m, hurts, 0.3, m); this.did('sprout', m); }, { look: 'star' });
  }
  private ring(which: number, shows: number) {
    const { rings, hurts } = PANDA.stomps, at = { x: round(this.x), z: round(this.z) }, inner = rings[which - 1] ?? 0, radius = rings[which]!;
    this.warn(inner ? { shape: 'ring', ...at, radius, rocks: [], safe: [{ ...at, radius: inner }] } : { shape: 'spot', ...at, radius }, shows, m => { this.hurtIn(m, hurts, 0.4); this.did(`ring${which}`); }, { look: 'turf' });
  }
  /** The next calm places: the first ones around it, and the others where people can get to from one of the last. */
  private open(n: number, shows: number) {
    const { flowers, safe, from, out, leaps, radius, hurts } = PANDA.blooms, { land } = this.adventure, last = this.flowers, spots: Spot[] = [], turn = this.adventure.random() * TAU;
    const fits = (s: Spot, apart: number) => far(s, this) > from && far(s, this) < out && far(s, this.home) < BOSS.chase.reach - 3 && land.isFree(s.x, s.z, 0.8) && !spots.some(o => far(o, s) < apart);
    for (let tries = 0; tries < 80 && spots.length < flowers[n]!; tries++) {
      const base = last[tries % Math.max(1, last.length)], s = base ? ahead(base, this.adventure.random() * TAU, leaps * (0.65 + 0.35 * this.adventure.random())) : ahead(this, turn + (spots.length + this.adventure.random() * 0.4) * TAU / flowers[0], 5 + 2.5 * this.adventure.random());
      if (fits(s, 5) && !last.some(o => far(o, s) < safe * 1.7)) spots.push({ x: round(s.x), z: round(s.z) });
    }
    // With no room anywhere, whoever stands close to it is safe.
    if (!spots.length) spots.push(ahead(this, this.facing, 2.5));
    this.flowers = spots; this.did('opens');
    this.warn({ shape: 'ring', x: round(this.x), z: round(this.z), radius, rocks: [], safe: spots.map(s => ({ ...s, radius: safe })) }, shows, m => { this.hurtIn(m, hurts, 0.5); this.did('gale', this); }, { look: 'storm' });
  }

  // ---- Snacks ----
  override get small(): readonly Rock[] { return this.snackers.map(({ x, z }) => ({ x, z, radius: PANDA.snacker.radius })); }
  private calls() {
    const { hungry, snacker } = PANDA, { land } = this.adventure, many = hungry.most[Math.min(4, Math.max(1, this.crowd)) - 1]!, turn = this.adventure.random() * TAU;
    for (let i = 0; i < many; i++) {
      // From all around, so that the group has to split up.
      const way = turn + (i + this.adventure.random() * 0.3) * TAU / many;
      let long: number = snacker.from; while (long > 5 && !land.isFree(ahead(this, way, long).x, ahead(this, way, long).z, 0.4)) long -= 0.5;
      const s: Snacker = { id: this.next++, ...ahead(this, way, long), facing: way + Math.PI, health: healthFor(snacker.health, this.crowd, BOSS.group.more), age: 0, foe: { get x() { return s.x; }, get z() { return s.z; }, get facing() { return s.facing; }, radius: snacker.radius, hit: (player, damage, dir) => {
        if (!this.snackers.includes(s)) return;
        s.health = Math.max(0, s.health - damage); this.did('snackhit', s, dir, player);
        if (!s.health) this.goes(s, 'drops');
      } } };
      this.snackers.push(s); addFoe(this.adventure, s.foe);
    }
    this.did('calls');
  }
  /** It lets go of its snack and runs away, or it has handed it over. */
  private goes(s: Snacker, what: 'drops' | 'feeds' | 'leaves') { removeFoe(this.adventure, s.foe); this.snackers = this.snackers.filter(o => o !== s); this.did(what, s, s.facing); }
  private dismiss() { for (const s of [...this.snackers]) this.goes(s, 'leaves'); }
  protected override ends() { this.dismiss(); this.flowers = []; }
  protected override always() {
    const { snacker, hungry, stages } = PANDA;
    for (const s of [...this.snackers]) {
      s.age++; s.facing = wayTo(s, this);
      if (seconds(s.age) < snacker.comes) continue;
      goOn(this.adventure.land, s, s.facing, snacker.speed, 0.3, this.home, BOSS.chase.reach + 6, true);
      if (far(s, this) < this.body + 0.9) { this.eaten++; this.health = Math.min(this.full, round(this.health + this.full * hungry.gives)); this.goes(s, 'feeds'); }
    }
    // The next stage begins whatever it is doing.
    if (this.stage < 3 && !this.stunned && this.act !== 'rise' && this.act !== 'rears' && !onlyOf(this.adventure, this.kind) && this.health > 0 && this.health <= this.full * stages[this.stage - 1]! + 0.5) { this.call(true); this.ends(); this.stage++; this.plans(); this.begin('rears'); this.did('rears'); }
  }

  protected run(now: number) {
    const { rears, bats, swipes, lunges, still, rolls, flops, dives, blows, sprouts, stomps, blooms, hungry } = PANDA, { act } = this;
    switch (act) {
      case 'stalks': this.stalks(now); break;
      case 'rears': this.look(0.06); if (now >= rears.lasts) this.done(); break;
      case 'bats': case 'swipes': case 'lunges': {
        const { lands, ends } = PANDA[act], next = lands.findIndex(t => now < t), left = next < 0 ? 0 : lands[next]! - now, last = act !== 'swipes' && next === lands.length - 1;
        // Its tail goes where its back is, and that stays where it was.
        if (next >= 0 && !last) { if (left > still) this.look(0.2); if (act !== 'lunges') this.stepIn(left, (act === 'bats' ? bats : swipes).steps[next]!); }
        if (now >= (act === 'lunges' ? lunges : act === 'bats' ? bats : swipes).lands.at(-1)! + ends) this.done();
        break;
      }
      // It looks at whoever it is after until its tail is up, and then it holds still.
      case 'slaps': if (now < 0.7) this.look(0.12); if (now >= PANDA.slaps.lands + PANDA.slaps.ends) this.done(); break;
      case 'wiggles': {
        const { aims, flies, most, radius, hurts, ends } = PANDA.wiggles;
        if (now < aims - still) this.look(0.2);
        if (this.at(aims)) {
          // Its paws come down where somebody stood, and it a little before that.
          const gap = this.target ? Math.min(most, far(this, this.target)) : 3, to = this.fly(ahead(this, this.facing, Math.max(0, gap - 1.7)), flies, most), at = ahead(to, this.facing, 1.7);
          this.did('springs'); this.warn({ shape: 'spot', x: round(at.x), z: round(at.z), radius }, flies, m => { this.hurtIn(m, hurts, 0.8); this.did('pounced', m, this.facing); }, { swing: true, shows: false });
        }
        if (now >= aims + flies + ends) this.done();
        break;
      }
      case 'rolls': case 'dives': {
        const all = act === 'rolls' ? rolls : dives;
        for (let n = 0; n < all.times; n++) {
          this.straight(n, all, act === 'rolls' ? 'rolls' : 'dives');
          if (act === 'dives' && this.at(n * all.every + all.aims + all.runs)) { const { after, radius, hurts } = dives.bursts; this.did('landed'); this.warn({ shape: 'spot', x: round(this.x), z: round(this.z), radius }, after, m => { this.hurtIn(m, hurts, 0.6, m); this.did('burst', m); }, { loose: true, look: 'turf' }); }
        }
        if (now >= (all.times - 1) * all.every + all.aims + all.runs + (act === 'dives' ? dives.bursts.after : 0) + all.ends) this.done();
        break;
      }
      case 'flops': {
        const { crouch, flies, every, times, radius, hurts, push, grows, ends } = flops, began = (this.begun - 1) * every;
        if (this.begun < times && this.at(this.begun * every + 0.05)) {
          this.pick(); const at = this.target ?? this, spot: Mark = { shape: 'spot', x: round(at.x), z: round(at.z), radius }; this.begun++; this.lands = spot;
          this.warn(spot, crouch + flies - 0.05, m => {
            this.hurtIn(m, hurts, push, m); this.did('flop', m);
            const here = { x: round(this.x), z: round(this.z) };
            this.warn({ shape: 'ring', ...here, radius: grows.radius, rocks: [], safe: [{ ...here, radius }] }, grows.after, r => { this.hurtIn(r, grows.hurts, 0.4); this.did('grows', r); }, { look: 'turf' });
          }, { look: 'shade' });
        }
        if (this.begun && now < began + crouch) this.face(wayTo(this, this.lands), 0.3);
        if (this.begun && this.at(began + crouch)) { this.did('springs'); this.fly(this.lands, flies, 13); }
        if (now >= (times - 1) * every + crouch + flies + grows.after + ends) this.done();
        break;
      }
      case 'blows': {
        const { breaths, drags, reach, first, every, ends } = blows, times = this.of(blows.around).length;
        if (now < 1.1) this.look(0.12);
        for (const t of breaths) if (this.at(t)) { this.did('inhales'); for (const p of this.people) { const gap = far(p, this); if (gap < reach && gap > this.body + 1.4 && !p.dodge) moveBy(this.adventure, p, wayTo(p, this), Math.min(drags, gap - this.body - 1.2)); } }
        // The first way shows as soon as it has stopped turning, and each other once the one before is out.
        if (this.begun < times && this.at(this.begun ? first + (this.begun - 1) * every + 0.05 : 1.15)) { const n = this.begun++; if (!n) this.way = this.facing; this.blow(n, n ? every - 0.05 : first - 1.15); }
        if (now >= first + (times - 1) * every + ends) this.done();
        break;
      }
      case 'sprouts': {
        const { first, every, shows, ends } = sprouts, times = this.of(sprouts.times);
        this.look(0.05);
        if (this.at(0.6)) this.did('thumps');
        if (this.begun < times && this.at(first + this.begun * every - shows)) { this.begun++; this.sprout(); }
        if (now >= first + (times - 1) * every + ends) this.done();
        break;
      }
      case 'stomps': {
        const { first, every, ends } = stomps, order = this.of(stomps.order);
        if (this.begun < order.length && this.at(this.begun ? first + (this.begun - 1) * every + 0.05 : 0.6)) { const n = this.begun++; this.ring(order[n]!, n ? every - 0.05 : first - 0.6); }
        if (now >= first + (order.length - 1) * every + ends) this.done();
        break;
      }
      case 'blooms': {
        const { rises, first, every, flowers, ends } = blooms;
        if (this.begun < flowers.length && this.at(this.begun ? first + (this.begun - 1) * every + 0.05 : rises)) { const n = this.begun++; this.open(n, n ? every - 0.05 : first - rises); }
        if (this.at(first + (flowers.length - 1) * every + 0.05)) this.flowers = [];
        if (now >= first + (flowers.length - 1) * every + ends) this.done();
        break;
      }
      case 'hungry':
        if (this.at(hungry.calls)) { this.calls(); this.begun = 0; }
        if (now < hungry.calls + 0.1) break;
        // `begun` counts how long it has been without anybody on the way.
        if (now > hungry.longest) this.dismiss();
        if (this.snackers.length) { this.begun = 0; break; }
        if (++this.begun < steps(this.eaten ? hungry.chews : 0.5)) break;
        this.mealAt = this.step + steps(this.of(hungry.every));
        if (this.eaten) this.done(); else { this.stun('sulks'); this.did('sulks'); }
        break;
    }
  }
  protected override more() {
    const { act, begun, way, side, flowers, snackers } = this;
    return { stage: this.stage, begun, eaten: this.eaten, turn: act === 'blows' ? [round(way), side] : null, flowers: flowers.map(f => [f.x, f.z]), snackers: snackers.map(s => ({ id: s.id, x: round(s.x), z: round(s.z), facing: round(s.facing) })) };
  }
}
