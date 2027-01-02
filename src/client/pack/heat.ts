// How a fire looks that gusts have made faster (rules/element-verbs.ts): nearly white, and larger with each of them. On trial in the lab.
import { LOOK, type Paint } from './look';

/** From the edge in, then the light around it, and what its symbol is filled with and lit by. */
interface Hot { deep: string; middle: string; bright: string; core: string; glow: string; sign: readonly [light: string, color: string] }
const HOT: readonly Hot[] = [
  { deep: '#f08a24', middle: '#ffc74a', bright: '#fff0b0', core: '#ffffff', glow: '#ffcf70', sign: ['#fffbe8', '#ffe28a'] },
];
/** Which color a level has: 0 is the fire that everyone knows. */
export const hueOf = (level: number): number => Math.min(HOT.length, Math.max(0, level - 1));
/** How much larger its flames are. */
export const largerAt = (level: number): number => 1 + 0.35 * Math.min(4, level - 1);
export const paintOf = (hue: number): Paint => { const hot = HOT[hue - 1], own = LOOK.fire; return hot ? { ...own, deep: hot.deep, middle: hot.middle, bright: hot.bright, core: hot.core, glow: hot.glow } : own; };
/** The three colors that it has on a body, from dark to light. */
export const tonesOf = (hue: number): readonly [string, string, string] | null => { const hot = HOT[hue - 1]; return hot ? [hot.deep, hot.middle, hot.bright] : null; };
export const signOf = (hue: number): readonly [light: string, color: string] | null => HOT[hue - 1]?.sign ?? null;
