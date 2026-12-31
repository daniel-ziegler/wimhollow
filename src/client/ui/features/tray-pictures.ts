// The pictures on the tray's cards for what homes are built of, each in the colors of its style (view/house.ts), in the ink of the official art style.
import type { Style } from '../../../rules/house';
import { LOOKS } from '../../view/house';

export type What = 'wall' | 'window' | 'door' | 'floor' | 'stairs' | 'roof' | 'hip';
type P = readonly [number, number];
type Plane = (a: number, b: number) => P;
const hex = (color: number) => `#${color.toString(16).padStart(6, '0')}`;
const shape = (points: readonly P[], color: number) => `<path d="M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z" fill="${hex(color)}"/>`;
const box = (on: Plane, a0: number, a1: number, b0: number, b1: number, color: number) => shape([on(a0, b0), on(a1, b0), on(a1, b1), on(a0, b1)], color);
/** A wall as it stands in the world, from its left end to its right and from its top down, both from 0 to 1. */
const upright: Plane = (a, b) => [6 + a * 36, 14 - a * 9 + b * 28];
/** The ground, and the same at another height. */
const ground = (high = 0): Plane => (a, b) => [24 + (a - b) * 21, 13 + (a + b) * 11 - high];

function wall(style: Style, hole = false): string {
  const { wall: kind, tones, trim, base } = LOOKS[style], [, main, pale] = tones[0]!, other = (tones[1] ?? tones[0]!)[1], all: string[] = [], on = upright;
  if (kind === 'bricks') for (let i = 0; i < 5; i++) for (const [k, cut] of (i % 2 ? [0, 0.5, 1] : [0, 0.25, 0.75, 1]).entries()) { const next = (i % 2 ? [0, 0.5, 1] : [0, 0.25, 0.75, 1])[k + 1]; if (next) all.push(box(on, cut, next, i / 5, (i + 1) / 5, (i + k) % 3 ? main : pale)); }
  else if (kind === 'slabs') all.push(box(on, 0, 0.5, 0, 0.5, pale), box(on, 0.5, 1, 0, 0.5, main), box(on, 0, 1, 0.5, 0.9, pale), box(on, 0, 1, 0.9, 1, base[1]));
  else if (kind === 'plaster') { all.push(box(on, 0, 1, 0, 0.7, pale)); for (let i = 0; i < 5; i++) all.push(box(on, i / 5, (i + 1) / 5, 0.7, 1, trim[1])); }
  else if (kind === 'planks') for (let i = 0; i < 5; i++) all.push(box(on, 0, 1, i / 5, (i + 1) / 5, i % 2 ? main : pale));
  else { for (let i = 0; i < 4; i++) all.push(box(on, i / 4, (i + 1) / 4, 0, 0.85, i % 2 ? other === main ? pale : other : main)); all.push(box(on, 0, 0.45, 0.85, 1, base[1]), box(on, 0.45, 1, 0.85, 1, base[2])); }
  if (hole) { const { bar } = LOOKS[style]; all.push(box(on, 0.22, 0.78, 0.22, 0.74, trim[1]), box(on, 0.3, 0.7, 0.3, 0.66, 0xbfe6e6), `<path d="M${on(0.5, 0.3).join(' ')}L${on(0.5, 0.66).join(' ')}M${on(0.3, 0.48).join(' ')}L${on(0.7, 0.48).join(' ')}" stroke="${hex(bar[1])}" stroke-width="2.2"/>`); }
  return [...all, box(on, -0.05, 1.05, -0.12, 0.03, trim[1])].join('');
}
function door(style: Style): string {
  const { trim, door: tones } = LOOKS[style], on = upright, [x, y] = on(0.68, 0.55);
  return [...[0, 1, 2].map(i => box(on, 0.2 + i * 0.2, 0.4 + i * 0.2, 0.05, 1, tones[i === 1 ? 2 : 1])), box(on, 0.2, 0.8, 0.22, 0.29, tones[0]), box(on, 0.2, 0.8, 0.75, 0.82, tones[0]), box(on, 0.05, 0.2, 0, 1, trim[1]), box(on, 0.8, 0.95, 0, 1, trim[1]), box(on, 0, 1, -0.1, 0.07, trim[1]), `<circle cx="${x}" cy="${y}" r="1.7" fill="#f2b63d"/>`].join('');
}
function floor(style: Style): string {
  const { floor: kind, ground: [, main, other], base } = LOOKS[style], on = ground(), low = ground(), all: string[] = [], deep = -2.5;
  if (kind === 'checks') for (let i = 0; i < 4; i++) all.push(box(on, (i % 2) / 2, (i % 2 + 1) / 2, (i >> 1) / 2, ((i >> 1) + 1) / 2, i === 0 || i === 3 ? main : other));
  else if (kind === 'flags') for (const [a0, a1, b0, b1, c] of [[0, 0.35, 0, 0.5, other], [0.35, 1, 0, 0.5, main], [0, 0.6, 0.5, 1, main], [0.6, 1, 0.5, 1, other]] as const) all.push(box(on, a0, a1, b0, b1, c));
  else for (let i = 0; i < 4; i++) all.push(box(on, i / 4, (i + 1) / 4, 0, 1, i % 2 ? main : other));
  const side = (a: P, b: P, c: P, d: P, color: number) => shape([a, b, [c[0], c[1] - deep], [d[0], d[1] - deep]], color);
  return [...all, side(on(0, 1), on(1, 1), low(1, 1), low(0, 1), other), side(on(1, 1), on(1, 0), low(1, 0), low(1, 1), base[0])].join('');
}
function stairs(style: Style): string {
  const { ground: [, main], tones, trim } = LOOKS[style], all: string[] = [], steps = 6, body = tones[0]!;
  for (let i = steps - 1; i >= 0; i--) {
    const top = ground((i + 1) * 4.6 - 9), under = ground(i * 4.6 - 9), foot = ground(-9), b0 = (steps - 1 - i) / steps, b1 = (steps - i) / steps;
    all.push(shape([top(0.85, b0), top(0.85, b1), foot(0.85, b1), foot(0.85, b0)], body[1]), box(top, 0.15, 0.85, b0, b1, main), shape([top(0.15, b1), top(0.85, b1), under(0.85, b1), under(0.15, b1)], body[2]));
  }
  const low = ground(-9), up = (b: number): P => { const [x, y] = low(0.85, b); return [x, y - (1 - b) * 4.6 * steps - 8]; }, drop = ([x, y]: P): P => [x, y + 3];
  return [...all, shape([up(0), up(1), drop(up(1)), drop(up(0))], trim[1])].join('');
}
function gable(style: Style): string {
  const { roof: colors, trim, tones } = LOOKS[style], on = ground(-3), top0: P = [on(0.5, 0)[0], on(0.5, 0)[1] - 13], top1: P = [on(0.5, 1)[0], on(0.5, 1)[1] - 13], all: string[] = [], mix = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const at = (a: number, b: number): P => mix(mix(on(1, 0), on(1, 1), a), mix(top0, top1, a), b);
  all.push(shape([on(0, 1), top1, on(1, 1)], tones[0]![1]));
  for (let row = 0; row < 4; row++) for (let k = 0; k < 4; k++) all.push(shape([at(k / 4, row / 4), at((k + 1) / 4, row / 4), at((k + 1) / 4, (row + 1) / 4), at(k / 4, (row + 1) / 4)], colors[(row * 2 + k) % colors.length]!));
  const drop = ([x, y]: P): P => [x, y + 3];
  return [...all, shape([on(1, 0), on(1, 1), drop(on(1, 1)), drop(on(1, 0))], trim[1]), shape([on(0, 1), top1, on(1, 1), drop(on(1, 1)), drop(top1), drop(on(0, 1))], trim[1])].join('');
}
function roof(style: Style): string {
  const { roof: colors, trim } = LOOKS[style], on = ground(), tip: P = [24, 6], all: string[] = [], mix = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  for (const [side, [from, to]] of ([[on(0, 1), on(1, 1)], [on(1, 1), on(1, 0)]] as const).entries()) for (let row = 0; row < 4; row++) {
    const count = 4 - row + 1, l0 = mix(from, tip, row / 4), r0 = mix(to, tip, row / 4), l1 = mix(from, tip, (row + 1) / 4), r1 = mix(to, tip, (row + 1) / 4);
    for (let k = 0; k < count; k++) all.push(shape([mix(l0, r0, k / count), mix(l0, r0, (k + 1) / count), mix(l1, r1, (k + 1) / count), mix(l1, r1, k / count)], colors[(row * 2 + k + side) % colors.length]!));
  }
  const drop = ([x, y]: P): P => [x, y + 3];
  return [...all, shape([on(0, 1), on(1, 1), on(1, 0), drop(on(1, 0)), drop(on(1, 1)), drop(on(0, 1))], trim[1])].join('');
}
const DRAWN: { readonly [W in What]: (style: Style) => string } = { wall, window: style => wall(style, true), door, floor, stairs, roof: gable, hip: roof };
export const housePicture = (what: What, style: Style) => `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="#1d1830" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round">${DRAWN[what](style)}</svg>`;
