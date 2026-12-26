// The Bellwether, the second boss: a huge ram whose fleece is a storm cloud.
// It can't stop once it charges, so whoever stands in front of a boulder can make it run into that.
import type { Adventure } from '../../adventure';
import type { Player } from '../../world';
import { BOSS, Boss, HEAVY, LIGHT, round, steps } from './boss';
import { ahead, far, inLane, reachOf, wayTo, type Rock, type Spot } from './marks';

/** Everything to tune about its fight, in seconds and tiles. */
export const RAM = {
  health: 290, radius: 2.2, body: 1.5,
  /** Its horns, for whoever is close in front of it. */
  butt: { lands: 0.75, lasts: 1.3, radius: 3.5, arc: 1.1 },
  /** It scrapes a hoof and turns to you until `aims`. Then the lane shows and doesn't move any more, and at `goes` it runs to the end of it. `least` is how long a lane is at least worth it. */
  charge: { aims: 0.5, goes: 1.3, speed: 14, long: 13, least: 3, wide: 1.35, ends: 0.55, again: 5 },
  /** One ring for each stroke of the bell. Boulders stop it, and a dash goes through it. Below half its health it strikes twice. */
  toll: { lands: 1.25, second: 1, ends: 0.7, from: 1.6, reach: 9, speed: 6.5, again: 8 },
  /** Below half its health: the wool goes dark, spots show one after another, and lightning strikes them in that order. Every third is meant for someone. */
  burst: { starts: 0.7, spots: 9, every: 0.35, lands: 1.25, ends: 0.4, radius: 1.5, nearest: 2.2, farthest: 7.5, again: 14 },
  /** They stand around the middle of the clearing. A broken one comes up again somewhere else `back` later, with the next stroke of the bell or by itself. */
  boulders: { count: 4, radius: 1.05, away: 6.6, back: 9 },
} as const;
interface Boulder extends Rock { id: number; /** The step it broke, or 0. */ broke: number; /** The step it came up. */ up: number }

export class Bellwether extends Boss {
  readonly kind = 'bellwether'; readonly name = 'The Bellwether'; readonly alone = RAM.health; readonly radius = RAM.radius; readonly body = RAM.body;
  /** `stuck`: with its horns in a boulder. */
  protected override readonly stuns = new Set(['stunned', 'stuck']);
  private readonly boulders: Boulder[] = [];
  private lane: { from: Spot; way: number; long: number; into: Boulder | null } | null = null;
  private run_ = 0;
  private readonly met = new Set<number>();
  private rings: { x: number; z: number; radius: number; rocks: Rock[]; met: Set<number> }[] = [];
  private struck = 0;
  private readonly dashes = new Map<number, { count: number; step: number }>();

