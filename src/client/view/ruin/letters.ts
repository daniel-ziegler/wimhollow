// The letters on the tablet: runes for our own alphabet, drawn for this game. Whoever cut them only had a blade, so every stroke is straight, every corner a point, and small and capital letters are the same. They are called Sharp Staves, and whoever can't read them has a button for plain text (client/ui/plain-words.ts).
import { seeded } from '../../../rules/map';
import { Dice } from './breaking';

/** Each stroke as points x,y, where a capital is 10 high and stands on 0. A stroke that begins with @ is a dot. Every letter, digit and common mark is here, so the text can change freely. */
const RUNES: { readonly [letter: string]: string } = {
  A: '0,0 1.9,10 3.8,0 | 0.8,4.6 3.2,2.8', B: '0,10 0,0 | 0,10 2.5,7.5 0,5 | 0,5 2.5,2.5 0,0', C: '2.5,9.4 0,5 2.5,0.6', D: '0,10 0,0 | 0,10 3,5 0,0', E: '0,10 0,0 | 0,10 2.1,7 | 0,6.5 2.1,3.5 | 0,3 2.1,0',
  F: '0,10 0,0 | 0,6.6 2.2,10 | 0,3.2 2.2,6.6', G: '2.7,9.4 0,5 2.7,0.6 | 2.7,0.6 2.7,4.8', H: '0,10 0,0 | 3.3,10 3.3,0 | 0,5.7 3.3,4.5', I: '0,10 0,0', J: '3,10 3,2.4 | 3,2.4 1.4,0 0,2',
  K: '0,10 0,0 | 2.6,10 0,5 | 0,5 2.6,0', L: '0,10 0,0 | 0,0 2.2,3.2', M: '0,10 0,0 | 0,10 2,5 4,10 | 4,10 4,0', N: '0,10 0,0 | 0,10 3.3,0 | 3.3,10 3.3,0', O: '1.8,10 0,5 1.8,0 3.6,5 1.8,10',
  P: '0,10 0,0 | 0,10 2.6,7 0,4', Q: '2.7,10 0,5 2.7,0 5.4,5 2.7,10 | 2.9,3.2 5.4,-0.6', R: '0,10 0,0 | 0,10 2.5,7.3 0,4.6 | 0,4.6 2.6,0', S: '2.5,10 0,6.8 | 0,6.8 2.5,3.4 | 2.5,3.4 0,0', T: '1.9,10 1.9,0 | 0,6.9 1.9,10 3.8,6.9',
  U: '0,10 0,3 | 0,3 1.7,0 3.4,3 | 3.4,3 3.4,10', V: '0,10 1.8,0 3.6,10', W: '0,10 1.3,0 | 1.3,0 2.6,7 | 2.6,7 3.9,0 | 3.9,0 5.2,10', X: '0,10 3.2,0 | 3.2,10 0,0', Y: '1.8,5 1.8,0 | 0,10 1.8,5 3.6,10',
  Z: '0,7.4 2.6,10 | 2.6,10 0.4,0 | 0.4,0 3,2.6', 0: '2.2,10 0,5 2.2,0 4.4,5 2.2,10 | 2.2,3.8 2.2,6.2', 1: '0,7.4 2.2,10 | 2.2,10 2.2,0', 2: '0,7.8 2,10 4,7.6 0,0 | 0,0 4,1.6', 3: '0,10 3.6,7.6 0.6,5.2 3.8,2.6 0,0',
  4: '3.4,10 3.4,0 | 3.4,10 0,4.6 4.8,3.2', 5: '3.8,10 0.4,8.4 0.4,5.6 3.8,3 0,0', 6: '3.4,10 0,3 2.2,0 4.4,2.8 0.6,5', 7: '0,8.4 4,10 | 4,10 1,0', 8: '2,10 0.2,7.6 4,2.6 2,0 0,2.6 3.8,7.6 2,10',
  9: '4,5.4 2.1,4.4 0,7.2 2.1,10 4.1,7.4 3.2,0', '.': '@0.5,0.8', ',': '0.9,1.4 0.1,-1.4', '!': '0.5,10 0.5,3.4 | @0.5,0.8', '?': '0,8 2,10 3.8,7.6 1.9,5.2 1.9,3.4 | @1.9,0.8',
  '\'': '0.3,10 0,7.4', '-': '0,5.6 2.8,4.4', ':': '@0.5,2.6 | @0.5,7', '&': '4.6,0 0.6,7.6 2.2,10 3.6,7.8 0,2.8 1.8,0 4.6,4.2',
};
/** Between two letters, and for a space. */
const GAP = 2.1, SPACE = 3.6;

export type Flat = readonly [x: number, y: number];
/** One straight cut of the blade, in tiles. `wide` is half its width, and `salt` makes it uneven in its own way. */
export interface Stroke { points: readonly [Flat, Flat]; wide: number; dot: boolean; salt: number }

const marksOf = (letter: string) => {
  const marks = RUNES[letter.toUpperCase()];
  if (!marks) throw new Error(`The tablet has no letter ${letter}`);
  return marks.split(' | ').map(mark => ({ dot: mark.startsWith('@'), points: mark.replace('@', '').split(' ').map(p => p.split(',').map(Number) as [number, number]) }));
};
const wideOf = (letter: string) => Math.max(...marksOf(letter).flatMap(({ dot, points }) => points.map(([x]) => x + (dot ? 0.6 : 0))));
const step = (letter: string) => letter === ' ' ? SPACE : wideOf(letter) + GAP;
/** How long a line of text is when its capitals are `size` high. */
export const longOf = (text: string, size: number) => ([...text].reduce((sum, c) => sum + step(c), 0) - GAP) * size / 10;

/** A line of text around x = 0, standing on y = 0, cut by hand, so no two letters are quite the same. `size` is the height of a capital. */
export function letters(text: string, size: number, dice = new Dice(seeded(5))): Stroke[] {
  const unit = size / 10, strokes: Stroke[] = [];
  let left = -longOf(text, 10) / 2;
  for (const letter of text) {
    if (letter !== ' ') {
      const middle = wideOf(letter) / 2, up = dice.between(-0.09, 0.09), turn = dice.between(-0.01, 0.01), cos = Math.cos(turn), sin = Math.sin(turn);
      for (const { dot, points } of marksOf(letter)) {
        const place = ([x, y]: Flat): Flat => [(left + middle + (x - middle) * cos - (y - 5) * sin) * unit, (5 + up + (x - middle) * sin + (y - 5) * cos) * unit];
        if (dot) { const [[x, y]] = points as [[number, number]]; strokes.push({ points: [place([x, y + 0.25]), place([x + 0.05, y - 0.25])], wide: 0.8 * unit, dot, salt: 0 }); continue; }
        points.slice(1).forEach((to, i) => strokes.push({ points: [place(points[i]!), place(to)], wide: 0.72 * dice.between(0.93, 1.07) * unit, dot, salt: Math.floor(dice.between(0, 1e6)) }));
      }
    }
    left += step(letter);
  }
  return strokes;
}
