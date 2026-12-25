import { describe, expect, test } from 'vitest';
import { lightAt, middleOf, phaseAt, PHASES, ROUND_MS, TURNING_MS } from '../src/rules/daytime';

const MINUTE = 60_000;
describe('the time of day', () => {
  test('has 2 minutes of dawn, 8 of day, 2 of dusk and 6 of night, over and over', () => {
    const counted: Record<string, number> = {};
    for (let t = 0; t < ROUND_MS; t += MINUTE) { const { phase } = phaseAt(t); counted[phase] = (counted[phase] ?? 0) + 1; }
    expect(counted).toEqual({ dawn: 2, day: 8, dusk: 2, night: 6 });
    expect(phaseAt(1e12 + 5)).toEqual(phaseAt(1e12 + 5 + ROUND_MS * 7));
  });

  test('changes smoothly, also from night to dawn', () => {
    // How much of each phase is in the light, a tenth of a second apart.
    const share = (t: number) => { const { from, to, mix } = lightAt(t), of: Record<string, number> = { dawn: 0, day: 0, dusk: 0, night: 0 }; of[from]! += 1 - mix; of[to]! += mix; return of; };
    for (let t = 0; t < ROUND_MS; t += 100) {
      const a = share(t), b = share(t + 100);
      for (const phase in a) expect(Math.abs(a[phase]! - b[phase]!)).toBeLessThan(0.003);
    }
  });

  test('shows each phase by itself in its middle', () => {
    for (const [middle, phase] of [[1, 'dawn'], [6, 'day'], [11, 'dusk'], [15, 'night']] as const) expect(lightAt(middle * MINUTE)).toEqual({ from: phase, to: phase, mix: 0 });
    for (const phase of PHASES) expect(phaseAt(middleOf(phase)).phase).toBe(phase);
    expect(TURNING_MS).toBeLessThan(2 * MINUTE);
  });
});
