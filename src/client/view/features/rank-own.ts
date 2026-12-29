// How each kind of enemy but the imp grows grander, step by step, out of its own body: ruffles on the Whirligill, a sunflower's mane on the cub, more storeys on the
// hive. So one sees first which enemy it is, and then how strong. Imps have their horns and thorns in rank-looks.ts, and the colors are in coats.ts.
import * as THREE from 'three';
import type { ImpKind } from '../../../rules/features/kinds';
import { petal } from '../face';
import { ball, lathe, type Model, tube, type P } from '../model';
import type { Growth } from './rank-looks';
import { mountain } from './moletain-figure';

const TAU = Math.PI * 2, O: P = [0, 0, 0];
/** What one of five steps has, from Scrapper to Champion. */
const by = <T>(step: number, ...of: readonly [T, T, T, T, T]): T => of[step - 1]!;
const round = (count: number, fn: (a: number, i: number) => void, from = 0) => { for (let i = 0; i < count; i++) fn(from + i / count * TAU, i); };

/** A wavy brim around the middle, thick enough for an ink line, with a band of its own color along the edge. */
function ruffle(m: Model, { y, from, to, rise, waves, deep = 0.035, turn = 0 }: { y: number; from: number; to: number; rise: number; waves: number; deep?: number; turn?: number }, flesh: number, inside: number, edge: number) {
  const at = (t: number, a: number, up: number): P => { const w = Math.sin(a * waves + turn) * deep * t * t, r = from + (to - from) * t ** 1.3 + w * 0.5; return [Math.sin(a) * r, y + rise * t + w + up, Math.cos(a) * r]; };
  const sheet = (ts: readonly (readonly [number, number])[]) => {
    const g = new THREE.CylinderGeometry(1, 1, 1, 48, ts.length - 1, true), p = g.getAttribute('position'), uv = g.getAttribute('uv');
    for (let i = 0; i < p.count; i++) { const [t, up] = ts[Math.round((1 - uv.getY(i)) * (ts.length - 1))]!; p.setXYZ(i, ...at(t, uv.getX(i) * TAU, up)); }
    g.computeVertexNormals();
    return g;
  };
  // Down the inside, over the edge and back along the underside.
  m.add(sheet([[0, 0.02], [0.55, 0.02], [1, 0.016], [1, -0.016], [0.5, -0.02], [0, -0.02]]), flesh);
  m.mark(sheet([[0, 0.027], [0.5, 0.027], [0.93, 0.024]]), inside);
  m.mark(tube(Array.from({ length: 37 }, (_, i) => at(1, i / 36 * TAU, 0)), () => 0.019, 72, 5), edge);
}

/** The Whirligill: a chanterelle that wears more and more ruffles, one out of the other, with small ones around its foot. */
function whirl(g: Growth, step: number) {
  const { body } = g.own, flesh = by(step, 0xe0a040, 0xe07a3a, 0xc85a30, 0x8a4a5a, 0x3a3038), pale = by(step, 0xffe2a0, 0xffe6c0, 0xffd9a0, 0xffb070, 0x8a5a4a), edge = by(step, 0xfff0c0, 0xfff0d6, 0xfff0d6, 0xffd08a, 0xffa040);
  g.onto(body!, m => {
    const tiers = by(step, [[0.24, 0.13]], [[0.31, 0.15]], [[0.37, 0.15], [0.25, 0.15]], [[0.43, 0.15], [0.32, 0.15], [0.2, 0.14]], [[0.48, 0.16], [0.37, 0.16], [0.25, 0.16]]) as readonly (readonly [number, number])[];
    let y = 0.53;
    tiers.forEach(([to, rise], i) => {
      m.add(lathe([[to * 0.42, y - 0.02], [to * 0.4, y + rise * 0.6], [0, y + rise * 0.62]]), flesh);
      ruffle(m, { y: y + rise * 0.35, from: to * 0.38, to, rise: rise * 0.55, waves: 5 + (i % 2), deep: 0.028 + 0.004 * step, turn: i * 1.7 }, flesh, pale, edge);
      y += rise * 0.92;
    });
    // Curling gills hang down behind it like ribbons.
    if (step >= 2) for (let i = 0; i < 2 + step; i++) {
      const a = Math.PI + (i / (1 + step) - 0.5) * 3.1, long = 0.13 + 0.035 * step, at = (r: number, h: number): P => [Math.sin(a) * r, h, Math.cos(a) * r];
      m.add(tube([at(0.31, 0.56), at(0.38, 0.5 - long * 0.4), at(0.33, 0.5 - long), at(0.4, 0.46 - long * 1.15), at(0.44, 0.52 - long)], t => 0.026 * (1 - t * 0.6), 14, 5), i % 2 ? edge : pale);
    }
    // Little ones of its kind around its foot.
    if (step >= 3) for (const [a, s] of [[2.1, 1], [-2.2, 0.85], [3.4, 0.7], [1.45, 0.65]].slice(0, step - 1) as [number, number][]) m.in([Math.sin(a) * 0.15, 0.13, Math.cos(a) * 0.15], [0.75, a, 0], () => {
      m.add(lathe([[0.025 * s, 0], [0.03 * s, 0.1 * s], [0.08 * s, 0.17 * s], [0.115 * s, 0.19 * s], [0.06 * s, 0.165 * s], [0, 0.14 * s]]), flesh).mark(ball(10, 5), edge, [0, 0.165 * s, 0], O, [0.075 * s, 0.018, 0.075 * s]);
    });
  });
}

