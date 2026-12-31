// The two little portals of a fence puzzle: a ring of dark stone with light that whirls in it. Mice go in at one and come out at the other, under any fence.
// Both look the same and nothing else on the board does, and motes of their light fly from one to the other, so that you see that they belong together.
import * as THREE from 'three';
import { bare, join, put } from '../shapes';
import { soft, turned, type Three, type Tones } from '../soft';
import { Batch, line } from '../ink';
import { hewn, line as ribbon } from './cave-shapes';
import { finished } from './ancient';

const TAU = Math.PI * 2, FACING_YOU = 0.733; // the way to the camera
const FRAME: Tones = [0x2b2546, 0x473d68, 0x6b5f8e], KEYS: Tones = [0x7a4a3a, 0xc08a4c, 0xf2cf88], POOL: Tones = [0x3a3aa8, 0x5a58d8, 0x7d78f0], MOTE: Tones = [0x8f86ff, 0xc4bcff, 0xf4f0ff];
/** How high its middle is, how far its light and its stones reach from there, and how far behind the middle of its bed it stands, so that mice are in front of it. */
const MIDDLE = 0.34, LIGHT = 0.235, STONES = 0.285, BACK = 0.14;
/** How long a mote takes from one to the other, and how many are on their way. */
const FLIES = { takes: 3600, many: 12 };

function* frame() {
  const many = 10, parts: THREE.BufferGeometry[] = [
    // A low step that it stands on.
    soft(turned([[0, 0], [0.3, 0], [0.3, 0.035], [0.27, 0.06], [0, 0.06]], 8, 24).scale(1, 1, 0.62), FRAME)];
  for (let i = 0; i < many; i++) { yield; const a = (i + 0.5) / many * TAU, at: Three = [Math.sin(a) * STONES, MIDDLE + Math.cos(a) * STONES, 0]; parts.push(hewn(at, [0.172, 0.105, 0.16], 410 + i, FRAME, [0, 0, -a], 0)); }
  // Bronze at its top and its sides, as on the pins of the fence.
  for (const i of [0, 1, 3]) { const a = i * TAU / 4, r = STONES + 0.045; parts.push(put(soft(new THREE.OctahedronGeometry(0.062, 0), KEYS), [Math.sin(a) * r, MIDDLE + Math.cos(a) * r, 0.055], [0, 0, a])); }
  yield;
  return join(parts);
}
const pool = () => bare(soft(new THREE.CircleGeometry(LIGHT + 0.02, 32).translate(0, MIDDLE, 0.01), POOL));
/** The arms of light, around their own middle. */
const arms = () => join([0, 1, 2].map(k => ribbon(Array.from({ length: 11 }, (_, i) => { const t = i / 10, a = k / 3 * TAU + t * 3.4, r = 0.03 + (LIGHT - 0.035) * t; return [Math.sin(a) * r, Math.cos(a) * r] as const; }), 0.052, (x, y) => new THREE.Vector3(x, y, 0.03))));
const mote = () => bare(soft(new THREE.OctahedronGeometry(0.064, 0), MOTE));

let shapes: Record<'frame' | 'pool' | 'arms' | 'mote', THREE.BufferGeometry> | null = null;
export function keepPortals(made: NonNullable<typeof shapes>) { shapes ??= made; }
/** Makes them in small parts, for a puzzle that somebody walks up to. */
export function* portalsSlowly(): Generator<void, NonNullable<typeof shapes>> {
  if (shapes) return shapes;
  const made = yield* frame(); yield;
  const whirl = arms(); yield;
  return shapes ??= { frame: made, pool: pool(), arms: whirl, mote: mote() };
}
/** Where the middle of its light is, over the ground. */
export const PORTAL_HIGH = MIDDLE;

/** spots: the middles of their two beds in the land. rises: whether they come out of the ground with their puzzle. */
export function portals(spots: readonly THREE.Vector2[], rises: boolean) {
  const s = shapes ?? finished(portalsSlowly()), group = new THREE.Group();
  const stones = new Batch(s.frame, false, line, rises), pools = new Batch(s.pool, true, line, rises), whirls = new Batch(s.arms, true, line, rises), motes = new Batch(s.mote, true, line, rises);
  group.add(stones.group, pools.group, whirls.group, motes.group);
  const at = spots.map(p => new THREE.Vector3(p.x - Math.sin(FACING_YOU) * BACK, 0, p.y - Math.cos(FACING_YOU) * BACK)), stands = at.map(p => new THREE.Matrix4().makeRotationY(FACING_YOU).setPosition(p));
  stones.place(stands); pools.place(stands);
  const [a, b] = at as [THREE.Vector3, THREE.Vector3], high = 0.45 + 0.12 * a.distanceTo(b);
  let turn = 0;
  return {
    group,
    /** busy: how far a mouse is in one of them, from 0 to 1. calm: nothing flies between them, as once the puzzle is solved. */
    frame(now: number, elapsed: number, busy: number, calm: boolean) {
      turn = (turn + Math.min(100, elapsed) / 1000 * (1.5 + busy * 7)) % TAU;
      whirls.place(stands.map(m => m.clone().multiply(new THREE.Matrix4().makeRotationZ(turn).scale(new THREE.Vector3().setScalar(1 + busy * 0.12)).setPosition(0, MIDDLE, 0))));
      motes.place(calm ? [] : Array.from({ length: FLIES.many }, (_, i) => {
        // They go over in one direction and then back in the other, as mice can.
        const round = now / FLIES.takes + i / FLIES.many, f = round % 1, there = i % 2 ? f : 1 - f, p = a.clone().lerp(b, there), size = Math.min(1, 6 * f, 6 * (1 - f));
        return new THREE.Matrix4().makeRotationY(now / 400 + i).scale(new THREE.Vector3().setScalar(Math.max(0.001, size))).setPosition(p.x, MIDDLE + Math.sin(f * Math.PI) * high, p.z);
      }));
    },
  };
}
