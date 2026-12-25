// Thistle imps: how they wander, chase, pounce and get hurt. combat.ts runs them, and other features can call spawnImp().
// They live only in memory, because they move all the time. After a restart there are new ones.
import type { Adventure } from '../adventure';
import { PLAYER_RADIUS, STEP_MS, WALK_SPEED } from '../config';
import type { Thing } from '../things';
import type { Player } from '../world';
import { CAIRNS_REACH } from './cairns';
import { GARDENS, reachOf } from './puzzle-board';

/** From the combat prototype. Distances are in tiles, times in milliseconds, speeds in tiles per second. */
export const IMP = {
  /** radius: how much room it takes. target: how wide it is for weapons, which is more, so that a near miss still hits. */
  hp: 18, radius: 0.36, target: 0.6, speed: 2.5, stroll: 1,
  /** It leaves people alone until one hits it. Then it goes for them until they are this far away or knocked out. */
  lose: 9,
  sprout: 750,
  /** It crouches for `wind`, stops turning for the last `lock` of it, then jumps `leap` tiles. */
  range: 2.15, wind: 720, lock: 200, pounce: 270, leap: 2.7, tired: 850, bite: 0.6,
  /** What a pounce takes from someone's health. */
  damage: 20,
  hurt: 520, dead: 700,
  /** This many hits in a row make it mad: it is thrown back, then pounces and nothing stops it. */
  temper: 3, madPush: 7, killPush: 7,
  /** How many may pounce at the same person at once. */
  together: 2,
} as const;

/** The browser gets the place in this list, so add new ones at the end. */
export const IMP_STATES = ['sprout', 'idle', 'chase', 'wind', 'pounce', 'tired', 'hurt', 'dead'] as const;
export type ImpState = (typeof IMP_STATES)[number];

/** What a feature can tell an imp to do. */
export interface ImpOrders {
  /** One of the group's things. It goes for this, and for whoever hits it until they get away. Read again on every step, so it may change. */
  goal: { x: number; z: number };
  /** How far from the goal it stops to attack it. Usually 1.6. With 0 it only walks there. */
  reach?: number;
  /**
   * How to get to someone it can't walk straight to. With a `reach` over 0, something has to be broken there first: it
   * pounces at that, and `bite` is called. null: straight at them.
   */
  around?(imp: Imp, who: { x: number; z: number }): { x: number; z: number; reach: number } | null;
  /** A pounce landed on the goal, or on what `around` said to break. */
  bite?(imp: Imp): void;
  /** People beat it. Not called for removeImp(). */
  died?(imp: Imp): void;
}

export interface Imp {
  readonly id: number;
  x: number; z: number; facing: number;
  vx: number; vz: number;
  hp: number;
  state: ImpState;
  /** When this state began. */
  since: number;
  /** Which way it pounces. */
  dir: number;
  /** Who hit it last, by player id. null: nobody, so it goes for its goal or wanders. */
  target: number | null;
  /** Hits taken since it last got its breath back. */
  row: number;
  mad: boolean;
  bitten: boolean;
  /** What stands in its way to someone, while it pounces at that. */
  barrier: { x: number; z: number } | null;
  /** Which way round a garden it is going: 1, -1, or 0 when nothing is in the way. */
  side: number;
  home: { x: number; z: number };
  stroll: { x: number; z: number; until: number };
  readonly orders: ImpOrders | null;
  /** Everyone who hit it, by adventure.key(). Each of them can get a tuft. */
  readonly hitBy: Set<string>;
  /** Where it was lately, to judge a punch by what that player saw. */
  readonly trail: { at: number; x: number; z: number }[];
}

