// The choice at /?test=shield-hang: how a thrown shield flies and hangs at its far end. It sets the same numbers as the sliders of “The throw (right click)”, so links and comments have it by themselves.
import { THROWS, type Throw } from '../../../rules/features/shield';

const GAME = structuredClone(THROWS), SLOWER = { silver_shield: { fast: 34, home: 36, gathers: 160, back: 0.8 }, acorn_shield: { fast: 26, hangs: 400, home: 30, gathers: 160, back: 1 } }, BEFORE = { silver_shield: { fast: 34, hangs: 0, drifts: 0, home: 26, gathers: 110, back: 0.5 }, acorn_shield: { fast: 26, hangs: 0, drifts: 0, home: 22, gathers: 110, back: 0.5 } };
export const HANG_WAYS = [['short', 'Fast, with a pause'], ['slower', 'Slower, with a pause'], ['before', 'Without a pause']] as const;
export type Hang = (typeof HANG_WAYS)[number][0];
const of = (way: Hang, item: keyof typeof GAME): Throw => ({ ...GAME[item], ...(way === 'slower' ? SLOWER[item] : way === 'before' ? BEFORE[item] : {}) });
const items = ['silver_shield', 'acorn_shield'] as const;
export const hang = (way: Hang) => { for (const item of items) Object.assign(THROWS[item], of(way, item)); };
export const hangsSo = (way: Hang): boolean => items.every(item => THROWS[item].hangs === of(way, item).hangs && THROWS[item].fast === of(way, item).fast);
