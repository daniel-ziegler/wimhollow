// The Snufferer: a huge moth that gathers every light it finds, because it only ever wanted to be near one. Slow and heavy, and much of the fight is about lamps.
// 1: hunched under its folded wings, which look like a cloak. 2: the wings open. 3: its five lanterns burst, and it burns. Its ribs and its five lanterns are the same all along.
// Small moths carry lamps to it. A beaten one leaves its lamp on the ground, and when the Snufferer puts out all light, only whoever stands at such a lamp is safe.
// Between two stages it lies there and small moths feed it their light: the sooner they fall, the less health it gets back.
// Only in the combat lab (/?test=feel): no land has a place for it, and it drops nothing yet.
import type { Player } from '../../world';
import { WALK_SPEED } from '../../config';
import { addFoe, removeFoe, type Foe } from '../combat';
import { far, round } from '../../numbers';
import { onlyOf } from '../one-attack';
import { CHASE, healthFor } from './alike';
import { BOSS, Boss, seconds, steps } from './boss';
import { ahead, wayTo, type Rock, type Spot } from './marks';

/** Everything to tune about its fight, in seconds and tiles. */
export const SNUFF = {
  health: 4200, radius: 1.6, body: 1.25, pace: 0.8, stagger: 190,
  /** How much harder each stage hits, and how much harder it hits two, three, and four or more people. */
  harder: [1, 1.25, 1.5], group: [1, 1.3, 1.6, 2],
  /** One claw, the other, and then both come down in front of it. */
  claws: { lands: [0.8, 1.35, 2.45], steps: [1, 1, 1.4], still: 0.16, radius: 4.7, arc: 1.05, hurts: [24, 24, 44], slam: { ahead: 2.9, radius: 2.5 }, ends: 0.9 },
  /** Heavy dust falls off it onto one person after another. */
  scales: { first: 1.1, every: 0.45, shows: 1, times: 4, more: 1, radius: 1.5, hurts: 24, ends: 0.7, again: 8 },

  /** It calls small moths, and `dark` later it puts out the light. most: how many there are at once in each stage, and one more for every two people after the first. */
  calls: { comes: 0.9, ends: 1.5, most: [2, 2, 3], dark: 13, again: 22 },
  /** Everything goes dark, and whoever isn't at a lamp on the ground is hit hard. Lamps that saved somebody go out. */
  snuff: { lands: 3.4, reach: 16, hurts: 62, ends: 1 },
  /** What a beaten moth leaves: how far its light reaches, for how long it burns, and how many there are at most. */
  lamp: { radius: 1.9, lasts: 45, most: 5 },
  /** One small moth. It flutters up to people and shakes its dust at them. */
  moth: { health: 85, radius: 0.55, apart: 3.2, comes: 0.8, speed: 2.6, sees: 3.4, aims: 0.95, rests: 1.5, dust: 1.15, hurts: 14 },

  /** Stage 2: it beats its wings at people, and each gust carries them off. */
  beats: { first: 1.05, every: 0.95, shows: 0.9, times: [0, 3, 4], radius: 9, arc: 0.62, hurts: 24, push: 2.6, ends: 0.8, again: 8 },
  /** It flies low across the clearing, over whoever is in the way. crosses: how long one flight takes. */
  swoops: { first: 1.15, every: 1.35, still: 0.3, crosses: 0.42, times: [0, 2, 3], long: 12, wide: 1.5, hurts: 34, ends: 1, again: 10 },
  /** The eyes on its wings open, and light comes out of all four, again and again, each time turned a little further. */
  eyes: { first: 1.25, every: 0.75, times: [0, 4, 6], beams: 4, turns: 0.42, long: 11, wide: 0.6, hurts: 30, ends: 0.8, again: 11 },

  /** Stage 3: a burning wing sweeps over one half of the ground, and then over the other. Whoever changes sides in time is safe. */
  sweeps: { first: 1.35, every: 1, shows: 0.95, times: 4, radius: 8.5, hurts: 38, ends: 0.8, again: 11 },
  /** Fire out of its five lanterns, all five at once. */
  embers: { first: 1.25, every: 1.05, shows: 1, times: 3, lanterns: 5, apart: 4.2, radius: 1.7, hurts: 30, ends: 0.7, again: 10 },

  /** It falls, and its lanterns grow dim until `lies`. Then small moths come, and its health comes back until they are beaten, or until it is all there after `fills` more. least: this share it has in any case.
   * turns: when it changes, after it began to get up. */
  back: { lies: 2, fills: 22, least: 0.6, moths: 3, turns: 0.9, rises: 2.2 },
} as const;
/** from: the stage that the next fight begins with, for the buttons of the lab. */
export const NIGHTFALL = { from: 1 };
/** The first stage in which it does something. */
const STAGE_OF: Readonly<Record<string, number>> = { beats: 2, swoops: 2, eyes: 2, sweeps: 3, embers: 3 };