  constructor(adventure: Adventure, home: Spot, facing: number) {
    super(adventure, home, facing);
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
  protected override solids() { return this.boulders.filter(b => !b.broke); }
  protected override more() { return { boulders: this.solids().map(b => [b.id, round(b.x), round(b.z)]), dark: this.act === 'burst', into: this.act === 'charge' || this.act === 'stuck' ? this.lane?.into?.id ?? -1 : -1, runs: this.running }; }
  private get running() { return this.act === 'charge' && this.now > RAM.charge.goes; }
  protected override get light() { return this.running; }

  protected override choices(away: number) {
    const charge = this.isReady('charge') ? 5 : 0, toll = this.isReady('toll') && away < 7 ? 3 : 0, burst = this.weak && this.isReady('burst') ? 4 : 0;
    return { butt: away < RAM.butt.radius - 0.4 ? 5 : 0, charge, toll, burst };
  }
  protected override begins(act: string) {
    const { butt, charge, toll, burst } = RAM;
    if (act === 'butt') this.warn({ shape: 'wedge', x: 0, z: 0, way: 0, radius: butt.radius, arc: butt.arc }, butt.lands, m => { this.hurtIn(m, LIGHT, 1.4); this.did('butt'); }, { turns: true });
    if (act === 'charge') { this.wait(act, charge.again); this.lane = null; this.met.clear(); }
    if (act === 'toll') { this.wait(act, toll.again); this.ring(toll.lands); if (this.weak) this.struck = 2; else this.struck = 1; }
    if (act === 'burst') this.wait(act, burst.again);
  }
  private ring(lands: number) {
    const { from, reach } = RAM.toll, rocks = this.solids().map(({ x, z, radius }) => ({ x: round(x), z: round(z), radius }));
    this.warn({ shape: 'ring', x: round(this.x), z: round(this.z), radius: reach, rocks }, lands, () => {
      this.rings.push({ x: this.x, z: this.z, radius: from, rocks, met: new Set() });
      this.did('ring');
    });
  }

  protected run(now: number) {
    const { butt, charge, toll, burst } = RAM;
    if (this.act === 'butt') { if (now < butt.lands - 0.35) this.look(0.12); if (now >= butt.lasts) this.done(); return; }
    if (this.act === 'toll') {
      if (this.struck === 2 && this.at(toll.lands)) this.ring(toll.second);
      if (now >= toll.lands + (this.struck - 1) * toll.second + toll.ends) this.done();
      return;
    }
    if (this.act === 'burst') {
      const n = Math.floor((now - burst.starts) / burst.every + 1e-6);
      if (n >= 0 && n < burst.spots && this.at(burst.starts + n * burst.every)) this.cloud(n);
      if (now >= burst.starts + (burst.spots - 1) * burst.every + burst.lands + burst.ends) this.done();
      return;
    }
    // The charge
    if (!this.lane) {
      this.look();
      if (now < charge.aims) return;
      this.aim();
      if (!this.lane) { this.last = ''; this.done(0); }
      return;
    }
    if (now <= charge.goes) return;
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
        this.hurt(p, HEAVY, ahead(p, way + (aside < 0 ? 1 : -1) * Math.PI / 2, 1), 1.8);
      }
      if (this.run_ < long) return;
      this.run_ = long; this.age = steps(charge.goes) + 1;
      if (into) { this.did('crash', into, way); this.stun('stuck'); return; }
      this.did('stop', this, way);
      this.struck = this.age;
    }
    if (this.age - this.struck >= steps(charge.ends)) this.done();
  }
  /** Where it will run: up to a boulder, a tree or the end of the clearing. */
  private aim() {
    const { charge } = RAM, { land } = this.adventure, from = { x: this.x, z: this.z }, way = this.facing;
    const rocks = this.solids().map(b => { const { along, aside } = inLane(from, way, b); return { b, along: along - Math.sqrt(Math.max(0, (b.radius + 0.95) ** 2 - aside ** 2)), hits: along > 0 && Math.abs(aside) < b.radius + 0.7 }; }).filter(r => r.hits).sort((a, b) => a.along - b.along);
    let long = 0;
    while (long < charge.long) { const next = ahead(from, way, long + 0.25); if (!land.isFree(next.x, next.z, 1.1) || far(next, this.home) > BOSS.chase.reach) break; long += 0.25; }
    const first = rocks[0], into = first && first.along <= long ? first.b : null;
    if (into) long = Math.max(0.5, first!.along);
    if (!into && long < charge.least) return;
    this.lane = { from, way, long, into }; this.run_ = 0;
    this.warn({ shape: 'lane', x: round(from.x), z: round(from.z), way: round(way), long: round(long + (into ? 0.3 : 1)), wide: charge.wide }, charge.goes - charge.aims, () => { this.did('charge', from, way); }, { look: into ? 'trick' : '' });
  }
  private cloud(n: number) {
    const { burst } = RAM, random = () => this.adventure.random(), near = this.people.filter(p => far(p, this) < burst.farthest + 2), meant = n % 3 === 0 ? near[Math.floor(random() * near.length)] : undefined;
    const at = meant ?? ahead(this, (n * 0.382 + random() * 0.2) * Math.PI * 2, burst.nearest + (burst.farthest - burst.nearest) * Math.sqrt(random()));
    this.warn({ shape: 'spot', x: round(at.x), z: round(at.z), radius: burst.radius }, burst.lands, m => { this.hurtIn(m, LIGHT, 0.4, m); this.did('bolt', m); }, { loose: true, look: 'storm' });
  }

  protected override always() {
    const { toll, boulders } = RAM, { adventure } = this;
    for (const p of adventure.players.values()) { const d = this.dashes.get(p.id); if (d?.count !== p.dashes) this.dashes.set(p.id, { count: p.dashes, step: d ? this.step : -99 }); }
    this.rings = this.rings.filter(r => {
      const from = r.radius;
      r.radius += toll.speed / steps(1);
      for (const p of this.people) {
        const away = far(p, r);
        if (r.met.has(p.id) || away < from - 0.25 || away >= r.radius + 0.2) continue;
        r.met.add(p.id);
        if (this.leaps(p) || away >= reachOf(r, wayTo(r, p), toll.reach, r.rocks)) continue;
        this.hurt(p, LIGHT, r, 0.7);
      }
      return r.radius < toll.reach;
    });
    for (const b of this.boulders) if (b.broke && this.step - b.broke > steps(boulders.back)) this.raise(b.id);
    // The one it is stuck in falls apart as it pulls its horns out.
    const { lane } = this;
    if (lane?.into && this.act === 'stuck' && this.now >= BOSS.stunned - 0.05) { lane.into.broke = this.step; this.did('broke', lane.into); this.lane = null; }
    else if (lane?.into && this.act !== 'stuck' && this.act !== 'charge') this.lane = null;
  }
  /** Whether someone dashes right now, or did a moment ago. */
  private leaps(p: Player) { return this.step - (this.dashes.get(p.id)?.step ?? -99) <= 5; }
  protected override ends() { this.rings = []; }
}
