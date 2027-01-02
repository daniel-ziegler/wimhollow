// The Bellwether: a huge ram whose fleece is a storm cloud, with a bell around its neck. It lives in the third part of the world, so it is much stronger
// than the bosses before it. The fight has three parts: first the ram, then its lambs come, and then the storm breaks.
import type { Adventure } from '../../adventure';
import { WALK_SPEED } from '../../config';
import type { Player } from '../../world';
import { addFoe, removeFoe, type Foe } from '../combat';
import { Boss, BOSS, seconds, steps } from './boss';
import { GUARD } from './alike';
import { ahead, inLane, reachOf, turnTo, wayTo, type Mark, type Rock, type Spot } from './marks';
import { far, round } from '../../numbers';
import { pieceOf } from '../../patchwork';
import { REMADE } from '../kinds/remade';
import { boardOf } from '../patchwork';

export const RAM = {
  health: 1000, radius: 2.2, body: 1.5,
  /** It attacks more often than the first bosses, its stagger bar is longer because the fight is, and its hits cost more. */
  pace: 0.95, stagger: 200, heavy: 30, light: 16,
  /** Its lambs come when it is down to the first of these shares of its health, and the storm breaks at the second. */
  parts: [0.75, 0.4],
  /** Everything it does goes this much faster once it is down to half of its health. */
  haste: 1.2,
  /** Its horns, for whoever is close in front of it. */
  butt: { lands: 0.7, lasts: 1.2, radius: 3.5, arc: 1.1 },
  /** It scrapes a hoof and turns to you until `aims`. Then the lane shows and doesn't move any more, and at `goes` it runs to the end of it. `least` is how long a lane is at least worth it.
   * Once its lambs are there it turns around and charges again, and in the storm twice, each with the shorter `next`.
   * It hurts far more than the rest, because everyone sees it coming. */
  charge: { damage: 90, aims: 0.45, goes: 1.12, speed: 26, long: 13, least: 3, wide: 1.35, ends: 0.55, again: 5, next: { aims: 0.27, goes: 0.85, ends: 0.12 } },
  /** One ring for each stroke of the bell. Boulders stop it, and a dash goes through it. It strikes once more in each part of the fight. */
  toll: { lands: 1.2, second: 0.95, ends: 0.6, from: 1.6, reach: 9, speed: 6.5, again: 8 },
  /** Lightning runs along the ground from its horns, in lanes `apart` from each other, and then `second` later in the gaps between them. Boulders stop it. */
  fork: { aims: 0.45, lands: 1.05, second: 0.65, ends: 0.5, from: 1.4, long: 10.5, wide: 0.55, apart: 0.62, again: 5 },
  /** It jumps up out of reach at `up` and slams down where you were at that moment. From there lightning runs outward in `arms` lines, one of them at you: `later` after it landed, `zaps` strikes one after another
   * within `runs`, from the edge of where it landed to `long`. Boulders stop it.
   * Down to half of its health it sends out as many again, in the gaps between the first ones, `second` later. In the storm it jumps twice. */
  leap: { up: 0.55, lands: 1.45, ends: 0.8, radius: 3.3, most: 9, high: 5.4, arms: 5, zaps: 5, later: 0.55, runs: 0.45, second: 0.5, long: 10, wide: 1, damage: 26, again: 9 },
  /** Three long arms of lightning go around it, all the same way. Walk along with them, dash through them, or stand behind a boulder. `turns` is in radians a second. */
  wheel: { starts: 1.25, spins: 5.2, ends: 0.5, arms: 3, from: 1.5, long: 9, wide: 0.42, turns: 1.02, again: 16 },
  /** Spots show one after another, and lightning strikes them in that order. Every third is meant for someone. */
  burst: { starts: 0.6, spots: 14, every: 0.24, lands: 1, ends: 0.3, radius: 1.6, nearest: 2.2, farthest: 7.5, again: 13 },
  /** It shakes lambs out of its fleece: `lambs` for someone alone, one more for each further person, and never more than `most` at once. */
  shed: { shakes: 0.9, lasts: 1.4, lambs: 3, storm: 4, most: 7, again: 17 },
  /** They follow people, crouch, and jump onto a spot. A strong blow knocks one away `flies` far, and into the ram it goes off like a small storm of its own. */
  lamb: { health: 24, radius: 0.5, speed: 3.9, sees: 3.2, crouch: 0.62, leaps: 0.26, blast: 1.35, rests: 0.7, heavy: 12, flies: 6, fast: 13, damage: 24, stagger: 45 },
  /** They stand around the middle of the clearing. A broken one comes up again somewhere else `back` later, with the next stroke of the bell or by itself. */
  boulders: { count: 4, radius: 1.05, away: 6.6, back: 9 },
} as const;
/** What the Tollstorm has of its own, its new version (see kinds/remade.ts): a thundercloud on burnt branches, with a cracked bell for a face. The rest is as above.
 * `hits` blows while it tolls, and `more` for each further person, silence its bell: it stops, and `shakes` of its stagger bar fills.
 * `solo`: how much more health it has in a world of one's own, where it has the easier fight. `soloHarm`: its blows there do so much of what is written here.
 * `keeps`, for one, two, three, and four or more: people who are beaten and come back find it as hurt as it was, but never closer to the end than this. With 0.15 a healer with a careless layout never got through what was left. `tired`, for as many: from then on its blows do so much of their harm, so that a careless layout gets through within a few more tries, and the first try stays a real fight. So nobody is stuck before the end of the story, whatever they chose (`npm run balance:story`). */
