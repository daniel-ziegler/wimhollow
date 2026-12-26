// What the Seamantis sounds like. Made in code, as all sounds of a fight: see combat-sounds.ts.
interface Tools {
  /** When it begins, and a little chance for the pitch. */
  t: number; p: number;
  tone(when: number, length: number, from: number, to: number, volume: number, type?: OscillatorType): void;
  hiss(when: number, length: number, from: number, to: number, volume: number, attack?: number): void;
}
export const BOSS_SOUNDS: Readonly<Record<string, (tools: Tools) => void>> = {
  swoosh: ({ t, p, hiss }) => hiss(t, 0.22, 380 * p, 1500 * p, 0.5, 0.06),
  leap: ({ t, tone, hiss }) => { hiss(t, 0.35, 260, 1300, 0.45, 0.08); tone(t, 0.25, 90, 210, 0.4, 'triangle'); },
  thud: ({ t, tone, hiss }) => { tone(t, 0.45, 95, 28, 1.3); hiss(t, 0.35, 600, 130, 0.8, 0.004); },
  // Scissors, needles and thread.
  snips: ({ t, hiss, tone }) => { for (const d of [0.7, 1.35]) { hiss(t + d, 0.07, 3200, 6400, 0.5, 0.02); tone(t + d + 0.05, 0.12, 2900, 2700, 0.12, 'triangle'); } },
  snip: ({ t, tone, hiss }) => { hiss(t, 0.1, 2600, 6800, 0.8, 0.02); tone(t + 0.04, 0.22, 2500, 2350, 0.2, 'triangle'); tone(t + 0.04, 0.09, 420, 180, 0.4); },
  stitch: ({ t, tone, hiss }) => { for (let i = 0; i < 9; i++) { tone(t + i * 0.055, 0.05, 900 + i * 45, 620, 0.16, 'triangle'); hiss(t + i * 0.055, 0.03, 2600, 1400, 0.25, 0.002); } },
  thread: ({ t, tone, hiss }) => { hiss(t, 0.18, 900, 3400, 0.35, 0.04); [523, 659].forEach((f, i) => tone(t + 0.12 + i * 0.07, 0.16, f, f, 0.18, 'triangle')); },
  untied: ({ t, tone }) => [659, 494].forEach((f, i) => tone(t + i * 0.07, 0.14, f, f * 0.98, 0.14, 'triangle')),
  jam: ({ t, tone, hiss }) => { for (let i = 0; i < 4; i++) { hiss(t + i * 0.07, 0.05, 1800, 900, 0.6, 0.003); tone(t + i * 0.07, 0.06, 320 - i * 40, 150, 0.4, 'square'); } [784, 988, 1175].forEach((f, i) => tone(t + 0.3 + i * 0.07, 0.24, f, f, 0.16, 'triangle')); },
  shade: ({ t, tone, hiss }) => { hiss(t, 0.5, 2400, 500, 0.4, 0.05); tone(t, 0.6, 330, 165, 0.2, 'triangle'); },
  soft: ({ t, p, tone, hiss }) => { tone(t, 0.12, 260 * p, 110, 0.6, 'triangle'); hiss(t, 0.08, 1400, 500, 0.35, 0.003); },
};
