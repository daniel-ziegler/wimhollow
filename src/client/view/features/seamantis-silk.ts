// What the Seamantis waits in: a bundle of her own silk, tied up with red thread, which hangs between two big sewing needles. In tiles, looking along +z.
import * as THREE from 'three';
import type { Crown } from './boss-stunned';
import type { Core } from './cores';
import { bare, join, part, put } from '../shapes';
import { petal } from '../soft';
import { bar, blob, BossFigure, over, Springy, tube, type P } from './boss-figure';

const SILK = 0xfbf1e6, SHADE = 0xeeddd6, BAND = 0xe0c9cb, PINK = 0xf0a9c2, PALE = 0xf6ccd8, STEEL = 0xd5dae6, THREAD = 0xd9383d;
/** Where the needles cross, how long the bundle is, and how far its top hangs below that. */
const CROSS = 3.35, LONG = 2.35, DROP = 0.42;
/** How wide the bundle is, from its top at 0 to its bottom at 1. */
const wideAt = (t: number) => 0.13 + 0.72 * Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.02)) ** 0.8 * (0.62 + 0.5 * t);

function bundle() {
  const rows = 26, shape = new THREE.LatheGeometry(Array.from({ length: rows + 1 }, (_, i) => new THREE.Vector2(i === 0 || i === rows ? 0.001 : wideAt(i / rows), -i / rows * LONG)).reverse(), 30);
  /** A band of silk that goes around it, slanted. */
  const wrap = (t: number, slant: number, turn: number, thick: number, color: number) => tube(Array.from({ length: 25 }, (_, i): P => {
    const a = i / 24 * Math.PI * 2, at = Math.min(0.97, Math.max(0.03, t + Math.sin(a + turn) * slant)), r = wideAt(at) + 0.005;
    return [Math.sin(a) * r, -at * LONG, Math.cos(a) * r];
  }), () => thick, color, 48, 7);
  return join([
    part(shape, SILK),
    wrap(0.16, 0.04, 0.4, 0.05, SHADE), wrap(0.3, 0.07, 2.2, 0.055, BAND), wrap(0.45, -0.06, 0.9, 0.06, SHADE), wrap(0.6, 0.08, 1.4, 0.055, BAND), wrap(0.74, -0.05, 2.8, 0.055, SHADE), wrap(0.86, 0.03, 0.2, 0.05, BAND),
    bare(wrap(0.38, -0.1, 2.4, 0.026, THREAD)), bare(wrap(0.55, 0.12, 0.2, 0.026, THREAD)),
    // The tips of her petals look out at the bottom.
    ...[-1.1, -0.35, 0.35, 1.1].map((a, i) => part(put(petal({ long: 0.62, wide: 0.42, thick: 0.05, bend: 0.2, cup: 0.2, tip: 1.2, belly: 0.6, rows: 8, sides: 8 }).deleteAttribute('aLocal'), [0, 0, 0], [Math.PI - 0.5, a, 0]), i % 2 ? PINK : PALE, Math.sin(a) * 0.32, -LONG * 0.86, Math.cos(a) * 0.32)),
    // The knot on top
    blob([0, -0.02, 0], [0.17, 0.13, 0.17], SHADE), part(put(new THREE.TorusGeometry(0.14, 0.035, 7, 18), [0, -0.12, 0], [Math.PI / 2, 0, 0]), THREAD),
  ]);
}
/** One needle, from its tip in the ground up past the crossing to its eye. */
function pin(s: number) {
  const foot: P = [s * 1.35, -0.1, 0.05 * s], top: P = [s * -0.42, CROSS + 0.62, -0.05 * s], turn = Math.atan2(foot[0] - top[0], top[1] - foot[1]);
  return [bar(foot, top, 0.05, 0.085, STEEL, 12), part(put(new THREE.TorusGeometry(0.13, 0.045, 8, 22), [top[0] - s * 0.09, top[1] + 0.2, top[2]], [0, 0, turn], [0.8, 1.7, 1]), STEEL)];
}
const frame = () => join([
  ...pin(-1), ...pin(1),
  // Thread around the crossing
  ...[-0.07, 0, 0.07].map(y => part(put(new THREE.TorusGeometry(0.13, 0.032, 7, 18), [0, CROSS + y, 0], [Math.PI / 2 + y, 0, 0]), THREAD)),
]);
const cord = () => bar([0, 0, 0], [0, -DROP, 0], 0.03, 0.03, THREAD, 8);
/** A loose piece of silk that flies off. */

export class SilkFigure extends BossFigure {
  private readonly hangs = this.joint(this.whole, [0, CROSS, 0]); private readonly swing = new Springy(0, 26, 1.6); private readonly side = new Springy(0, 22, 1.4);
  get core(): Core { return { on: this.whole, at: [0, 1, 0], wide: 0.6 }; }
  /** Nobody can stun her in there. */
  get crown(): Crown { return { on: this.hangs, at: [0, 0, 0], up: 0.5, wide: 0.5 }; }
  constructor() {
    super();
    this.add(this.whole, frame()); this.add(this.hangs, cord()); this.add(this.joint(this.hangs, [0, -DROP, 0]), bundle());
  }
  protected move(act: string, age: number, seconds: number) {
    // It sways a little and breathes, swings when somebody hits it, and shakes harder and harder once she wakes up.
    const wakes = act === 'rise' ? over(age, 0, 0.35) : 0, { time, jolt } = this;
    this.hangs.rotation.set(this.swing.to(-jolt * 0.35, seconds) + Math.sin(time * 0.9) * 0.025, Math.sin(time * 0.5) * 0.12, this.side.to(jolt * 0.12, seconds) + Math.sin(time * 0.7) * 0.03 + Math.sin(time * 46) * 0.13 * wakes);
    const breath = Math.sin(time * 1.3) * 0.012 + wakes * 0.14;
    this.hangs.scale.set(1 + breath, 1 - breath * 0.5, 1 + breath);
  }
}
