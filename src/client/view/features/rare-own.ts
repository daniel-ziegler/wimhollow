// How the rare enemies grow grander from Scrapper to Champion, as rank-own.ts does it for the others: a higher crown and longer spines on the Conkerer,
// rays and small puffballs on the Huffball, more horns and crystals on the Prismhorn, and thorns and iron on the Barkguard's door.
import * as THREE from 'three';
import { petal } from '../face';
import { ball, lathe, type Model, tube, type P } from '../model';
import type { Growth } from './rank-looks';

const TAU = Math.PI * 2, O: P = [0, 0, 0];
const by = <T>(step: number, ...of: readonly [T, T, T, T, T]): T => of[step - 1]!;
const round = (count: number, fn: (a: number, i: number) => void, from = 0) => { for (let i = 0; i < count; i++) fn(from + i / count * TAU, i); };
const shard = (m: Model, at: P, turn: P, wide: number, long: number, color: number) => m.in(at, turn, () => m.add(new THREE.CylinderGeometry(wide, wide * 0.72, long * 0.66, 5).translate(0, long * 0.33, 0), color).add(new THREE.ConeGeometry(wide, long * 0.34, 5).translate(0, long * 0.83, 0), color));

export function conkerer(g: Growth, step: number) {
  const { trunk, husk, cape } = g.own, gold = by(step, 0xf0d070, 0xffd060, 0xffc040, 0xd8dcf0, 0xffb040), spine = by(step, 0xf0c860, 0xf0a850, 0xe87a50, 0x9a7ad8, 0xff8a40), jewel = by(step, 0xd8582f, 0xd8582f, 0x4fb0c0, 0xf07ab8, 0xff5a30), leaf = by(step, 0xe8793a, 0xd8582f, 0xf0b040, 0xe070a8, 0xff8a3a);
  // Longer spines between the others.
  g.onto(husk!, m => { for (let i = 0; i < 6 + step * 3; i++) { const a = Math.PI + ((i * 0.618) % 1 - 0.5) * 3.9, up = -0.1 + ((i * 0.37) % 1) * 1.2, c = Math.cos(up), long = 0.16 + 0.05 * step; m.in([Math.sin(a) * c * 0.52, 0.56 + Math.sin(up) * 0.52, Math.cos(a) * c * 0.5], [Math.PI / 2 - up, a, 0], () => m.add(new THREE.ConeGeometry(0.036 + 0.005 * step, long, 6).translate(0, long / 2 - 0.02, 0), i % 3 ? spine : gold)); } });
  // Its crown gets higher, with stones in it.
  g.onto(trunk!, m => { const many = by(step, 5, 6, 7, 8, 9), high = 0.08 + 0.045 * step; m.add(new THREE.CylinderGeometry(0.2, 0.185, 0.07, 14), gold, [0, 1.07, 0]); round(many, (a, i) => { m.add(new THREE.ConeGeometry(0.05, high * (i % 2 ? 0.75 : 1.1), 4).translate(0, high / 2, 0), gold, [Math.sin(a) * 0.18, 1.1, Math.cos(a) * 0.18]); if (step >= 2 && i % 2 === 0) m.mark(ball(7, 5), jewel, [Math.sin(a) * 0.2, 1.075, Math.cos(a) * 0.2], O, 0.028 + 0.003 * step); }); });
  // More leaves in its cape.
  if (step >= 2) g.onto(cape!, m => { for (let i = 0; i < 3 + step; i++) { const a = (i / (2 + step) - 0.5) * 2.3; m.in([0, 0.02, -0.05], [0, 0, a], () => m.add(petal(6, 8), i % 2 ? leaf : gold, [0, 0, 0], [Math.PI, 0, 0], [0.09, 0.62 + 0.06 * step, 0.025])); } });
}