/** The cub: its mane becomes a sunflower's, ring by ring, and then a sun's. Its tail flowers too. */
function cub(g: Growth, step: number) {
  const { mane, tail } = g.own, main = by(step, 0xf0a82e, 0xf08a2c, 0xe0562e, 0xfff0c8, 0xff9a3a), under = by(step, 0xd8862a, 0xc85a2a, 0x9c2a3a, 0xf0b63a, 0x7a2030), tip = by(step, 0xffe08a, 0xffd06a, 0xffb84a, 0xf28a3a, 0xffe08a);
  const ring = (m: Model, count: number, long: number, wide: number, z: number, tilt: number, color: number, off = 0, marked = false) => round(count, a => m.in(O, [0, 0, a], () => {
    m.add(petal(7, 6), color, [0, 0.17, z], [tilt, 0, 0], [wide, long, 0.026]);
    if (marked) m.mark(petal(5, 4), tip, [0, 0.17 + long * 0.3, z + 0.022], [tilt, 0, 0], [wide * 0.42, long * 0.56, 0.016]);
  }), off);
  g.onto(mane!, m => {
    ring(m, by(step, 9, 11, 12, 13, 13), by(step, 0.36, 0.42, 0.46, 0.5, 0.54), 0.085, -0.17, -0.42, main, 0.1, step > 1);
    if (step >= 3) ring(m, 12, by(step, 0, 0, 0.56, 0.6, 0.66), 0.09, -0.22, -0.6, under, 0.1 + TAU / 24);
    // Rays that bend like flames.
    if (step >= 4) round(step === 5 ? 11 : 9, a => m.in(O, [0, 0, a], () => { const long = step === 5 ? 0.8 : 0.72; m.add(tube([[0, 0.25, -0.26], [0.06, long * 0.6, -0.33], [0.0, long * 0.85, -0.38], [0.07, long * 1.08, -0.42]], t => 0.055 * (1 - t) ** 0.8 + 0.004, 9, 6), step === 5 ? tip : under); }));
  });
  if (step >= 2) g.onto(tail!, m => m.in([0.24, 0.33, -0.31], [-0.5, 0.3, -0.35], () => {
    const wide = by(step, 0, 0.2, 0.25, 0.3, 0.35);
    round(9, (a, i) => m.add(petal(6, 4), i % 2 && step > 2 ? under : main, O, [1.15, a, 0], [wide * 0.32, wide, 0.022]));
    m.add(ball(10, 7), 0x7a4030, [0, 0.03, 0], O, [wide * 0.36, 0.05, wide * 0.36]);
  }));
}

