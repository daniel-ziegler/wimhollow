// The Emberwood Greatbow, the largest thing that anyone carries: taller than its owner. Its grip is in the lower third, as on the longbows of Japan, so that it is this large and still stays off the ground.
import * as THREE from 'three';
import type { Shape } from '../items';
import { NIGHTGLASS } from './daggers';
import { ball, bare, flank, join, O, piece, rod, wound, type Flat } from './pieces';

const { DEEP, GLASS, EDGE, WRAP } = NIGHTGLASS;
/** Ember wood: dark bark, red wood, and the lighter wood where it was cut. */
export const EMBERWOOD = { BARK: 0x6a3a38, WOOD: 0xa8472f, CUT: 0xe08a5c } as const;
const { BARK, WOOD, CUT } = EMBERWOOD;
/** How far from the grip its string is tied, up and down, in tiles. See `TIED` in people.ts. */
export const GREATBOW = { up: 1.12, low: 0.62 } as const;

export function emberwoodGreatbow(string = true): Shape {
  const y = 0.16;
  /** One limb, whose string is tied so far from the grip. */
  const limb = (s: 1 | -1, long: number) => {
    const way: Flat = ([[0.03, 0.07], [0.105, 0.26], [0.115, 0.5], [0.02, 0.8], [-0.12, 0.95], [-0.185, 1.06], [-0.12, 1.24]] as const).map(([x, k]) => [x, y + s * k * long]), line = new THREE.CatmullRomCurve3(way.map(([a, b]) => new THREE.Vector3(a, b, 0)));
    const wide = (t: number) => 0.118 * Math.sin(Math.PI * Math.min(1, 0.32 + t * 0.6)) ** 0.8 + 0.018, thick = (t: number) => 0.06 * (1 - t * 0.5);
    /** A place on the limb, so far out toward its back. */
    const on = (t: number, out: number) => { const p = line.getPointAt(t), go = line.getTangentAt(t); return [p.x + go.y * s * wide(t) * out, p.y - go.x * s * wide(t) * out, Math.atan2(go.y, go.x)] as const; };
    const band = (t: number) => { const [x, up, a] = on(t, 0.22); return piece(new THREE.TorusGeometry(0.058 + wide(t) * 0.3, 0.017, 6, 16), WRAP, [x, up, 0], [Math.PI / 2, a - Math.PI / 2, 0], [1, 0.72, 1]); };
    return [
      // Red wood toward the target, the light wood where it was split toward the string, and a spine of night glass along its back.
      piece(flank(way, wide, thick, s), WOOD), piece(flank(way, t => wide(t) * 0.45, thick, s > 0 ? -1 : 1), CUT),
      rod([0.02, 0.14, 0.28, 0.42, 0.56, 0.7].map(t => { const [x, up] = on(t, 0.96); return [x, up, 0] as const; }), t => 0.034 * (1 - t * 0.55), GLASS, 18, 6),
      bare(rod([0.05, 0.2, 0.35, 0.5, 0.64].map(t => { const [x, up] = on(t, 1.2); return [x, up, 0.012] as const; }), t => 0.009 * (1 - t * 0.5), EDGE, 14, 5)),
      band(0.27), band(0.52),
      // Its end is a horn of night glass.
      rod([0.84, 0.92, 1].map(t => { const [x, up] = on(t, 0); return [x, up, 0] as const; }), t => 0.05 * (1 - t * 0.62), DEEP, 10, 7), piece(ball(8, 6), EDGE, [way[6]![0], way[6]![1], 0], O, 0.02),
      piece(new THREE.TorusGeometry(0.042, 0.015, 6, 14), WRAP, [-0.172, y + s * long, 0], [1.571, s * -0.7, 0]),
    ];
  };
  return { solid: join([
    ...limb(1, GREATBOW.up), ...limb(-1, GREATBOW.low), rod([[0.03, y - 0.13, 0], [0.045, y, 0], [0.03, y + 0.13, 0]], 0.054, BARK, 6), ...wound(y - 0.085, 7, 0.057, WRAP).map(o => o.translate(0.034, 0, 0)),
    ...(string ? [rod([[-0.17, y + GREATBOW.up, 0], [-0.17, y - GREATBOW.low, 0]], 0.01, 0xfff0d8, 2, 5)] : []),
  ]) };
}
