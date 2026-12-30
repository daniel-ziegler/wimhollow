// How each kind of enemy but the imp grows grander, step by step, out of its own body: ruffles on the Whirligill, a sunflower's mane on the cub, more storeys on the
// hive. So one sees first which enemy it is, and then how strong. Imps have their horns and thorns in rank-looks.ts, and the colors are in coats.ts.
import * as THREE from 'three';
import type { ImpKind } from '../../../rules/features/kinds';
import { stackedAt } from '../../../rules/features/kinds/totter';
import { petal } from '../face';
import { BELL_TONES, bellPaint } from './bellstilt-figure';
import { part } from '../shapes';
import { clamp, smooth } from '../../../rules/numbers';
import { soft, toward, type Tones } from '../soft';
import { ball, lathe, type Model, tube, type P } from '../model';
import type { Growth } from './rank-looks';
import { mountain } from './moletain-figure';
import { barkguard, conkerer, huffball, prismhorn } from './rare-own';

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
    const tiers = by(step, [[0.29, 0.14]], [[0.36, 0.15], [0.22, 0.14]], [[0.41, 0.15], [0.28, 0.15]], [[0.46, 0.15], [0.32, 0.15], [0.2, 0.14]], [[0.54, 0.16], [0.43, 0.16], [0.31, 0.16], [0.18, 0.14]]) as readonly (readonly [number, number])[];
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
    // A gown under its chin, and spores that glow along its brims.
    if (step >= 2) ruffle(m, { y: 0.17, from: 0.13, to: by(step, 0, 0.22, 0.25, 0.28, 0.31), rise: -0.075, waves: 7, deep: 0.022 }, flesh, pale, edge);
    if (step >= 3) ruffle(m, { y: 0.115, from: 0.09, to: by(step, 0, 0, 0.18, 0.2, 0.22), rise: -0.06, waves: 6, deep: 0.02, turn: 1 }, flesh, pale, edge);
    if (step >= 3) { const [to, rise] = tiers[0]!; round(by(step, 0, 0, 6, 9, 12), (a, i) => m.add(ball(7, 5), step === 5 ? 0xffd070 : 0xfff3c0, [Math.sin(a) * (to + 0.05), 0.53 + rise * 0.9 + 0.09 * (i % 2), Math.cos(a) * (to + 0.05)], O, 0.026 + 0.004 * step), 0.2); }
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
  // Behind the flower a thistle's prickly bulb, which gets heavier.
  if (step >= 2) g.onto(g.own.whirls!, m => {
    const r = 0.13 + 0.022 * step, z = -0.13 - r * 0.7; m.add(ball(14, 10), leaf, [0, 0, z], O, [r, r, r * 1.15]);
    for (const [row, count] of [[0.35, 8], [0.95, 6]] as const) round(count, a => m.in([0, 0, z], [0, 0, -a], () => m.add(new THREE.ConeGeometry(0.03, 0.1 + 0.03 * step, 5).translate(0, r + 0.04 + 0.015 * step, 0), step >= 3 ? last : outer, O, [-row, 0, 0])), row);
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
  // Only as many as stand on each other at this step.
  if (n >= stackedAt(step)) return;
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

/** One bell flower that hangs from 0, `s` tall: a cap of leaves, a bell with a rib in each of its petals, whose tips curl out and are lighter, and a clapper that shows below. */
function bellflower(m: Model, s: number, [deep, main, pale]: Tones, inner: number, leaf: number) {
  const PETALS = 5;
  // Up the outside and back down the inside, so that it has an ink line all around.
  const wavy = (points: readonly (readonly [number, number])[]) => {
    const g = new THREE.LatheGeometry(points.map(p => new THREE.Vector2(...p)), 40), p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), low = Math.max(0, (-y - 0.45) / 0.55), wave = Math.cos(Math.atan2(x, z) * PETALS), wide = 1 + 0.07 * wave + low * 0.2 * wave;
      p.setXYZ(i, x * wide * s, (y - low * low * 0.2 * wave) * s, z * wide * s);
    }
    return g;
  };
  const cup = part(wavy([[0, -0.3], [0.24, -0.4], [0.31, -0.7], [0.46, -0.93], [0.58, -0.98], [0.6, -0.93], [0.47, -0.82], [0.39, -0.62], [0.36, -0.36], [0.27, -0.14], [0, -0.06]]), main);
  m.solid(soft(cup, [deep, main, pale], bellPaint(pale, s, 0.72, 0.94, 0.75)));
  m.mark(wavy([[0, -0.34], [0.22, -0.44], [0.29, -0.7], [0.44, -0.935]]), deep);
  round(PETALS, a => { const on = (r: number, y: number): P => [Math.sin(a) * r * s, y * s, Math.cos(a) * r * s]; m.mark(tube([on(0.33, -0.22), on(0.4, -0.45), on(0.45, -0.68), on(0.6, -0.92)], t => 0.022 * s * (1.25 - t), 8, 4), deep); });
  round(4, a => m.add(petal(6, 5), leaf, [0, -0.02 * s, 0], [2.3, a, 0], [0.13 * s, 0.4 * s, 0.05 * s]), 0.4);
  m.add(ball(8, 6), inner, [0, -1.0 * s, 0], O, 0.14 * s);
}
/** The Bellstilt: small bells hang from its legs like from an arch, more with every step. Ferns curl up on top, and a flower opens there. */
function bellstilt(g: Growth, step: number) {
  const color = by(step, 0x5aa8e0, 0x3a78d8, 0x4a50c8, 0xdfe6ff, 0x2a2a60), inner = by(step, 0xf2b63d, 0xffc84a, 0xffd86a, 0x9a8af0, 0xfff07a), leaf = by(step, 0x4f9a5a, 0x3f8f6a, 0x3a7a7a, 0x4a6aa0, 0x3a4a70);
  const tones = BELL_TONES[by(step, 'scrapper', 'veteran', 'elite', 'master', 'champion')];
  const { bell, frame } = g.own;
  g.each('thighs', (m, i) => {
    const hang = by<readonly (readonly [number, number, number])[]>(step, [[1.08, 0.04, 0.26]], [[1.1, 0.04, 0.3], [0.52, 0.21, 0.2]], [[1.14, 0.04, 0.36], [0.6, 0.19, 0.27]], [[1.16, 0.04, 0.4], [0.68, 0.16, 0.24], [0.42, 0.22, 0.2]], [[1.18, 0.04, 0.44], [0.68, 0.16, 0.3], [0.42, 0.22, 0.24]]);
    for (const [z, y, s] of hang) m.in([0, y - 0.03, z], [0, i, 0], () => bellflower(m, s, tones, inner, leaf));
    // A twig bends out over each knee and carries the largest one, clear of the leg, and a curl grows on past it.
    { const [z, y] = hang[0]!; m.add(tube([[0, 0.1, 0.86], [0, 0.17, 0.95], [0, 0.16, z - 0.03], [0, y - 0.06, z]], t => 0.03 * (1.15 - 0.45 * t), 12, 6), leaf); }
    if (step >= 2) { const s = 0.13 + 0.045 * step; m.add(tube([[0, 0.08, 0.86], [0, 0.1 + s, 0.93], [0, 0.1 + s * 1.7, 0.93 + s * 0.4], [0, 0.1 + s * 1.5, 0.93 + s * 0.95], [0, 0.1 + s * 1.05, 0.93 + s * 0.75], [0, 0.1 + s * 1.2, 0.93 + s * 0.5]], t => 0.036 * (1 - t * 0.5), 18, 6), leaf); }
  });
  // Longer petals around the mouth of the bell, which turn up at their ends.
  if (step >= 3) g.onto(bell!, m => round(step === 3 ? 7 : 9, a => { const s = by(step, 0, 0, 0.26, 0.32, 0.4), at = (r: number, y: number): P => [Math.sin(a) * r, y, Math.cos(a) * r]; m.solid(soft(part(tube([at(0.52, -0.76), at(0.66 + s * 0.4, -1), at(0.68 + s, -0.98), at(0.7 + s * 1.15, -0.98 + s * 0.6)], t => 0.075 * Math.sin(Math.PI * (0.25 + 0.72 * t)), 10, 6), tones[1]), tones, c => toward(c, new THREE.Color(tones[2]), 0.85 * smooth(clamp((Math.hypot(c.p.x, c.p.z) - 0.6) / 0.3))))); }, 0.2));
  g.onto(frame!, m => {
    round(1 + step, a => { const s = 0.18 + 0.045 * step, at = (r: number, y: number): P => [Math.sin(a) * r * s, 0.12 + y * s, Math.cos(a) * r * s]; m.add(tube([at(0.2, 0), at(0.7, 0.9), at(1.2, 1.7), at(1.9, 1.75), at(1.95, 1.3), at(1.55, 1.25)], t => 0.04 * (1 - t * 0.5), 18, 6), leaf); }, 0.5);
    if (step >= 4) {
      const s = step === 5 ? 0.42 : 0.32;
      for (const [count, lean, long, c] of [[8, 0.95, 1, color], [6, 0.45, 0.8, step === 5 ? 0x7a6ae0 : inner]] as const) round(count, a => m.add(petal(7, 5), c, [0, 0.42, 0], [lean, a, 0], [s * 0.34, s * long, 0.03]), lean);
      round(5, a => m.add(tube([[0, 0.44, 0], [Math.sin(a) * s * 0.2, 0.44 + s * 0.6, Math.cos(a) * s * 0.2], [Math.sin(a) * s * 0.4, 0.44 + s, Math.cos(a) * s * 0.4]], () => 0.012, 5, 4), 0xfff07a).blob(0xfff07a, [Math.sin(a) * s * 0.4, 0.45 + s, Math.cos(a) * s * 0.4], 0.042));
    }
  });
}