/** The Thistlurk: longer petals behind its own, in more and more rings, which open and close with them, and briars around its stem. */
function thistlurk(g: Growth, step: number) {
  const outer = by(step, 0xf08a2c, 0xe0522e, 0xc22a5a, 0xa03ab0, 0x4a2a7a), last = by(step, 0xf08a2c, 0xc23a2a, 0x8a1f50, 0x5a2a8a, 0xf0509a), tip = by(step, 0xffd06a, 0xffc04a, 0xffa0b0, 0xf0b0f0, 0xffc070), leaf = by(step, 0x4b8643, 0x3f7a46, 0x3a6a48, 0x335a48, 0x2c4a44);
  g.each('petals', (m, i) => {
    const long = by(step, 0.4, 0.46, 0.5, 0.54, 0.58) * (i % 2 ? 0.9 : 1);
    if (step > 1 || i % 2) { m.add(petal(7, 6), outer, [0, 0, -0.03], [-0.06, 0, 0], [0.085, long, 0.032]); m.mark(petal(5, 4), tip, [0, long * 0.62, -0.012], [-0.06, 0, 0], [0.034, long * 0.36, 0.022]); }
    // Pointed ones, as on a protea.
    if (step >= 3) m.add(new THREE.ConeGeometry(0.075, 0.42, 6).translate(0, 0.21, 0), last, [0.07, by(step, 0, 0, 0.2, 0.24, 0.28), -0.06], [-0.12, 0, -0.1], [1, 1, 0.35]);
    // Glowing threads around its face.
    if (step >= 4) m.add(tube([[0.045, 0.02, 0.05], [0.05, 0.12, 0.1], [0.05, 0.2, 0.09]], () => 0.009, 5, 4), tip).add(ball(6, 5), 0xfff0a0, [0.05, 0.21, 0.09], O, step === 5 ? 0.036 : 0.028);
  });
  g.onto(g.own.whole!, m => {
    // Its leaves stay green, and there are more of them.
    round(4 + step, a => m.add(petal(7, 5), leaf, [Math.sin(a) * 0.05, 0.12, Math.cos(a) * 0.05], [1.15, a, 0], [0.08 + 0.006 * step, 0.3 + 0.045 * step, 0.028]), 0.4);
    for (let k = 0; k < step - 1; k++) {
      const start = k * 1.6 + 0.6, points = Array.from({ length: 9 }, (_, i): P => { const t = i / 8, a = start + t * 3.4, r = 0.34 + 0.06 * k - 0.16 * t; return [Math.sin(a) * r, 0.03 + 0.34 * t * t, Math.cos(a) * r]; });
      m.add(tube(points, t => 0.034 - 0.016 * t, 18, 6), leaf);
      for (let i = 1; i < 8; i += 2) { const [x, y, z] = points[i]!, a = Math.atan2(x, z); m.add(new THREE.ConeGeometry(0.024, 0.11, 5).translate(0, 0.055, 0), outer, [x, y, z], [1.1, a, 0]); }
    }
  });
}

/** The hive: it builds on. More storeys, combs on its back, honey that runs down, and at last a crown of wax for its queen. */
function hive(g: Growth, step: number) {
  const straw = by(step, 0xe0a040, 0xc8782c, 0xa85a28, 0x8a4a2a, 0x5a3024), band = by(step, 0xf2c060, 0xe09a40, 0xd08030, 0xc0702c, 0x8a4a2c), honey = by(step, 0xf2b63d, 0xffb020, 0xffa820, 0xffb52a, 0xffc030), wax = by(step, 0xffdf86, 0xffd878, 0xffd070, 0xffdc90, 0xffe6a0), dark = 0x7a3c22;
  g.onto(g.own.body!, m => {
    let y = 1.08;
    for (const r of by<readonly number[]>(step, [0.15], [0.22], [0.27, 0.16], [0.31, 0.21], [0.34, 0.25, 0.16])) {
      m.add(lathe([[r * 0.96, 0], [r, r * 0.3], [r * 0.8, r * 0.72], [0, r * 0.95]].map(([a, b]) => [a!, y + b!] as const)), straw);
      for (const [w, h] of [[1, 0.12], [0.98, 0.42], [0.72, 0.74]] as const) m.add(new THREE.TorusGeometry(r * w, 0.042, 5, 22).rotateX(Math.PI / 2), band, [0, y + r * h, 0]);
      // Honey runs from under the roof of each.
      round(4, (a, i) => { const at = (up: number, out: number): P => [Math.sin(a) * r * out, y + r * up, Math.cos(a) * r * out], low = 0.12 + 0.12 * (i % 2); m.add(tube([at(0.92, 0.3), at(0.7, 0.92), at(low + 0.15, 1.16), at(low, 1.17)], t => 0.028 + 0.02 * t, 8, 6), honey).blob(honey, at(low, 1.17), 0.05); }, y);
      y += r * 0.86;
    }
    // Combs stand out of its sides and back like shields.
    const comb = (a: number, h: number, s: number) => m.in([Math.sin(a) * 0.5, h, Math.cos(a) * 0.5], [-0.15, a * 0.55, 0], () => {
      for (const [x, v] of [[0, 0], [1, 0], [-1, 0], [0.5, 0.87], [-0.5, 0.87], [0.5, -0.87], [-0.5, -0.87], [0, 1.74]] as const) {
        const cell = () => new THREE.CylinderGeometry(1, 1, 1, 6).rotateX(Math.PI / 2);
        m.add(cell(), wax, [x * 0.15 * s, v * 0.15 * s, 0], O, [0.087 * s, 0.087 * s, 0.07]).mark(cell(), v > 0.5 || step === 5 ? honey : dark, [x * 0.15 * s, v * 0.15 * s, 0.012], O, [0.058 * s, 0.058 * s, 0.07]);
      }
    });
    ([[1.75, 0.66, 0.9], [-1.75, 0.6, 0.9], [2.6, 0.72, 1.05], [-2.6, 0.74, 1.1], [1.3, 0.86, 0.8]] as const).slice(0, step).forEach(([a, h, s]) => comb(a, h, s * (0.9 + 0.09 * step)));
    // Cells for a queen, upright around the top.
    if (step >= 4) round(step === 5 ? 7 : 5, a => { const r = step === 5 ? 0.2 : 0.18, at = y - 0.12; m.in([Math.sin(a) * r, at, Math.cos(a) * r], [0.28, a, 0], () => m.add(lathe([[0.03, 0], [0.055, 0.08], [0.045, 0.17], [0.062, 0.23], [0.035, 0.22], [0, 0.19]]), wax).mark(ball(8, 5), honey, [0, 0.215, 0], O, [0.042, 0.022, 0.042])); });
  });
}

