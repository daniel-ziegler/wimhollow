// The riddle of the mushroom cook has exactly one answer, and needs every one of its lines.
import { expect, it } from 'vitest';
import { breaks, isMix, LARDER, RIDDLE, type FromLarder } from '../src/rules/cook';

const all = LARDER.flatMap(a => LARDER.flatMap(b => LARDER.flatMap(c => LARDER.map(d => [a, b, c, d] as FromLarder[])))).filter(isMix);
it('has one answer', () => { expect(all.filter(mix => breaks(mix) < 0)).toHaveLength(1); });
it('needs every line', () => { for (const left of RIDDLE) expect(all.filter(mix => RIDDLE.every(line => line === left || line.fits(mix))).length, left.says).toBeGreaterThan(1); });
