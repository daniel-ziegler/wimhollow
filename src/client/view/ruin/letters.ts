// The letters on the tablet: runes for our own alphabet, drawn for this game. Whoever cut them only had a blade, so every stroke is straight, and small and capital letters are the same.
import { seeded } from '../../../rules/map';
import { Dice } from './breaking';

/** Each stroke as points x,y, where a capital is 10 high and stands on 0. A stroke that begins with @ is a dot. Every letter, digit and common mark is here, so the text can change freely. */
const RUNES: { readonly [letter: string]: string } = {
  A: '0,0 2.5,10 5,0 | 0.9,4.9 4.1,3.1', B: '0,0 0,10 | 0,10 3.8,7.7 0,5.3 | 0,5.3 4.3,2.6 0,0', C: '3.8,9.6 0,5 3.8,0.4', D: '0,0 0,10 | 0,9.4 4.6,5 0,0.6',
  E: '0,0 0,10 | 0,10 3.6,8.4 | 0,5.8 3.2,4.3 | 0,1.7 3.6,0.1', F: '0,0 0,10 | 0,6.8 4,9.8 | 0,3.4 3.5,6', G: '4.2,9.6 0,5 3.4,0.2 4.6,3.6 2.4,5', H: '0,0 0,10 | 4.6,0 4.6,10 | 0,6.5 4.6,3.9',
  I: '0,0 0,10', J: '3.2,10 3.2,2.4 1.5,0 0,2.2', K: '0,0 0,10 | 4,9.6 0,4.7 | 0.6,5.4 4.2,0', L: '0,10 0,0 | 0,0 3.7,1.9', M: '0,0 0,10 | 0,10 2.8,5 | 2.8,5 5.6,10 | 5.6,10 5.6,0',
  N: '0,0 0,10 | 0,9.4 4.6,0.6 | 4.6,0 4.6,10', O: '2.6,9.6 0,5 | 0,5 2.6,0.4 | 2.6,0.4 5.2,5 | 5.2,5 2.6,9.6', P: '0,0 0,10 | 0,9.8 4,7 0,4.2',
  Q: '2.6,9.6 0,5 | 0,5 2.6,0.4 | 2.6,0.4 5.2,5 | 5.2,5 2.6,9.6 | 2.8,3 5.4,-0.8', R: '0,0 0,10 | 0,9.8 3.9,7.3 0,4.9 | 0,4.9 4.2,0', S: '3.9,10 0.2,7.2 | 0.2,7.2 3.9,3.2 | 3.9,3.2 0,0',
  T: '2.6,0 2.6,10 | 2.6,10 0,7.7 | 2.6,10 5.2,7.7', U: '0,10 0,2.8 2.3,0 | 2.1,0 4.6,2.8 | 4.6,0 4.6,10', V: '0,10 2.4,0 | 2.4,0 4.8,10',
  W: '0,10 1.6,0 | 1.6,0 3.3,6.6 | 3.3,6.6 5,0 | 5,0 6.6,10', X: '0,0 4.6,10 | 0,10 4.6,0', Y: '2.4,0 2.4,5.2 | 2.4,5.2 0,10 | 2.4,5.2 4.8,10', Z: '0,8.6 4.3,10 | 4.3,10 0,0 | 0,0 4.4,1.4',
  0: '2.2,10 0,7 0,3 2.2,0 4.4,3 4.4,7 2.2,10 | 1.3,3.8 3.1,6.2', 1: '0,7.6 2,10 | 2,10 2,0', 2: '0,8 2.2,10 4.2,7.6 0,0 | 0,0 4.2,1.3', 3: '0,9.4 3.8,7.8 0.8,5.4 | 0.8,5.4 4,2.8 0,0',
  4: '3.4,0 3.4,10 | 3.4,10 0,4.4 | 0,4.4 4.8,3', 5: '3.8,10 0.4,8.8 | 0.4,8.8 0.4,5.4 | 0.4,5.4 4,3.2 0,0', 6: '3.4,10 0,3 2.2,0 4.4,2.8 0.6,4.8', 7: '0,8.8 4.2,10 | 4.2,10 1,0',
  8: '2.2,10 0.4,7.6 4,2.6 2.1,0 0.2,2.6 3.9,7.6 2.2,10', 9: '3.9,5.4 2.1,4.4 0,7 2.1,10 4.1,7.4 3.2,0', '.': '@0.6,0.7,1', ',': '0.9,1.2 0,-1.8', '!': '0.6,10 0.6,3.2 | @0.6,0.7,1',
  '?': '0,8.4 2.1,10 3.8,7.6 1.8,3.2 | @1.7,0.7,1', '\'': '0.4,10 0,7.4', '-': '0,5.4 2.8,4.5', ':': '@0.6,2.4,1 | @0.6,7,1', '&': '4.6,0 0.6,7.6 2.2,10 3.6,7.8 0,2.8 1.8,0 4.6,4.2',
};
/** Between two letters, and for a space. */
const GAP = 2.1, SPACE = 3.4;

