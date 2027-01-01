// Where puddles stand on a rainy day. Everyone sees the same ones: they lie on open, flat ground, on paths first, and keep off water, trees and whatever people put there.
import { atRockFace, onStairs } from '../../rules/divided-land';
import { chance, CHUNK } from '../../rules/forest';
import { keepOut } from '../../rules/features/gathering';
import type { Land } from '../../rules/land';
import { solidRadius, thingInfo } from '../../rules/things';
import { MOST_PUDDLES, SKY } from './sky';

/** Something strikes the ground here: a puddle splashes and gets rings. False where there is none. features/rain.ts sets it. big: from 0 to 1. */
export const pools: { strike: ((x: number, z: number, big: number) => boolean) | null } = { strike: null };

export interface Puddle { x: number; z: number; r: number; own: number }
/** The land is laid out in squares this many tiles wide, with at most one puddle in each. This share of them has one. */
const APART = 5.5, SOME = 0.8;
/** How wide they are, from the middle, in tiles, and the room around them. */
const LEAST = 0.55, MORE = 0.6, ROOM = 0.35;
/** How often to look whether something was put down in one, in milliseconds. */
const LOOKS = 1500;
/** How long it may look for new ones in one picture, in milliseconds. Each square takes up to half of one on a slow computer, and the first rain needs about 200 of them. They come with the rain, little by little, so nobody sees that some are a few pictures later. */
const MAY_TAKE = 1.5;
/** Places around a puddle, and how far its widest bend reaches out, as a share of r. */
const AROUND = Array.from({ length: 12 }, (_, i) => [Math.cos(i * Math.PI / 6), Math.sin(i * Math.PI / 6)] as const), WIDEST = 1.28;

export class Puddles {
  /** Of each square: its puddle, as far as the land itself goes. */
  private squares = new Map<string, Puddle | null>();
  private near: Puddle[] = [];
  private seen = { x: 1e9, z: 1e9, at: -1e9 };
  /** Whether squares in the last picture were left for the next one. */
  private more = false;
  constructor(private readonly land: () => Land) {}
  forget() { this.squares.clear(); this.seen.at = -1e9; }

  private find(a: number, b: number, closed: ReturnType<typeof keepOut>): Puddle | null {
    const land = this.land(), { map } = land, { wild, size } = map;
    if (!wild || chance(a, b, 611) > SOME) return null;
    const own = chance(a, b, 612), r = LEAST + MORE * chance(a, b, 613);
    let best: Puddle | null = null, least = 1e9;
    for (let i = 0; i < 9; i++) {
      const x = (a + 0.12 + 0.76 * chance(a * 9 + i, b, 614)) * APART, z = (b + 0.12 + 0.76 * chance(a * 9 + i, b, 615)) * APART, far = r + ROOM;
      if (x < 2 || z < 2 || x > size - 2 || z > size - 2 || wild.beyond?.(x, z) || (wild.raised?.(x, z) ?? 0) > 0.01 || wild.shore(x, z) < far + 0.7 || (wild.stony?.(x, z) ?? 0) > 0.05) continue;
      if (closed.some(c => Math.hypot(c.x - x, c.z - z) < c.radius + far)) continue;
      const cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK);
      let free = true;
      for (let v = cz - 1; v <= cz + 1 && free; v++) for (let u = cx - 1; u <= cx + 1 && free; u++) free = !wild.scenery(u, v).some(s => Math.hypot(s.x - x, s.z - z) < s.radius + far + 0.25);
      // On a path if there is one, and otherwise out in the open.
      const cost = Math.min(4, wild.path(x, z)) + 2.5 * wild.woods(x, z);
      if (!free || cost >= least) continue;
      // All of it has to lie on flat, dry land: not over the rim of a cliff, a bank, a step or the edge of stone.
      const whole = AROUND.every(([dx, dz]) => { const u = x + dx * (r * WIDEST + 0.3), v = z + dz * (r * WIDEST + 0.3); return (wild.coast?.land(u, v) ?? 9) > 1 && wild.shore(u, v) > 0.5 && !land.beyond(u, v) && (wild.raised?.(u, v) ?? 0) <= 0.01 && (wild.stony?.(u, v) ?? 0) <= 0.05 && !onStairs(wild.drops, u, v); });
      if (whole && !atRockFace(wild.drops, x, z)) { least = cost; best = { x, z, r, own }; }
    }
    return best;
  }

  /** Those around a place, for this picture. reach: how far it shows, in tiles. */
  frame(x: number, z: number, reach: number, now: number) {
    if (!this.more && Math.hypot(x - this.seen.x, z - this.seen.z) < 1.5 && now - this.seen.at < LOOKS) return;
    this.seen = { x, z, at: now };
    const land = this.land(), found: Puddle[] = [], far = reach + 3, fresh: { a: number; b: number; off: number }[] = [];
    for (let b = Math.floor((z - far) / APART); b <= (z + far) / APART; b++) for (let a = Math.floor((x - far) / APART); a <= (x + far) / APART; a++) {
      const one = this.squares.get(`${a},${b}`);
      if (one === undefined) fresh.push({ a, b, off: Math.hypot((a + 0.5) * APART - x, (b + 0.5) * APART - z) });
      else if (one && Math.hypot(one.x - x, one.z - z) < far) found.push(one);
    }
    // Those near the middle first.
    fresh.sort((p, q) => p.off - q.off);
    const until = performance.now() + MAY_TAKE, closed = fresh.length ? keepOut({ land }) : [];
    let done = 0;
    for (; done < fresh.length && (!done || performance.now() < until); done++) {
      const { a, b } = fresh[done]!, one = this.find(a, b, closed);
      this.squares.set(`${a},${b}`, one);
      if (one && Math.hypot(one.x - x, one.z - z) < far) found.push(one);
    }
    this.more = done < fresh.length;
    const things = [...land.things.values()].filter(t => Math.hypot(t.x - x, t.z - z) < far + 2);
    this.near = found.filter(p => !things.some(t => Math.hypot(t.x - p.x, t.z - p.z) < p.r + (thingInfo(t.kind).grid ? 0.6 : Math.max(0.3, solidRadius(t))) + 0.15))
      .sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z)).slice(0, MOST_PUDDLES);
    SKY.uPuddles.value.forEach((spot, i) => { const p = this.near[i]; if (p) spot.set(p.x, p.z, p.r, p.own); else spot.set(0, 0, 0, 0); });
  }

  /** The puddle that someone here stands in, or null. The same sum as `puddle` in forest/paint.ts. */
  at(x: number, z: number): Puddle | null {
    const wet = SKY.uWet.value, t = Math.min(1, wet / 0.8), full = t * t * (3 - 2 * t);
    if (wet <= 0) return null;
    for (const p of this.near) {
      const dx = x - p.x, dz = z - p.z, a = Math.atan2(dz, dx) + p.own * 6.283;
      if (p.r * full * (1 + 0.2 * Math.sin(a * 2) + 0.06 * Math.sin(a * 3 + p.own * 17) + 0.02 * Math.sin(a * 5 + p.own * 31)) > Math.hypot(dx, dz) + 0.05) return p;
    }
    return null;
  }
}