/** The Totter: a rarer mushroom at every step, with small ones on its cap, shelves at its sides, and at last drops that glow. */
function totter(g: Growth, step: number, n: number) {
  const { it } = g.own, r = g.spots.size! * 0.36, cap = by(step, 0x9a5a34, 0xd8862a, 0xd03a30, 0x7a3a9a, 0x2a2c54), pale = by(step, 0xffe8c0, 0xfff0d0, 0xffffff, 0x9af0dc, 0xff9ad0), stem = 0xf3dcc0;
  g.onto(it!, m => {
    m.in([0, r * 1.42, -r * 0.14], [-0.3, 0, 0], () => {
      // Small ones on its cap, clear of whoever stands on it.
      ([[2.3, 1], [-1.9, 0.85], [1.35, 0.75], [3.4, 0.9], [-1.1, 0.65], [2.9, 0.7]] as const).slice(0, step + 1).forEach(([q, s], i) => {
        const a = q + n * 0.9, k = r * (0.36 + 0.05 * step) * s;
        m.in([Math.sin(a) * r * 0.88, r * 0.3, Math.cos(a) * r * 0.88], [0.75, a, 0], () => {
          m.add(tube([[0, -0.02, 0], [0, k * 0.5, 0], [0, k * 0.85, -k * 0.1]], () => k * 0.17, 5, 7), stem);
          m.add(lathe([[k * 0.2, k * 0.72], [k * 0.52, k * 0.7], [k * 0.5, k * 0.9], [k * 0.3, k * 1.14], [0, k * 1.24]]), i % 2 && step >= 4 ? pale : cap);
          m.mark(ball(7, 5), i % 2 && step >= 4 ? cap : pale, [k * 0.1, k * 1.13, k * 0.16], [0.4, 0, 0], [k * 0.13, k * 0.05, k * 0.13]);
        });
      });
      // Drops around the rim of its cap.
      if (step >= 4) round(12, a => { m.add(ball(7, 6), pale, [Math.sin(a) * r * 1.04, -r * 0.06, Math.cos(a) * r * 1.04], O, [r * 0.075, r * 0.11, r * 0.075]); });
    });
    // Shelves at its sides, one above the other.
    if (step >= 2) for (const s of [-1, 1]) for (let i = 0; i < Math.min(3, step - 1); i++) m.add(ball(12, 6), i % 2 && step >= 4 ? pale : cap, [s * r * (0.93 - 0.04 * i), r * (0.42 + 0.3 * i), -r * 0.22], [0, 0, s * -0.12], [r * (0.36 - 0.05 * i), r * 0.085, r * (0.4 - 0.05 * i)]);
  });
}