export type MothAct = 'comes' | 'flits' | 'aims' | 'rests' | 'feeds';
interface Moth extends Spot { id: number; facing: number; health: number; act: MothAct; age: number; foe: Foe }
export interface Lamp extends Spot { id: number }

export class Snufferer extends Boss {
  readonly kind = 'snufferer';
  readonly name = 'The Snufferer';
  readonly alone = SNUFF.health; readonly radius = SNUFF.radius; readonly body = SNUFF.body;
  protected override readonly pace = SNUFF.pace; protected override readonly bar = SNUFF.stagger;
  /** Nothing wakes it yet but the lab. */
  protected readonly key = null;
  protected lockedFor() { return 'It doesn’t stir.'; }
  protected readonly gift = null;
  /** 1, 2 or 3. */
  stage = 1;
  private moths: Moth[] = []; private lamps: (Lamp & { until: number })[] = []; private next = 1;
  /** How many blows of this attack have begun, and which way it goes around. */
  private begun = 0; private way = 0; private side = 1;
  /** When it puts out the light, once it has called for moths. */
  private darkAt = 0;

  /** Between its attacks it goes after whoever it is angriest at, as every harder boss does. */
  protected override get chases() { return CHASE.on; }
  protected override wakes() { const only = onlyOf(this.adventure, this.kind); this.stage = only ? STAGE_OF[only] ?? 1 : Math.min(3, Math.max(1, Math.round(NIGHTFALL.from))); this.darkAt = 0; }
  /** It is the last time that it falls. */
  override dazes() { this.stage = 3; return super.dazes(); }
  protected override hurt(p: Player, damage: number, from: Spot, push: number) { return super.hurt(p, Math.round(damage * SNUFF.harder[this.stage - 1]! * SNUFF.group[Math.min(4, Math.max(1, this.crowd)) - 1]!), from, push); }
  protected override get light() { return this.crossing; }
  /** In the middle of a flight. */
  private get crossing() { const { first, every, crosses } = SNUFF.swoops, last = first + (this.begun - 1) * every; return this.act === 'swoops' && this.begun > 0 && this.now > last && this.now <= last + crosses; }

  protected choices(away: number): Record<string, number> {
    const { stage } = this;
    // The dark comes once its time is there, whether anybody has freed a lamp or not.
    if (this.darkAt && this.step >= this.darkAt) return { snuff: 1 };
    if (!this.darkAt && this.isReady('calls') && this.last) return { calls: 1 };
    const later = (act: string, much: number, from: number) => (stage >= from && this.isReady(act) ? much : 0);
    return {
      claws: away < 5 ? 4 : 0, scales: stage < 3 && this.isReady('scales') ? 3 : 0,
      beats: away < 8 ? later('beats', 4, 2) : 0, swoops: away > 2.5 ? later('swoops', 4, 2) : 0, eyes: away < 9 ? later('eyes', 4, 2) : 0,
      sweeps: away < 7.5 ? later('sweeps', 6, 3) : 0, embers: later('embers', 5, 3),
    };
  }

