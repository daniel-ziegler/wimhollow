// The Knightshift: a ghost who still keeps watch over a city that is gone, tall and calm, with one straight sword. A duel in three stages, with two false deaths in it.
// 1: one sword and a lantern. 2: his hat comes off, and he has two swords. 3: midnight, with a clock of twelve blades behind him.
// Between two stages he kneels, and two watchmen guard him while his health comes back: the sooner they fall, the less he gets.
// He waits behind the storm doors at the end of the Night Watch (features/late.ts), and in the combat lab (/?test=knightshift).
import { earlyHarm, LATE_XP, warnEarly } from '../late';
import type { Player } from '../../world';
import { WALK_SPEED } from '../../config';
import { addFoe, removeFoe, type Foe } from '../combat';
import { far, round } from '../../numbers';
import { onlyOf } from '../one-attack';
import { CHASE, healthFor } from './alike';
import { BOSS, Boss, seconds, steps } from './boss';
import { ahead, isIn, wayTo, type Rock, type Spot } from './marks';

/** Everything to tune about his fight, in seconds and tiles. */
export const WATCH = {
  health: 9200, radius: 0.75, body: 0.5, pace: 0.8, stagger: 270,
  /** Three cuts, each with a step toward you. The third is held high for longer than anybody expects, and is the heavy one.
   * lands: when each lands. still: for how long before each he no longer turns. steps: how far he comes closer before each. */
  cuts: { lands: [0.65, 1.1, 2.15], still: 0.15, steps: [1.1, 1.1, 1.8], radius: [3, 3, 3.6], arc: [1.2, 1.2, 0.75], hurts: [24, 24, 42], ends: 0.7 },
  /** He holds his sword across his chest, from `up` to `down`. The first blow only rings on it. One more, and he strikes back at whoever it was. If nobody does, he lowers it and is open for a while. */
  guard: { up: 0.4, down: 2.3, lasts: 3.1, warns: 1, again: 7 },
  /** Straight at whoever hit his guard. */
  answer: { lands: 0.42, ends: 0.6, long: 4.6, wide: 0.55, runs: 2.6, hurts: 38 },
  /** From further away: he draws the sword back and is there in one stride. */
  lunge: { aims: 0.6, lands: 0.85, ends: 0.65, long: 7, wide: 0.6, runs: 5, hurts: 34, again: 4 },
  /** How long one stride of a lunge or an answer takes. */
  stride: 0.16,
  /** How much harder each stage hits, and how much harder he hits two, three, and four or more people, who have healing and shields. */
  harder: [1.05, 1.12, 1.18], group: [1, 1.45, 2.2, 2.5],
  /** With fewer than four people it has only this share of its health, because they lack a tank or somebody who heals. */
  few: [0.6, 0.7, 1, 1],

  /** He falls, and it is quiet until `lies`. Then his watchmen come, and his health comes back until they are beaten, or until it is all there after `fills` more. least: this share he has in any case.
   * turns: when he changes, after he began to get up. */
  back: { lies: 1.8, fills: 24, least: 0.45, turns: 0.7, rises: 1.7 },
  /** One of the two watchmen, with a straight spear. They aim, thrust and rest. health: for someone alone. */
  man: { health: 300, radius: 0.5, apart: 2.3, comes: 0.8, speed: 2.7, sees: 2.8, aims: 0.75, rests: 1.1, long: 3.4, wide: 0.45, hurts: 22 },

  /** Stage 2: four quick cuts, left and right in turn, and then both swords at once. */
  flurry: { lands: [0.6, 0.92, 1.24, 1.56, 2.45], steps: [0.9, 0.7, 0.7, 0.7, 1.6], radius: [3, 3, 3, 3, 3.7], arc: [1.15, 1.15, 1.15, 1.15, 1.5], hurts: [17, 17, 17, 17, 44], still: 0.13, ends: 0.75 },
  /** Straight through people, again and again, each time at somebody. every: from one to the next. crosses: how long one takes. */
  dash: { first: 0.75, every: 0.8, still: 0.16, crosses: 0.2, times: [0, 3, 4], long: 6.5, wide: 0.7, hurts: 30, ends: 0.8, again: 7 },

  /** Stage 3: the blades of the clock strike one after another around him, and each part of the ring is safe once it was struck. Once he is weak there are two hands, across from each other. shows: how long each one shows before. */
  clock: { blades: 12, first: 1.2, every: 0.27, shows: 1.05, radius: 8.5, hurts: 34, ends: 0.8, again: 14 },
  /** All twelve at once, with gaps between them, and then into the gaps. */
  strokes: { first: 1.2, every: 0.85, times: 2, weak: 1, long: 9, wide: 0.3, hurts: 36, ends: 0.7, again: 10 },
  /** Blades fall from above on somebody after another. */
  blades: { first: 0.95, every: 0.42, shows: 0.9, times: 5, more: 1, radius: 1.45, hurts: 30, ends: 0.7, again: 9 },
} as const;
/** from: the stage that the next fight begins with, for the buttons of the lab. */
export const SHIFT = { from: 1 };
/** The first stage in which he does something. */
const STAGE_OF: Readonly<Record<string, number>> = { flurry: 2, dash: 2, clock: 3, strokes: 3, blades: 3 };
/** 1 to 3. */
const stageNow = (stage: number) => Math.min(3, Math.max(1, Math.round(stage)));
const TWELFTH = Math.PI * 2 / WATCH.clock.blades;