export const STORM = { hp: 1150, solo: 1.1, soloHarm: 0.5, keeps: [0.05, 0.05, 0.1, 0.1] as readonly number[], tired: [0.45, 0.45, 0.45, 0.6] as readonly number[], heavy: 36, light: 20, charge: 45, hits: 4, more: 2, shakes: 0.3 };
/** One number for each size of a group from one person on, the last one for larger ones too. */
export const forSo = (numbers: readonly number[], people: number): number => numbers[Math.min(people, numbers.length) - 1]!;
/** The Tollstorm's harder fight, which it has in every world for several people (worlds.ts): the same attacks, but larger (`size`), some of them faster (`tempo`) and closer together (`pace`), its blows `hurts` times as hard, and the large ones that everyone sees coming `deadly` times on top of that, so that hardly anyone but a tank gets up from one,
 * and a storm after every so many attacks (`every`), which it has to rest from. Below half of its health its blows do `last` of that, so that four average players with the gear of their level win about 1 fight in 3 instead of 1 in 10. `next` is what it does next, for the buttons in the lab. Change it with `useFierce`. */
export const FIERCE = { on: false, next: null as null | 'squall' | 'gather' | 'chase', size: 1.25, tempo: 0.78, pace: 1.25, every: 4, hurts: 1.35, deadly: 1.5, last: 0.72 };
/** How long it is stunned. */
export const ramLies = () => (FIERCE.on ? GUARD.stunned : BOSS.stunned);
/** The storm: lightning strikes at everyone's feet again and again, every third time where they are running to, so they have to keep moving. Then thunder rolls over the whole clearing, and only a boulder or a long run saves you. All of its boulders come up again as it begins, and no blow can stun it until it is over, so that the pause always comes. No more than `most` people are struck at once. */
export const SQUALL = { starts: 0.9, times: 8, more: 2, every: 0.55, radius: 1.9, lands: 0.9, leads: 0.45, bolt: 18, most: 3, waits: 0.4, clap: 1.9, reach: 10.5, hurts: 48, ends: 0.35 };
/** After its storm it is empty. It hangs low and draws new lightning from the sky, and every blow does `more` times as much. A last ring of its bell ends that. */
export const GATHER = { lasts: 4.4, ring: 1, more: 1.25 };
/** Small bolts between everything else that it does, one after another, each at another person's feet, and every other one where they are running to. `many`: at so many people at once, from three people on. */
export const FLICK = { every: 1.3, lands: 0.65, radius: 1.25, leads: 0.4, hurts: 9, many: 2 };
/** The harder fight goes by the patches people have sewn on, so that it is no harder without any. With `full` of them it has `health` more, by the average of everyone there, and hits that person `hurts` harder. Its health goes on like that up to `most` patches, and its hits only up to `worst`, so that its thunder never beats someone with full health at once. A group with patches still wins sooner than one without. */
export const SEWN = { full: 5, most: 10, worst: 6, health: 0.65, hurts: 0.4 };
export const sewnBy = (adventure: Adventure, p: Player, most: number) => Math.min(most, boardOf(adventure, p).pieces.filter(({ item }) => !pieceOf(item)?.free).length) / SEWN.full;
type Numbers = Record<string, number>;
const PLAIN = JSON.parse(JSON.stringify(RAM)) as Record<string, Numbers>;
/** Everyone reads RAM, the drawings too, so the harder fight changes the numbers there. A fight that is on keeps its pace. */
export function useFierce(on: boolean) {
  FIERCE.on = on;
  const { size, tempo, pace } = on ? FIERCE : { size: 1, tempo: 1, pace: 1 }, ram = RAM as unknown as Record<string, Numbers>, { butt, toll, fork, leap, burst, wheel } = PLAIN as Record<'butt' | 'toll' | 'fork' | 'leap' | 'burst' | 'wheel', Numbers>;
  (RAM as { pace: number }).pace = (PLAIN as unknown as { pace: number }).pace * pace;
  Object.assign(ram.butt!, { radius: butt.radius! * size, lands: butt.lands! * tempo, lasts: butt.lasts! * tempo });
  Object.assign(ram.toll!, { reach: toll.reach! * size, speed: toll.speed! / tempo, lands: toll.lands! * tempo, second: toll.second! * tempo });
  Object.assign(ram.fork!, { long: fork.long! * size, wide: fork.wide! * size });
  Object.assign(ram.leap!, { radius: leap.radius! * size, wide: leap.wide! * size, long: leap.long! * size, lands: leap.up! + (leap.lands! - leap.up!) * tempo });
  Object.assign(ram.burst!, { radius: burst.radius! * size, farthest: burst.farthest! * size, every: burst.every! * tempo, lands: burst.lands! * tempo });
  Object.assign(ram.wheel!, { long: wheel.long! * size, wide: wheel.wide! * size });
}
/** What counts as one of the attacks between two storms. */
const BETWEEN = { butt: 1, charge: 1, toll: 1, fork: 1, leap: 1, shed: 1, wheel: 1, burst: 1 };
interface Boulder extends Rock { id: number; /** The step it broke, or 0. */ broke: number; /** The step it came up. */ up: number }
export type LambAct = 'pop' | 'hop' | 'crouch' | 'leap' | 'rest' | 'fly';
interface Lamb extends Spot { id: number; facing: number; health: number; act: LambAct; age: number; from: Spot; to: Spot; way: number; by: number; foe: Foe }

