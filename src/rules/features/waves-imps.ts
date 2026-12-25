// Simple imps to test the attack on the lantern with, until combat.ts has the real ones. Not to be merged.
// waves.ts uses only spawnImp and removeImp, with the shape agreed for combat.ts. The rest is this file's own.
import type { Adventure } from '../adventure';
import { STEP_MS, WALK_SPEED } from '../config';
import type { Body } from '../land';
import type { Player } from '../world';

const SPEED = 2.3; // tiles per second
const HEALTH = 3;
const REACH = 1.7, ARC = 1.25, PUSH = 0.9, APART = 0.62;
/** In steps. The imp raises its arms before it hits, so you can see it coming. */
const RAISE = 12, REST = 14, STUN = 8, BETWEEN_SWINGS = 7;

/** Where an imp goes. With `hit` it stands still and attacks that spot. */
export interface Goal { x: number; z: number; hit: boolean }
export interface Orders { goal(imp: Imp): Goal | null; hit(imp: Imp): void; down(imp: Imp): void }
export interface Imp extends Body { readonly id: number }
interface Standin extends Imp { orders: Orders; health: number; stun: number; pushX: number; pushZ: number; hitting: number }

interface Crowd { all: Map<number, Standin>; next: number; rests: Map<number, number> }
const crowds = new WeakMap<Adventure, Crowd>();
const crowd = (adventure: Adventure) => {
  let c = crowds.get(adventure);
  if (!c) crowds.set(adventure, c = { all: new Map(), next: 1, rests: new Map() });
  return c;
};

export function spawnImp(adventure: Adventure, x: number, z: number, orders: Orders): Imp {
  const c = crowd(adventure), imp: Standin = { id: c.next++, x, z, facing: 0, orders, health: HEALTH, stun: 0, pushX: 0, pushZ: 0, hitting: 0 };
  c.all.set(imp.id, imp);
  return imp;
}
export function removeImp(adventure: Adventure, imp: Imp) { crowd(adventure).all.delete(imp.id); }

/** 0 walking, 1 about to hit, 2 knocked back. */
export const listImps = (adventure: Adventure): [id: number, x: number, z: number, facing: number, doing: number][] =>
  [...crowd(adventure).all.values()].map(i => [i.id, round(i.x), round(i.z), round(i.facing), i.stun > 0 ? 2 : i.hitting > 0 && i.hitting <= RAISE ? 1 : 0]);
const round = (n: number) => Math.round(n * 100) / 100;

export function stepImps(adventure: Adventure) {
  const { all, rests } = crowd(adventure), { land } = adventure;
  const walk = (imp: Standin, dx: number, dz: number, speed: number) => land.walk(imp, { dx: (dx * speed) / WALK_SPEED, dz: (dz * speed) / WALK_SPEED });
  for (const [player, rest] of rests) if (rest > 1) rests.set(player, rest - 1); else rests.delete(player);
  for (const imp of [...all.values()]) {
    if (!all.has(imp.id)) continue;
    if (imp.stun > 0) {
      const { facing } = imp;
      imp.stun--;
      walk(imp, imp.pushX, imp.pushZ, (PUSH * 1000) / (STUN * STEP_MS));
      imp.facing = facing;
      continue;
    }
    const goal = imp.orders.goal(imp);
    if (!goal) continue;
    const dx = goal.x - imp.x, dz = goal.z - imp.z, far = Math.hypot(dx, dz);
    if (goal.hit || imp.hitting > RAISE) {
      if (goal.hit) imp.facing = Math.atan2(dx, dz);
      imp.hitting++;
      if (imp.hitting === RAISE && goal.hit) imp.orders.hit(imp);
      if (imp.hitting >= RAISE + REST) imp.hitting = 0;
      continue;
    }
    imp.hitting = 0;
    if (far > 0.05) walk(imp, dx / far, dz / far, SPEED);
  }
  const list = [...all.values()];
  list.forEach((a, i) => { for (const b of list.slice(i + 1)) {
    const dx = b.x - a.x, dz = b.z - a.z, gap = Math.hypot(dx, dz);
    if (gap >= APART) continue;
    const push = (APART - gap) / 2, ux = gap > 1e-3 ? dx / gap : 1, uz = gap > 1e-3 ? dz / gap : 0;
    if (land.isFree(a.x - ux * push, a.z - uz * push)) { a.x -= ux * push; a.z -= uz * push; }
    if (land.isFree(b.x + ux * push, b.z + uz * push)) { b.x += ux * push; b.z += uz * push; }
  } });
}

/** Someone swings that way, in radians. */
export function swing(adventure: Adventure, player: Player, way: number) {
  const { all, rests } = crowd(adventure);
  if (rests.has(player.id)) return;
  rests.set(player.id, BETWEEN_SWINGS);
  adventure.news('waves', { t: 'swing', player: player.id, way: round(way) });
  for (const imp of [...all.values()]) {
    const dx = imp.x - player.x, dz = imp.z - player.z, far = Math.hypot(dx, dz) || 1;
    if (far > REACH || (far > 0.5 && (dx * Math.sin(way) + dz * Math.cos(way)) / far < Math.cos(ARC))) continue;
    imp.health--;
    Object.assign(imp, { stun: STUN, hitting: 0, pushX: dx / far, pushZ: dz / far });
    const down = imp.health <= 0;
    adventure.news('waves', { t: 'hit', id: imp.id, x: round(imp.x), z: round(imp.z), down });
    if (down) { all.delete(imp.id); imp.orders.down(imp); }
  }
}