/** One bell flower that hangs from 0, `s` tall. */
function bellflower(m: Model, s: number, color: number, inner: number) {
  m.add(lathe([[0, 0.02 * s], [0.2 * s, -0.08 * s], [0.3 * s, -0.42 * s], [0.4 * s, -0.7 * s], [0.52 * s, -0.86 * s], [0.4 * s, -0.8 * s], [0.24 * s, -0.5 * s], [0, -0.3 * s]]), color);
  m.add(ball(8, 6), inner, [0, -0.86 * s, 0], O, 0.13 * s);
}
/** The Bellstilt: small bells hang from its legs like from an arch, more with every step. Ferns curl up on top, and a flower opens there. */
function bellstilt(g: Growth, step: number) {
  const color = by(step, 0x5aa8e0, 0x3a78d8, 0x4a50c8, 0xdfe6ff, 0x2a2a60), inner = by(step, 0xf2b63d, 0xffc84a, 0xffd86a, 0x9a8af0, 0xfff07a), leaf = by(step, 0x4f9a5a, 0x3f8f6a, 0x3a7a7a, 0x4a6aa0, 0x3a4a70);
  const { bell, frame } = g.own;
  g.each('thighs', (m, i) => {
    const hang = by<readonly (readonly [number, number, number])[]>(step, [[0.86, 0.07, 0.24]], [[0.86, 0.07, 0.29], [0.5, 0.21, 0.2]], [[0.88, 0.07, 0.34], [0.56, 0.2, 0.25]], [[0.9, 0.07, 0.38], [0.66, 0.16, 0.24], [0.42, 0.22, 0.2]], [[0.9, 0.07, 0.42], [0.66, 0.16, 0.3], [0.42, 0.22, 0.24]]);
    for (const [z, y, s] of hang) m.in([0, y - 0.03, z], [0, i, 0], () => bellflower(m, s, color, inner));
    // A curl grows on past each knee.
    if (step >= 2) { const s = 0.13 + 0.045 * step; m.add(tube([[0, 0.08, 0.86], [0, 0.1 + s, 0.93], [0, 0.1 + s * 1.7, 0.93 + s * 0.4], [0, 0.1 + s * 1.5, 0.93 + s * 0.95], [0, 0.1 + s * 1.05, 0.93 + s * 0.75], [0, 0.1 + s * 1.2, 0.93 + s * 0.5]], t => 0.036 * (1 - t * 0.5), 18, 6), leaf); }
  });
  // Longer petals around the mouth of the bell, which turn up at their ends.
  if (step >= 3) g.onto(bell!, m => round(step === 3 ? 7 : 9, a => { const s = by(step, 0, 0, 0.26, 0.32, 0.4), at = (r: number, y: number): P => [Math.sin(a) * r, y, Math.cos(a) * r]; m.add(tube([at(0.52, -0.76), at(0.66 + s * 0.4, -1), at(0.68 + s, -0.98), at(0.7 + s * 1.15, -0.98 + s * 0.6)], t => 0.075 * Math.sin(Math.PI * (0.25 + 0.72 * t)), 10, 6), color); }, 0.2));
  g.onto(frame!, m => {
    round(1 + step, a => { const s = 0.18 + 0.045 * step, at = (r: number, y: number): P => [Math.sin(a) * r * s, 0.12 + y * s, Math.cos(a) * r * s]; m.add(tube([at(0.2, 0), at(0.7, 0.9), at(1.2, 1.7), at(1.9, 1.75), at(1.95, 1.3), at(1.55, 1.25)], t => 0.04 * (1 - t * 0.5), 18, 6), leaf); }, 0.5);
    if (step >= 4) {
      const s = step === 5 ? 0.42 : 0.32;
      for (const [count, lean, long, c] of [[8, 0.95, 1, color], [6, 0.45, 0.8, step === 5 ? 0x7a6ae0 : inner]] as const) round(count, a => m.add(petal(7, 5), c, [0, 0.42, 0], [lean, a, 0], [s * 0.34, s * long, 0.03]), lean);
      round(5, a => m.add(tube([[0, 0.44, 0], [Math.sin(a) * s * 0.2, 0.44 + s * 0.6, Math.cos(a) * s * 0.2], [Math.sin(a) * s * 0.4, 0.44 + s, Math.cos(a) * s * 0.4]], () => 0.012, 5, 4), 0xfff07a).blob(0xfff07a, [Math.sin(a) * s * 0.4, 0.45 + s, Math.cos(a) * s * 0.4], 0.042));
    }
  });
}