export class Bellwether extends Boss {
  /** A camp of its level gives 350 once a night, and the bosses after it 400. */
  protected override readonly xp = 300;
  protected override get eases() { return FIERCE.on; }
  readonly kind = 'bellwether'; readonly name = REMADE.on ? 'The Tollstorm' : 'The Bellwether'; readonly alone: number = REMADE.on ? STORM.hp : RAM.health; readonly radius = RAM.radius; readonly body = RAM.body;
  protected override readonly pace: number = RAM.pace; protected override readonly bar = RAM.stagger;
  /** `stuck`: with its horns in a boulder. */
  protected override readonly stuns = new Set(['stunned', 'stuck']);
  private readonly boulders: Boulder[] = [];
  private lane: { from: Spot; way: number; long: number; into: Boulder | null } | null = null;
  private run_ = 0;
  private readonly met = new Set<number>();
  private rings: { x: number; z: number; radius: number; rocks: Rock[]; met: Set<number> }[] = [];
  private struck = 0;
  /** How many times it goes on with the same attack: charges, jumps or strokes. */
  private rounds = 0; private again = false;
  private readonly dashes = new Map<number, { count: number; step: number }>();
  private wheel: { way: number; side: number; on: boolean; hurt: Map<number, number> } | null = null;
  private lambs: Lamb[] = [];
  private nextLamb = 1;
  /** Attacks it does as soon as it can, when a new part of the fight begins. */
  private readonly due: string[] = [];
  private part = 0;
  /** Blows on its bell since it began to toll. */
  private knocks = 0;
  /** Whether it is down to half of its health. It speeds up between two attacks, so that none changes while it shows. */
  private hastens = false; private owes = 0;
  /** Of the harder fight: attacks since its last storm, and which way everyone runs, in tiles a step. */
  private others = 0; private readonly runners = new Map<number, Spot & { vx: number; vz: number }>();
  private get haste() { return this.hastens ? RAM.haste : 1; }
  private get does() { const { heavy, light, charge } = REMADE.on ? STORM : { heavy: RAM.heavy, light: RAM.light, charge: RAM.charge.damage }, more = this.chases ? FIERCE.deadly : 1; return { heavy: heavy * more, light, charge: charge * more }; }

  protected readonly key = 'sky_bell';
  protected lockedFor() { return 'It sleeps too deeply to notice. A Sky Bell would wake it.'; }
  protected readonly gift = { item: 'storm_pearl', makes: 'bolt_patch', whose: 'Its', pendant: 'yellow_pendant' } as const;

  // It covered most of it on a phone, just as its shard comes together.
  protected override readonly speaks = false;

  constructor(adventure: Adventure, home: Spot) {
    super(adventure, home);
    for (let i = 0; i < RAM.boulders.count; i++) this.raise(i);
  }
  private raise(id: number) {
    const { count, away, radius } = RAM.boulders, { land } = this.adventure;
    // Each has its own side of the clearing, but not always the same place.
    for (let tries = 0; tries < 12; tries++) {
      const at = ahead(this.home, (id + 0.5) / count * Math.PI * 2 + (this.adventure.random() - 0.5) * 0.7, away + (this.adventure.random() - 0.5) * 1.6);
      if (!land.isFree(at.x, at.z, radius) || far(at, this) < 3.4 || this.people.some(p => far(p, at) < 1.6) || this.boulders.some(b => b.id !== id && !b.broke && far(b, at) < 4)) continue;
      const boulder = { id, ...at, radius, broke: 0, up: this.step }, old = this.boulders.findIndex(b => b.id === id);
      if (old < 0) this.boulders.push(boulder); else this.boulders[old] = boulder;
      this.did('boulder', at);
      return;
    }
  }
  private break(b: Boulder) { if (b.broke) return; b.broke = this.step; this.did('broke', b); }
  protected override solids() { return this.boulders.filter(b => !b.broke); }
  private get rocks(): Rock[] { return this.solids().map(({ x, z, radius }) => ({ x: round(x), z: round(z), radius })); }
  protected override more() {
    const { wheel } = this;
    return {
      boulders: this.solids().map(b => [b.id, round(b.x), round(b.z)]), dark: this.part > 1, part: this.part, haste: this.haste, strokes: this.struck, ...(this.act === 'squall' && { volleys: this.rounds }), again: this.again,
      into: this.act === 'charge' || this.act === 'stuck' ? this.lane?.into?.id ?? -1 : -1, runs: this.running,
      wheel: wheel && { way: round(wheel.way), side: wheel.side, on: wheel.on },
      lambs: this.lambs.map(l => ({ id: l.id, x: round(l.x), z: round(l.z), facing: round(l.facing), act: l.act, age: round(seconds(l.age)) })),
    };
  }
  protected override firmFor(here: readonly Player[]) { return FIERCE.on && here.length ? round(1 + SEWN.health * here.reduce((all, p) => all + sewnBy(this.adventure, p, SEWN.most), 0) / here.length) : REMADE.on ? STORM.solo : 1; }
  protected override hurt(p: Player, damage: number, from: Spot, push: number) { if (this.tired) damage *= forSo(STORM.tired, this.crowd); return super.hurt(p, FIERCE.on ? Math.round(damage * FIERCE.hurts * (this.weak ? FIERCE.last : 1) * (1 + SEWN.hurts * sewnBy(this.adventure, p, SEWN.worst))) : REMADE.on ? Math.round(damage * STORM.soloHarm) : damage, from, push); }
  protected override get keeps() { return REMADE.on ? forSo(STORM.keeps, this.crowd) : null; }
  protected override get harder() { return FIERCE.on; }
  protected override get hurried() { return FIERCE.next !== null; }
  /** Its armor is off in the pause after its storm too. */
  protected override get guarded() { return FIERCE.on && this.act !== 'gather'; }
  protected override shake(part: number) { if (this.act !== 'squall' && this.act !== 'gather') super.shake(part); }
  private get running() { return this.act === 'charge' && this.lane !== null && this.now > this.charging.goes; }
  private get charging() { const { charge } = RAM; return this.again ? { ...charge, ...charge.next } : charge; }
  protected override get light() { return this.running || this.away; }
  override get small() { return this.lambs.filter(l => l.act !== 'fly').map(({ x, z }) => ({ x, z, radius: RAM.lamb.radius })); }
  /** The rings on their way outward, for helpers. */
  get waves(): readonly { x: number; z: number; radius: number }[] { return this.rings; }
  override get dangers() {
    const { wheel } = this;
    // Ahead of each arm, so that whoever sees it coming walks along with it.
    return [...super.dangers, ...(wheel?.on ? this.arms(wheel).map(way => ({ mark: { shape: 'lane' as const, x: this.x, z: this.z, way: way - wheel.side * 0.12, long: reachOf(this, way, RAM.wheel.long, this.solids()), wide: 0.9 }, since: 99, left: 0 })) : [])];
  }