export type ManAct = 'comes' | 'walks' | 'aims' | 'rests';
interface Man extends Spot { id: number; facing: number; health: number; act: ManAct; age: number; foe: Foe }

export class Knightshift extends Boss {
  readonly kind = 'knightshift';
  readonly name = 'The Knightshift';
  readonly alone = WATCH.health; readonly radius = WATCH.radius; readonly body = WATCH.body;
  protected override readonly pace = WATCH.pace; protected override readonly bar = WATCH.stagger;
  /** Nothing wakes him yet but the lab. */
  protected readonly key = null;
  protected lockedFor() { return 'He doesn’t look up.'; }
  protected readonly gift = null;
  protected override readonly late = 'knightshift';
  protected override readonly xp = LATE_XP.knightshift;
  /** 1, 2 or 3. */
  stage = 1;
  private men: Man[] = []; private nextMan = 1;
  /** How many cuts, dashes or strikes of this attack have begun. */
  private begun = 0;
  /** Which way the first blade of the clock points, and which way around it goes. */
  private hand = { way: 0, side: 1 };
  /** How many blows his guard has stopped since he raised it. */
  private rung = 0;

  /** Between his attacks he goes after whoever he is angriest at, as every harder boss does. */
  protected override firmFor(here: readonly Player[]) { return WATCH.few[Math.min(4, Math.max(1, here.length)) - 1]!; }
  protected override get chases() { return CHASE.on; }
  private get holds() { return this.act === 'guard' && this.now >= WATCH.guard.up && this.now < WATCH.guard.down; }

  protected override wakes() { warnEarly(this.adventure, this.here.filter(p => far(p, this) < BOSS.sees), this.name); const only = onlyOf(this.adventure, this.kind); this.stage = only ? STAGE_OF[only] ?? 1 : stageNow(SHIFT.from); }
  /** It is the last time that he falls. */
  override dazes() { this.stage = 3; return super.dazes(); }
  protected override hurt(p: Player, damage: number, from: Spot, push: number) { return super.hurt(p, Math.round(damage * earlyHarm(this.adventure, p) * WATCH.harder[this.stage - 1]! * WATCH.group[Math.min(4, Math.max(1, this.crowd)) - 1]!), from, push); }
  protected override get light() { return this.crossing; }
  /** In the middle of a dash. */
  private get crossing() { const { first, every, crosses } = WATCH.dash, last = first + (this.begun - 1) * every; return this.act === 'dash' && this.begun > 0 && this.now > last && this.now <= last + crosses; }

  protected choices(away: number): Record<string, number> {
    const { clock } = WATCH;
    if (this.stage > 1) {
      const last = this.stage === 3, near = away < clock.radius - 1;
      return {
        flurry: away < 4.2 ? 5 : 0, dash: away > 2 && away < 9 && this.isReady('dash') ? 5 : 0, guard: !last && away < 4.5 && this.isReady('guard') ? 2 : 0,
        clock: last && near && this.isReady('clock') ? 7 : 0, strokes: last && near && this.isReady('strokes') ? 5 : 0, blades: last && this.isReady('blades') ? 4 : 0, lunge: 0,
      };
    }
    return { cuts: away < 4 ? 5 : 0, guard: away < 4.5 && this.isReady('guard') ? 3 : 0, lunge: away > 3.4 && away < WATCH.lunge.long && this.isReady('lunge') ? 5 : 0 };
  }

