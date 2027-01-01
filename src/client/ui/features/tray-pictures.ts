// The pictures on the tray's cards for what homes are built of, each in the colors of its style (view/house.ts), in the ink of the official art style.
import type { Cut, Style } from '../../../rules/house';
import { clothOf } from '../../view/doors';
import { LOOKS } from '../../view/house';

export type What = 'wall' | 'window' | 'door' | 'floor' | 'stairs' | 'roof' | 'hip' | 'dormer' | 'chimney';
type P = readonly [number, number];
type Plane = (a: number, b: number) => P;
const hex = (color: number) => `#${color.toString(16).padStart(6, '0')}`;
const shape = (points: readonly P[], color: number) => `<path d="M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z" fill="${hex(color)}"/>`;
const box = (on: Plane, a0: number, a1: number, b0: number, b1: number, color: number) => shape([on(a0, b0), on(a1, b0), on(a1, b1), on(a0, b1)], color);
/** A wall as it stands in the world, from its left end to its right and from its top down, both from 0 to 1. */
const upright: Plane = (a, b) => [6 + a * 36, 14 - a * 9 + b * 28];
/** The ground, and the same at another height. */
const ground = (high = 0): Plane => (a, b) => [24 + (a - b) * 21, 13 + (a + b) * 11 - high];

