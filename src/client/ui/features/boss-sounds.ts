// What the Bellwether and the Seamantis sound like. Made in code, as all sounds of a fight: see combat-sounds.ts.
interface Tools {
  /** When it begins, and a little chance for the pitch. */
  t: number; p: number;
  tone(when: number, length: number, from: number, to: number, volume: number, type?: OscillatorType): void;
  hiss(when: number, length: number, from: number, to: number, volume: number, attack?: number): void;
}
export const BOSS_SOUNDS: Readonly<Record<string, (tools: Tools) => void>> = {
  swoosh: ({ t, p, hiss }) => hiss(t, 0.22, 380 * p, 1500 * p, 0.5, 0.06),
  // A big ram, deep and shaky, and its bell.
  bleat: ({ t, tone }) => { for (let i = 0; i < 9; i++) tone(t + i * 0.085, 0.1, 176 - i * 5, 150 - i * 4, 0.34, 'sawtooth'); BELL.forEach(([f, v]) => tone(t + 1.1, 1.5, f, f, v * 0.5)); },
  bell: ({ t, tone }) => { BELL.forEach(([f, v]) => tone(t, 1.9, f, f * 0.998, v)); tone(t, 0.3, 110, 42, 0.7); },
  gallop: ({ t, tone, hiss }) => { for (let i = 0; i < 6; i++) { tone(t + i * 0.13, 0.12, 120, 46, 0.6); hiss(t + i * 0.13, 0.07, 700, 260, 0.35, 0.004); } },
  skid: ({ t, hiss }) => hiss(t, 0.4, 900, 260, 0.5, 0.03),
  crash: ({ t, tone, hiss }) => { tone(t, 0.5, 105, 30, 1.2); hiss(t, 0.4, 1500, 200, 0.95, 0.004); hiss(t + 0.12, 0.5, 700, 180, 0.4, 0.03); BELL.forEach(([f, v]) => tone(t + 0.03, 0.8, f * 1.01, f, v * 0.45)); },
  rumble: ({ t, tone, hiss }) => { hiss(t, 0.45, 320, 140, 0.55, 0.05); tone(t, 0.3, 80, 40, 0.5); },
  storm: ({ t, hiss }) => { hiss(t, 1.4, 160, 90, 0.8, 0.25); hiss(t + 0.5, 1.1, 240, 100, 0.5, 0.2); },
  zap: ({ t, p, tone, hiss }) => { hiss(t, 0.16, 5200, 900, 0.6, 0.002); tone(t, 0.1, 1500 * p, 160, 0.16, 'square'); hiss(t + 0.04, 0.4, 420, 120, 0.5, 0.02); },
  crackle: ({ t, p, tone, hiss }) => { for (let i = 0; i < 6; i++) { hiss(t + i * 0.045, 0.05, 4200 * p - i * 300, 1500, 0.4, 0.002); tone(t + i * 0.045, 0.04, 900 - i * 90, 220, 0.12, 'square'); } hiss(t + 0.05, 0.5, 300, 110, 0.5, 0.02); },
  leap: ({ t, tone, hiss }) => { hiss(t, 0.35, 260, 1300, 0.45, 0.08); tone(t, 0.25, 90, 210, 0.4, 'triangle'); },
  thud: ({ t, tone, hiss }) => { tone(t, 0.45, 95, 28, 1.3); hiss(t, 0.35, 600, 130, 0.8, 0.004); },
  baa: ({ t, p, tone }) => { for (let i = 0; i < 5; i++) tone(t + i * 0.06, 0.07, (560 - i * 14) * p, (500 - i * 14) * p, 0.16, 'sawtooth'); },
  // A long blade comes out of its sheath, and what rings on it.
  draws: ({ t, tone, hiss }) => { hiss(t + 0.9, 0.42, 1800, 5600, 0.42, 0.2); tone(t + 1.28, 0.9, 1480, 1470, 0.13, 'triangle'); tone(t + 1.28, 0.7, 2230, 2215, 0.07, 'triangle'); },
  clang: ({ t, p, tone, hiss }) => { hiss(t, 0.06, 6200, 2400, 0.6, 0.002); [[1240, 0.3], [1870, 0.18], [2790, 0.1]].forEach(([f, v]) => tone(t, 0.42, f! * p, f! * p * 0.985, v!, 'triangle')); tone(t, 0.08, 300, 140, 0.4); },
  // Something large that moves, and that takes off.
  gusts: ({ t, p, tone, hiss }) => { hiss(t, 0.42, 220 * p, 900 * p, 0.75, 0.12); tone(t, 0.34, 120, 48, 0.6); },
  soars: ({ t, tone, hiss }) => { hiss(t, 0.5, 160, 1300, 0.85, 0.06); hiss(t + 0.7, 0.55, 2200, 260, 0.6, 0.45); tone(t + 0.7, 0.55, 420, 90, 0.22, 'triangle'); },
  // The Pandragon: a huge animal with the voice of a cub. It grumbles, breathes in, blows, chews, and roars.
  grumbles: ({ t, p, tone, hiss }) => { for (let i = 0; i < 8; i++) tone(t + i * 0.09, 0.11, (112 + (i % 2) * 14) * p, 92, 0.34, 'sawtooth'); tone(t + 0.8, 0.4, 260, 150, 0.35, 'triangle'); hiss(t + 0.8, 0.4, 700, 260, 0.4, 0.06); },
  inhales: ({ t, p, tone, hiss }) => { hiss(t, 0.55, 260 * p, 1900 * p, 0.8, 0.42); tone(t, 0.5, 190, 420, 0.3, 'triangle'); },
  blows: ({ t, p, tone, hiss }) => { hiss(t, 0.5, 700 * p, 2100 * p, 0.95, 0.03); hiss(t + 0.12, 0.6, 1500, 260, 0.55, 0.1); tone(t, 0.45, 105, 40, 0.8); },
  puffs: ({ t, p, tone, hiss }) => { hiss(t, 0.24, 800 * p, 2300 * p, 0.75, 0.015); tone(t, 0.18, 150, 60, 0.5); },
  grows: ({ t, p, tone, hiss }) => { for (let i = 0; i < 4; i++) { hiss(t + i * 0.035, 0.07, (900 + i * 260) * p, 2600, 0.42, 0.004); tone(t + i * 0.035, 0.09, (170 + i * 50) * p, 300 + i * 70, 0.24, 'triangle'); } tone(t, 0.18, 120, 60, 0.6); },
  // A star of wind bursts: a soft thud, a rush of air and two glassy notes.
  splat: ({ t, p, tone, hiss }) => { tone(t, 0.16, 170 * p, 62, 0.5); hiss(t, 0.32, 900 * p, 3200, 0.5, 0.01); tone(t + 0.02, 0.34, 1180 * p, 1170 * p, 0.12); tone(t + 0.07, 0.42, 1770 * p, 1760 * p, 0.08); },
  opens: ({ t, tone, hiss }) => { hiss(t, 0.5, 700, 2200, 0.25, 0.2); [523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.06, 0.34, f, f, 0.15, 'triangle')); },
  roar: ({ t, tone, hiss }) => { for (let i = 0; i < 11; i++) tone(t + i * 0.08, 0.12, 190 + 50 * Math.sin(i * 0.5) - (i % 2) * 22, 150, 0.42, 'sawtooth'); hiss(t, 1, 420, 1100, 0.7, 0.18); tone(t, 0.9, 74, 44, 0.8); },
  squeaks: ({ t, p, tone }) => [880, 1175, 990].forEach((f, i) => tone(t + i * 0.09, 0.08, f * p, f * 1.18 * p, 0.15, 'triangle')),
  munch: ({ t, tone, hiss }) => { for (let i = 0; i < 3; i++) { hiss(t + i * 0.15, 0.08, 1300, 420, 0.5, 0.004); tone(t + i * 0.15, 0.09, 210, 110, 0.4, 'triangle'); } [523, 659, 880].forEach((f, i) => tone(t + 0.42 + i * 0.07, 0.2, f, f, 0.18, 'triangle')); },
  sulks: ({ t, tone, hiss }) => { [420, 350, 280].forEach((f, i) => tone(t + i * 0.24, 0.26, f, f * 0.8, 0.28, 'triangle')); hiss(t + 0.75, 0.5, 900, 260, 0.4, 0.1); },
  lit: ({ t, tone, hiss }) => { hiss(t, 0.12, 900, 3200, 0.3, 0.02); [523, 784].forEach((f, i) => tone(t + 0.04 + i * 0.07, 0.3, f, f, 0.16, 'triangle')); },
  blazes: ({ t, p, tone, hiss }) => { hiss(t, 0.5, 420 * p, 1900 * p, 0.75, 0.05); hiss(t + 0.12, 0.6, 900, 240, 0.5, 0.05); tone(t, 0.4, 130, 52, 0.6); },
  // Scissors, needles and thread.
  snips: ({ t, hiss, tone }) => { for (const d of [0.7, 1.35]) { hiss(t + d, 0.07, 3200, 6400, 0.5, 0.02); tone(t + d + 0.05, 0.12, 2900, 2700, 0.12, 'triangle'); } },
  snip: ({ t, tone, hiss }) => { hiss(t, 0.1, 2600, 6800, 0.8, 0.02); tone(t + 0.04, 0.22, 2500, 2350, 0.2, 'triangle'); tone(t + 0.04, 0.09, 420, 180, 0.4); },
  stitch: ({ t, tone, hiss }) => { for (let i = 0; i < 9; i++) { tone(t + i * 0.055, 0.05, 900 + i * 45, 620, 0.16, 'triangle'); hiss(t + i * 0.055, 0.03, 2600, 1400, 0.25, 0.002); } },
  thread: ({ t, tone, hiss }) => { hiss(t, 0.18, 900, 3400, 0.35, 0.04); [523, 659].forEach((f, i) => tone(t + 0.12 + i * 0.07, 0.16, f, f, 0.18, 'triangle')); },
  // One strand of her thread gives, and then all of it.
  fray: ({ t, p, tone, hiss }) => { hiss(t, 0.07, 2400, 1200, 0.45, 0.002); tone(t, 0.16, 330 * p, 250 * p, 0.34, 'triangle'); tone(t + 0.02, 0.05, 990 * p, 700, 0.14, 'triangle'); },
  snap: ({ t, tone, hiss }) => { hiss(t, 0.12, 4200, 900, 0.7, 0.002); tone(t, 0.2, 440, 120, 0.5, 'triangle'); [523, 784].forEach((f, i) => tone(t + 0.08 + i * 0.08, 0.2, f, f, 0.18, 'triangle')); },
  untied: ({ t, tone }) => [659, 494].forEach((f, i) => tone(t + i * 0.07, 0.14, f, f * 0.98, 0.14, 'triangle')),
  jam: ({ t, tone, hiss }) => { for (let i = 0; i < 4; i++) { hiss(t + i * 0.07, 0.05, 1800, 900, 0.6, 0.003); tone(t + i * 0.07, 0.06, 320 - i * 40, 150, 0.4, 'square'); } [784, 988, 1175].forEach((f, i) => tone(t + 0.3 + i * 0.07, 0.24, f, f, 0.16, 'triangle')); },
  shade: ({ t, tone, hiss }) => { hiss(t, 0.5, 2400, 500, 0.4, 0.05); tone(t, 0.6, 330, 165, 0.2, 'triangle'); },
  // She gives up with a huff and a few words, and flies off.
  huff: ({ t, tone, hiss }) => { hiss(t, 0.3, 1500, 500, 0.4, 0.06); [620, 700, 560, 760, 540].forEach((f, i) => tone(t + 0.3 + i * 0.13, 0.11, f, f * (i % 2 ? 0.88 : 1.12), 0.14, 'triangle')); },
  wings: ({ t, tone, hiss }) => { for (let i = 0; i < 13; i++) hiss(t + i * 0.15, 0.11, 480, 1300, 0.42 * (1 - i / 15), 0.04); [523, 659, 784, 1047].forEach((f, i) => tone(t + 0.1 + i * 0.09, 0.22, f, f, 0.12, 'triangle')); },
  // A lamp loses a piece, and a blow that enemies hold off.
  chip: ({ t, p, tone, hiss }) => { hiss(t, 0.09, 3400, 900, 0.7, 0.002); tone(t, 0.13, 420 * p, 150, 0.7, 'triangle'); [1900, 1500, 2200].forEach((f, i) => tone(t + 0.07 + i * 0.05, 0.05, f * p, f * 0.8, 0.12, 'triangle')); },
  held: ({ t, p, tone, hiss }) => { tone(t, 0.3, 720 * p, 690 * p, 0.3, 'triangle'); hiss(t, 0.06, 900, 500, 0.3, 0.003); },
  soft: ({ t, p, tone, hiss }) => { tone(t, 0.12, 260 * p, 110, 0.6, 'triangle'); hiss(t, 0.08, 1400, 500, 0.35, 0.003); },
};
/** The tones that make a big bell, and how loud each is. */
const BELL = [[196, 0.42], [392, 0.26], [467, 0.2], [588, 0.14], [784, 0.12], [1046, 0.06]] as const;
