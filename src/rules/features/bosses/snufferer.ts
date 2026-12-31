// The Snufferer: a huge moth that gathers every light it finds, because it only ever wanted to be near one. Slow and heavy, and much of the fight is about lamps.
// 1: hunched under its folded wings, which look like a cloak. 2: the wings open. 3: its five lanterns burst, and it burns. Its ribs and its five lanterns are the same all along.
// Small moths carry lamps to it. A beaten one leaves its lamp on the ground, and when the Snufferer puts out all light, only whoever stands at such a lamp is safe.
// Between two stages it lies there and small moths feed it their light: the sooner they fall, the less health it gets back.
// It waits behind the storm doors at the end of the lamp camp (features/late.ts), and in the combat lab (/?test=snufferer).
import { earlyHarm, LATE_XP, warnEarly } from '../late';
import type { Player } from '../../world';
import { WALK_SPEED } from '../../config';
import { addFoe, removeFoe, type Foe } from '../combat';
import { far, round } from '../../numbers';
import { moveBy } from '../crag-moves';
import { onlyOf } from '../one-attack';
import { CHASE, healthFor } from './alike';
import { BOSS, Boss, seconds, steps } from './boss';
import { ahead, wayTo, type Rock, type Spot } from './marks';

/** Everything to tune about its fight, in seconds and tiles. */
export const SNUFF = {
  health: 9200, radius: 1.6, body: 1.25, pace: 0.9, stagger: 320,
  /** How much harder each stage hits, and how much harder it hits two, three, and four or more people. */
  harder: [1.05, 1.18, 1.28], group: [1, 1.05, 1.6, 2],
  /** With fewer than four people it has only this share of its health, because they lack a tank or somebody who heals. */
  few: [0.6, 0.6, 0.92, 1],
  /** One claw, the other, and then both come down in front of it. Only the last shows on the ground: the first two are to be read from its arm. */
  claws: { lands: [0.75, 1.3, 2.35], steps: [1.4, 1.4, 1.8], still: 0.16, radius: 5.8, arc: 1.15, hurts: [30, 30, 56], slam: { ahead: 3.2, radius: 3.6 }, ends: 0.8 },
  /** Heavy dust falls off it onto one person after another. */
  scales: { first: 1, every: 0.38, shows: 0.95, times: 5, more: 1, radius: 2.1, hurts: 30, ends: 0.6, again: 12 },
  /** It flies up out of sight and comes down on somebody. Nothing red shows where: only its shadow, which grows. up: when it takes off. In the third stage fire bursts out around it where it lands. */
  plunges: { up: 0.65, flies: 1.25, every: 2.15, times: [1, 2, 3], radius: 4.3, most: 13, hurts: 52, push: 2, ends: 1, again: 13, fires: { count: 6, away: 6, radius: 1.8, after: 0.8 } },
  /** It opens its cloak and breathes in, and each breath drags everybody closer. Then it shuts on whoever is still near. */
  gapes: { breaths: [0.75, 1.25, 1.75], drags: 1.7, reach: 13, lands: 2.75, shows: 1.1, radius: 5.6, hurts: 74, ends: 1, again: 17 },
  /** Both fists into the ground, and it bursts around it, further out each time: whoever steps in behind one is safe. From the second stage on it comes back in again. rings: how far out each reaches. */
  quakes: { first: 1.15, every: 0.75, shows: 0.95, rings: [4.6, 8.6, 12.8], back: 2, hurts: 40, ends: 0.8, again: 13 },

  /** It calls small moths, and `dark` later it puts out the light. most: how many there are at once in each stage, and one more for every two people after the first. */
  calls: { comes: 0.9, ends: 1.5, most: [2, 2, 3], dark: 13, again: 22 },
  /** Everything goes dark, and whoever isn't at a lamp on the ground is hit hard. Lamps that saved somebody go out. */
  snuff: { lands: 3.4, reach: 16, hurts: 62, ends: 1 },
  /** What a beaten moth leaves: how far its light reaches, for how long it burns, and how many there are at most. */
  lamp: { radius: 1.9, lasts: 45, most: 5 },
  /** One small moth. It flutters up to people and shakes its dust at them. */
  moth: { health: 85, radius: 0.55, apart: 3.2, comes: 0.8, speed: 2.6, sees: 3.4, aims: 0.95, rests: 1.5, dust: 1.15, hurts: 14 },

  /** Stage 2: it beats its wings at people, and each gust carries them off. Its wings alone say when. */
  beats: { first: 1, every: 0.9, shows: 0.85, times: [0, 3, 5], radius: 10, arc: 0.7, hurts: 32, push: 2.6, ends: 0.8, again: 11 },
  /** It flies low across the clearing, over whoever is in the way. crosses: how long one flight takes. */
  swoops: { first: 1.15, every: 1.35, still: 0.3, crosses: 0.42, times: [0, 3, 4], long: 14, wide: 1.9, hurts: 42, ends: 0.9, again: 13 },
  /** The eyes on its wings open, and light comes out of all four, again and again, each time turned a little further. */
  eyes: { first: 1.25, every: 0.75, times: [0, 6, 8], beams: 4, turns: 0.42, long: 13, wide: 0.75, hurts: 36, ends: 0.8, again: 14 },

  /** Stage 3: a burning wing sweeps over one half of the ground, and then over the other. Whoever changes sides in time is safe. */
  sweeps: { first: 1.35, every: 1, shows: 0.95, times: 5, radius: 10.5, hurts: 48, ends: 0.8, again: 14 },
  /** Fire out of its five lanterns, again and again. lanterns: how many places it falls on at once. */
  embers: { first: 1.25, every: 1.05, shows: 1, times: 4, lanterns: 7, apart: 4.6, radius: 2.1, hurts: 36, ends: 0.7, again: 13 },

  /** It falls, and its lanterns grow dim until `lies`. Then small moths come, and its health comes back until they are beaten, or until it is all there after `fills` more. least: this share it has in any case.
   * turns: when it changes, after it began to get up. */
  back: { lies: 2, fills: 22, least: 0.6, moths: 3, turns: 0.9, rises: 2.2 },
} as const;
/** from: the stage that the next fight begins with, for the buttons of the lab. */
export const NIGHTFALL = { from: 1 };
/** Which ring of `quakes` the nth burst is: outward, and then back in. */
export const ringNow = (n: number) => { const last = SNUFF.quakes.rings.length - 1; return n <= last ? n : last * 2 - n; };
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
  protected override readonly late = 'snufferer';
  protected override readonly xp = LATE_XP.snufferer;
  /** 1, 2 or 3. */
  stage = 1;
  private moths: Moth[] = []; private lamps: (Lamp & { until: number })[] = []; private next = 1;
  /** How many blows of this attack have begun, and which way it goes around. */
  private begun = 0; private way = 0; private side = 1;
  /** When it puts out the light, once it has called for moths. */
  private darkAt = 0;

  /** Between its attacks it goes after whoever it is angriest at, as every harder boss does. */
  protected override firmFor(here: readonly Player[]) { return SNUFF.few[Math.min(4, Math.max(1, here.length)) - 1]!; }
  protected override get chases() { return CHASE.on; }
  protected override wakes() { warnEarly(this.adventure, this.here.filter(p => far(p, this) < BOSS.sees), this.name); const only = onlyOf(this.adventure, this.kind); this.stage = only ? STAGE_OF[only] ?? 1 : Math.min(3, Math.max(1, Math.round(NIGHTFALL.from))); this.darkAt = 0; }
  /** It is the last time that it falls. */
  override dazes() { this.stage = 3; return super.dazes(); }
  protected override hurt(p: Player, damage: number, from: Spot, push: number) { return super.hurt(p, Math.round(damage * earlyHarm(this.adventure, p) * SNUFF.harder[this.stage - 1]! * SNUFF.group[Math.min(4, Math.max(1, this.crowd)) - 1]!), from, push); }
  protected override get light() { return this.crossing || this.away; }
  /** In the middle of a flight. */
  private get crossing() { const { first, every, crosses } = SNUFF.swoops, last = first + (this.begun - 1) * every; return this.act === 'swoops' && this.begun > 0 && this.now > last && this.now <= last + crosses; }

  /** In the air it is over its goal early, and then only falls. */
  protected override glide(t: number) { const q = Math.min(1, t / 0.68); return q * q * (3 - 2 * q); }

  protected choices(away: number): Record<string, number> {
    const { stage } = this;
    // The dark comes once its time is there, whether anybody has freed a lamp or not.
    if (this.darkAt && this.step >= this.darkAt) return { snuff: 1 };
    if (!this.darkAt && this.isReady('calls') && this.last) return { calls: 1 };
    const later = (act: string, much: number, from: number) => (stage >= from && this.isReady(act) ? much : 0);
    return {
      claws: away < 6 ? 3 : 0, scales: stage < 3 && this.isReady('scales') ? 2 : 0,
      plunges: later('plunges', 4, 1), gapes: away < 8 ? later('gapes', 4, 1) : 0, quakes: away < 8 ? later('quakes', 4, 1) : 0,
      beats: away < 8 ? later('beats', 4, 2) : 0, swoops: away > 2.5 ? later('swoops', 4, 2) : 0, eyes: away < 9 ? later('eyes', 4, 2) : 0,
      sweeps: away < 7.5 ? later('sweeps', 6, 3) : 0, embers: later('embers', 5, 3),
    };
  }

  protected override begins(act: string) {
    const { calls, snuff, swoops } = SNUFF;
    this.begun = 0;
    // Everybody else has to begin with its first stage.
    if (act === 'home') { this.stage = 1; this.lamps = []; }
    if (act === 'scales' || act === 'beats' || act === 'eyes' || act === 'sweeps' || act === 'embers' || act === 'swoops' || act === 'plunges' || act === 'gapes' || act === 'quakes') this.wait(act, SNUFF[act].again);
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
    this.warn({ shape: 'wedge', x: 0, z: 0, way: 0, radius, arc }, wait, m => { this.hurtIn(m, hurts[n]!, 0.5); this.did(`claw${n}`, this, this.facing); this.claw(n + 1); }, { turns: true, shows: false });
  }
  private aims(lands: number) {
    const { long, wide, hurts, crosses } = SNUFF.swoops;
    this.warn({ shape: 'lane', x: 0, z: 0, way: 0, long, wide }, lands, m => {
      this.begun++; this.did('swoops', this, this.facing);
      this.warn(m, crosses * 0.5, there => this.hurtIn(there, hurts, 1.2), { shows: false });
    }, { turns: true, look: 'charge' });
  }

  /** It takes off, and its shadow goes to somebody. */
  private plunge() {
    const { flies, most, radius, hurts, push, fires } = SNUFF.plunges, to = this.fly(this.target ?? this, flies, most);
    this.did('soars', to);
    this.warn({ shape: 'spot', x: round(to.x), z: round(to.z), radius }, flies, m => {
      this.hurtIn(m, hurts, push); this.did('lands', m);
      if (this.stage < 3) return;
      const turn = this.adventure.random() * Math.PI * 2;
      for (let i = 0; i < fires.count; i++) this.warn({ shape: 'spot', ...ahead(m, turn + i / fires.count * Math.PI * 2, fires.away), radius: fires.radius }, fires.after, at => { this.hurtIn(at, SNUFF.embers.hurts, 0.4, at); this.did('ember', at); }, { loose: true });
    }, { shows: false });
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
    const moth: Moth = { id: this.next++, ...spot, facing: wayTo(spot, this), health: healthFor(health, this.crowd, BOSS.group.more), act, age: 0, foe: { get x() { return moth.x; }, get z() { return moth.z; }, get facing() { return moth.facing; }, radius, hit: (player, damage, dir) => {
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
    const { claws, scales, plunges, gapes, quakes, calls, snuff, beats, swoops, eyes, sweeps, embers, back } = SNUFF, stage = this.stage - 1;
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
      case 'plunges': {
        const { up, flies, every, ends } = plunges, times = plunges.times[stage]!;
        if (!this.flight) this.look(0.1);
        if (this.begun < times && this.at(up + this.begun * every)) { if (this.begun) this.pick(); this.begun++; this.plunge(); }
        if (now >= up + (times - 1) * every + flies + ends) this.done();
        break;
      }
      case 'gapes': {
        const { breaths, drags, reach, lands, shows, radius, hurts, ends } = gapes;
        if (now < lands - shows) this.look(0.06);
        for (const t of breaths) if (this.at(t)) { this.did('inhales'); for (const p of this.people) { const gap = far(p, this); if (gap < reach && gap > this.body + 1.2 && !p.dodge) moveBy(this.adventure, p, wayTo(p, this), Math.min(drags, gap - this.body - 1)); } }
        if (this.at(lands - shows)) this.warn({ shape: 'spot', x: round(this.x), z: round(this.z), radius }, shows, m => { this.hurtIn(m, hurts, 2.4); this.did('shuts'); });
        if (now >= lands + ends) this.done();
        break;
      }
      case 'quakes': {
        const { rings } = quakes, times = rings.length + (stage ? quakes.back : 0);
        if (next(quakes, times)) {
          const n = ringNow(this.begun++), at = { x: round(this.x), z: round(this.z) }, inner = rings[n - 1] ?? 0;
          this.warn(inner ? { shape: 'ring', ...at, radius: rings[n]!, rocks: [], safe: [{ ...at, radius: inner }] } : { shape: 'spot', ...at, radius: rings[n]! }, quakes.shows, m => { this.hurtIn(m, quakes.hurts, 0.4); this.did(`quake${n}`); }, { shows: false });
        }
        over(quakes, times);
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
          this.warn({ shape: 'wedge', x: 0, z: 0, way: 0, radius: beats.radius, arc: beats.arc }, beats.shows, m => { this.hurtIn(m, beats.hurts, beats.push); this.did('gust', this, this.facing); }, { turns: true, shows: false });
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
