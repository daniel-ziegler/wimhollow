// The silk that every patch is sewn with (rules/features/silk.ts): a strand of soft threads that floats and shines a little. Each of the four has its own color and looks more magical than the one before.
import type { Shape } from '../items';
import { put } from '../shapes';
import { soft, tube, type Tones } from '../soft';
import { join, TAU } from './pieces';
import * as THREE from 'three';

/** How a silk is made. Every part of it is at least 4 points thick where it lies on the ground, because finer threads blur together there.
 * `loose`: how many threads lie side by side, and a twist has one more. The rest is for the braid: `threads`: two are twisted, three are braided. `crossings`: how often they change places, so how tight the braid is, and `ease` how much of that is in the middle. `wide`: how far they swing aside. The last of its tones is light, if it is `lit`. */
interface Silk { threads: number; loose: number; crossings: number; ease: number; wide: number; thick: number; tones: readonly Tones[]; light: Tones; lit: boolean; stars: readonly Star[] }
type Star = readonly [x: number, y: number, size: number];

/** One long, soft wave from below to the top. */
const WAY = new THREE.CatmullRomCurve3(([[-0.46, 0.21, 0], [-0.33, 0.13, 0.01], [-0.17, 0.15, 0.02], [0, 0.3, 0.03], [0.17, 0.45, 0.02], [0.33, 0.47, 0.01], [0.46, 0.39, 0]] as const).map(p => new THREE.Vector3(...p)), false, 'centripetal');

/** 'flow' has loose threads side by side, 'twist' a soft cord and 'braid' a tight one. Only one stays once it is chosen. */
export type Weave = 'braid' | 'flow' | 'twist';
/** The threads of one silk. */
function strand({ threads, loose, crossings, ease, wide, thick, tones, light, lit }: Silk, weave: Weave): Shape {
  const solid: THREE.BufferGeometry[] = [], glow: THREE.BufferGeometry[] = [], n = weave === 'braid' ? threads : loose + (weave === 'twist' ? 1 : 0), all = lit ? [...tones, light] : tones;
  const add = (shape: THREE.BufferGeometry, i: number) => { const own = all[i % all.length]!; (own === light ? glow : solid).push(soft(shape, own)); };
  const spot = (t: number, aside: number, up: number) => { const p = WAY.getPointAt(t), along = WAY.getTangentAt(t); return [p.x - along.y * aside, p.y + along.x * aside, p.z + up] as const; };
  for (let i = 0; i < n; i++) {
    const lane = i - (n - 1) / 2, short = n < 2 ? 0 : Math.abs(lane) / n * 0.22, slip = lane * 0.02, r = weave === 'flow' ? (n < 2 ? 0.043 : 0.036) : weave === 'twist' ? 0.036 : thick;
    add(tube(Array.from({ length: 49 }, (_, k) => {
      if (weave !== 'braid') {
        const t = Math.min(1, Math.max(0, short / 2 + slip + (1 - short) * k / 48)), from = Math.abs(2 * t - 1);
        if (weave === 'flow') return spot(t, lane * r * (1.75 + 1.1 * from ** 2) + Math.sin(t * TAU + i * 1.3) * 0.014, -Math.abs(lane) * 0.012);
        const a = i / n * TAU + (t - Math.sin(t * TAU) / TAU * 0.3) * TAU * 1.5, out = r * (n < 3 ? 1.02 : n < 4 ? 1.18 : n < 5 ? 1.42 : 1.7) * (1 - 0.3 * from ** 3);
        return spot(t, Math.sin(a) * out, Math.cos(a) * out);
      }
      const long = 1 - (i * 0.4 % 1) * 0.12, t = (1 - long) * (i % 2) + long * k / 48, a = (i / threads + (t - Math.sin(t * TAU) / TAU * ease) * crossings / threads) * TAU + 0.6, from = Math.abs(2 * t - 1);
      return spot(t, Math.sin(a) * wide * (1 - 0.35 * from ** 3), (threads < 3 ? Math.cos(a) : Math.sin(2 * a)) * thick * 1.25 * (1 - 0.6 * from ** 4));
    }), t => 0.004 + r * Math.min(1, (weave === 'flow' ? 0.02 : 0.1) + 3 * Math.min(t, 1 - t)) ** 0.9, 72, 8), i);
  }
  return { solid: join(solid), ...(glow.length && { glow: join(glow) }) };
}
/** For the bag, whose picture stands still: the same with its stars around it. In the world they rise from it instead (features/gathering.ts). */
export function silkPicture(kind: keyof typeof SILK, weave: Weave = WEAVE): Shape {
  const { solid, glow } = strand(SILK[kind], weave), { stars, light } = SILK[kind];
  return { solid: solid!, glow: join([...(glow ? [glow] : []), ...stars.map(([x, y, size]) => soft(star(size).translate(x, y, 0.06), light))]) };
}
/** Four long points, seen from the front. */
const star = (size: number) => { const s = new THREE.Shape(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i % 2 ? size * 0.34 : size; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } return put(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false })); };