/** A ball of yarn, wound three ways. */
function yarn(m: Model, at: P, s: number, color: number, thread: number, turn = 0) {
  m.in(at, [turn, turn * 1.7, 0], () => {
    m.add(ball(14, 10), color, O, O, s);
    for (const [x, z] of [[0, 0], [1.05, 0.4], [1.05, -0.9]] as const) for (const k of [-0.32, 0, 0.32]) m.mark(new THREE.TorusGeometry(Math.sqrt(1 - k * k) * 1.005, 0.055, 4, 20).translate(0, 0, k), thread, O, [x, 0, z], s);
  });
}
/** The Woolgather: always wool. Pompoms along its back, buns of rolled yarn beside its ears, and a fleece around its neck that gets thicker. */
function fleecer(g: Growth, step: number) {
  const dyed = by(step, 0xd8823a, 0xc8384a, 0x3a8a9a, 0x8a4ab0, 0xe0484a), light = by(step, 0xffd8a0, 0xffb0a0, 0xa8e8dc, 0xe8c0f4, 0xffc070), wool = by(step, 0xfff4e0, 0xfff4e0, 0xf4f6f0, 0xf6eef8, 0x4a4458), puff = by(step, 0xf2e2c4, 0xf6d8c8, 0xd8ece4, 0xe2d2ee, 0x36304a);
  const { head, collar } = g.own;
  // Its pieces are thin and scaled where they go, so that things on them are in shares of its thickness.
  g.each('pieces', (m, i) => {
    if (i < 1 || i > 5) return;
    if (step >= 3 || i === 3) for (const s of [-1, 1]) m.add(ball(10, 7), i % 2 ? wool : puff, [s * 0.62, 0.72, 0], O, [0.5, 0.42, 0.55]);
    if (i % 2 || step >= 4) yarn(m, [0, 1.12 + 0.03 * step, 0], 0.3 + 0.075 * step + (i % 2 ? 0.08 : 0), i % 2 ? dyed : light, i % 2 ? light : dyed, i);
  });
  // The fleece.
  g.onto(collar!, m => { const r = 0.24 + 0.022 * step, s = 0.085 + 0.017 * step; round(9, (a, i) => { if (a < 4 || a > 5.4) m.add(ball(9, 7), i % 2 ? wool : puff, [Math.cos(a) * r, Math.sin(a) * r, -0.03], O, s); }, 0.2); });
  if (step >= 2) g.onto(head!, m => { for (const s of [-1, 1]) {
    // Yarn rolled up into a snail beside each ear.
    const big = by(step, 0, 0.12, 0.15, 0.18, 0.21), points = Array.from({ length: 19 }, (_, i): P => { const t = i / 18, a = t * TAU * 1.7 + 0.6, q = big * (1 - 0.8 * t); return [s * (0.3 + 0.1 * t), 0.13 + Math.sin(a) * q, -0.05 + Math.cos(a) * q]; });
    m.add(tube(points, t => big * (0.36 - 0.12 * t), 34, 7), dyed);
    m.add(ball(8, 6), light, [s * 0.4, 0.13, -0.05], O, big * 0.32);
    // A tassel hangs from it.
    if (step >= 4) for (const k of [-1, 0, 1]) m.add(tube([[s * 0.36, 0.05 - big, -0.05], [s * (0.38 + k * 0.02), -0.06 - big, -0.05 + k * 0.02], [s * (0.38 + k * 0.05), -0.2 - big, -0.05 + k * 0.05]], () => 0.024, 5, 5), k ? light : dyed);
  }
  if (step >= 3) yarn(m, [0, 0.27 + 0.012 * step, -0.04], 0.06 + 0.018 * step, light, dyed, 1);
  });
}