/** Imps stay this far from the edge of a fence puzzle, and leave anyone there alone, so that nobody is bitten while they think. */
const GARDEN_PEACE = 2.5;
/** One sent to something that stands closer than that may go there, but still not into the garden. */
const GARDEN_EDGE = 0.4;
export interface GardenSpot { x: number; z: number; reach: number }
/** How near a place is to a fence puzzle: 'in' where no imp ever goes, 'by' where it only goes for something that stands there. */
export function gardenAt(gardens: readonly GardenSpot[], at: { x: number; z: number }): 'in' | 'by' | null {
  const gap = Math.min(...gardens.map(g => far(g, at) - g.reach));
  return gap < GARDEN_EDGE ? 'in' : gap < GARDEN_PEACE ? 'by' : null;
}
/** The cairn puzzle counts as a garden too. */
export const gardensIn = (things: Iterable<Thing>): GardenSpot[] =>
  [...things].flatMap(t => { const garden = t.kind === 'garden' && GARDENS.find(g => g.id === t.state.board); return garden ? [{ x: t.x, z: t.z, reach: reachOf(garden) }] : t.kind === 'cairns' ? [{ x: t.x, z: t.z, reach: CAIRNS_REACH }] : []; });

const KEEP_TRAIL = 700;
const TAU = Math.PI * 2, STEP = STEP_MS / 1000, STRIDE = WALK_SPEED * STEP;
export const wrap = (a: number) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** The imps of one running world. */
export class Imps {
  readonly all = new Map<number, Imp>();
  private next = 1;
  private gardens: GardenSpot[] = [];

  /** mayFight: whether an imp may go after someone. bite: a pounce reached someone. */
  constructor(private readonly adventure: Adventure, private readonly mayFight: (p: Player) => boolean, private readonly bite: (p: Player, imp: Imp) => void) {}

  private canFight(p: Player) { return this.mayFight(p) && !this.atGarden(p); }
  /** Whether a place is so close to a fence puzzle that imps stay away from it. */
  atGarden(at: { x: number; z: number }) { return gardenAt(this.gardens, at) !== null; }

  spawn(x: number, z: number, orders: ImpOrders | null): Imp | null {
    const { land, now } = this.adventure;
    if (!land.isFree(x, z)) return null;
    const imp: Imp = {
      id: this.next++, x, z, facing: this.adventure.random() * TAU, vx: 0, vz: 0, hp: IMP.hp, state: 'sprout', since: now, dir: 0, target: null, row: 0, mad: false, bitten: false, barrier: null, side: 0,
      home: { x, z }, stroll: { x, z, until: 0 }, orders, hitBy: new Set(), trail: [],
    };
    this.all.set(imp.id, imp);
    return imp;
  }

  set(imp: Imp, state: ImpState) { imp.state = state; imp.since = this.adventure.now; }

  /** Where it was at a moment, for someone who saw it late. */
  static at(imp: Imp, when: number): { x: number; z: number } {
    let best: { x: number; z: number } = imp, gap = Infinity;
    for (const spot of imp.trail) if (Math.abs(spot.at - when) < gap) { best = spot; gap = Math.abs(spot.at - when); }
    return best;
  }

  /** Someone hit it. `angle` is the way it is pushed. */
  strike(imp: Imp, angle: number, hit: { damage: number; push: number }) {
    imp.hp = Math.max(0, imp.hp - hit.damage);
    imp.row++;
    const dead = imp.hp === 0, maddened = imp.row >= IMP.temper;
    const tough = !dead && imp.mad && (imp.state === 'hurt' || imp.state === 'wind' || imp.state === 'pounce');
    const push = dead ? IMP.killPush : tough ? 1 : maddened ? Math.max(hit.push, IMP.madPush) : hit.push;
    imp.vx = Math.sin(angle) * push; imp.vz = Math.cos(angle) * push;
    if (tough) return;
    imp.facing = angle + Math.PI;
    imp.mad = maddened;
    imp.barrier = null;
    this.set(imp, dead ? 'dead' : 'hurt');
  }

  /** Finds the gardens again. Call it before step(). */
  look() {
    this.gardens = gardensIn(this.adventure.things.values());
  }

  step() {
    for (const imp of this.all.values()) {
      this.think(imp);
      this.move(imp, imp.vx * STEP, imp.vz * STEP);
      if (imp.state !== 'dead' && imp.state !== 'pounce' && imp.state !== 'sprout') this.giveWay(imp);
      const { now } = this.adventure;
      imp.trail.push({ at: now, x: imp.x, z: imp.z });
      while (imp.trail[0]!.at < now - KEEP_TRAIL) imp.trail.shift();
      if (imp.state === 'dead' && now - imp.since > IMP.dead) this.all.delete(imp.id);
    }
  }