export function huffball(g: Growth, step: number) {
  const { round: body, star, hole } = g.own, ray = by(step, 0x9a5aa0, 0x9a3f80, 0x7a2458, 0x3f8f9a, 0xd0503a), inner = by(step, 0xe0b0dc, 0xf0a0cc, 0xff9ab0, 0xa0f0dc, 0xffc060), skin = by(step, 0xe0a868, 0xe08a58, 0xd0585a, 0x7a5ab0, 0x3e3658), tip = by(step, 0xfff0c8, 0xffe0b0, 0xffd0a0, 0x9af0dc, 0xffa040);
  const rays = (m: Model, count: number, far: number, wide: number, rise: number, color: number, off: number) => round(count, a => { const at = (r: number, y: number): P => [Math.sin(a) * r, y, Math.cos(a) * r]; m.add(tube([at(0.12, 0.09), at(far * 0.6, 0.08), at(far * 0.86, 0.08 + rise), at(far, rise * 0.7)], t => wide * (1 - t ** 1.7) + 0.01, 9, 7), color).mark(tube([at(far * 0.55, 0.08 + wide * 0.8), at(far * 0.75, 0.1 + rise * 0.7 + wide * 0.6), at(far * 0.92, 0.09 + rise)], t => wide * 0.45 * (1 - t) + 0.006, 6, 5), inner); }, off);
  // More rays under it, longer ones between the first.
  g.onto(star!, m => { rays(m, 7, by(step, 0.72, 0.78, 0.84, 0.9, 0.98), 0.09 + 0.004 * step, 0.05 + 0.03 * step, ray, 0); if (step >= 3) rays(m, 14, 0.62 + 0.05 * step, 0.055, 0.2 + 0.03 * step, step >= 4 ? inner : ray, TAU / 28); });
  g.onto(body!, m => {
    // Horns of its own skin around the top.
    round(by(step, 5, 6, 8, 9, 11), a => { const r = 0.27, long = 0.1 + 0.045 * step; m.add(tube([[Math.sin(a) * r, 0.68, Math.cos(a) * r], [Math.sin(a) * (r + long * 0.55), 0.7 + long * 0.55, Math.cos(a) * (r + long * 0.55)], [Math.sin(a) * (r + long * 0.5), 0.7 + long * 1.25, Math.cos(a) * (r + long * 0.5)]], t => (0.04 + 0.004 * step) * (1 - t) ** 0.8 + 0.004, 7, 6), step >= 3 ? ray : skin).mark(ball(6, 5), tip, [Math.sin(a) * (r + long * 0.5), 0.7 + long * 1.25, Math.cos(a) * (r + long * 0.5)], O, 0.016 + 0.004 * step); }, 0.3);
    // Young ones on its back.
    ([[2.5, 0.35, 0.15], [-2.4, 0.2, 0.17], [3.3, 0.62, 0.13], [1.9, -0.1, 0.13], [-1.8, -0.15, 0.14]] as const).slice(0, step).forEach(([a, up, s]) => { const c = Math.cos(up), r = s * (0.8 + 0.09 * step), at: P = [Math.sin(a) * c * 0.44, 0.4 + Math.sin(up) * 0.4, Math.cos(a) * c * 0.42]; m.add(ball(12, 9), skin, at, O, [r, r * 0.92, r]); m.in(at, [Math.PI / 2 - up - 0.5, a, 0], () => m.add(lathe([[r * 0.4, r * 0.85], [r * 0.26, r * 1.15], [r * 0.12, r * 1.05]]), ray)); });
  });
  // Its air shines out of the hole.
  if (step >= 4) g.onto(hole!, m => { m.mark(ball(10, 6), tip, [0, 0.14, 0], O, [0.06, 0.03, 0.06]); round(step === 5 ? 9 : 6, a => m.add(petal(5, 5), step === 5 ? tip : inner, [Math.sin(a) * 0.08, 0.12, Math.cos(a) * 0.08], [0.55, a, 0], [0.045, 0.15 + 0.02 * step, 0.018])); });
}