/** Each is a clear step up from the one before: two loose threads, then a tighter and tighter braid with more light and more stars. */
const SILK = {
  pale: { threads: 2, loose: 1, crossings: 2.4, ease: 0.55, wide: 0.045, thick: 0.036, tones: [[0x9a90b4, 0xece6f2, 0xffffff], [0x857ba4, 0xc6bdd8, 0xefe9f8]], light: [0xc9b8f0, 0xf0e8ff, 0xffffff], lit: false, stars: [[-0.13, 0.42, 0.08]] },
  blue: { threads: 3, loose: 2, crossings: 4.5, ease: 0.55, wide: 0.07, thick: 0.04, tones: [[0x2f6ebc, 0x68b6f4, 0xc4eaff], [0x1f4f98, 0x3f86d6, 0x86c4f6], [0x4688cc, 0xa6defc, 0xe8f8ff]], light: [0x5cc0f0, 0xc0f2ff, 0xffffff], lit: false, stars: [[-0.17, 0.45, 0.1], [0.2, 0.15, 0.08]] },
  violet: { threads: 3, loose: 3, crossings: 6, ease: 0.55, wide: 0.084, thick: 0.044, tones: [[0x643a9c, 0xae78e8, 0xe6caff], [0x4a2880, 0x8248c4, 0xbd92ee]], light: [0xd060c8, 0xffb4ee, 0xffffff], lit: true, stars: [[-0.19, 0.47, 0.115], [0.21, 0.13, 0.1], [-0.38, 0.43, 0.06]] },
  golden: { threads: 3, loose: 4, crossings: 8, ease: 0.1, wide: 0.09, thick: 0.044, tones: [[0xb87018, 0xfcc038, 0xffe88c], [0xa05a10, 0xe89a20, 0xffcc58]], light: [0xe09020, 0xfff0a0, 0xffffff], lit: true, stars: [[-0.21, 0.5, 0.135], [0.23, 0.1, 0.12], [-0.4, 0.44, 0.07], [0.41, 0.15, 0.07]] },
} as const satisfies Record<string, Silk>;
const WEAVE: Weave = 'flow';
export const paleSilk = () => strand(SILK.pale, WEAVE);
export const blueSilk = () => strand(SILK.blue, WEAVE);
export const violetSilk = () => strand(SILK.violet, WEAVE);
export const goldenSilk = () => strand(SILK.golden, WEAVE);
/** The stars that rise from each silk where it lies in the world: their color, how many at once, and how high they get. */
export const SILK_STARS: { readonly [item: string]: { color: number; count: number; high: number } | undefined } = {
  pale_silk: { color: 0xf4eeff, count: 3, high: 0.65 }, blue_silk: { color: 0xb0ecff, count: 4, high: 0.75 }, violet_silk: { color: 0xffb0ec, count: 6, high: 0.9 }, golden_silk: { color: 0xffe880, count: 8, high: 1.1 },
};
