// How far the painted land reaches in the market's tiles, and whether it is the larger plateau of the divided land (`?bigger`).
// @ts-nocheck
export const BIGGER = location.search.includes('bigger');
export const BOUNDS = BIGGER ? { r0: -100, r1: 74, u0: -86, u1: 90 } : { r0: -62, r1: 62, u0: -56, u1: 90 };