/** The window of each design, on a card. */
const HOLES: Partial<Record<Cut, readonly (readonly [a0: number, a1: number, b0: number, b1: number])[]>> = { '': [[0.3, 0.7, 0.3, 0.66]], wide: [[0.18, 0.82, 0.3, 0.62]], tall: [[0.34, 0.66, 0.22, 0.86]], twin: [[0.2, 0.42, 0.26, 0.7], [0.58, 0.8, 0.26, 0.7]], shut: [[0.36, 0.64, 0.3, 0.66]], cottage: [[0.32, 0.68, 0.24, 0.68]], lattice: [[0.26, 0.74, 0.28, 0.68]] };
const GLASS = 0xbfe6e6;
const stroke = (points: readonly P[], color: number, wide = 2.2) => `<path d="M${points.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L')}" stroke="${hex(color)}" stroke-width="${wide}"/>`;
const ring = ([x, y]: P, wide: number, tall: number, color: number) => `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${wide}" ry="${tall}" fill="${hex(color)}"/>`;
/** With a round top, from one side to the other and from its top down. */
const round = (a0: number, a1: number, b0: number, b1: number, color: number) => { const a = (a0 + a1) / 2, r = (a1 - a0) / 2, tall = r * 1.25; return shape([upright(a1, b1), ...Array.from({ length: 13 }, (_, i) => upright(a + r * Math.cos(Math.PI * i / 12), b0 + tall - tall * Math.sin(Math.PI * i / 12))), upright(a0, b1)], color); };
function hole(style: Style, cut: Cut): string {
  const { bar, trim, door } = LOOKS[style], on = upright, all: string[] = [];
  if (cut === 'round') { const at = on(0.5, 0.47); return `${ring(at, 9, 9.5, trim[1])}${ring(at, 6.2, 6.7, GLASS)}${stroke([[at[0], at[1] - 6.5], [at[0], at[1] + 6.5]], bar[1], 1.8)}${stroke([[at[0] - 6, at[1] + 1.4], [at[0] + 6, at[1] - 1.4]], bar[1], 1.8)}`; }
  if (cut === 'arched') return [round(0.24, 0.76, 0.16, 0.74, LOOKS[style].base[1]), round(0.32, 0.68, 0.24, 0.7, GLASS), stroke([on(0.5, 0.24), on(0.5, 0.7)], bar[1], 1.8), stroke([on(0.32, 0.5), on(0.68, 0.5)], bar[1], 1.8), box(on, 0.18, 0.82, 0.7, 0.78, trim[1])].join('');
  for (const [a0, a1, b0, b1] of HOLES[cut] ?? HOLES['']!) {
    if (cut === 'shut' || cut === 'cottage') all.push(box(on, a0 - 0.26, a0 - 0.04, b0 - 0.02, b1 + 0.02, door[1]), box(on, a1 + 0.04, a1 + 0.26, b0 - 0.02, b1 + 0.02, door[1]));
    const a = (a0 + a1) / 2, b = (b0 + b1) / 2, edge = cut === 'twin' || cut === 'shut' || cut === 'cottage' ? 0.05 : 0.08;
    all.push(box(on, a0 - edge, a1 + edge, b0 - 0.08, b1 + 0.08, trim[1]), box(on, a0, a1, b0, b1, GLASS));
    if (cut === 'lattice') { all.push(...[[0, 0.5, 0.5, 0], [0, 1, 1, 0], [0.5, 1, 1, 0.5], [0, 0.5, 0.5, 1], [0, 0, 1, 1], [0.5, 0, 1, 0.5]].map(([p, q, r, t]) => stroke([on(a0 + p! * (a1 - a0), b0 + q! * (b1 - b0)), on(a0 + r! * (a1 - a0), b0 + t! * (b1 - b0))], bar[1], 1.6))); continue; }
    if (cut === 'wide') all.push(stroke([on(a - 0.11, b0), on(a - 0.11, b1)], bar[1]), stroke([on(a + 0.11, b0), on(a + 0.11, b1)], bar[1])); else if (cut !== 'twin') all.push(stroke([on(a, b0), on(a, b1)], bar[1]));
    if (cut !== 'wide') all.push(stroke([on(a0, b), on(a1, b)], bar[1]));
  }
  return all.join('');
}
/** A window by itself, larger than in a wall. */
const window = (style: Style, cut: Cut) => `<g transform="translate(24 24) scale(1.38) translate(-24 -22.700)">${hole(style, cut)}</g>`;
/** A beam with two lines of its grain. */
const beam = (a0: number, a1: number, b0: number, b1: number, [deep, main]: readonly [number, number, number]) => `${box(upright, a0, a1, b0, b1, main)}<g opacity=".45">${stroke([upright(a0 + 0.1, b0 + (b1 - b0) * 0.36), upright(a0 + 0.52, b0 + (b1 - b0) * 0.36)], deep, 0.8)}${stroke([upright(a0 + 0.42, b0 + (b1 - b0) * 0.7), upright(a1 - 0.08, b0 + (b1 - b0) * 0.7)], deep, 0.8)}</g>`;
function wall(style: Style): string {
  const { wall: kind, tones, trim, base } = LOOKS[style], [, main, pale] = tones[0]!, other = (tones[1] ?? tones[0]!)[1], all: string[] = [], on = upright;
  if (kind === 'bricks' || kind === 'field') for (let i = 0; i < 5; i++) for (const [k, cut] of (i % 2 ? [0, 0.5, 1] : [0, 0.25, 0.75, 1]).entries()) { const next = (i % 2 ? [0, 0.5, 1] : [0, 0.25, 0.75, 1])[k + 1]; if (next) all.push(box(on, cut, next, i / 5, (i + 1) / 5, (i + k) % 3 ? main : pale)); }
  else if (kind === 'slabs') all.push(box(on, 0, 0.5, 0, 0.5, pale), box(on, 0.5, 1, 0, 0.5, main), box(on, 0, 1, 0.5, 0.9, pale), box(on, 0, 1, 0.9, 1, base[1]));
  else if (kind === 'plaster') { all.push(box(on, 0, 1, 0, 0.7, pale)); for (let i = 0; i < 5; i++) all.push(box(on, i / 5, (i + 1) / 5, 0.7, 1, trim[1])); }
  else if (kind === 'stucco') all.push(box(on, 0, 1, 0, 0.84, pale), ...[0, 1, 2, 3].map(i => box(on, i / 4, (i + 1) / 4, 0.84, 1, base[i % 2 ? 1 : 2])));
  else if (kind === 'timber') all.push(box(on, 0, 1, 0, 0.88, pale), box(on, 0, 1, 0.55, 0.62, trim[1]), box(on, 0.46, 0.54, 0, 0.88, trim[1]), box(on, 0, 1, 0.88, 1, base[1]));
  else if (kind === 'planks' || kind === 'logs') for (let i = 0; i < 5; i++) all.push(box(on, 0, 1, i / 5, (i + 1) / 5, i % 2 ? main : pale));
  else { for (let i = 0; i < 4; i++) all.push(box(on, i / 4, (i + 1) / 4, 0, 0.85, i % 2 ? other === main ? pale : other : main)); all.push(box(on, 0, 0.45, 0.85, 1, base[1]), box(on, 0.45, 1, 0.85, 1, base[2])); }
  return [...all, beam(-0.05, 1.05, -0.12, 0.03, trim)].join('');
}
function leaf(style: Style, cut: Cut): string[] {
  const { door: tones, bar } = LOOKS[style], on = upright, whole = box(on, 0.2, 0.8, 0.05, 1, tones[1]), glass = (b0: number, b1: number) => [box(on, 0.28, 0.72, b0, b1, GLASS), stroke([on(0.5, b0), on(0.5, b1)], bar[1], 1.8)];
  if (cut === 'panel') return [whole, box(on, 0.29, 0.71, 0.14, 0.48, tones[2]), box(on, 0.29, 0.71, 0.6, 0.9, tones[2])];
  if (cut === 'glass') return [whole, ...glass(0.13, 0.62), stroke([on(0.28, 0.375), on(0.72, 0.375)], bar[1], 1.8), box(on, 0.29, 0.71, 0.72, 0.92, tones[2])];
  if (cut === 'dutch') return [whole, ...glass(0.13, 0.42), stroke([on(0.24, 0.6), on(0.76, 0.96)], tones[0]), stroke([on(0.24, 0.96), on(0.76, 0.6)], tones[0]), box(on, 0.18, 0.82, 0.49, 0.56, bar[1])];
  const pale = (color: number) => ((color >> 16) * 0.3 + ((color >> 8) & 255) * 0.59 + (color & 255) * 0.11) > 150, own = pale(tones[1]) ? 0xe07f8c : 0xfff0d2, GOLD = 0xf2b63d, IRON = 0x6a7285;
  if (cut === 'flower') { const [x, y] = on(0.5, 0.36); return [whole, stroke([on(0.5, 0.4), on(0.5, 0.92)], 0x57995a), ring(on(0.4, 0.74), 2.4, 1.6, 0x6fae5e), ring(on(0.6, 0.66), 2.4, 1.6, 0x6fae5e), ...[0, 1, 2, 3, 4, 5].map(i => ring([x + Math.cos(i * 1.047) * 3.8, y + Math.sin(i * 1.047) * 4], 2.4, 2.4, own)), ring([x, y], 2.3, 2.3, GOLD)]; }
  if (cut === 'moon') { const [x, y] = on(0.48, 0.38); return [whole, `<path d="M${x + 2} ${y - 6}a6 6 0 1 0 4 9a7 7 0 0 1-4-9Z" fill="${hex(GOLD)}"/>`, ring(on(0.66, 0.3), 1.2, 1.2, GOLD), ring(on(0.36, 0.68), 1.3, 1.3, GOLD), ring(on(0.6, 0.78), 1.1, 1.1, GOLD)]; }
  if (cut === 'stained') { const at: P[] = [[0.28, 0.13], [0.5, 0.13], [0.72, 0.13], [0.72, 0.4], [0.72, 0.68], [0.5, 0.68], [0.28, 0.68], [0.28, 0.4]], mid = on(0.5, 0.4); return [whole, ...at.map((p, i) => shape([on(...p), on(...at[(i + 1) % 8]!), mid], [0x7cc8cc, 0xeba6a6, 0xf2cc78, 0x9ccc8c, 0xb4a4d8, 0x7cc8cc, 0xf2cc78, 0xeba6a6][i]!)), ring(mid, 3.6, 3.8, 0xf2cc78)]; }
  if (cut === 'irongate') return [box(on, 0.2, 0.8, 0.05, 1, 0x5d8f6c), ...[0.28, 0.42, 0.58, 0.72].map(a => stroke([on(a, 0.08), on(a, 0.98)], IRON)), ...[0.14, 0.4, 0.62, 0.92].map(b => stroke([on(0.2, b), on(0.8, b)], IRON)), ring(on(0.5, 0.51), 2.6, 2.6, GOLD)];
  if (cut === 'curtain') return [...[0, 1, 2, 3, 4].map(i => box(on, 0.2 + i * 0.12, 0.32 + i * 0.12, 0.1, 0.98, clothOf(tones)[i % 2 ? 2 : 1])), box(on, 0.2, 0.8, 0.82, 0.88, 0xfff0d2)];
  if (cut === 'leaves') return [box(on, 0.2, 0.8, 0.05, 1, 0x28594a), ...[0, 1, 2, 3].reverse().flatMap(i => (i % 2 ? [0.4, 0.6] : [0.3, 0.5, 0.7]).map((a, k) => shape([on(a - 0.11, 0.1 + i * 0.2), on(a + 0.11, 0.1 + i * 0.2), on(a + 0.1, 0.24 + i * 0.2), on(a, 0.36 + i * 0.2), on(a - 0.1, 0.24 + i * 0.2)], [0x57995a, 0x6fae5e, 0x478468][(i + k) % 3]!)))];
  if (cut === 'slab') { const { base } = LOOKS[style], mid = on(0.5, 0.38); return [box(on, 0.2, 0.8, 0.05, 1, base[1]), ring(mid, 6.4, 6.8, base[2]), ring(mid, 3.8, 4.1, base[1]), ring(mid, 1.4, 1.5, base[0]), stroke([on(0.3, 0.74), on(0.7, 0.74)], base[0], 1.6), stroke([on(0.26, 0.85), on(0.74, 0.85)], base[0], 1.6)]; }
  if (cut === 'woven') return [box(on, 0.2, 0.8, 0.05, 1, 0x8f6a40), ...Array.from({ length: 28 }, (_, i) => { const a = 0.22 + (i % 4) * 0.14, b = 0.09 + (i >> 2) * 0.13; return box(on, a, a + 0.14, b, b + 0.1, (i + (i >> 2)) % 2 ? 0xecd09a : 0xcfa566); })];
  const planks = [0, 1, 2].map(i => box(on, 0.2 + i * 0.2, 0.4 + i * 0.2, 0.05, 1, tones[i === 1 ? 2 : 1]));
  if (cut === 'port') return [...planks, ring(on(0.5, 0.33), 5.6, 6, bar[1]), ring(on(0.5, 0.33), 3.6, 4, GLASS), box(on, 0.2, 0.8, 0.78, 0.85, tones[0])];
  if (cut === 'slats') return [whole, ...Array.from({ length: 7 }, (_, i) => box(on, 0.28, 0.72, 0.14 + i * 0.115, 0.14 + (i + 0.72) * 0.115, tones[2]))];
  return [...planks, box(on, 0.2, 0.8, 0.22, 0.29, tones[0]), box(on, 0.2, 0.8, 0.75, 0.82, tones[0])];
}
function door(style: Style, cut: Cut): string {
  const { trim, base, tones: walls, door: tones, bar } = LOOKS[style], on = upright, [x, y] = on(0.74, 0.57);
  if (cut.startsWith('arch')) {
    const knob = on(0.7, 0.62), all = [box(on, 0, 1, 0, 1, walls[0]![1]), round(0.1, 0.9, 0.06, 1, base[1]), round(0.2, 0.8, 0.16, 1, tones[1])], joint = (a: P, b: P) => all.push(stroke([a, b], base[0], 1.4)), across = () => { all.push(stroke([on(0.5, 0.24), on(0.5, 0.52)], bar[1], 1.8), stroke([on(0.28, 0.42), on(0.72, 0.42)], bar[1], 1.8)); };
    for (const b of [0.62, 0.8]) { joint(on(0.1, b), on(0.2, b)); joint(on(0.8, b), on(0.9, b)); }
    joint(on(0.5, 0.06), on(0.5, 0.16)); joint(on(0.2, 0.2), on(0.28, 0.27)); joint(on(0.8, 0.2), on(0.72, 0.27));
    if (cut === 'arch') all.push(stroke([on(0.4, 0.2), on(0.4, 1)], tones[0], 1.4), stroke([on(0.6, 0.2), on(0.6, 1)], tones[0], 1.4), ring(on(0.5, 0.42), 3.6, 4, bar[1]), ring(on(0.5, 0.42), 2, 2.4, GLASS));
    else if (cut === 'archpanel') all.push(round(0.28, 0.47, 0.26, 0.6, tones[2]), round(0.53, 0.72, 0.26, 0.6, tones[2]), box(on, 0.28, 0.47, 0.7, 0.92, tones[2]), box(on, 0.53, 0.72, 0.7, 0.92, tones[2]));
    else { all.push(round(0.28, 0.72, 0.24, 0.54, GLASS)); across(); if (cut === 'archdutch') all.push(stroke([on(0.26, 0.68), on(0.74, 0.96)], tones[0]), stroke([on(0.26, 0.96), on(0.74, 0.68)], tones[0]), box(on, 0.2, 0.8, 0.55, 0.62, bar[1])); else all.push(box(on, 0.29, 0.71, 0.7, 0.92, tones[2])); }
    return [...all, box(on, -0.02, 1.02, -0.12, 0.02, trim[1]), `<circle cx="${knob[0]}" cy="${knob[1]}" r="1.7" fill="#f2b63d"/>`].join('');
  }
  return [...leaf(style, cut), box(on, 0.05, 0.2, 0, 1, trim[1]), box(on, 0.8, 0.95, 0, 1, trim[1]), box(on, 0, 1, -0.1, 0.07, trim[1]), `<circle cx="${x}" cy="${y}" r="1.7" fill="#f2b63d"/>`].join('');
}
function floor(style: Style, cut: Cut): string {
  const { floor: kind, ground: [, main, other], base } = LOOKS[style], on = ground(), low = ground(), all: string[] = [], deep = -2.5;
  if (cut === 'wide') for (let i = 0; i < 2; i++) all.push(box(on, i / 2, (i + 1) / 2, 0, 1, i ? main : other));
  else if (cut === 'parquet') for (let i = 0; i < 4; i++) for (let n = 0; n < 3; n++) { const a = (i % 2) / 2, b = (i >> 1) / 2, of = n % 2 ? main : other; all.push(i === 0 || i === 3 ? box(on, a, a + 0.5, b + n / 6, b + (n + 1) / 6, of) : box(on, a + n / 6, a + (n + 1) / 6, b, b + 0.5, of)); }
  else if (cut === 'bond') for (let i = 0; i < 4; i++) for (const [n, a] of (i % 2 ? [0, 0.25, 0.75] : [0, 0.5]).entries()) all.push(box(on, a, i % 2 ? [0.25, 0.75, 1][n]! : a + 0.5, i / 4, (i + 1) / 4, (n + i) % 2 ? main : other));
  else if (cut === 'tiles' || (!cut && kind === 'tiles')) for (let i = 0; i < 9; i++) all.push(box(on, (i % 3) / 3, (i % 3 + 1) / 3, Math.floor(i / 3) / 3, (Math.floor(i / 3) + 1) / 3, i % 4 ? main : other));
  else if (cut === 'checks' || (!cut && kind === 'checks')) for (let i = 0; i < 4; i++) all.push(box(on, (i % 2) / 2, (i % 2 + 1) / 2, (i >> 1) / 2, ((i >> 1) + 1) / 2, i === 0 || i === 3 ? main : cut ? base[1] : other));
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
/** A slope of straw with a window under a raised curve. */
function dormer(): string {
  const { roof: colors, trim, tones } = LOOKS.thatch, all: string[] = [];
  for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) { const x = 3 + k * 7 + (i % 2) * 1.5 - i, y = 8 + i * 7.5; all.push(shape([[x, y], [x + 7, y], [x + 6.6, y + 7], [x + 3.4, y + 9.5], [x - 0.4, y + 7]], colors[(i * 2 + k) % 4]!)); }
  const hump = (r: number, y: number, tall: number): P[] => Array.from({ length: 13 }, (_, i): P => { const t = i / 6 - 1; return [24 + t * r, y - tall * Math.exp(-((Math.abs(t) / 0.66) ** 3.2))]; });
  all.push(shape([...hump(18, 35, 22), ...hump(18, 39, 18).reverse()], colors[2]!), shape([...hump(14, 40, 16)], tones[0]![1]), shape([[18.5, 39], ...Array.from({ length: 9 }, (_, i): P => [24 - 5.5 * Math.cos(Math.PI * i / 8), 32.5 - 5.5 * Math.sin(Math.PI * i / 8)]), [29.5, 39]], trim[1]), shape([[20.3, 38], ...Array.from({ length: 9 }, (_, i): P => [24 - 3.7 * Math.cos(Math.PI * i / 8), 32.5 - 3.7 * Math.sin(Math.PI * i / 8)]), [27.7, 38]], GLASS), stroke([[24, 29], [24, 38]], trim[1], 1.5));
  return all.join('');
}
function chimney(_style: Style, cut: Cut): string {
  const { roof: colors, base } = LOOKS.stone, all: string[] = [], rect = (x0: number, x1: number, y0: number, y1: number, color: number) => shape([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], color);
  const slope = () => { for (let i = 0; i < 2; i++) for (let k = 0; k < 5; k++) { const x = 4 + k * 8, y = 31 + i * 6.5; all.push(shape([[x, y], [x + 8, y], [x + 8, y + 5], [x + 4, y + 7.5], [x, y + 5]], colors[(i + k) % 4]!)); } };
  if (cut === 'pipe') return [slope(), all.join(''), rect(20, 28, 12, 34, 0x5c6070), rect(19, 29, 20, 23, 0x7a7f90), shape([[14, 12], [24, 5], [34, 12]], 0x7a7f90)].join('').replace('undefined', '');
  const brick = cut === 'brick'; slope();
  for (let i = 0; i < 4; i++) { const y = 15 + i * 5.2, m = i % 2 ? 21 : 27; all.push(rect(15, m, y, y + 5.2, brick ? 0xc4714f : base[1]), rect(m, 33, y, y + 5.2, brick ? 0xb66546 : base[2])); }
  all.push(rect(12.5, 35.5, 11.5, 15.5, base[2]));
  for (const x of brick ? [19.5, 28.5] : [24]) all.push(shape([[x - 3.4, 11.5], [x - 2.8, 5], [x + 2.8, 5], [x + 3.4, 11.5]], 0xd9704e));
  return all.join('');
}
const DRAWN: { readonly [W in What]: (style: Style, cut: Cut) => string } = { wall, window, door, floor, stairs, roof: gable, hip: roof, dormer, chimney };
export const housePicture = (what: What, style: Style, cut: Cut = '') => `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="#1d1830" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round">${DRAWN[what](style, cut)}</svg>`;