/** The Blarebell: more flowers grow out of its back beside each other, like the pipes of an organ. */
function oompaw(g: Growth, step: number) {
  const flower = by(step, 0xf5b03a, 0xf5913a, 0xf0603a, 0xf07ab0, 0xe8483a), rim = by(step, 0xffd878, 0xffc060, 0xffb050, 0xffd0e4, 0xffb03a), deep = 0x6a2446, green = by(step, 0x6fa651, 0x5f9a4c, 0x4f8a4c, 0x4a7a5a, 0x3f5a50);
  const pipes: readonly (readonly [x: number, z: number, high: number, size: number, lean: number])[] = [[-0.42, -0.3, 1.22, 0.9, -0.55], [0.5, -0.3, 1.24, 1, 0.55], [0, -0.48, 1.44, 1.15, 0], [-0.68, -0.2, 0.98, 0.85, -0.95], [0.7, -0.18, 1.04, 0.85, 0.95]];
  g.onto(g.own.body!, m => pipes.slice(0, step).forEach(([x, z, high, size, lean], i) => {
    const s = size * (0.72 + 0.075 * step), top = high * (0.92 + 0.025 * step);
    m.add(tube([[x * 0.55, 0.35, z * 0.7], [x * 0.95, top * 0.55, z * 1.15], [x, top, z]], t => 0.05 + 0.022 * t, 12, 8), green);
    m.add(petal(7, 6), green, [x * 0.95, top * 0.6, z * 1.1], [-0.4, 0, -Math.sign(x || 1) * 1.05], [0.07, 0.28, 0.025]);
    m.in([x, top - 0.02, z], [0.5, 0, -lean * 0.6], () => {
      m.add(lathe([[0.07 * s, 0], [0.09 * s, 0.1 * s], [0.14 * s, 0.22 * s], [0.24 * s, 0.31 * s]]), flower).mark(lathe([[0.235 * s, 0.305 * s], [0.13 * s, 0.215 * s], [0, 0.15 * s]]), deep);
      round(7, (a, k) => m.add(petal(7, 5), k % 2 && step > 1 ? rim : flower, [Math.sin(a) * 0.17 * s, 0.285 * s, Math.cos(a) * 0.17 * s], [1.15, a, 0], [0.09 * s, 0.23 * s, 0.026]), i);
      if (step >= 4) round(3, a => m.add(tube([[0, 0.16 * s, 0], [Math.sin(a) * 0.05, 0.42 * s, Math.cos(a) * 0.05]], () => 0.013, 3, 4), rim).blob(rim, [Math.sin(a) * 0.05, 0.43 * s, Math.cos(a) * 0.05], 0.036));
    });
  }));
}

/** The Grumpeak: it is a mountain, and turns into a range: more peaks and firs, then crystals, and at last a fire inside. */
function moletain(g: Growth, step: number) {
  const rock = by(step, 0xa8784a, 0x9a4632, 0x2c6a80, 0x4a3a7a, 0x3a2c30), snow = by(step, 0xf0dcae, 0xf0b090, 0xd4f4ec, 0xe6d4ff, 0xff8a34), fir = by(step, 0x4b8c5a, 0x7a7a3a, 0x3a8a8a, 0x5a4a9a, 0x2a2226), gem = by(step, 0xf0dcae, 0xe8603a, 0x6ae4dc, 0xc884ff, 0xffb03a);
  g.onto(g.own.mount!, m => {
    const peaks: readonly (readonly [x: number, z: number, r: number, high: number])[] = [[0.6, -0.12, 0.34, 0.95], [-0.62, -0.1, 0.36, 1.06], [0.2, -0.56, 0.4, 1.3], [-0.42, -0.52, 0.34, 1.42], [0.62, -0.5, 0.32, 1.2]];
    peaks.slice(0, step).forEach(([x, z, r, high], i) => {
      const h = high * (0.88 + 0.055 * step);
      m.in([x, 0, z], [z * 0.12, 0, -x * 0.22], () => {
        m.add(mountain([[r, 0], [r * 0.82, h * 0.45], [r * 0.42, h * 0.78], [0, h]], 11 + i * 5, 7), rock);
        m.add(mountain([[r * 0.47, h * 0.75], [r * 0.24, h * 0.9], [0, h * 1.015]], 11 + i * 5 + 78.2 * 2, 7, 0.02), snow);
      });
    });
    // Firs on its slopes, burnt ones at the end.
    ([[0.3, 0.74, 0.38, 1], [-0.42, 0.62, 0.42, 0.85], [0.62, 0.4, 0.4, 0.8], [-0.2, 0.96, 0.3, 0.7]] as const).slice(0, Math.min(4, step)).forEach(([x, y, z, s]) => m.in([x, y, z], [0, 0, -x * 0.3], () => {
      for (const [h, r] of [[0.06, 0.12], [0.15, 0.095], [0.24, 0.065]] as const) m.add(new THREE.ConeGeometry(r * s, 0.15 * s, 7), fir, [0, h * s + 0.03, 0]);
    }));
    if (step >= 3) for (const [x, y, z, s, lean] of ([[0.5, 0.72, 0.1, 1, -0.7], [-0.52, 0.68, 0.12, 1.1, 0.75], [0.28, 1.08, 0.12, 0.8, -0.4], [-0.26, 1.12, 0.06, 0.85, 0.4]] as const).slice(0, step - 1)) for (const [k, l] of [[0, 1], [-0.45, 0.68], [0.5, 0.6]] as const) {
      const long = 0.4 * s * l * (0.7 + 0.1 * step), wide = 0.075 * s * (0.75 + 0.25 * l);
      m.in([x + k * 0.1, y, z], [0.35, 0, lean + k], () => m.add(new THREE.CylinderGeometry(wide, wide * 0.8, long, 5).translate(0, long / 2, 0), gem).add(new THREE.ConeGeometry(wide, wide * 1.9, 5).translate(0, long + wide * 0.95, 0), gem));
    }
    // Lava runs down its front.
    if (step === 5) for (const [a, low] of [[0.15, 0.5], [-0.75, 0.42], [0.95, 0.35]] as const) { const at = (r: number, y: number, b: number = a): P => [Math.sin(b) * r, y, Math.cos(b) * r]; m.add(tube([at(0.1, 1.38), at(0.29, 1.14, a + 0.12), at(0.47, 0.92, a - 0.08), at(0.68, low + 0.12)], t => 0.045 + 0.025 * t, 12, 6), 0xff6a2a).mark(tube([at(0.13, 1.38), at(0.33, 1.15, a + 0.12), at(0.52, 0.93, a - 0.08), at(0.73, low + 0.13)], () => 0.024, 12, 5), 0xffd060); }
  });
}