/** A tuft of shaggy fur: three soft locks that overlap, lie back over -z and curl up a little at the end. The middle one is the longest. */
function tuft(m: Model, long: number, wide: number, lies: number, fur: number, under: number) {
  for (const k of [-1, 1, 0]) {
    const l = long * (k ? 0.76 : 1), w = wide * (k ? 0.8 : 1), out = k * wide * 0.75, up = l * (1 - lies * 0.55);
    m.add(tube([[out * 0.5, -w * 0.3, 0], [out, up * 0.42, -l * lies * 0.3], [out * 1.35, up * 0.62, -l * lies * 0.72], [out * 1.5, up * 0.78, -l * lies * 1.02]], t => w * (0.72 + 0.42 * Math.sin(Math.PI * Math.min(1, t * 1.25))) * (1 - t ** 2.4) ** 0.8 + 0.004, 7, 7), k ? under : fur);
  }
}
/** The Woolgather: the stronger, the wilder its wool. A mane grows around its neck, shaggy fur along its back, and it gets more and more tails. */
function fleecer(g: Growth, step: number) {
  const dyed = by(step, 0xd0604a, 0xc8384a, 0xb02c5c, 0x8a3a90, 0xe0484a), light = by(step, 0xffd0a0, 0xffb888, 0xffc0b0, 0xf4c4e4, 0xffb45a), wool = by(step, 0xfff4e0, 0xfff4e0, 0xfff4e0, 0xfff4f4, 0x5a5070), puff = by(step, 0xf2e2c4, 0xf2dcc4, 0xf2dcd0, 0xeedcee, 0x403654);
  const { head, collar } = g.own;
  // Its mane: more rows of fur, and longer, all around but under its chin.
  g.onto(collar!, m => { for (let row = 0; row < by(step, 1, 2, 2, 3, 3); row++) {
    const count = 11 + row, long = (0.2 + 0.034 * step) * (1 + 0.16 * row);
    round(count, (a, i) => { if (Math.sin(a) > -0.95) m.in([Math.cos(a) * 0.15, Math.sin(a) * 0.15, -0.02 - 0.075 * row], [0, 0, a - Math.PI / 2], () => tuft(m, long * (i % 2 ? 1 : 0.84), 0.05 + 0.006 * step, 0.6, row === 1 ? dyed : wool, puff)); }, row * 0.3);
  } });
  // Knitted cuffs over its paws.
  if (step >= 2) g.each('paws', m => round(7, (a, i) => m.add(ball(7, 5), i % 2 ? wool : puff, [Math.sin(a) * 0.088, 0.175 + 0.005 * step, Math.cos(a) * 0.088], O, 0.045 + 0.006 * step)));
  // Its pieces are scaled where they go, so that things on them are in shares of its thickness.
  g.each('pieces', (m, i) => {
    // Shaggy fur along its back that lies toward the tail, longest over the shoulders, striped like the rest of it.
    if (i <= 5) for (const s of by<readonly number[]>(step, [0], [-0.6, 0, 0.6], [-0.6, 0, 0.6], [-1, -0.5, 0, 0.5, 1], [-1, -0.5, 0, 0.5, 1])) {
      const long = (1.75 + 0.33 * step) * (0.76 + 0.08 * i) * (1 - 0.2 * Math.abs(s)) * ((i + Math.round(s * 2)) % 2 ? 0.86 : 1), stripe = i % 2 === 1;
      m.in([s * 0.6, 0.74 - 0.42 * s * s, 0], [-0.12, s * 0.25, -s * 0.9], () => tuft(m, long, 0.25 + 0.016 * step, 0.74, stripe ? dyed : wool, stripe && s ? dyed : puff));
    }
  });
  // More tails beside the first, striped like it, in a fan.
  if (step >= 3) g.onto((g.spots.own!.tail as readonly THREE.Object3D[])[0]!, m => { for (const k of by<readonly number[]>(step, [], [], [-1, 1], [-1, 1], [-1.7, -0.75, 0.75, 1.7])) {
    const out = k * 0.24, long = step === 5 ? 1.12 : 1, way: P[] = [[0, 0, 0], [out * 0.7, 0.04, -0.2 * long], [out * 1.6, 0.2, -0.42 * long], [out * 2.1, 0.44, -0.5 * long], [out * 2.2, 0.66, -0.42 * long]], bend = new THREE.CatmullRomCurve3(way.map(p => new THREE.Vector3(...p)));
    m.add(tube(way, t => 0.058 + 0.02 * Math.sin(Math.PI * t), 14, 9), step === 5 ? 0x5a5070 : 0xfff0d6);
    for (const t of [0.25, 0.45, 0.65, 0.85]) { const at = bend.getPointAt(t), to = bend.getTangentAt(t); m.mark(new THREE.TorusGeometry(0.066 + 0.012 * Math.sin(Math.PI * t), 0.02, 5, 14), dyed, [at.x, at.y, at.z], [-Math.asin(to.y), Math.atan2(to.x, to.z), 0]); }
    const end = way[4]!; m.add(ball(9, 7), step >= 4 ? light : dyed, [end[0], end[1] + 0.05, end[2]], O, step >= 4 ? 0.13 : 0.105);
  } });
  if (step >= 4) g.onto(head!, m => { for (const s of [-1, 1]) {
    // Yarn rolled up into a snail beside each ear.
    const big = step === 5 ? 0.17 : 0.13, points = Array.from({ length: 19 }, (_, i): P => { const t = i / 18, a = t * TAU * 1.7 + 0.6, q = big * (1 - 0.8 * t); return [s * (0.31 + 0.1 * t), 0.1 + Math.sin(a) * q, -0.08 + Math.cos(a) * q]; });
    m.add(tube(points, t => big * (0.36 - 0.12 * t), 34, 7), dyed);
  } });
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

/** The Grumpeak: a hill that grows into a stronghold of rock. Heavier fists and shoulders, tusks and a crest of stone, crystals, clouds around its peak, and at last a fire inside. Its stone hardly changes its color. */
function moletain(g: Growth, step: number) {
  const rock = by(step, 0x7d879e, 0x747d96, 0x66708c, 0x585f80, 0x443f52), pale = by(step, 0xa2a5b4, 0x9ca1b2, 0x949bb0, 0x8a90ac, 0x6a6076), snow = 0xf4f8fb, fir = by(step, 0x4b8c72, 0x3d7a66, 0x35705f, 0x2f6358, 0x2a2228), gem = by(step, 0x8fd8c4, 0x8fd8c4, 0x5fd8d8, 0x6fb8ff, 0xff8a34), hot = 0xff6a2a, bright = 0xffd060;
  const shard = (m: Model, at: P, turn: P, wide: number, long: number, color: number) => m.in(at, turn, () => m.add(new THREE.CylinderGeometry(wide * 0.62, wide, long * 0.62, 5).translate(0, long * 0.31, 0), color).add(new THREE.ConeGeometry(wide * 0.62, long * 0.4, 5).translate(0, long * 0.82, 0), color));
  // Boulders on its shoulders, plates down its arms, and spikes on its fists.
  g.each('arms', (m, i) => {
    const k = i ? 1 : -1, s = 0.17 + 0.035 * step;
    m.add(new THREE.DodecahedronGeometry(1, 0), rock, [k * 0.1, 0.13 + 0.02 * step, -0.02], [0.4, k, 0.3], [s, s * 0.95, s]);
    if (step >= 2) for (const [x, y, z, l] of [[0.06, 0.24, -0.04, 1], [0.2, 0.18, 0.02, 0.8]] as const) shard(m, [k * x, y, z], [0.15, 0, -k * (0.25 + x * 3)], 0.075, (0.17 + 0.05 * step) * l, pale);
    if (step >= 3) m.add(new THREE.DodecahedronGeometry(1, 0), rock, [k * 0.15, 0.04, 0.3], [0.5, k, 0], [0.19, 0.15, 0.19]);
    if (step >= 2) for (const q of [-1, 0, 1]) shard(m, [k * 0.13 + q * 0.13, 0.02, 0.64], [1.0, q * 0.35, 0], 0.052 + 0.006 * step, 0.13 + 0.045 * step, step >= 3 ? gem : pale);
  });
  g.onto(g.own.head!, m => {
    // Tusks from its jaw, and a crest over its brow.
    if (step >= 2) for (const s of [-1, 1]) m.add(tube([[s * 0.24, -0.25, 0.2], [s * 0.3, -0.27, 0.33], [s * 0.31, -0.14 + 0.02 * step, 0.41], [s * 0.28, -0.06 + 0.045 * step, 0.42]], t => (0.05 + 0.007 * step) * (1 - t) ** 0.7 + 0.005, 9, 6), 0xf2ead8);
    if (step >= 3) for (const x of step >= 4 ? [-0.34, -0.18, 0, 0.18, 0.34] : [-0.2, 0, 0.2]) shard(m, [x, 0.34 - x * x * 1.1, 0.02], [0.2, 0, -x * 1.5], 0.075, (0.2 + 0.045 * step) * (1 - Math.abs(x) * 0.9), step === 5 ? 0x5a5068 : pale);
  });
  g.onto(g.own.mount!, m => {
    const peaks: readonly (readonly [x: number, z: number, r: number, high: number])[] = [[0.6, -0.16, 0.34, 0.9], [-0.62, -0.14, 0.36, 1.08], [0.24, -0.56, 0.38, 1.3], [-0.4, -0.54, 0.34, 1.42]];
    peaks.slice(0, by(step, 1, 2, 2, 3, 4)).forEach(([x, z, r, high], i) => { const h = high * (0.9 + 0.04 * step); m.in([x, 0, z], [z * 0.12, 0, -x * 0.22], () => {
      m.add(mountain([[r, 0], [r * 0.82, h * 0.45], [r * 0.42, h * 0.78], [0, h]], 11 + i * 5, 7), rock);
      m.add(mountain([[r * 0.47, h * 0.75], [r * 0.24, h * 0.9], [0, h * 1.015]], 11 + i * 5 + 78.2 * 2, 7, 0.02), step === 5 ? hot : snow);
    }); });
    // A forest on its slopes, burnt at the end.
    ([[0.32, 0.74, 0.38, 1], [-0.42, 0.62, 0.42, 0.95], [0.6, 0.42, 0.38, 0.9], [-0.22, 0.96, 0.3, 0.8], [0.04, 0.72, 0.52, 0.85], [-0.62, 0.36, 0.34, 0.8]] as const).slice(0, 1 + step).forEach(([x, y, z, s]) => m.in([x, y, z], [0, 0, -x * 0.3], () => { for (const [h, r] of [[0.07, 0.14], [0.18, 0.11], [0.29, 0.075]] as const) m.add(new THREE.ConeGeometry(r * s, 0.18 * s, 7), fir, [0, h * s + 0.03, 0]); }));
    // Slabs that break out along its back.
    if (step >= 3) for (const [a, y, l] of [[2.2, 0.62, 1], [-2.2, 0.68, 1.05], [2.75, 0.9, 0.9], [-2.75, 0.95, 0.95]] as const) shard(m, [Math.sin(a) * 0.52, y, Math.cos(a) * 0.5], [0.85, a, 0], 0.12, (0.42 + 0.05 * step) * l, rock);
    // Crystals in clusters.
    if (step >= 3) for (const [x, y, z, s, lean] of ([[0.5, 0.74, 0.08, 1, -0.6], [-0.52, 0.72, 0.1, 1.1, 0.65], [-0.3, 1.1, 0.02, 0.8, 0.4]] as const).slice(0, step - 2)) for (const [k, l] of [[0, 1], [-0.45, 0.68], [0.5, 0.6]] as const) shard(m, [x + k * 0.12, y, z], [0.25, 0, lean + k], 0.085 * s, 0.52 * s * l, gem);
    // Clouds hang around its peak, and over the fire they are smoke.
    if (step === 4) round(11, (a, i) => { const s = 0.15 + 0.045 * (i * 7 % 3), r = 0.62; if (Math.cos(a) < 0.93) m.add(ball(10, 7), i % 3 ? 0xffffff : 0xe2eaf6, [Math.sin(a) * r, 1.02 + 0.05 * (i % 2), Math.cos(a) * r * 0.9], O, [s * 1.25, s * 0.72, s]); });
    if (step === 5) {
      for (const [x, y, z, s, c] of [[-0.05, 1.5, -0.24, 0.17, 0x6a6076], [-0.2, 1.72, -0.3, 0.22, 0x574f66], [0.02, 1.92, -0.38, 0.2, 0x7d748f]] as const) m.add(ball(10, 7), c, [x, y, z], O, [s, s * 0.85, s]);
      // The rim of the crater, with what glows in it.
      round(8, (a, i) => shard(m, [Math.sin(a) * 0.23, 1.2, Math.cos(a) * 0.23], [0.3, a, 0], 0.095, 0.27 + 0.05 * (i % 3), rock)); m.add(ball(12, 8), hot, [0, 1.36, 0], O, [0.2, 0.09, 0.2]).mark(ball(10, 6), bright, [0, 1.4, 0], O, [0.14, 0.07, 0.14]);
      for (const [a, low] of [[0.15, 0.5], [-0.75, 0.42], [0.95, 0.35], [2.0, 0.4], [-1.9, 0.4]] as const) { const at = (r: number, y: number, b: number = a): P => [Math.sin(b) * r, y, Math.cos(b) * r]; m.add(tube([at(0.24, 1.3), at(0.36, 1.1, a + 0.12), at(0.52, 0.88, a - 0.1), at(0.7, low + 0.12)], t => 0.03 + 0.024 * t, 12, 6), hot).mark(tube([at(0.27, 1.3), at(0.39, 1.11, a + 0.12), at(0.55, 0.89, a - 0.1), at(0.735, low + 0.13)], () => 0.018, 12, 5), bright); }
    }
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

export const OWN: { readonly [K in ImpKind]?: (g: Growth, step: number, n: number) => void } = { whirl, cub, thistlurk, hive, totter, bellstilt, fleecer, oompaw, moletain, netter, conkerer, huffball, prismhorn, barkguard };