  protected override begins(act: string) {
    const { guard, lunge, answer, dash, clock, strokes, blades } = WATCH;
    this.begun = 0;
    // Everybody else has to begin with his first stage.
    if (act === 'home') this.stage = 1;
    if (act === 'flurry') this.slash(0);
    if (act === 'dash') { this.wait(act, dash.again); this.aims(dash.first); }
    if (act === 'strokes') this.wait(act, strokes.again);
    if (act === 'blades') this.wait(act, blades.again);
    // The first blade is across from whoever he looks at, so that everyone sees it come.
    if (act === 'clock') { this.wait(act, clock.again); this.hand = { way: round((this.target ? wayTo(this, this.target) : this.facing) + Math.PI), side: this.adventure.random() < 0.5 ? -1 : 1 }; }
    if (act === 'cuts') this.cut(0);
    if (act === 'guard') { this.rung = 0; this.wait(act, guard.again); }
    if (act === 'lunge') { this.wait(act, lunge.again); this.thrust(lunge); }
    if (act === 'answer') { if (this.target) this.facing = wayTo(this, this.target); this.thrust(answer); }
  }
  /** The next of the three. */
  private cut(n: number) {
    const { lands, radius, arc, hurts } = WATCH.cuts;
    this.warn({ shape: 'wedge', x: 0, z: 0, way: 0, radius: radius[n]!, arc: arc[n]! }, lands[n]! - (lands[n - 1] ?? 0), m => {
      this.hurtIn(m, hurts[n]!, n === 2 ? 2 : 0.3); this.did(`cut${n}`, this, this.facing);
      if (n < 2) this.cut(n + 1);
    }, { turns: true });
  }
  /** The next one of his cuts with two swords. */
  private slash(n: number) {
    const { lands, radius, arc, hurts } = WATCH.flurry;
    this.warn({ shape: 'wedge', x: 0, z: 0, way: 0, radius: radius[n]!, arc: arc[n]! }, lands[n]! - (lands[n - 1] ?? 0), m => {
      this.hurtIn(m, hurts[n]!, n === 4 ? 2 : 0.2); this.did(n === 4 ? 'cross' : `slash${n % 2}`, this, this.facing);
      if (n < 4) this.slash(n + 1);
    }, { turns: true });
  }
  /** The next dash, which starts in `lands` seconds. */
  private aims(lands: number) {
    const { long, wide, hurts, crosses } = WATCH.dash;
    this.warn({ shape: 'lane', x: 0, z: 0, way: 0, long, wide }, lands, m => {
      this.begun++; this.did('crosses', this, this.facing);
      this.warn(m, crosses * 0.5, there => this.hurtIn(there, hurts, 0.5), { shows: false });
    }, { turns: true, look: 'slash' });
  }
  private thrust({ lands, long, wide, hurts }: { lands: number; long: number; wide: number; hurts: number }) {
    this.warn({ shape: 'lane', x: 0, z: 0, way: 0, long, wide }, lands - WATCH.stride, m => {
      this.did('thrust', this, this.facing);
      // It hurts where the ground was red, and only once he gets there.
      this.warn(m, WATCH.stride * 0.7, there => this.hurtIn(there, hurts, 1.4), { shows: false });
    }, { turns: true, look: 'slash' });
  }
  /** One long stride straight ahead, `runs` tiles in the time that a stride has. He stops in front of people. */
  private stride(now: number, lands: number, runs: number) {
    if (now <= lands - WATCH.stride || now > lands) return;
    const tip = ahead(this, this.facing, WATCH.body + 0.6);
    if (!this.people.some(p => far(p, tip) < 0.7)) this.go(this.facing, runs / WATCH.stride);
  }

  /** What rings on his guard does nothing to him. Burns and the like go on. */
  protected override suffer(by: number, damage: number, stagger: number, thrown: boolean) {
    if (!this.holds || !stagger) { super.suffer(by, damage, stagger, thrown); return; }
    const from = this.adventure.players.get(by);
    this.tell({ t: 'hit', x: this.x, z: this.z, by, big: false, blocked: true, far: thrown, did: 0 });
    this.did('parry', this, from ? wayTo(this, from) : this.facing);
    if (this.rung++ < WATCH.guard.warns) return;
    if (from) this.target = from;
    this.begin('answer');
  }