  protected override begins(act: string) {
    const { calls, snuff, swoops } = SNUFF;
    this.begun = 0;
    // Everybody else has to begin with its first stage.
    if (act === 'home') { this.stage = 1; this.lamps = []; }
    if (act === 'scales' || act === 'beats' || act === 'eyes' || act === 'sweeps' || act === 'embers' || act === 'swoops') this.wait(act, SNUFF[act].again);
    if (act === 'calls') { this.wait(act, calls.again); this.darkAt = this.step + steps(calls.dark); }
    if (act === 'claws') this.claw(0);
    if (act === 'swoops') this.aims(swoops.first);
    if (act === 'eyes' || act === 'sweeps') { this.way = round(this.target ? wayTo(this, this.target) : this.facing); this.side = this.adventure.random() < 0.5 ? -1 : 1; }
    if (act === 'snuff') {
      this.darkAt = 0;
      // Tried by itself, there are always two lamps.
      if (onlyOf(this.adventure, this.kind) && !this.lamps.length) for (const s of [-1, 1]) this.leaves(ahead(this, this.facing + s * 0.8, 4.5));
      const safe = this.lamps.map(({ x, z }) => ({ x, z, radius: SNUFF.lamp.radius }));
      this.warn({ shape: 'ring', x: round(this.x), z: round(this.z), radius: snuff.reach, rocks: [], safe }, snuff.lands, m => {
        this.hurtIn(m, snuff.hurts, 0.3); this.did('dark');
        for (const lamp of this.lamps.filter(l => this.people.some(p => far(p, l) < SNUFF.lamp.radius))) this.out(lamp);
      }, { shows: false });
    }
  }
  private claw(n: number) {
    const { lands, radius, arc, hurts, slam } = SNUFF.claws, wait = lands[n]! - (lands[n - 1] ?? 0);
    if (n === 2) { this.warn({ shape: 'wedge', x: 0, z: 0, way: 0, radius: slam.ahead + slam.radius, arc: 0.62 }, wait, m => { this.hurtIn(m, hurts[2], 2); this.did('slam', ahead(this, this.facing, slam.ahead), this.facing); }, { turns: true }); return; }
    this.warn({ shape: 'wedge', x: 0, z: 0, way: 0, radius, arc }, wait, m => { this.hurtIn(m, hurts[n]!, 0.5); this.did(`claw${n}`, this, this.facing); this.claw(n + 1); }, { turns: true });
  }
  private aims(lands: number) {
    const { long, wide, hurts, crosses } = SNUFF.swoops;
    this.warn({ shape: 'lane', x: 0, z: 0, way: 0, long, wide }, lands, m => {
      this.begun++; this.did('swoops', this, this.facing);
      this.warn(m, crosses * 0.5, there => this.hurtIn(there, hurts, 1.2), { shows: false });
    }, { turns: true, look: 'charge' });
  }

  // ---- Lamps ----
  private out(lamp: Lamp) { this.lamps = this.lamps.filter(l => l !== lamp); this.did('lampout', lamp); }
  private leaves(at: Spot) {
    if (this.lamps.length >= SNUFF.lamp.most) this.out(this.lamps[0]!);
    this.lamps.push({ id: this.next++, x: round(at.x), z: round(at.z), until: this.step + steps(SNUFF.lamp.lasts) });
  }

  // ---- Small moths ----
  override get small(): readonly Rock[] { return this.moths.map(({ x, z }) => ({ x, z, radius: SNUFF.moth.radius })); }
  private moth(way: number, act: MothAct = 'comes') {
    const { adventure } = this, { health, radius, apart } = SNUFF.moth, beside = ahead(this, way, apart), spot = adventure.land.isFree(beside.x, beside.z, 0.4) ? beside : ahead(this, way, this.body + 0.6);
    const moth: Moth = { id: this.next++, ...spot, facing: wayTo(spot, this), health: healthFor(health, this.crowd, BOSS.group.more), act, age: 0, foe: { get x() { return moth.x; }, get z() { return moth.z; }, radius, hit: (player, damage, dir) => {
      if (moth.act === 'comes' || !this.moths.includes(moth)) return;
      moth.health = Math.max(0, moth.health - damage); this.did('mothhit', moth, dir, player);
      if (!moth.health) { this.falls(moth); this.leaves(moth); }
    } } };
    this.moths.push(moth); addFoe(adventure, moth.foe);
  }
  private falls(moth: Moth) { removeFoe(this.adventure, moth.foe); this.moths = this.moths.filter(m => m !== moth); this.did('mothgone', moth); }
  private dismiss() { for (const m of [...this.moths]) this.falls(m); }
  protected override ends() { this.dismiss(); this.lamps = []; this.darkAt = 0; }
  protected override always() {
    for (const l of this.lamps) if (this.step >= l.until) this.out(l);
    for (const m of [...this.moths]) this.live(m);
  }
  private live(m: Moth) {
    const { comes, speed, sees, aims, rests, dust, hurts } = SNUFF.moth, { land } = this.adventure, t = ++m.age, set = (act: MothAct) => { m.act = act; m.age = 0; };
    // While it lies there, they stay close to it and give it their light.
    if (this.act === 'lies') { m.facing = wayTo(m, this); if (m.act !== 'feeds' && (m.act !== 'comes' || t >= steps(comes))) set('feeds'); return; }
    const [who] = this.people.sort((p, q) => far(p, m) - far(q, m)), way = who ? wayTo(m, who) : m.facing;
    switch (m.act) {
      case 'feeds': set('flits'); return;
      case 'comes': if (t >= steps(comes)) set('flits'); return;
      case 'rests': if (t >= steps(rests)) set('flits'); return;
      case 'aims': if (t >= steps(aims)) set('rests'); return;
      case 'flits': {
        m.facing = way;
        if (!who) return;
        if (far(who, m) < sees) {
          set('aims');
          this.warn({ shape: 'spot', x: round(who.x), z: round(who.z), radius: dust }, aims, at => { if (this.moths.includes(m)) { this.hurtIn(at, hurts, 0.3, m); this.did('puffs', at); } }, { loose: true, others: true });
          return;
        }
        // Never through each other or through the big one, and never in a straight line.
        let to = way + Math.sin((this.step + m.id * 17) * 0.09) * 0.5;
        for (const o of [...this.moths.filter(o => o !== m).map(o => ({ x: o.x, z: o.z, apart: 1.6 })), { x: this.x, z: this.z, apart: this.body + 0.9 }]) { const off = Math.atan2(Math.sin(wayTo(m, o) - to), Math.cos(wayTo(m, o) - to)); if (far(m, o) < o.apart && Math.abs(off) < 1.4) to = wayTo(m, o) - Math.sign(off || 1) * 1.6; }
        land.walk(m, { dx: Math.sin(to) * speed / WALK_SPEED, dz: Math.cos(to) * speed / WALK_SPEED }, true);
      }
    }
  }