  protected override choices(away: number): Record<string, number> {
    const asked = FIERCE.on && FIERCE.next;
    if (asked) { FIERCE.next = null; return { [asked]: 1 }; }
    const next = this.due[0];
    if (next) { this.due.shift(); return { [next]: 1 }; }
    if (FIERCE.on && this.others >= FIERCE.every) return { squall: 1 };
    const { part } = this, ready = (act: string, n: number) => (this.isReady(act) ? n : 0);
    return {
      butt: !this.chases && away < RAM.butt.radius - 0.4 ? 4 : 0, charge: ready('charge', 4), toll: away < 7 ? ready('toll', 3) : 0, fork: away < RAM.fork.long - 1 ? ready('fork', 4) : 0,
      leap: ready('leap', away > 4 ? 5 : 3), shed: part > 0 && this.lambs.length < 2 ? ready('shed', 6) : 0, wheel: part > 1 ? ready('wheel', 5) : 0, burst: part > 0 ? ready('burst', 4) : 0,
    };
  }
  protected override begins(act: string) {
    const { butt, charge, toll, burst, fork, leap, wheel, shed } = RAM, { part } = this;
    this.again = false; this.rounds = part; this.wheel = null;
    // Asleep again, and the next fight starts from the beginning.
    if (act === 'home') { this.part = 0; this.due.length = 0; this.lane = null; for (const b of this.boulders) if (b.broke) this.raise(b.id); }
    if (act in BETWEEN) this.others++;
    if (act === 'home' || act === 'squall') this.others = 0;
    if (act === 'squall') { for (const b of this.boulders) if (b.broke) this.raise(b.id); this.rounds = SQUALL.times + (this.weak ? SQUALL.more : 0); this.did('squall'); }
    if (act === 'gather') this.did('gather');
    if (act === 'butt') this.warn({ shape: 'wedge', x: 0, z: 0, way: 0, radius: butt.radius, arc: butt.arc }, butt.lands, m => { this.hurtIn(m, this.does.heavy, 1.8); this.did('butt'); }, { turns: true, look: 'horns' });
    if (act === 'charge') { this.wait(act, charge.again); this.lane = null; this.met.clear(); }
    if (act === 'toll') { this.knocks = 0; this.wait(act, toll.again); this.ring(toll.lands); this.struck = 1 + part; }
    if (act === 'burst') this.wait(act, burst.again);
    if (act === 'fork') this.wait(act, fork.again);
    if (act === 'leap') { this.wait(act, leap.again); this.rounds = part > 1 ? 1 : 0; }
    if (act === 'shed') this.wait(act, shed.again);
    if (act === 'wheel') {
      this.wait(act, wheel.again);
      this.wheel = { way: this.facing + Math.PI / wheel.arms, side: this.adventure.random() < 0.5 ? -1 : 1, on: false, hurt: new Map() };
      const { rocks } = this;
      for (const way of this.arms(this.wheel)) this.warn({ shape: 'lane', x: round(this.x), z: round(this.z), way: round(way), long: round(reachOf(this, way, wheel.long, rocks)), wide: wheel.wide }, wheel.starts, () => { if (this.wheel && !this.wheel.on) { this.wheel.on = true; this.did('wheel'); } }, { look: 'volt' });
    }
  }
  private arms(wheel: { way: number }) { return Array.from({ length: RAM.wheel.arms }, (_, i) => wheel.way + i / RAM.wheel.arms * Math.PI * 2); }
  private ring(lands: number) {
    const { from, reach } = RAM.toll, { rocks } = this;
    this.warn({ shape: 'ring', x: round(this.x), z: round(this.z), radius: reach, rocks }, lands, () => {
      this.rings.push({ x: this.x, z: this.z, radius: from, rocks, met: new Set() });
      this.did('ring');
    });
  }

