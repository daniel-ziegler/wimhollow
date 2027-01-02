// The large attacks of the Seamantis: the silk that everything of them is made of. It is the same loose strands as the silk that people sew with (view/gear/silk.ts). In tiles.
import { ROSE, WINE } from './midnight';
import { join, put } from '../shapes';
import { soft, tube, type Tones } from '../soft';

const PALE: Tones = [0x9a90b4, 0xece6f2, 0xffffff], LILAC: Tones = [0x857ba4, 0xc6bdd8, 0xefe9f8], RED: Tones = [0x8f1f30, 0xe23a42, 0xff8a7c];

/** In the last fight rose takes the place of lilac. */
const lilac = (last: boolean) => (last ? ROSE : LILAC);

/** A few threads that flow side by side along a way, thin at both ends. */
const strand = (way: (t: number) => readonly [number, number, number], tones: readonly Tones[], thick: number, rows: number, wave = 0.05, waves = 2) => tones.map((own, i) => {
  const lane = i - (tones.length - 1) / 2;
  return soft(tube(Array.from({ length: rows + 1 }, (_, k) => {
    const t = k / rows, [x, y, z] = way(t), [x2, , z2] = way(Math.min(1, t + 0.01)), [x1, , z1] = way(Math.max(0, t - 0.01)), long = Math.hypot(x2 - x1, z2 - z1) || 1;
    const aside = lane * thick * (1.5 + 1.4 * (2 * t - 1) ** 2) + Math.sin(t * Math.PI * 2 * waves + i * 1.3) * wave;
    return [x + (z2 - z1) / long * aside, y + Math.sin(t * 9 + i * 2) * thick * 0.5, z - (x2 - x1) / long * aside] as const;
  }), t => 0.004 + thick * Math.min(1, 0.05 + 4 * Math.min(t, 1 - t)), rows, 6), own);
});
/** What runs from a shadow to her as she drinks it, one long along +z: dark, with light in the middle. */
export const drain = () => join(strand(t => [0, 0.55 + 1.5 * t * t, t], [[WINE.night, WINE.deep, WINE.main], [WINE.main, WINE.light, WINE.rose], [WINE.night, WINE.deep, WINE.main]], 0.035, 24, 0.06, 2.5));
/** What a needle pulls along behind it, one long along +z. */
export const tail = (last = false) => join(strand(t => [0, 0, t], [PALE, RED, lilac(last)], 0.05, 20, 0.05, 1.5));
/** A band of silk across the clearing, one long along +z: loose strands beside and over each other, with a red one in the middle. */
export const ribbon = (last = false) => join([...strand(t => [0, 0.1, t], [lilac(last), PALE, RED, PALE, lilac(last)], 0.075, 44, 0.09, 3), ...strand(t => [0, 0.16, t], [PALE, lilac(last), PALE], 0.065, 44, 0.3, 2)]);
/** How wide the silk around her is made, in tiles. It is stretched to the circle. */
export const WEB = 5.5;
/** The silk that pulls tight all around her, as wide as the circle: strands from her to the edge, and two rounds across them. */
export const web = (last = false) => {
  const LILAC = lilac(last);
  const spokes = 12, R = WEB;
  return join([
    ...Array.from({ length: spokes }, (_, i) => strand(t => [0, 0.05 + Math.sin(t * Math.PI) * 0.4, 0.8 + t * (R - 0.85)], i % 3 ? [PALE, LILAC] : [PALE, RED], 0.06, 18, 0.09, 1.5).map(p => put(p, [0, 0, 0], [0, i / spokes * Math.PI * 2, 0]))).flat(),
    // Each hangs between two strands, and curves inward.
    ...[0.52, 0.95].flatMap(k => Array.from({ length: spokes }, (_, i) => strand(t => { const a = (i + t) / spokes * Math.PI * 2, r = R * k * (1 - 0.07 * Math.sin(t * Math.PI)); return [Math.sin(a) * r, 0.05 + Math.sin(k * Math.PI) * 0.4, Math.cos(a) * r]; }, [LILAC, PALE], 0.05, 8, 0.02, 1)).flat()),
  ]);
};
