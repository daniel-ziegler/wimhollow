// What strong enemies do about whoever shoots at them from afar: from Elite on, each kind that has no other way has one of its own, or people could walk backwards and shoot it for nothing.
// The Thistle imp leaps, the Thistlurk winds itself up for long and then whirls after you, the Totterstack squeezes itself together and jumps, for one big slam. The Blarebell likes to be far away, so it stays there: it zaps you, which makes you slow, and its blast follows.
// The others need none: they run faster than people walk, leap or charge from afar, or throw something back.
// Each only does it after someone has shot at it from a distance for a while, and stands there for a moment before. Nothing stops it then. The ground shows it, but for the leap of the imp, where its crouch has to be enough, because a circle made it harmless.
import { STEP_MS } from '../../config';
import type { Player } from '../../world';
import type { ImpKind } from './index';
import type { Imp } from '../imps';
import { headsTo, soonAt } from './aim';
import type { KindStep } from './kind';
import { isFrom } from './ranks';
import { isScary, SIGNS } from './dread';
import { REMADE } from './remade';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. */
export interface Closer {
  /** Only at someone further away than `near` and nearer than `far`. */
  near: number; far: number;
  /** How long it winds up, and how long before the end it stops turning. */
  wind: number; lock: number;
  /** How fast it comes, and how far it goes at most. */
  speed: number; long: number;
  /** How much further than to you it goes. Below 0 it stops short of you. */
  past: number;
  /** How far to each side of its way it hits, or how large the circle is that it lands in. */
  wide: number;
  /** So fast it still turns after you on its way, in radians per second, until it is past you. */
  steers?: number;
}
/** on: 0 is the way from before. waits: someone has to be out of its reach for so long, and hit it at least every `minds`. again: from one to the next. */
export const CLOSERS = {
  on: 1, waits: 900, minds: 2500, again: 5000,
  imp: { near: 3, far: 10.5, wind: 700, lock: 140, speed: 16, long: 13, past: 0.3, wide: 1.05 } as Closer,
  thistlurk: { near: 3.6, far: 10.5, wind: 1100, lock: 120, speed: 20, long: 15, past: 2.6, wide: 0.75, steers: 3.2 } as Closer,
  totter: { near: 3.8, far: 10.5, wind: 750, lock: 160, speed: 13, long: 13, past: 0.2, wide: 1.8 } as Closer,
  /** Its zap is there at once. speed: only for how long it takes until its blast follows. */
  oompaw: { near: 3.4, far: 11, wind: 620, lock: 90, speed: 40, long: 13, past: 1.5, wide: 0.55 } as Closer,
  /** What the zap takes, and how slow it makes people for how long. A dash is as fast as ever. */
  zap: { damage: 8, lasts: 3000, pace: 0.35 },
};
export type CloserKind = 'imp' | 'thistlurk' | 'totter' | 'oompaw';
export const closerOf = (kind: ImpKind): Closer | null => (kind === 'imp' || kind === 'thistlurk' || kind === 'totter' || kind === 'oompaw' ? CLOSERS[kind] : null);

/** How far it goes is in `form` too, in tenths of a tile, above what else is in there, because the ground has to show it. */
const ROOM = 32;
export const withoutWay = (form: number) => form % ROOM;
export const wayIn = (form: number) => Math.floor(form / ROOM) / 10;
/** How long it is on its way, in milliseconds. */
export const flightOf = ({ speed }: Closer, form: number) => Math.max(STEP_MS * 4, Math.round(wayIn(form) / speed * 1000 / STEP_MS) * STEP_MS);

const wrap = (a: number) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI, TAU = Math.PI * 2;

/** What a kind does with it. hits: what whoever is in its way takes, and how far it pushes them. lands: the circle hits, and not the way there. done: what it does when it is there. */
export interface Arrival { damage: number; push: number; lands?: boolean; /** It stays where it is, and all of its way hits at once. met: whom it hit. */ zaps?: { met(who: Player): void }; done(): void }