  protected run(now: number) {
    const { butt, toll, burst, fork, leap, wheel, shed } = RAM;
    switch (this.act) {
      case 'butt': if (now < butt.lands - 0.35) this.look(0.12); if (now >= butt.lasts) this.done(); return;
      case 'toll':
        for (let n = 1; n < this.struck; n++) if (this.at(toll.lands + (n - 1) * toll.second)) this.ring(toll.second);
        if (now >= toll.lands + (this.struck - 1) * toll.second + toll.ends) this.done();
        return;
      case 'burst': {
        const n = Math.floor((now - burst.starts) / burst.every + 1e-6);
        if (n >= 0 && n < burst.spots && this.at(burst.starts + n * burst.every)) this.cloud(n);
        if (now >= burst.starts + (burst.spots - 1) * burst.every + burst.lands + burst.ends) this.done();
        return;
      }
      case 'fork': {
        const { part } = this, wide = part > 1 ? 2 : 1, second = fork.lands + fork.second;
        if (now <= fork.aims) this.look();
        if (this.at(fork.aims)) for (let i = -wide; i <= wide; i++) this.bolt(i * fork.apart, fork.lands - fork.aims);
        // Where it was safe before, it isn't now.
        if (this.at(fork.lands)) for (let i = -wide; i < wide; i++) this.bolt((i + 0.5) * fork.apart, fork.second);
        if (now >= second + fork.ends) this.done();
        return;
      }
      case 'squall': this.squall(now); return;
      case 'gather': if (this.at(GATHER.lasts - GATHER.ring)) this.ring(GATHER.ring); if (now >= GATHER.lasts) this.done(this.chases ? undefined : 0); return;
      case 'leap': this.leap(now, leap); return;
      case 'shed': if (this.at(shed.shakes)) this.shed(); if (now >= shed.lasts) this.done(); return;
      case 'wheel': if (now >= wheel.starts + wheel.spins) this.wheel = null; if (now >= wheel.starts + wheel.spins + wheel.ends) this.done(); return;
      default: this.charge(now);
    }
  }
  private squall(now: number) {
    const { starts, every, radius, lands, leads, bolt, most, waits, clap, reach, hurts, ends } = SQUALL, thunder = starts + this.rounds * every + waits, n = Math.floor((now - starts) / every + 1e-6);
    if (n >= 0 && n < this.rounds && this.at(starts + n * every)) for (const p of this.people.filter((_, i, all) => (i + n) % all.length < most)) {
      const run = this.runners.get(p.id), on = run && n % 3 === 2 ? steps(leads) : 0;
      this.warn({ shape: 'spot', x: round(p.x + (run?.vx ?? 0) * on), z: round(p.z + (run?.vz ?? 0) * on), radius }, lands, m => { this.hurtIn(m, bolt, 0.4, m); this.did('bolt', m); }, { loose: true, look: 'storm' });
    }
    if (this.at(thunder)) { const { rocks } = this; this.warn({ shape: 'ring', x: round(this.x), z: round(this.z), radius: reach, rocks }, clap, m => { this.hurtIn(m, this.chases ? hurts * FIERCE.deadly : hurts, 1.6); this.did('clap'); }, { look: 'thunder' }); }
    if (now >= thunder + clap + ends) this.begin('gather');
  }
  private bolt(off: number, lands: number) {
    const way = this.facing + off, long = reachOf(this, way, RAM.fork.long, this.solids());
    this.warn({ shape: 'lane', x: round(this.x), z: round(this.z), way: round(way), long: round(long), wide: RAM.fork.wide }, lands, m => { this.hurtIn(m, this.does.light, 0.4); this.tell({ t: 'did', what: 'fork', x: round(this.x), z: round(this.z), way: round(way), long: round(long) }); }, { look: 'volt' });
  }
  private leap(now: number, leap: typeof RAM.leap) {
    if (now <= leap.up) this.look();
    if (this.at(leap.up)) {
      const long = leap.lands - leap.up, to = this.fly(this.target && this.people.includes(this.target) ? this.target : this, long, leap.most);
      this.warn({ shape: 'spot', x: round(to.x), z: round(to.z), radius: leap.radius }, long, m => this.land(m), { look: 'stomp' });
      this.did('jump');
    }
    if (now < leap.lands + leap.ends) return;
    // Up again, right away.
    if (this.rounds > 0) { this.rounds--; this.age = steps(0.15); this.pick(); } else this.done();
  }
  private land(m: Mark) {
    const { leap } = RAM;
    this.hurtIn(m, this.does.heavy, 2.2, m);
    for (const b of this.solids()) if (far(b, m) < leap.radius + 0.4) this.break(b);
    this.did('land', m);
    this.bolts(m, 0);
    if (this.weak) this.bolts(m, Math.PI / leap.arms, leap.second);
  }
  /** Its lines of lightning after it landed, turned by `off`, and `wait` later than the first ones. */
  private bolts(m: Mark, off: number, wait = 0) {
    const { leap } = RAM, near = this.people.sort((a, b) => far(a, m) - far(b, m))[0], turn = (near ? wayTo(m, near) : this.facing) + off, at = { x: round(m.x), z: round(m.z) }, step = (leap.long - leap.radius) / leap.zaps, rocks = this.solids();
    for (let i = 0; i < leap.arms; i++) {
      const way = round(turn + i / leap.arms * Math.PI * 2), long = round(reachOf(at, way, leap.long, rocks));
      if (long < leap.radius) continue;
      this.warn({ shape: 'lane', ...at, way, long, wide: leap.wide }, wait + leap.later + leap.runs, () => {}, { loose: true, look: wait ? 'zaps2' : 'zaps' });
      // The first one reaches from the middle to the edge of where it landed, and hits together with the next.
      for (let n = 0; n < leap.zaps; n++) {
        const from = n ? leap.radius + n * step : 0, to = Math.min(long, leap.radius + (n + 1) * step);
        if (to - from < 0.2) break;
        this.warn({ shape: 'lane', ...ahead(at, way, from), way, long: to - from, wide: leap.wide }, wait + leap.later + (n + 1) / leap.zaps * leap.runs, s => { this.hurtIn(s, leap.damage, 0.6, at); const { x, z } = ahead(at, way, from); this.tell({ t: 'did', what: 'zap', x: round(x), z: round(z), way, long: round(to - from) }); }, { loose: true, shows: false });
      }
    }
  }

