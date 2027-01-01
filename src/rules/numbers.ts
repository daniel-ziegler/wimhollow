// Small sums that many files need, for the rules and for drawing.

/** How far apart two places are, in tiles. */
export const far = (a: { readonly x: number; readonly z: number }, b: { readonly x: number; readonly z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** To hundredths, for messages and saves. */
export const round = (n: number) => Math.round(n * 100) / 100;
/** To a hundred thousandth, for where people are. That is finer than any correction that `Game.correct` makes, and all digits would make the most frequent message a third longer. */
export const fine = (n: number) => Math.round(n * 1e5) / 1e5;

/** Between 0 and 1. */
export const clamp = (v: number) => Math.max(0, Math.min(1, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** From 0 to 1, slow at both ends. */
export const smooth = (t: number) => t * t * (3 - 2 * t);
/** The same for any number: what is outside of 0 and 1 stays there. */
export const ease = (t: number) => smooth(clamp(t));
/** From 0 to 1, fast at first. */
export const out3 = (t: number) => 1 - (1 - t) ** 3;
/** From 0 where `at` is `from`, to 1 where it is `to`, slow at both ends. */
export const between = (from: number, to: number, at: number) => ease((at - from) / (to - from));
/** Damage and healing as players see it: never a fraction, always rounded up. The tiny bit off is for sums such as 0.1 + 0.2. */
export const whole = (n: number) => Math.ceil(n - 1e-6);
/** How much of its way something has gone that shoots out fast and is braked by the air: both are from 0 to 1. brakes: how hard, where 0 is not at all. At the end it is e^brakes times slower than at the start. */
export const braked = (time: number, brakes: number): number => (brakes ? (1 - Math.exp(-brakes * time)) / (1 - Math.exp(-brakes)) : time);