  private think(imp: Imp) {
    const { now } = this.adventure, t = now - imp.since;
    const slow = (rate: number) => { const k = Math.exp(-rate * STEP); imp.vx *= k; imp.vz *= k; };
    const go = (speed: number, angle: number) => { const k = Math.min(1, STEP * 9); imp.vx += (Math.sin(angle) * speed - imp.vx) * k; imp.vz += (Math.cos(angle) * speed - imp.vz) * k; };
    const turn = (angle: number, rate: number) => { imp.facing += wrap(angle - imp.facing) * Math.min(1, STEP * rate); };
    const to = (at: { x: number; z: number }) => Math.atan2(at.x - imp.x, at.z - imp.z);
    const goal = imp.orders?.goal ?? null;

    switch (imp.state) {
      case 'sprout': slow(9); if (t >= IMP.sprout) this.set(imp, goal ? 'chase' : 'idle'); break;
      case 'idle': {
        // It strolls a little, stops, and strolls on, never far from where it grew.
        if (now >= imp.stroll.until) {
          const a = this.adventure.random() * TAU, r = this.adventure.random() * 3;
          const to = { x: imp.home.x + Math.sin(a) * r, z: imp.home.z + Math.cos(a) * r };
          imp.stroll = { ...(this.atGarden(to) ? { x: imp.x, z: imp.z } : to), until: now + 3000 + this.adventure.random() * 4000 };
        }
        if (far(imp, imp.stroll) > 0.3 && imp.stroll.until - now > 1500) { turn(to(imp.stroll), 6); go(IMP.stroll, imp.facing); } else slow(8);
        break;
      }
      case 'chase': {
        let who = this.target(imp);
        if (who && far(imp, who) > IMP.lose) who = null;
        imp.target = who?.id ?? null;
        if (!who && !goal) { imp.home = { x: imp.x, z: imp.z }; this.set(imp, 'idle'); break; }
        const via = who && (imp.orders?.around?.(imp, who) ?? null);
        const at = via ?? who ?? goal!, gap = far(imp, at), reach = via ? via.reach : who ? IMP.range : imp.orders!.reach ?? 1.6;
        if (gap < 0.15) { slow(12); break; }
        turn(this.around(imp, to(at), gap), 9);
        const crowd = who && !via ? [...this.all.values()].filter(o => o !== imp && o.target === who.id && (o.state === 'wind' || o.state === 'pounce')).length : 0;
        if (gap < reach && t > 300) {
          if (crowd < IMP.together) { imp.dir = to(at); imp.barrier = via; this.set(imp, 'wind'); break; }
          go(gap < reach * 0.8 ? -1 : 0, imp.facing); // waits for its turn
        } else go(IMP.speed, imp.facing);
        break;
      }
      case 'wind': {
        slow(12);
        const at = imp.barrier ?? this.target(imp) ?? goal;
        if (at && t < IMP.wind - IMP.lock) imp.dir += wrap(to(at) - imp.dir) * Math.min(1, STEP * 10);
        imp.facing = imp.dir;
        if (t >= IMP.wind) { imp.bitten = false; this.set(imp, 'pounce'); }
        break;
      }
      case 'pounce': {
        if (t >= IMP.pounce) { imp.vx *= 0.3; imp.vz *= 0.3; this.set(imp, 'tired'); break; }
        const speed = IMP.leap / (IMP.pounce / 1000);
        imp.vx = Math.sin(imp.dir) * speed; imp.vz = Math.cos(imp.dir) * speed;
        if (imp.bitten) break;
        if (imp.barrier && this.passes(imp, imp.barrier, 1)) { imp.bitten = true; imp.orders?.bite?.(imp); break; }
        for (const p of this.adventure.players.values()) if (this.canFight(p) && this.passes(imp, p, IMP.bite) && this.sees(imp, p)) { imp.bitten = true; this.bite(p, imp); }
        if (!imp.bitten && !imp.barrier && imp.target === null && goal && this.passes(imp, goal, 1)) { imp.bitten = true; imp.orders!.bite?.(imp); }
        break;
      }
      case 'tired': slow(9); imp.row = 0; imp.mad = false; if (t >= IMP.tired) this.set(imp, 'chase'); break;
      case 'hurt': {
        slow(6.5);
        if (t < IMP.hurt) break;
        const at = this.target(imp);
        if (imp.mad && at) { imp.dir = to(at); this.set(imp, 'wind'); } else this.set(imp, 'chase');
        break;
      }
      case 'dead': slow(5.5); break;
    }
  }