  private charge(now: number) {
    const { charge } = RAM, { aims, goes, ends } = this.charging;
    if (!this.lane) {
      this.look(this.again ? 0.45 : 0.2);
      if (now < aims) return;
      this.aim();
      if (!this.lane) { this.last = ''; this.done(0); }
      return;
    }
    if (now <= goes) return;
    const { from, way, long, into } = this.lane, was = this.run_;
    if (was < long) {
      this.run_ = Math.min(long, was + charge.speed / steps(1));
      const at = ahead(from, way, this.run_);
      this.x = at.x; this.z = at.z;
      for (const p of this.people) {
        const { along, aside } = inLane(from, way, p);
        if (this.met.has(p.id) || along < was - 0.6 || along > this.run_ + RAM.body || Math.abs(aside) > charge.wide + 0.25) continue;
        // It throws people out of its way, to the side they are on.
        this.met.add(p.id);
        this.hurt(p, this.does.charge, ahead(p, way + (aside < 0 ? 1 : -1) * Math.PI / 2, 1), 1.8);
      }
      // Somebody's shield stopped it.
      if (this.stunned) return;
      if (this.run_ < long) return;
      this.run_ = long; this.age = steps(goes) + 1;
      if (into) { this.did('crash', into, way); this.stun('stuck'); return; }
      this.did('stop', this, way);
      this.struck = this.age;
    }
    if (this.age - this.struck < steps(this.rounds > 0 ? charge.next.ends : ends)) return;
    if (this.rounds-- > 0) { this.again = true; this.lane = null; this.met.clear(); this.age = 0; this.pick(); } else this.done();
  }
  /** Where it will run: up to a boulder, a tree or the end of the clearing. */
  private aim() {
    const { charge } = RAM, { aims, goes } = this.charging, { land } = this.adventure, from = { x: this.x, z: this.z }, way = this.facing;
    const rocks = this.solids().map(b => { const { along, aside } = inLane(from, way, b); return { b, along: along - Math.sqrt(Math.max(0, (b.radius + 0.95) ** 2 - aside ** 2)), hits: along > 0 && Math.abs(aside) < b.radius + 0.7 }; }).filter(r => r.hits).sort((a, b) => a.along - b.along);
    let long = 0;
    while (long < charge.long) { const next = ahead(from, way, long + 0.25); if (!land.isFree(next.x, next.z, 1.1) || far(next, this.home) > BOSS.chase.reach) break; long += 0.25; }
    const first = rocks[0], into = first && first.along <= long ? first.b : null;
    if (into) long = Math.max(0.5, first!.along);
    if (!into && long < charge.least) return;
    this.lane = { from, way, long, into }; this.run_ = 0;
    this.warn({ shape: 'lane', x: round(from.x), z: round(from.z), way: round(way), long: round(long + (into ? 0.3 : 1)), wide: charge.wide }, goes - aims, () => { this.did('charge', from, way); }, { look: into ? 'trick' : '' });
  }
  private cloud(n: number) {
    const { burst } = RAM, random = () => this.adventure.random(), near = this.people.filter(p => far(p, this) < burst.farthest + 2), meant = n % 3 === 0 ? near[Math.floor(random() * near.length)] : undefined;
    this.strike(meant ?? ahead(this, (n * 0.382 + random() * 0.2) * Math.PI * 2, burst.nearest + (burst.farthest - burst.nearest) * Math.sqrt(random())), burst.lands);
  }
  /** Lightning from the sky. */
  private strike(at: Spot, lands: number) {
    this.warn({ shape: 'spot', x: round(at.x), z: round(at.z), radius: RAM.burst.radius }, lands, m => { this.hurtIn(m, this.does.light, 0.4, m); this.did('bolt', m); }, { loose: true, look: 'storm' });
  }

