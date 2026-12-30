// The small symbols that say "this one is after you", drawn once for the health bars of enemies (view/features/aggro-marks.ts) and for those of bosses (ui/features/aggro-boss.ts). In a field of 32 by 32.
export const AGGRO_SIGNS = {
  /** The mark of anger from comics: four bent strokes. */
  anger: { lines: ['M20.5 1.5Q19.5 12.5 30.5 11.5', 'M30.5 20.5Q19.5 19.5 20.5 30.5', 'M11.5 30.5Q12.5 19.5 1.5 20.5', 'M1.5 11.5Q12.5 12.5 11.5 1.5'], wide: 4.4, color: '#ff4433' },
  /** Two crossed swords. */
  swords: { lines: ['M5 4L22 21', 'M27 4L10 21', 'M17.5 24.5L25 17', 'M14.5 24.5L7 17', 'M23 22.5L27.5 27', 'M9 22.5L4.5 27'], wide: 3.8, color: '#fff3e0' },
  /** The sight of something that aims. */
  target: { lines: ['M26 16A10 10 0 1 1 6 16A10 10 0 1 1 26 16Z', 'M16 1V7', 'M16 25V31', 'M1 16H7', 'M25 16H31', 'M16 16V16.01'], wide: 3.4, color: '#ff4433' },
} as const;
export type AggroSign = keyof typeof AGGRO_SIGNS;
/** The dark line around a symbol, in the same field. */
export const SIGN_INK = { color: '#1d1830', wide: 3.6 };
