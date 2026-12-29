// The movement that goes with Wim's words: a loop, then a quick flight the way that you should go, and a slow float back. companion.ts says when and where to.
interface Spot { x: number; z: number }

/** In seconds: how long the loop takes, the flight ahead, the stop there and the float back. How far the loop goes to each side of its middle and up and down from there, in tiles, and at most how far ahead it flies, also on an upright screen, which shows less. */
export const SWING = { loop: 1.15, flies: 0.6, stops: 0.3, floats: 2.4, wide: 0.8, tall: 0.52, far: 2.4, farNarrow: 1.5 } as const;
const smooth = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

/** Where it is, `s` seconds after it began: along the way there, from 0 to 1, and in the loop, across the screen and up, in tiles. null: it is over. side: which way around, 1 to the right. */
export function swing(s: number, side: number, flies: boolean): { along: number; across: number; up: number } | null {
  if (s < SWING.loop) {
    // It begins at the top, because its words are right over it.
    const a = 2 * Math.PI * smooth(s / SWING.loop);
    return { along: 0, across: side * SWING.wide * Math.sin(a), up: SWING.tall * (Math.cos(a) - 1) };
  }
  const t = s - SWING.loop, back = t - SWING.flies - SWING.stops;
  if (!flies || back > SWING.floats) return null;
  return { along: back > 0 ? 1 - smooth(back / SWING.floats) : 1 - (1 - Math.min(1, t / SWING.flies)) ** 3, across: 0, up: 0 };
}

/** The point so far from one spot toward another, but never past it. */
export function toward(from: Spot, to: Spot, far: number): Spot {
  const x = to.x - from.x, z = to.z - from.z, long = Math.hypot(x, z) || 1, by = Math.min(1, far / long);
  return { x: from.x + x * by, z: from.z + z * by };
}