  // ---- The lambs ----
  private shed() {
    const { shed } = RAM, people = this.people.length, count = Math.min(shed.most - this.lambs.length, (this.part > 1 ? shed.storm : shed.lambs) + Math.max(0, people - 1)), turn = this.adventure.random() * 6.28;
    for (let i = 0; i < count; i++) {
      const way = turn + i / count * Math.PI * 2;
      let long = 3.6; while (long > 1.8 && !this.adventure.land.isFree(this.x + Math.sin(way) * long, this.z + Math.cos(way) * long, 0.5)) long -= 0.3;
      this.lamb(ahead(this, way, 1.2), ahead(this, way, long));
    }
    this.did('shed');
  }
  private lamb(from: Spot, to: Spot) {
    const { radius, health, heavy, flies } = RAM.lamb, { adventure } = this;
    const lamb: Lamb = { id: this.nextLamb++, x: from.x, z: from.z, facing: wayTo(from, to), health, act: 'pop', age: 0, from, to, way: 0, by: 0, foe: { get x() { return lamb.x; }, get z() { return lamb.z; }, get facing() { return lamb.facing; }, radius, hit: (player, damage, dir) => {
      if (lamb.act === 'fly' || lamb.act === 'pop') return;
      lamb.health = Math.max(0, lamb.health - damage);
      this.did('lambhit', lamb, dir, player);
      if (damage >= heavy) { this.set(lamb, 'fly', { x: lamb.x, z: lamb.z }, ahead(lamb, dir, flies)); lamb.way = dir; lamb.by = player.id; lamb.facing = dir + Math.PI; return; }
      if (!lamb.health) { this.pop(lamb); return; }
      // Pushed back a little, but it keeps doing what it is doing.
      if (lamb.act !== 'leap') { const back = ahead(lamb, dir, 0.35); if (adventure.land.isFree(back.x, back.z, 0.3)) { lamb.x = back.x; lamb.z = back.z; } }
    } } };
    this.lambs.push(lamb); addFoe(adventure, lamb.foe);
  }
  private set(l: Lamb, act: LambAct, from: Spot = l.from, to: Spot = l.to) { l.act = act; l.age = 0; l.from = from; l.to = to; }
  private pop(l: Lamb, what = 'lambgone') { removeFoe(this.adventure, l.foe); this.lambs = this.lambs.filter(o => o !== l); this.did(what, l); }
  private live(l: Lamb) {
    const { lamb } = RAM, { land } = this.adventure, t = seconds(++l.age);
    const between = (share: number) => { l.x = l.from.x + (l.to.x - l.from.x) * share; l.z = l.from.z + (l.to.z - l.from.z) * share; };
    switch (l.act) {
      case 'pop': between(Math.min(1, t / 0.5)); if (t >= 0.5) this.set(l, 'rest'); return;
      case 'crouch': if (t >= lamb.crouch - lamb.leaps) this.set(l, 'leap', { x: l.x, z: l.z }); return;
      case 'leap': between(Math.min(1, t / lamb.leaps)); if (t >= lamb.leaps) this.set(l, 'rest'); return;
      case 'rest': if (t >= lamb.rests) this.set(l, 'hop'); return;
      case 'fly': {
        const next = ahead(l, l.way, lamb.fast / steps(1));
        if (far(next, this) < this.radius + 0.5 && this.act !== 'beaten' && !this.away) { this.pop(l, 'lambburst'); this.suffer(l.by, lamb.damage, lamb.stagger, true); return; }
        const stopped = !land.isFree(next.x, next.z, 0.3) || this.solids().some(b => far(b, next) < b.radius + 0.4);
        if (!stopped) { l.x = next.x; l.z = next.z; }
        if (stopped || far(l, l.from) >= lamb.flies) { if (l.health) this.set(l, 'rest'); else this.pop(l); }
        return;
      }
      case 'hop': {
        const p = this.people.sort((a, b) => far(a, l) - far(b, l))[0];
        if (!p) return;
        let way = wayTo(l, p);
        l.facing += Math.min(0.2, Math.max(-0.2, turnTo(l.facing, way)));
        if (far(l, p) < lamb.sees) {
          this.set(l, 'crouch', l.from, { x: p.x, z: p.z });
          this.warn({ shape: 'spot', x: round(p.x), z: round(p.z), radius: lamb.blast }, lamb.crouch, m => { if (this.lambs.includes(l) && (l.act === 'leap' || l.act === 'rest' || l.act === 'crouch')) { this.hurtIn(m, this.does.light, 0.5, m); this.did('lambzap', m); } }, { loose: true, others: true, look: 'storm' });
          return;
        }
        for (const o of [...this.lambs.filter(o => o !== l).map(o => ({ x: o.x, z: o.z, radius: 0.6 })), ...this.solids(), { x: this.x, z: this.z, radius: this.body }]) { const off = turnTo(way, wayTo(l, o)); if (far(l, o) < o.radius + 0.9 && Math.abs(off) < 1.4) way = wayTo(l, o) - Math.sign(off || 1) * 1.6; }
        land.walk(l, { dx: Math.sin(way) * lamb.speed / WALK_SPEED, dz: Math.cos(way) * lamb.speed / WALK_SPEED }, true);
      }
    }
  }

