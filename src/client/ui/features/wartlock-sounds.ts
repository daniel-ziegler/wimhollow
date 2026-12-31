// What the Wartlock sounds like as it fights. Until they are approved, only the sound lab plays them (NEW in makings/tunes.ts).
import type { WartlockSound } from '../../fight';
import type { Tools } from '../../makings/sound-takes';

export const WARTLOCK_SOUNDS: Readonly<Record<WartlockSound, (tools: Tools) => void>> = {
  // A big claw through the air, with a scrape at its end.
  claw: ({ t, p, tone, hiss }) => { hiss(t, 0.22, 260 * p, 1300 * p, 0.7, 0.07); tone(t, 0.2, 78 * p, 150 * p, 0.35, 'triangle'); hiss(t + 0.12, 0.1, 2600 * p, 1100, 0.3, 0.01); },
  // The ground takes it, and small stones fall after it.
  smash: ({ t, p, tone, hiss }) => { tone(t, 0.5, 110, 28, 1.3); hiss(t, 0.3, 900, 130, 0.9, 0.003); hiss(t + 0.06, 0.6, 320, 90, 0.5, 0.05); [0.2, 0.31, 0.45].forEach(d => tone(t + d, 0.04, 260 * p, 110, 0.18, 'triangle')); },
  // A croak, and then heavy feet that come faster.
  rush: ({ t, p, tone, hiss }) => { for (let i = 0; i < 5; i++) tone(t + i * 0.055, 0.06, (120 + i * 8) * p, 84, 0.35, 'sawtooth'); [0.36, 0.5, 0.62, 0.73, 0.83].forEach(d => { tone(t + d, 0.11, 105, 42, 0.65); hiss(t + d, 0.06, 620, 240, 0.35, 0.004); }); },
  // Fire is drawn into the staff.
  gathers: ({ t, tone, hiss }) => { hiss(t, 0.75, 240, 1700, 0.45, 0.6); tone(t, 0.75, 70, 190, 0.25, 'triangle'); },
  throws: ({ t, p, tone, hiss }) => { hiss(t, 0.4, 1500 * p, 380, 0.75, 0.02); tone(t, 0.28, 190 * p, 62, 0.55); },
  pours: ({ t, p, tone, hiss }) => { hiss(t, 0.26, 700 * p, 2000 * p, 0.38, 0.05); tone(t, 0.16, 150 * p, 270 * p, 0.16, 'triangle'); },
  // A ball goes off, and embers crackle on.
  bursts: ({ t, p, tone, hiss }) => { tone(t, 0.34, 135 * p, 38, 0.9); hiss(t, 0.32, 1600, 220, 0.7, 0.006); [0.16, 0.24, 0.35, 0.47].forEach(d => hiss(t + d, 0.03, 3600 * p, 1800, 0.14, 0.002)); },
  great: ({ t, tone, hiss }) => { tone(t, 0.9, 98, 24, 1.5); hiss(t, 0.12, 4200, 900, 0.9, 0.002); hiss(t, 0.85, 1200, 110, 1, 0.01); tone(t + 0.05, 0.6, 62, 30, 0.8, 'triangle'); },
  // Its great fire goes out before it is done.
  quenched: ({ t, p, tone, hiss }) => { hiss(t, 0.7, 5200, 1500, 0.55, 0.02); tone(t + 0.05, 0.4, 260 * p, 90, 0.35, 'triangle'); },
};