export function prismhorn(g: Growth, step: number) {
  const { trunk, horn } = g.own, gem = by(step, 0x8a86ee, 0x5c9cf0, 0x35bccc, 0xf07ab8, 0xf0803a), pale = by(step, 0xd8d8ff, 0xc8e4ff, 0xb8f6f4, 0xffd0e8, 0xffe08a), rock = by(step, 0x7a809a, 0x6c7490, 0x5c6482, 0x4c5276, 0x3a354a);
  // Smaller horns beside the first, like a crown, and a ring of crystals out of the bowl.
  g.onto(trunk!, m => {
    for (let i = 0; i < step; i++) for (const s of [-1, 1]) { const a = 0.5 + i * 0.52; shard(m, [Math.sin(a) * s * 0.3, 0.98 - i * 0.03, Math.cos(a) * 0.27], [Math.cos(a) * 0.55, 0, -Math.sin(a) * s * 0.55], 0.05 + 0.005 * step, (0.2 + 0.06 * step) * (1 - 0.08 * i), i % 2 ? pale : gem); }
    if (step >= 2) round(5 + step, (a, i) => { if (Math.cos(a) < 0.75) shard(m, [Math.sin(a) * 0.45, 0.52, Math.cos(a) * 0.43], [Math.cos(a) * 1.15, 0, -Math.sin(a) * 1.15], 0.05, 0.13 + 0.045 * step, i % 2 ? gem : pale); });
    if (step >= 4) round(6, a => m.add(new THREE.DodecahedronGeometry(1, 0), rock, [Math.sin(a) * 0.4, 0.4, Math.cos(a) * 0.38], [a, a, 0], [0.15, 0.1, 0.13]), 0.4);
  });
  // The horn itself: branches from Elite on.
  g.onto(horn!, m => { if (step >= 3) for (const s of [-1, 1]) shard(m, [s * 0.06, 0.24, 0], [0, 0, -s * 0.75], 0.045, 0.22 + 0.04 * step, gem); shard(m, [0, 0.5, 0], [0, 0, 0], 0.06, 0.3 + 0.07 * step, pale); });
  if (step >= 2) g.each('boots', m => { for (const a of [-0.9, 0, 0.9]) shard(m, [Math.sin(a) * 0.12, 0.12, Math.cos(a) * 0.1 + 0.03], [0.8 * Math.cos(a), 0, -Math.sin(a)], 0.03, 0.1 + 0.02 * step, step >= 4 ? gem : rock); });
}

export function barkguard(g: Growth, step: number) {
  const { trunk, shield } = g.own, thorn = by(step, 0xc98a54, 0xb8604a, 0xe0b050, 0xd8a0e0, 0xffa040), leaf = by(step, 0xe08a34, 0xd8602f, 0xc83a3a, 0xa45ac0, 0xff7a30), band = by(step, 0x5a3a2c, 0x4c3a3a, 0x8a8f9c, 0xb8bccb, 0xe0a848);
  const out = (a: number, y: number, r: number): P => [Math.sin(a) * r, y, Math.cos(a) * r - 0.08];
  // Thorns out of the shield, more and longer, and from Elite on bands of metal over it.
  g.onto(shield!, m => {
    const rows = by(step, [0.64], [0.27, 0.64], [0.27, 0.64], [0.2, 0.45, 0.7], [0.2, 0.45, 0.7]);
    rows.forEach((y, k) => { for (let i = 0; i < 4 + (k % 2); i++) { const a = (i - (3 + k % 2) / 2) * 0.44; if (Math.abs(a) < 0.15 && Math.abs(y - 0.46) < 0.1) continue; m.in(out(a, y, 0.72), [Math.PI / 2, 0, 0], () => m.in(O, [0, 0, -a], () => m.add(new THREE.ConeGeometry(0.045 + 0.005 * step, 0.12 + 0.045 * step, 6).translate(0, 0.05 + 0.02 * step, 0), thorn))); } });
    if (step >= 3) for (const y of [0.36, 0.56]) m.add(tube(Array.from({ length: 9 }, (_, i) => out((i - 4) * 0.22, y, 0.735)), () => 0.036, 20, 6), band);
    // Horns on both upper corners.
    if (step >= 2) for (const s of [-1, 1]) m.add(tube([out(s * 0.75, 0.68, 0.68), out(s * 0.95, 0.86 + 0.02 * step, 0.76), out(s * 0.85, 1.0 + 0.05 * step, 0.82)], t => (0.06 + 0.006 * step) * (1 - t) + 0.006, 9, 7), thorn);
  });
  // A crown of leaves and twigs.
  g.onto(trunk!, m => {
    round(3 + step * 2, (a, i) => m.add(petal(6, 6), i % 2 ? leaf : 0xf0b84a, [Math.sin(a) * 0.24, 1.24, Math.cos(a) * 0.22], [0.45, a, 0], [0.07, 0.2 + 0.03 * step, 0.026]));
    if (step >= 3) for (const s of [-1, 1]) m.add(tube([[s * 0.2, 1.2, -0.05], [s * 0.36, 1.42, -0.1], [s * 0.34, 1.5 + 0.06 * step, 0]], t => 0.05 - 0.036 * t, 9, 6), 0x6a4632).add(tube([[s * 0.33, 1.38, -0.09], [s * 0.5, 1.46 + 0.02 * step, -0.02]], t => 0.036 - 0.026 * t, 6, 6), 0x6a4632);
  });
}