  // ---- Down, but not beaten ----
  protected override revives() {
    if (this.stage >= 3) return false;
    this.call(true); this.begin('kneels'); this.did('falls');
    return true;
  }
  protected override get untouched() { return this.act === 'kneels' || this.act === 'rises'; }
  /** His health while he kneels, and whether that is over. */
  private mends(now: number) {
    const { lies, fills, least } = WATCH.back;
    if (this.at(lies)) { this.did('calls'); for (const s of [-1, 1]) this.man(s); }
    if (now <= lies) return;
    this.health = Math.min(this.full, round(this.health + this.full / steps(fills)));
    if (this.men.length && this.health < this.full) return;
    this.health = Math.max(this.health, round(this.full * least));
    this.dismiss(); this.stage++; this.begin('rises'); this.did('rises');
  }
  override get small(): readonly Rock[] { return this.men.map(({ x, z }) => ({ x, z, radius: WATCH.man.radius })); }
  private man(side: number) {
    const { adventure } = this, { health, radius, apart } = WATCH.man, beside = ahead(this, this.facing + side * 1.2, apart), spot = adventure.land.isFree(beside.x, beside.z, 0.4) ? beside : ahead(this, this.facing, side);
    const man: Man = { id: this.nextMan++, ...spot, facing: this.facing, health: healthFor(health, this.crowd, BOSS.group.more), act: 'comes', age: 0, foe: { get x() { return man.x; }, get z() { return man.z; }, get facing() { return man.facing; }, radius, hit: (player, damage, dir) => {
      if (man.act === 'comes' || !this.men.includes(man)) return;
      man.health = Math.max(0, man.health - damage); this.did('manhit', man, dir, player);
      if (!man.health) this.falls(man);
    } } };
    this.men.push(man); addFoe(adventure, man.foe);
  }
  private falls(man: Man) { removeFoe(this.adventure, man.foe); this.men = this.men.filter(m => m !== man); this.did('mangone', man); }
  private dismiss() { for (const m of [...this.men]) this.falls(m); }
  protected override ends() { this.dismiss(); }
  protected override always() { for (const m of [...this.men]) this.live(m); }
  private live(m: Man) {
    const { comes, speed, sees, aims, rests, long, wide, hurts } = WATCH.man, { land } = this.adventure, t = ++m.age, set = (act: ManAct) => { m.act = act; m.age = 0; };
    const [who] = this.people.sort((p, q) => far(p, m) - far(q, m)), way = who ? wayTo(m, who) : m.facing;
    switch (m.act) {
      case 'comes': if (t >= steps(comes)) set('walks'); return;
      case 'rests': if (t >= steps(rests)) set('walks'); return;
      case 'aims': if (t >= steps(aims)) set('rests'); return;
      case 'walks': {
        m.facing = way;
        if (!who) return;
        if (far(who, m) < sees) {
          set('aims');
          this.warn({ shape: 'lane', x: round(m.x), z: round(m.z), way: round(way), long, wide }, aims, at => { if (this.men.includes(m)) { this.hurtIn(at, hurts, 0.6, m); this.did('pokes', m, m.facing); } }, { loose: true, others: true, look: 'slash' });
          return;
        }
        // The two never stand in each other, or in him.
        let to = way;
        for (const o of [...this.men.filter(o => o !== m), this]) { const off = Math.atan2(Math.sin(wayTo(m, o) - to), Math.cos(wayTo(m, o) - to)); if (far(m, o) < 1.3 && Math.abs(off) < 1.4) to = wayTo(m, o) - Math.sign(off || 1) * 1.6; }
        land.walk(m, { dx: Math.sin(to) * speed / WALK_SPEED, dz: Math.cos(to) * speed / WALK_SPEED }, true);
      }
    }
  }

  // ---- The clock ----
  /** Which way blade `n` strikes. */
  private struck(n: number) { return round(this.hand.way + this.hand.side * n * TWELFTH); }
  private strikes(n: number) {
    const { shows, radius, hurts } = WATCH.clock;
    for (const half of this.weak ? [0, 6] : [0]) this.warn({ shape: 'wedge', x: round(this.x), z: round(this.z), way: this.struck(n + half), radius, arc: TWELFTH / 2 }, shows, m => { this.hurtIn(m, hurts, 0.4); if ('way' in m) this.did('tick', m, m.way); });
  }
  private stroke(n: number, shows: number) {
    const { long, wide, hurts } = WATCH.strokes, hit = new Set<Player>();
    for (let i = 0; i < 12; i++) this.warn({ shape: 'lane', x: round(this.x), z: round(this.z), way: round((i + (n % 2) / 2) * TWELFTH), long, wide }, shows, m => {
      // Close to him the lanes meet, and there one stroke hurts only once.
      for (const p of this.people) if (!hit.has(p) && isIn(m, p)) { hit.add(p); this.hurt(p, hurts, this, 0.6); }
      if (!i) this.did('stroke', this, round((n % 2) / 2 * TWELFTH));
    }, { look: 'slash' });
  }