  /** Whether this step of a pounce comes within `reach` of a point. A pounce covers half a tile a step. */
  private passes(imp: Imp, at: { x: number; z: number }, reach: number) {
    const dx = imp.vx * STEP, dz = imp.vz * STEP, along = Math.max(0, Math.min(1, ((at.x - imp.x) * dx + (at.z - imp.z) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(imp.x + dx * along - at.x, imp.z + dz * along - at.z) < reach;
  }

  /** Whether no wall stands between them. Walls are thin, so a bite could reach through. */
  private sees(from: { x: number; z: number }, to: { x: number; z: number }) {
    const parts = Math.ceil(far(from, to) / 0.1);
    for (let i = 1; i < parts; i++) if (!this.adventure.land.isFree(from.x + ((to.x - from.x) * i) / parts, from.z + ((to.z - from.z) * i) / parts, 0.01)) return false;
    return true;
  }

  private target(imp: Imp): Player | null {
    const who = imp.target === null ? undefined : this.adventure.players.get(imp.target);
    return who && this.canFight(who) ? who : null;
  }

  /** Moves by the same rules as people, so trees, water and walls stop it. */
  private move(imp: Imp, dx: number, dz: number) {
    const parts = Math.ceil(Math.hypot(dx, dz) / STRIDE - 1e-9), body = { x: imp.x, z: imp.z, facing: 0 };
    for (let i = 0; i < parts; i++) {
      this.adventure.land.walk(body, { dx: dx / parts / STRIDE, dz: dz / parts / STRIDE });
      for (const g of this.gardens) {
        const gap = far(body, g), out = Math.min(STRIDE, g.reach + this.room(imp) - gap);
        if (out > 0 && gap > 1e-6) this.adventure.land.walk(body, { dx: (body.x - g.x) / gap * out / STRIDE, dz: (body.z - g.z) / gap * out / STRIDE });
      }
    }
    imp.x = body.x; imp.z = body.z;
  }
  /** How far it stays from the edge of a garden. */
  private room(imp: Imp) { return imp.orders && this.atGarden(imp.orders.goal) ? GARDEN_EDGE : GARDEN_PEACE; }
  /** The way to go when a garden may lie between: straight on, or else along its edge, always round the same side until the way is clear. */
  private around(imp: Imp, angle: number, gap: number): number {
    const room = this.room(imp), ahead = Math.min(gap, 1.2);
    const clear = (a: number) => this.gardens.every(g => far({ x: imp.x + Math.sin(a) * ahead, z: imp.z + Math.cos(a) * ahead }, g) >= Math.min(g.reach + room, far(imp, g)));
    if (clear(angle)) { imp.side = 0; return angle; }
    for (let bend = 0.25; bend < Math.PI; bend += 0.25) for (const side of imp.side ? [imp.side] : [1, -1]) if (clear(angle + bend * side)) { imp.side = side; return angle + bend * side; }
    return angle;
  }
  /** Steps out of people and other imps. Only imps are moved, because a browser moves its own player. */
  private giveWay(imp: Imp) {
    const clear = (at: { x: number; z: number }, need: number, share: number) => {
      const dx = imp.x - at.x, dz = imp.z - at.z, gap = Math.hypot(dx, dz);
      if (gap < need && gap > 1e-6) this.move(imp, dx / gap * (need - gap) * share, dz / gap * (need - gap) * share);
    };
    for (const p of this.adventure.players.values()) clear(p, PLAYER_RADIUS + IMP.radius, 1);
    for (const other of this.all.values()) if (other !== imp && other.state !== 'dead') clear(other, IMP.radius * 2, 0.5);
  }
}
