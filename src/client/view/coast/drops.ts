// Steps down inside the land, such as the one to the Birch Grove: a rock face along the rim, and stairs down it.
// Everyone walks on flat ground, so the lower side isn't really lower. The camera looks down at a fixed slant, and a rock face that stands in front of the rim looks just like one below it.
// So each face is made below the rim, as at the shore, and then moved straight toward the camera until its foot is on the ground. In that strip nobody can walk, except on the stairs, which are laid flat on the ground.
import * as THREE from 'three';
import type { Coast } from '../../../rules/coast';
import { SEEN_DOWN, type Drop, type Stairs } from '../../../rules/divided-land';
import { chance } from '../../../rules/forest';
import { along } from '../../../rules/trail';
import type { Look } from '../land';
import type { Rim } from './line';
import { boulder, face, KIND, Shapes } from './rock';

const DOWN = { x: 0.669, z: 0.743 }, EACH = 0.17, LONG = 110, SOON = 14;
/** Half the stairs, as wide as the gap in what stops people. */
const WIDE = 1.9, STEPS = 6;
interface Part { readonly x: number; readonly z: number; readonly reach: number; job: Generator<void> | null }

export class Drops {
  readonly group = new THREE.Group();
  missing = 0;
  private readonly parts: Part[] = [];
  constructor(drops: readonly Drop[], private readonly coast: Coast | undefined, private readonly paint: THREE.Material) {
    for (const drop of drops) {
      const rims = this.rimsOf(drop);
      for (let from = 0; from < rims.length - 3; from += LONG) {
        const some = rims.slice(Math.max(0, from - 1), from + LONG + 2), mid = some[some.length >> 1]!;
        this.parts.push({ x: mid.x, z: mid.z, reach: LONG * EACH / 2 + 4, job: this.build(some, drop) });
      }
      for (const [n, stairs] of drop.stairs.entries()) this.parts.push({ x: stairs.x, z: stairs.z, reach: 6, job: this.steps(stairs, drop.high, n) });
    }
  }
  private rimsOf({ rim }: Drop): Rim[] {
    const fine = along(rim, 4), spots: { x: number; z: number }[] = [];
    let left = 0;
    for (let i = 1; i < fine.length; i++) {
      const [ax, az] = fine[i - 1]!, [bx, bz] = fine[i]!, long = Math.hypot(bx - ax, bz - az);
      for (; left < long; left += EACH) spots.push({ x: ax + (bx - ax) * left / long, z: az + (bz - az) * left / long });
      left -= long;
    }
    return spots.map(({ x, z }, i) => { const a = spots[Math.max(0, i - 3)]!, b = spots[Math.min(spots.length - 1, i + 3)]!, dx = b.x - a.x, dz = b.z - a.z, long = Math.hypot(dx, dz) || 1; return { s: 300 + i * EACH, x, z, nx: dz / long, nz: -dx / long }; });
  }
  private *build(rims: readonly Rim[], { high, stairs }: Drop): Generator<void> {
    const open = (r: Rim) => (this.coast && this.coast.land(r.x, r.z) < 0.6) || stairs.some(s => Math.abs((r.x - s.x) * s.dz - (r.z - s.z) * s.dx) < WIDE + 0.1 && Math.hypot(r.x - s.x, r.z - s.z) < 4);
    for (const behind of [false, true]) {
      const into = new Shapes(() => -high);
      let run: Rim[] = [];
      const flush = function* () { if (run.length > 3) yield* face(run, () => -high, into, { out: 0.5, lean: 0.35, seed: 6, behind }); run = []; };
      for (const [i, r] of rims.entries()) {
        const away = r.nx * DOWN.x + r.nz * DOWN.z < -0.15, next = rims[i + 1], nextAway = next ? next.nx * DOWN.x + next.nz * DOWN.z < -0.15 : away;
        // One more on each side, so that no gap shows where its front turns away.
        if (!open(r) && (away === behind || nextAway === behind)) run.push(r); else yield* flush();
      }
      yield* flush();
      if (!into.empty) this.add(into, behind ? 0 : high);
    }
  }
  /** Moved straight toward the camera, so that something this far below the ground comes to lie on it. */
  private add(into: Shapes, by: number) {
    const mesh = new THREE.Mesh(into.done(), this.paint); mesh.matrixAutoUpdate = false;
    mesh.matrix.setPosition(DOWN.x * by * SEEN_DOWN, by, DOWN.z * by * SEEN_DOWN); mesh.frustumCulled = by === 0; this.group.add(mesh);
  }
  private *steps({ x, z, dx, dz }: Stairs, high: number, n: number): Generator<void> {
    const into = new Shapes(() => -9), front = dx * DOWN.x + dz * DOWN.z, long = 1.3 + Math.max(0, -front) * (high * SEEN_DOWN + 1);
    /** A place on the stairs, laid on the ground right where the camera sees it. */
    const at = (out: number, aside: number, low: number, k: number) => { const by = low * SEEN_DOWN; return [x + dx * out - dz * aside + DOWN.x * by, 0.02 + (STEPS - k) * 0.004, z + dz * out + dx * aside + DOWN.z * by]; };
    /** Four corners, turned so that their front looks up. */
    const lay = (c: readonly number[][], normal: readonly number[], tone: number, cleft: number) => {
      const [p, q, r] = c as [number[], number[], number[]], turned = (q[2]! - p[2]!) * (r[0]! - p[0]!) - (q[0]! - p[0]!) * (r[2]! - p[2]!) < 0;
      into.add(c.flat(), c.flatMap(() => normal), c.flatMap(() => [tone, KIND.rock, cleft]), turned ? [0, 2, 1, 1, 2, 3] : [0, 1, 2, 2, 1, 3]);
    };
    for (let k = 0; k <= STEPS; k++) {
      const from = k / (STEPS + 1) * long - 0.12, to = (k + 1) / (STEPS + 1) * long, low = k / STEPS * high, lower = Math.min(high, (k + 1) / STEPS * high), parts = 3 + Math.floor(chance(n, k, 951) * 2);
      const ends = Array.from({ length: parts + 1 }, (_, i) => (i === 0 ? -WIDE - 0.25 * chance(n * 9 + k, 1, 952) : i === parts ? WIDE + 0.25 * chance(n * 9 + k, 2, 952) : -WIDE + (i + 0.5 * (chance(n * 9 + k, i, 953) - 0.5)) * WIDE * 2 / parts));
      // What shows between its stones is dark stone, not grass.
      const bed = [at(from, ends[0]!, low, k + 0.6), at(from, ends[parts]!, low, k + 0.6), at(to + 0.05, ends[0]!, k < STEPS ? lower : low, k + 0.6), at(to + 0.05, ends[parts]!, k < STEPS ? lower : low, k + 0.6)];
      lay(bed, [0, 0.7, 0], 0.15, 0.5);
      for (let i = 0; i < parts; i++) {
        const a = ends[i]! + 0.025, b = ends[i + 1]! - 0.025, tone = 0.3 + 0.6 * chance(n * 9 + k, i, 954), chip = 0.09 * (chance(n * 9 + k, i, 955) - 0.5);
        lay([at(from, a, low, k), at(from, b, low, k), at(to + chip, a, low, k), at(to + chip, b, low, k)], [-0.2, 0.78, 0.2], tone, 0);
        if (k < STEPS && front > -0.1) lay([at(to + chip, a, low, k), at(to + chip, b, low, k), at(to + chip, a, lower, k), at(to + chip, b, lower, k)], [dx, 0, dz], tone * 0.7, 0.35);
      }
    }
    yield;
    // Rocks hold them at both sides.
    for (const side of [-1, 1]) for (const [k, out, low] of [[0, 0.1, 0.1], [1, long * 0.6, high * 0.6], [2, long + 0.1, high]] as const) {
      const [a, , c] = at(out, side * (WIDE + 0.35), low, 0) as [number, number, number];
      yield* boulder(a, c, 0.36 + 0.2 * chance(n * 5 + side, k, 956), n * 13 + k + side * 3 + 40, () => 0, into);
    }
    this.add(into, 0);
  }
  frame(look: Look, hurried: boolean) {
    this.missing = 0;
    const until = performance.now() + (hurried ? 24 : 2), wide = Math.hypot(look.wide, look.tall / 0.643) / 2;
    for (const part of this.parts) {
      if (!part.job || Math.hypot(part.x - look.focus.x, part.z - look.focus.z) > wide + part.reach + SOON) continue;
      while (part.job && performance.now() < until) if (part.job.next().done) part.job = null;
      if (part.job) this.missing++;
    }
  }
  dispose() { for (const mesh of this.group.children) if (mesh instanceof THREE.Mesh) mesh.geometry.dispose(); }
}
