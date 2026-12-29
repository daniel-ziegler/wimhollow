// The moment when half of the ruined market rebuilds itself, as its pictures know it. view/features/mending.ts moves it on, and market.ts paints by it.
import { GATE } from '../../../rules/features/mending';

export const MEND = {
  /** Seconds since the power left Wim. Below 0 it hasn't. */
  uMend: { value: -1 },
  /** It is about to begin or runs, so everything that the wide view shows has to be there. */
  runs: false,
  /** The city is half rebuilt for good. */
  done: false,
  /** Wim wants to go back there, so the browser can fetch the other pictures already. */
  soon: false,
};
/** How much of the city shows while it is rebuilt: tiles up the screen, and along the ground for `app.look`. */
export const WIDE = { tall: 44, wide: 26, deep: 67 } as const;
/** Seconds that the wave takes for one tile, and how much later a stone lies for each tile that it is higher. The same in concept/market/village/mend.ts. */
export const WAVE = { tile: 0.3, high: 0.26 } as const;
export const reaches = (x: number, z: number) => Math.max(0, Math.hypot(x - GATE.x, z - GATE.z) - 1.5) * WAVE.tile;
const n = (v: number) => v.toFixed(3);
export const REACHES = /* glsl */`float reaches(vec3 p) { return max(0., length(p.xz - vec2(${n(GATE.x)}, ${n(GATE.z)})) - 1.5)*${n(WAVE.tile)}; }`;