export type Flat = readonly [x: number, y: number];
/** One cut of the blade, in tiles. `wide` is half its width, `salt` makes it uneven in its own way, and `chip` is where a flake of stone broke off beside it: how far along, on which side, how wide, and its uneven outline. */
export interface Stroke { points: readonly Flat[]; wide: number; dot: boolean; salt: number; chip: { along: number; side: number; wide: number; turn: number; rim: readonly number[] } | null }

const marksOf = (letter: string) => {
  const marks = RUNES[letter.toUpperCase()];
  if (!marks) throw new Error(`The tablet has no letter ${letter}`);
  return marks.split(' | ').map(mark => ({ dot: mark.startsWith('@'), points: mark.replace('@', '').split(' ').map(p => p.split(',').map(Number) as [number, number]) }));
};
const wideOf = (letter: string) => Math.max(...marksOf(letter).flatMap(({ dot, points }) => points.map(([x]) => x + (dot ? 0.6 : 0))));
const step = (letter: string) => letter === ' ' ? SPACE : wideOf(letter) + GAP;
/** How long a line of text is when its capitals are `size` high. */
export const longOf = (text: string, size: number) => ([...text].reduce((sum, c) => sum + step(c), 0) - GAP) * size / 10;

/** A line of text around x = 0, standing on y = 0, cut by hand: no two letters are quite the same. `size` is the height of a capital. */
export function letters(text: string, size: number, dice = new Dice(seeded(5))): Stroke[] {
  const unit = size / 10, strokes: Stroke[] = [];
  let left = -longOf(text, 10) / 2;
  for (const letter of text) {
    if (letter !== ' ') {
      const middle = wideOf(letter) / 2, up = dice.between(-0.3, 0.3), turn = dice.between(-0.03, 0.03), big = dice.between(0.955, 1.045), cos = Math.cos(turn) * big, sin = Math.sin(turn) * big;
      for (const { dot, points } of marksOf(letter)) {
        const place = ([x, y]: Flat): Flat => [(left + middle + (x - middle) * cos - (y - 5) * sin) * unit, (5 + up + (x - middle) * sin + (y - 5) * cos) * unit];
        if (dot) { const [[x, y]] = points as [[number, number]]; strokes.push({ points: [place([x, y + 0.45]), place([x + 0.1, y - 0.45])], wide: 0.7 * unit, dot, salt: 0, chip: null }); continue; }
        const wide = dice.between(0.65, 0.83) * unit, salt = Math.floor(dice.between(0, 1e6));
        strokes.push({ points: points.map(place), wide, dot, salt, chip: dice.chance(0.5) ? { along: dice.between(0, 1), side: dice.between(0, 6.283), wide: dice.between(0.3, 0.75) * unit, turn: dice.between(0, 6.283), rim: Array.from({ length: 5 }, () => dice.between(0.6, 1.3)) } : null });
      }
    }
    left += step(letter);
  }
  return strokes;
}