/** The Snare imp: traps like a flytrap's grow out of its hair, with teeth all along their edges. */
function netter(g: Growth, step: number) {
  const { head } = g.spots, out = by(step, 0x3f9a8a, 0x2f8a90, 0x2a7096, 0x2f4f9a, 0x24304e), inside = by(step, 0xf0a090, 0xf08a80, 0xf0607a, 0xf0509a, 0xff5a7a), tooth = by(step, 0xf6e8c0, 0xf6e8c0, 0xfff0d0, 0xfff0d0, 0xffe08a);
  const traps: readonly (readonly [a: number, far: number, high: number, s: number])[] = by(step, [[0, 0, 0.16, 0.9]], [[-1, 0.3, 0.1, 0.95], [1, 0.3, 0.1, 0.95]], [[-1, 0.42, 0.14, 1.25], [1, 0.42, 0.14, 1.25]], [[-1, 0.48, 0.12, 1.35], [1, 0.48, 0.12, 1.35], [0, 0, 0.32, 1.15]], [[-1, 0.52, 0.1, 1.5], [1, 0.52, 0.1, 1.5], [-0.45, 0.36, 0.4, 1.1], [0.45, 0.36, 0.4, 1.1], [0, 0, 0.44, 1.35]]);
  g.at(head, m => {
    for (const [side, far, high, s] of traps) {
      const x = side * far;
      m.add(tube([[x * 0.25, -0.12, -0.02], [x * 0.8, high * 0.1, -0.03], [x, high, 0]], () => 0.036, 9, 6), out);
      // Two lobes on one hinge, open to the front and up.
      m.in([x, high, 0], [0.35, 0, -side * 0.55], () => { for (const k of [-1, 1]) m.in(O, [0, 0, -k * 0.62], () => {
        m.add(ball(14, 9), out, [0, 0.12 * s, 0], O, [0.03 * s, 0.125 * s, 0.17 * s]).mark(ball(12, 8), inside, [-k * 0.016 * s, 0.125 * s, 0], O, [0.024 * s, 0.1 * s, 0.14 * s]);
        for (let i = 0; i < 6; i++) { const b = (i / 5 - 0.5) * 2.2; m.add(new THREE.ConeGeometry(0.018 * s, 0.1 * s, 5).translate(0, 0.05 * s, 0), tooth, [-k * 0.005, 0.12 * s + Math.cos(b) * 0.115 * s, Math.sin(b) * 0.16 * s], [b, 0, k * 0.4]); }
      }); });
    }
  }, [head.tip ?? 0, 0, 0]);
}

export const OWN: { readonly [K in ImpKind]?: (g: Growth, step: number, n: number) => void } = { whirl, cub, thistlurk, hive, totter, bellstilt, fleecer, oompaw, moletain, netter };