  protected run(now: number) {
    const { cuts, guard, answer, lunge, back, flurry, dash, clock, strokes, blades } = WATCH;
    switch (this.act) {
      case 'kneels': this.mends(now); break;
      case 'rises': this.look(0.1); if (now >= back.rises) this.done(0); break;
      case 'flurry': {
        const next = flurry.lands.findIndex(t => now < t), left = next < 0 ? 0 : flurry.lands[next]! - now;
        if (next >= 0 && left > flurry.still) this.look(next === 4 ? 0.12 : 0.2);
        if (next >= 0 && left > 0.03 && left < 0.21 && this.target && far(this, this.target) > 1.6) this.go(this.facing, flurry.steps[next]! / 0.18);
        if (now >= flurry.lands[4] + flurry.ends) this.done();
        break;
      }
      case 'dash': {
        const { first, every, still, crosses, long, ends } = dash, times = dash.times[this.stage - 1]! + (this.weak ? 1 : 0), next = first + this.begun * every;
        if (this.crossing) this.go(this.facing, long / crosses);
        // He is through, turns around, and takes aim at somebody again.
        else if (this.begun && this.begun < times && this.at(first + (this.begun - 1) * every + crosses + 0.05)) { this.pick(); this.look(9); this.aims(every - crosses - 0.05); }
        else if (this.begun < times && now < next - still) this.look(0.3);
        if (now >= first + (times - 1) * every + crosses + ends) this.done();
        break;
      }
      case 'clock':
        if (this.begun < clock.blades && this.at(clock.first + this.begun * clock.every - clock.shows)) this.strikes(this.begun++);
        if (now >= clock.first + (clock.blades - 1) * clock.every + clock.ends) this.done();
        break;
      case 'strokes': {
        const times = strokes.times + (this.weak ? strokes.weak : 0);
        // Each shows once the one before has struck.
        if (this.begun < times && this.at(this.begun ? strokes.first + (this.begun - 1) * strokes.every + 0.05 : 0.05)) { const n = this.begun++; this.stroke(n, n ? strokes.every - 0.05 : strokes.first - 0.05); }
        if (now >= strokes.first + (times - 1) * strokes.every + strokes.ends) this.done();
        break;
      }
      case 'blades': {
        const times = blades.times + (this.people.length - 1) * blades.more;
        this.look(0.1);
        if (this.begun < times && this.at(blades.first + this.begun * blades.every - blades.shows)) {
          this.pick(); const at = this.target ?? this; this.begun++;
          this.warn({ shape: 'spot', x: round(at.x), z: round(at.z), radius: blades.radius }, blades.shows, m => { this.hurtIn(m, blades.hurts, 0.4, m); this.did('blade', m); });
        }
        if (now >= blades.first + (times - 1) * blades.every + blades.ends) this.done();
        break;
      }
      case 'cuts': {
        const next = cuts.lands.findIndex(t => now < t), left = next < 0 ? 0 : cuts.lands[next]! - now;
        if (next >= 0 && left > cuts.still) this.look(next === 2 ? 0.12 : 0.2);
        // He steps into each cut, and never through anybody.
        if (next >= 0 && left > 0.05 && left < 0.25 && this.target && far(this, this.target) > 1.6) this.go(this.facing, cuts.steps[next]! / 0.2);
        if (now >= cuts.lands[2] + cuts.ends) this.done();
        break;
      }
      case 'guard': this.look(0.16); if (now >= guard.lasts) this.done(); break;
      case 'answer': this.stride(now, answer.lands, answer.runs); if (now >= answer.lands + answer.ends) this.done(); break;
      case 'lunge': if (now < lunge.aims) this.look(0.25); this.stride(now, lunge.lands, lunge.runs); if (now >= lunge.lands + lunge.ends) this.done(); break;
    }
  }
  /** Whether his guard is up, for how he holds his sword, and how many blows it took. */
  protected override more() { 
    const { act, begun, hand } = this;
    return { holds: this.holds, rung: this.rung, stage: this.stage, begun, runs: this.crossing, hand: act === 'clock' ? [hand.way, hand.side] : null, men: this.men.map(m => ({ id: m.id, x: round(m.x), z: round(m.z), facing: round(m.facing), act: m.act, age: round(seconds(m.age)) })) };
  }
}