/** An Elite imp goes right on with its leap after its slashes. True when it does. */
export function leapsOn(imp: Imp, { adventure: { now }, who, to, set }: KindStep): boolean {
  const { memory } = imp;
  if (!isScary(imp) || !REMADE.on || !who || now < (memory.closes ?? 0)) return false;
  set('crouch');
  if (imp.state !== 'crouch') return false;
  memory.closing = memory.leapt = 1; memory.closes = now + SIGNS.imp.again; imp.mad = true; imp.dir = to(who); imp.form = 0;
  return true;
}
/** Call it first in a kind's think(). True when that was its step. `crouch` is the wind-up here, and `spring` the way there. */
export function closesIn(imp: Imp, step: KindStep, { damage, push, lands, zaps, done }: Arrival): boolean {
  const { adventure: { now, players }, t, who, far, to, set } = step, { memory } = imp, C = closerOf(imp.kind)!;
  if (memory.closing && imp.state !== 'crouch' && imp.state !== 'spring') { memory.closing = 0; imp.form = withoutWay(imp.form); }
  if (!memory.closing) {
    if (!CLOSERS.on || !REMADE.on || !isFrom('elite', imp.rank)) return false;
    if (!who || far(who) < C.near) { memory.shotAt = 0; return false; }
    memory.shotAt ||= now;
    // Either it is free, or it was hit so often that it strikes back, and would do that far away from anybody.
    if (imp.state !== 'chase' && !(imp.mad && t <= STEP_MS * 2 && (imp.state === 'wind' || imp.state === 'brace'))) return false;
    if (now - memory.shotAt < CLOSERS.waits || now - imp.provoked > CLOSERS.minds || now < (memory.closes ?? 0) || far(who) > C.far || !step.may(who) || !step.sees(who)) return false;
    // One zap at a time for each person, however many Blarebells there are.
    if (zaps && step.adventure.land.numb.has(who)) return false;
    set('crouch');
    if ((imp.state as string) !== 'crouch') return false;
    memory.closing = 1; memory.closes = now + CLOSERS.again; imp.mad = true; imp.dir = to(who);
    // `t` is still that of what it did before.
    return true;
  }
  if (imp.state === 'crouch') {
    step.slow(14);
    if (who && t < C.wind - C.lock) {
      // Where they will be if they walk on like this, so that walking straight away isn't enough.
      // A zap has no way to go, so it counts on them to go on just as they do right now, and only a dash or a turn at the last moment gets them out of it.
      const at = zaps ? headsTo(imp, who, C.lock + STEP_MS * 2.5) : soonAt(imp, who, C.lock + far(who) / C.speed * 1000);
      imp.dir = at.dir;
      let long = Math.max(1, Math.min(C.long, at.far + C.past));
      if (zaps) for (let d = 0.6; d < long; d += 0.3) if (step.adventure.land.stopsShot(imp.x + Math.sin(at.dir) * d, imp.z + Math.cos(at.dir) * d, 0.1)) { long = d; break; }
      imp.form = withoutWay(imp.form) + Math.round(long * 10) * ROOM;
    }
    imp.facing = imp.dir;
    if (t < C.wind) return true;
    const long = wayIn(imp.form);
    memory.toX = imp.x + Math.sin(imp.dir) * long; memory.toZ = imp.z + Math.cos(imp.dir) * long; memory.flies = flightOf(C, imp.form);
    set('spring');
    return true;
  }
  const goal = { x: memory.toX!, z: memory.toZ! }, left = memory.flies! - t, wide = C.wide * step.reach * (lands ? step.size : 1);
  const hit = (p: { id: number; x: number; z: number }) => { const player = players.get(p.id)!; if (memory[`met${p.id}`] !== imp.since && step.may(player) && step.sees(player)) { memory[`met${p.id}`] = imp.since; if (step.hurt(player, damage, push)) zaps?.met(player); } };
  if (zaps) {
    step.slow(14);
    if (memory.zapped !== imp.since) {
      memory.zapped = imp.since;
      const sin = Math.sin(imp.dir), cos = Math.cos(imp.dir), long = wayIn(imp.form);
      for (const p of players.values()) { const dx = p.x - imp.x, dz = p.z - imp.z, along = dx * sin + dz * cos; if (along > 0 && along < long + 0.3 && Math.abs(dx * cos - dz * sin) < wide) hit(p); }
    }
    if (left > 0) return true;
  }
  if (C.steers && left > 0) {
    // It goes on after them until it is past them, and then straight on.
    const off = who ? wrap(to(who) - imp.dir) : 0;
    if (Math.abs(off) > Math.PI / 2) memory.past = imp.since;
    if (memory.past !== imp.since) imp.dir += Math.max(-1, Math.min(1, off / (C.steers * STEP_MS / 1000))) * C.steers * STEP_MS / 1000;
    goal.x = imp.x + Math.sin(imp.dir) * C.speed * left / 1000; goal.z = imp.z + Math.cos(imp.dir) * C.speed * left / 1000;
  }
  if (!lands && !zaps) for (const p of players.values()) if (far(p) < wide) hit(p);
  if (left > 0) {
    const gap = far(goal), a = to(goal), speed = Math.min(C.speed * 1.6, gap / (left / 1000));
    imp.vx = Math.sin(a) * speed; imp.vz = Math.cos(a) * speed; imp.facing = imp.dir;
    return true;
  }
  // A tree or a wall kept it from getting there.
  if (lands && far(goal) < 1) for (const p of players.values()) if (Math.hypot(p.x - goal.x, p.z - goal.z) < wide) hit(p);
  imp.vx *= 0.2; imp.vz *= 0.2;
  imp.mad = false; imp.row = 0; memory.closing = 0; memory.shotAt = 0; imp.form = withoutWay(imp.form);
  done();
  return true;
}
