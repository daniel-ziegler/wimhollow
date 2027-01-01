// A weak computer with an ordinary screen once stayed slow for good: its first step down drew exactly as many points as before, so the game took it for no help and went back.
import { expect, test, vi } from 'vitest';
vi.mock('../src/client/ui/pane', () => ({ kept: { read: () => undefined, write() {} } }));
vi.mock('../src/client/address', () => ({ TRY: '' }));
import { Fitting, levelsFor } from '../src/client/quality';

const SCREENS = [[1920 * 969, 1], [1792 * 998, 2], [1536 * 704, 1.25], [390 * 760, 3], [1366 * 650, 1], [3840 * 2000, 1]] as const;
/** Plays for so many milliseconds on a screen of 60 pictures a second. Returns what share of all points it then draws, how long pictures take, and how often that changed. */
function play(size: number, ratio: number, ms: number, graphics: number, code: number) {
  const levels = levelsFor(size, ratio), all = size * Math.min(2, ratio) ** 2, fitting = new Fitting(0, 0, levels.length - 1);
  const share = () => Math.min(1, levels[fitting.level]!.points / all), gap = () => Math.ceil(Math.max(graphics * share(), code) / 16.7) * 16.7;
  let changes = 0;
  for (let t = 0; t < ms; t += gap()) if (fitting.picture(gap(), code)) changes++;
  return { share: share(), gap: gap(), changes };
}

test('every step draws less than the one before, on any screen', () => {
  for (const [size, ratio] of SCREENS) {
    const points = levelsFor(size, ratio).map(l => Math.min(l.points, size * Math.min(2, ratio) ** 2));
    for (let i = 1; i < points.length; i++) expect(points[i]!).toBeLessThan(points[i - 1]!);
  }
});
test('a weak graphics chip gets smooth within seconds, and only as plain as it needs', () => {
  for (const [size, ratio] of SCREENS) {
    const { share, gap } = play(size, ratio, 7000, 34, 5);
    expect(gap).toBeLessThan(24); expect(share).toBeGreaterThan(0.15);
  }
});
test('stays sharp where drawing is fast, or where drawing less would not help', () => {
  expect(play(1792 * 998, 2, 120_000, 12, 5)).toMatchObject({ share: 1, changes: 0 });
  expect(play(1792 * 998, 2, 120_000, 12, 45)).toMatchObject({ share: 1, changes: 0 });
});