  // ---- Down, but not beaten ----
  protected override revives() {
    if (this.stage >= 3) return false;
    this.call(true); this.dismiss(); this.darkAt = 0; this.begin('lies'); this.did('falls');
    return true;
  }
  protected override get untouched() { return this.act === 'lies' || this.act === 'opens'; }
  private mends(now: number) {
    const { lies, fills, least, moths } = SNUFF.back;
    if (this.at(lies)) { this.did('feeds'); for (let i = 0; i < moths; i++) this.moth(this.facing + (i - (moths - 1) / 2) * 1.5); }
    if (now <= lies) return;
    this.health = Math.min(this.full, round(this.health + this.full / steps(fills)));
    if (this.moths.length && this.health < this.full) return;
    this.health = Math.max(this.health, round(this.full * least));
    this.stage++; this.begin('opens'); this.did('opens');
  }

  protected run(now: number) {
    const { claws, scales, calls, snuff, beats, swoops, eyes, sweeps, embers, back } = SNUFF, stage = this.stage - 1;
    /** Whether the next of several blows begins to show now, of which the first lands at `first`. */
    const next = (of: { first: number; every: number; shows: number }, times: number) => this.begun < times && this.at(of.first + this.begun * of.every - of.shows);
    const over = (of: { first: number; every: number; ends: number }, times: number) => { if (now >= of.first + (times - 1) * of.every + of.ends) this.done(); };
    switch (this.act) {
      case 'lies': this.mends(now); break;
      case 'opens': this.look(0.08); if (now >= back.rises) this.done(0); break;
      case 'claws': {
        const n = claws.lands.findIndex(t => now < t), left = n < 0 ? 0 : claws.lands[n]! - now;
        if (n >= 0 && left > claws.still) this.look(n === 2 ? 0.09 : 0.14);
        if (n >= 0 && left > 0.05 && left < 0.35 && this.target && far(this, this.target) > this.body + 1.2) this.go(this.facing, claws.steps[n]! / 0.3);
        if (now >= claws.lands[2] + claws.ends) this.done();
        break;
      }
      case 'scales': {
        const times = scales.times + (this.people.length - 1) * scales.more;
        this.look(0.06);
        if (next(scales, times)) { this.pick(); const at = this.target ?? this; this.begun++; this.warn({ shape: 'spot', x: round(at.x), z: round(at.z), radius: scales.radius }, scales.shows, m => { this.hurtIn(m, scales.hurts, 0.3, m); this.did('scale', m); }); }
        over(scales, times);
        break;
      }
      case 'calls':
        this.look(0.06);
        if (this.at(calls.comes)) {
          const most = calls.most[stage]! + Math.floor((this.people.length - 1) / 2), lacks = most - this.moths.length;
          this.did('calls'); for (let i = 0; i < lacks; i++) this.moth(this.facing + (i + 0.5 - lacks / 2) * 2.1);
        }
        if (now >= calls.ends) this.done(0);
        break;
      case 'snuff': if (now >= snuff.lands + snuff.ends) this.done(); break;
      case 'beats': {
        const times = beats.times[stage]!;
        if (next(beats, times)) {
          this.pick(); this.begun++;
          this.warn({ shape: 'wedge', x: 0, z: 0, way: 0, radius: beats.radius, arc: beats.arc }, beats.shows, m => { this.hurtIn(m, beats.hurts, beats.push); this.did('gust', this, this.facing); }, { turns: true });
        }
        // It turns to whoever is next, and holds still just before.
        if ((now - beats.first + beats.every * 9) % beats.every < beats.every - 0.28) this.look(0.12);
        over(beats, times);
        break;
      }
      case 'swoops': {
        const { first, every, still, crosses, long, ends } = swoops, times = swoops.times[stage]! + (this.weak ? 1 : 0), then = first + this.begun * every;
        if (this.crossing) this.go(this.facing, long / crosses);
        // It is through, turns around, and takes aim at somebody again.
        else if (this.begun && this.begun < times && this.at(first + (this.begun - 1) * every + crosses + 0.05)) { this.pick(); this.look(9); this.aims(every - crosses - 0.05); }
        else if (this.begun < times && now < then - still) this.look(0.2);
        if (now >= first + (times - 1) * every + crosses + ends) this.done();
        break;
      }
      case 'eyes': {
        const times = eyes.times[stage]!, shows = this.begun ? eyes.every - 0.05 : eyes.first - 0.05;
        // Each shows once the one before has struck.
        if (this.begun < times && this.at(this.begun ? eyes.first + (this.begun - 1) * eyes.every + 0.05 : 0.05)) {
          const n = this.begun++;
          for (let i = 0; i < eyes.beams; i++) this.warn({ shape: 'lane', x: round(this.x), z: round(this.z), way: round(this.way + this.side * n * eyes.turns + i / eyes.beams * Math.PI * 2), long: eyes.long, wide: eyes.wide }, shows, m => { this.hurtIn(m, eyes.hurts, 0.3); if ('way' in m) this.did('beam', m, m.way); }, { look: 'slash' });
        }
        over(eyes, times);
        break;
      }
      case 'sweeps': {
        const times = sweeps.times + (this.weak ? 1 : 0);
        if (next(sweeps, times)) {
          const n = this.begun++;
          this.warn({ shape: 'wedge', x: round(this.x), z: round(this.z), way: round(this.way + this.side * (n % 2 ? -1 : 1) * Math.PI / 2), radius: sweeps.radius, arc: Math.PI / 2 }, sweeps.shows, m => { this.hurtIn(m, sweeps.hurts, 0.4); if ('way' in m) this.did(n % 2 ? 'sweep1' : 'sweep0', m, m.way); });
        }
        over(sweeps, times);
        break;
      }
      case 'embers': {
        const { times, lanterns, apart, radius } = embers;
        this.look(0.06);
        if (next(embers, times)) {
          this.begun++;
          const turn = this.adventure.random() * Math.PI * 2, near = this.people.filter(p => far(p, this) < 13);
          // One on each person first, and the others around them.
          for (let i = 0; i < lanterns; i++) {
            const who = near[i % Math.max(1, near.length)] ?? this, at = i < near.length ? who : ahead(who, turn + i * 2.4, apart * (0.65 + 0.35 * this.adventure.random()));
            this.warn({ shape: 'spot', x: round(at.x), z: round(at.z), radius }, embers.shows, m => { this.hurtIn(m, embers.hurts, 0.4, m); this.did('ember', m); });
          }
        }
        over(embers, times);
        break;
      }
    }
  }
  protected override more() {
    const { act, begun, way, side } = this;
    return { stage: this.stage, begun, runs: this.crossing, turn: act === 'sweeps' || act === 'eyes' ? [way, side] : null, dark: act === 'snuff', lamps: this.lamps.map(l => [l.id, l.x, l.z]), moths: this.moths.map(m => ({ id: m.id, x: round(m.x), z: round(m.z), facing: round(m.facing), act: m.act, age: round(seconds(m.age)) })) };
  }
}
