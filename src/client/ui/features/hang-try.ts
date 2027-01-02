// The choice at /?test=shield-hang: how long a thrown shield hangs at its far end. It sets the same numbers as the sliders of “The throw (right click)”, so links and comments have it by themselves.
import { THROWS, type Throw } from '../../../rules/features/shield';

const GAME = structuredClone(THROWS), BEFORE = { silver_shield: { hangs: 0, drifts: 0, home: 26, gathers: 110, back: 0.5 }, acorn_shield: { hangs: 0, drifts: 0, home: 22, gathers: 110, back: 0.5 } };
export const HANG_WAYS = [['short', 'A short moment'], ['long', 'A whole second'], ['before', 'As before']] as const;
export type Hang = (typeof HANG_WAYS)[number][0];
const of = (way: Hang, item: keyof typeof GAME): Throw => ({ ...GAME[item], ...(way === 'long' ? { hangs: 1000 } : way === 'before' ? BEFORE[item] : {}) });
const items = ['silver_shield', 'acorn_shield'] as const;
export const hang = (way: Hang) => { for (const item of items) Object.assign(THROWS[item], of(way, item)); };
export const hangsSo = (way: Hang): boolean => items.every(item => THROWS[item].hangs === of(way, item).hangs);