  protected override suffer(by: number, damage: number, stagger: number, thrown: boolean) {
    // Its bar doesn't fill while it is empty, or it would lie there for far too long.
    if (this.act === 'gather') { super.suffer(by, damage * GATHER.more, Math.min(stagger, 0.001), thrown); return; }
    super.suffer(by, damage, this.act === 'squall' ? Math.min(stagger, 0.001) : stagger, thrown);
    if (!REMADE.on || this.act !== 'toll' || !stagger || ++this.knocks < STORM.hits + STORM.more * (this.crowd - 1)) return;
    this.call(false); this.did('silent'); this.shake(STORM.shakes);
    if (!this.stunned) this.done();
  }
  override tick() {
    if (this.act === 'wait' || this.act === 'walk' || this.act === 'home') this.hastens = this.act !== 'home' && this.weak;
    super.tick();
    if (!this.hastens || this.stunned || this.gone || this.act === 'beaten') return;
    // A step more every so often: that way all of it goes faster together.
    this.owes += RAM.haste - 1;
    if (this.owes >= 1) { this.owes--; super.tick(); }
  }
  protected override warn(...[mark, lands, then, more]: Parameters<Boss['warn']>) { super.warn(mark, lands, then, { ...more, haste: this.haste }); }
  protected override always() {
    const { toll, boulders, wheel, parts } = RAM, { adventure } = this;
    // A new part of the fight begins, and it starts over if everyone leaves and it heals.
    if (this.part < 2 && this.left <= parts[this.part]!) { this.part++; this.did('part'); this.due.push(...(this.part > 1 ? ['wheel', 'shed'] : ['shed'])); }
    if (this.left >= 1) { this.part = 0; this.due.length = 0; }
    for (const p of adventure.players.values()) { const d = this.dashes.get(p.id); if (d?.count !== p.dashes) this.dashes.set(p.id, { count: p.dashes, step: d ? this.step : -99 }); }
    this.rings = this.rings.filter(r => {
      const from = r.radius;
      r.radius += toll.speed / steps(1);
      for (const p of this.people) {
        const away = far(p, r);
        if (r.met.has(p.id) || away < from - 0.25 || away >= r.radius + 0.2) continue;
        r.met.add(p.id);
        if (this.leaps(p) || away >= reachOf(r, wayTo(r, p), toll.reach, r.rocks)) continue;
        this.hurt(p, this.does.light, r, 0.7);
      }
      return r.radius < toll.reach;
    });
    if (FIERCE.on) { this.watch(); this.flick(); }
    const turning = this.wheel;
    if (turning && this.act !== 'wheel') this.wheel = null;
    else if (turning?.on) {
      turning.way += turning.side * wheel.turns / steps(1);
      this.facing += turning.side * wheel.turns / steps(1);
      const rocks = this.solids();
      for (const way of this.arms(turning)) for (const p of this.people) {
        const { along, aside } = inLane(this, way, p);
        if (along < 0 || along > reachOf(this, way, wheel.long, rocks) || Math.abs(aside) > wheel.wide + 0.2 || this.leaps(p) || this.step < (turning.hurt.get(p.id) ?? 0)) continue;
        turning.hurt.set(p.id, this.step + steps(1));
        this.hurt(p, this.does.light, this, 0.5);
      }
    }
    for (const l of [...this.lambs]) this.live(l);
    for (const b of this.boulders) if (b.broke && this.step - b.broke > steps(boulders.back)) this.raise(b.id);
    // The one it is stuck in falls apart as it pulls its horns out.
    const { lane } = this;
    if (lane?.into && this.act === 'stuck' && this.now >= this.lies - 0.05) { this.break(lane.into); this.lane = null; }
    else if (lane?.into && this.act !== 'stuck' && this.act !== 'charge') this.lane = null;
  }
  /** Sees where everyone runs to, and goes on at once when a button of the lab asks for something. */
  private watch() {
    if (FIERCE.next && (this.act === 'wait' || this.act === 'walk')) this.rest = 0;
    if (this.step % 4 === 0) for (const p of this.people) { const was = this.runners.get(p.id) ?? p; this.runners.set(p.id, { x: p.x, z: p.z, vx: (p.x - was.x) / 4, vz: (p.z - was.z) / 4 }); }
  }
  private flicks = 0;
  /** Small bolts while it does its other attacks, but not in its storm, the pause after it, or while it is stunned. */
  private flick() {
    if (this.stunned || ['home', 'rise', 'beaten', 'squall', 'gather', 'burst'].includes(this.act) || this.step % steps(FLICK.every)) return;
    const near = this.people.filter(p => far(p, this) < BOSS.sees), n = this.flicks++;
    for (let i = 0; i < Math.min(near.length, this.crowd > 2 ? FLICK.many : 1); i++) {
      const p = near[(n + i) % near.length]!, run = this.runners.get(p.id), on = run && (Math.floor(n / near.length) + i) % 2 ? steps(FLICK.leads) : 0;
      this.warn({ shape: 'spot', x: round(p.x + (run?.vx ?? 0) * on), z: round(p.z + (run?.vz ?? 0) * on), radius: FLICK.radius }, FLICK.lands, m => { this.hurtIn(m, FLICK.hurts, 0.2, m); this.did('flick', m); }, { loose: true, look: 'storm' });
    }
  }
  /** Whether someone dashes right now, or did a moment ago. */
  private leaps(p: Player) { return this.step - (this.dashes.get(p.id)?.step ?? -99) <= 5; }
  protected override ends() { this.rings = []; this.wheel = null; for (const l of [...this.lambs]) this.pop(l); }
}
