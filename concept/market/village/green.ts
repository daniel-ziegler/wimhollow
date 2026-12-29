// @ts-nocheck
// Tended plants of many kinds: wisteria that hangs in long clusters, plants of different habits, and pots of different shapes.
import * as THREE from 'three';
import { seeded } from '../src/rules/map';
import { TONES } from './stone';
import { BLOOMS } from './parts';
const TAU = 6.2832, LEAF = BLOOMS.leaf, DARK = [0xa9cf74, 0x7fb35f, 0x4f9457, 0x3b8150, 0x2c6f4c, 0x1b5648, 0x143f40], SAGE = [0xd8e2bc, 0xb9cda0, 0x93b18c, 0x7a9c80, 0x5f8474, 0x446a66, 0x2f5058];
export const HUE = { ...BLOOMS, leaf: LEAF, dark: DARK, sage: SAGE, lilac: [0xf3e9ff, 0xdccaf6, 0xc2a8ec, 0xab90e0, 0x9079cc, 0x6b59a8, 0x4c4386], deepviolet: [0xcdb9f4, 0xa98be4, 0x8a6bd2, 0x7558c0, 0x6149a8, 0x47378a, 0x342a6c], mauve: [0xfbe4f4, 0xf0c4e4, 0xdd9fd0, 0xc984be, 0xa868a6, 0x7d4c88, 0x573a6c] };
const SHAPES = {
  // a hanging cluster, wide at the top and thin at the tip, a little bent
  drop: [v => [[0, -.1, 0, .3], [.03, -.42, 0, .29], [.02 * v, -.76, .02, .245], [.05 * v, -1.08, 0, .19], [.07 * v, -1.36, 0, .13], [.09 * v, -1.58, 0, .075]], 80, .17],
  // a strand of leaves that hangs down, uneven
  strand: [v => [[0, 0, 0, .27], [.12 * v, -.34, .04, .22], [-.09, -.66, 0, .2], [.1 * v, -.98, .03, .155], [-.04, -1.27, 0, .12], [.05 * v, -1.5, 0, .07]], 74, .23],
  // the same pointing up, for lavender, foxgloves and delphiniums
  spire: [v => [[0, .1, 0, .15], [0, .4, 0, .16], [.02 * v, .7, 0, .13], [.04 * v, .97, 0, .095], [.05 * v, 1.2, 0, .055]], 110, .15],
  // loose leaves, flat and uneven
  loose: [v => [[0, 0, 0, .34], [.42, .06 * v, .1, .24], [-.4, -.05, .06, .27], [.16 * v, .14, -.24, .22], [-.7, -.1 * v, 0, .15], [.72, -.08, .05, .14]], 52, .27],
  // a tuft that spreads wide and low
  tuft: [v => [[0, .1, 0, .3], [.3, .05, .12, .22], [-.28, .12, .1, .2], [.05 * v, .3, -.12, .2], [-.1, .02, .34, .17]], 60, .24],
  slim: [v => [[0, .2, 0, .24], [.02 * v, .55, 0, .27], [0, .95, 0, .245], [-.02 * v, 1.35, 0, .2], [0, 1.72, 0, .14], [.02, 2.02, 0, .08]], 80, .2],
  blossom: [v => [[0, 0, 0, .3], [.2 * v, .08, .1, .17]], 60, .25],
};
const made = {};
/** Leaves or blossoms of one shape and color at a place. size may be [wide, high, wide]. */
const F = Math.PI * .2333;
export function grow(S, A, shape, hue, x, y, z, size = 1) { const v = Math.floor(S.r(0, 3)), id = shape + hue + v, [f, many, leaf] = SHAPES[shape]; made[id] ??= f(v - 1 || .5); const [r, u, Y] = S.spot(x, y, z); A.leafy.push({ r, u, y: Y, blobs: made[id], size, shades: HUE[hue], seed: 11 + v, many, leaf, big: S.big }); }
const WISTERIA = { violet: ['lilac', 'violet', 'lilac', 'deepviolet'], pale: ['white', 'lilac', 'white'], pink: ['mauve', 'rose', 'mauve', 'lilac'], mixed: ['lilac', 'mauve', 'deepviolet', 'lilac'] };
export const wood = (S, points, rad = .06, color = 0x86665a) => S.shape(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), points.length * 5, rad, 6), color, 0, 0, 0, { line: .6 });
/** One hanging cluster with a few leaves where it begins. */
const cluster = (S, A, hues, x, y, z, long) => grow(S, A, 'drop', S.pick(hues), x, y, z, [long * .42 + .24, long * .62, long * .42 + .24]);
/** Wisteria along a curved edge around 0, 0: from angle a to b at this height, longest somewhere in the middle. */
export function drape(S, A, rad, a, b, y, long, hue = 'violet', { thick = 1, stem = true, leaves = 1 } = {}) { const hues = WISTERIA[hue], len = (b - a) * rad, n = Math.max(2, Math.round(len * 5.2 * thick)), peak = S.r(.25, .75), wave = S.r(0, 9);
  for (let i = 0; i < n; i++) { const t = (i + S.r(.1, .9)) / n, side = t < peak ? t / peak : (1 - t) / (1 - peak), k = (.42 + .58 * side ** .7) * (.8 + .2 * Math.sin(t * len * 1.7 + wave)) * S.r(.62, 1.12); S.in(0, 0, a + (b - a) * t, 0, S => { const l = Math.max(.35, long * k), bloom = S.rnd() < (Math.sin(t * len * 1.15 + wave * 2) > .35 ? .5 : .08); if (bloom) cluster(S, A, hues, 0, y - S.r(0, .25) * l, rad + S.r(.14, .24), Math.min(1.3, l * .72)); else { const w = l * .3 + .4; grow(S, A, 'strand', S.rnd() < .42 ? 'dark' : 'leaf', 0, y + S.r(-.08, .05), rad + S.r(.04, .16), [w, l * .64, w]); } }); }
  const m = Math.max(2, Math.round(len * 1.15 * leaves)); for (let i = 0; i < m; i++) { const t = (i + S.r(.1, .9)) / m, q = S.r(.4, .85); S.in(0, 0, a + (b - a) * t, 0, S => grow(S, A, 'loose', S.rnd() < .3 ? 'dark' : 'leaf', 0, y + S.r(0, .12), rad + S.r(-.2, .1), [q, q * .62, q])); }
  if (stem) { const p = []; for (let i = 0; i <= 9; i++) { const q = a + (b - a) * (.06 + .88 * i / 9), d = rad - .04 + Math.sin(i * 2.1) * .07; p.push([Math.sin(q) * d, y + .1 + Math.sin(i * 1.7) * .06, Math.cos(q) * d]); } wood(S, p, .035); } }
/** A stem that winds up a wall or a post at angle a, from y0 to y1. */
export function climber(S, A, rad, a, y0, y1, k = 1) { const p = []; for (let i = 0; i <= 7; i++) { const q = a + Math.sin(i * 1.3) * .22 * k / rad; p.push([Math.sin(q) * (rad + .06), y0 + (y1 - y0) * i / 7, Math.cos(q) * (rad + .06)]); } wood(S, p, .065 * k); for (let i = 1; i < 6; i++) if (S.rnd() < .75) { const v = p[i]; grow(S, A, 'loose', 'leaf', v[0], v[1], v[2] + .05, S.r(.22, .48) * k); } }
/** Ivy that runs down from an edge in thin strands. */
export function ivy(S, A, rad, a, b, y, long) { const n = Math.round((b - a) * rad * 2.2); for (let i = 0; i < n; i++) { const t = (i + S.rnd()) / n, l = long * S.r(.25, 1) * (.5 + .5 * Math.sin(t * 3.14)); for (let d = 0; d < l; d += .24) S.in(0, 0, a + (b - a) * t + S.r(-.05, .05) / rad, 0, S => grow(S, A, 'tuft', S.rnd() < .35 ? 'dark' : 'leaf', 0, y - d, rad + .05, .62 * S.r(.6, 1.05) * (1 - d / l * .5))); } }

const blade = (S, x, y, z, len, wide, bend, ry, tilt, color) => { const g = new THREE.ConeGeometry(wide, len, 5, 6).translate(0, len / 2, 0), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const t = p.getY(i) / len, w = t < .12 ? .55 : 1.25; p.setXYZ(i, p.getX(i) * w, p.getY(i) - bend * len * .4 * t * t, p.getZ(i) * .28 + bend * len * t * t); } g.computeVertexNormals(); S.shape(g, color, x, y, z, { rx: tilt, ry, line: .55 }); };
const GREENS = [0x5fa05a, 0x74b05f, 0x4b8c56, 0x86bb68], GRAYS = [0x86ab93, 0x9bbb9c, 0x739a88];
/** Plants by habit. Each is drawn at its foot, about k tiles in size. */
export const PLANTS = {
  lavender(S, A, x, y, z, k, hue = S.pick(['violet', 'lilac', 'deepviolet'])) { grow(S, A, 'tuft', 'sage', x, y, z, k * .75); for (let i = 0; i < 6; i++) { const a = i * 2.4, d = .26 * k * Math.sqrt((i + .4) / 6); grow(S, A, 'spire', hue, x + Math.sin(a) * d, y + .22 * k, z + Math.cos(a) * d, k * S.r(.5, .8)); } },
  foxglove(S, A, x, y, z, k, hue = S.pick(['rose', 'mauve', 'white', 'coral'])) { grow(S, A, 'tuft', 'leaf', x, y, z, k * .85); for (let i = 0; i < 3; i++) { const a = i * 2.2 + 1, d = i ? .22 * k : 0; grow(S, A, 'spire', hue, x + Math.sin(a) * d, y + .25 * k, z + Math.cos(a) * d, k * (i ? S.r(.75, 1.0) : 1.3)); } },
  blades(S, A, x, y, z, k) { const c = S.rnd() < .4 ? GRAYS : GREENS, n = 11; for (let i = 0; i < n; i++) blade(S, x, y, z, k * S.r(.75, 1.15), .085 * k, S.r(.1, .4), i * 2.4, .18 + .75 * i / n, c); },
  fern(S, A, x, y, z, k) { for (let i = 0; i < 12; i++) blade(S, x, y, z, k * S.r(.8, 1.1), .11 * k, S.r(.65, 1.0), i / 12 * TAU + S.r(-.2, .2), .2 + (i % 3) * .2, GREENS); },
  iris(S, A, x, y, z, k, hue = S.pick(['violet', 'gold', 'white', 'coral'])) { for (let i = 0; i < 9; i++) blade(S, x + S.r(-.1, .1) * k, y, z + S.r(-.1, .1) * k, k * S.r(.7, 1.1), .06 * k, S.r(.05, .25), i * 2.4, S.r(.05, .35), GREENS); for (let i = 0; i < 4; i++) { const a = i * 1.9, d = .2 * k; grow(S, A, 'blossom', hue, x + Math.sin(a) * d, y + k * S.r(.75, 1.1), z + Math.cos(a) * d, k * S.r(.4, .6)); } },
  meadow(S, A, x, y, z, k, hue = S.pick(['rose', 'white', 'coral', 'gold'])) { grow(S, A, 'tuft', 'leaf', x, y, z, k * .9); for (let i = 0; i < 7; i++) { const a = i * 2.4, d = .4 * k * Math.sqrt((i + .5) / 7); grow(S, A, 'blossom', i % 3 ? hue : 'white', x + Math.sin(a) * d, y + k * S.r(.3, .55), z + Math.cos(a) * d, k * S.r(.28, .48)); } },
  trailing(S, A, x, y, z, k, hue = S.pick(['violet', 'mauve', 'white', 'leaf', 'leaf', 'coral'])) { grow(S, A, 'tuft', 'leaf', x, y, z, k * .7); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, d = .34 * k; grow(S, A, 'drop', i % 3 ? hue : 'leaf', x + Math.sin(a) * d, y + .08 * k, z + Math.cos(a) * d, [k * .42, k * S.r(.28, .58), k * .42]); } },
  cypress(S, A, x, y, z, k) { grow(S, A, 'slim', 'dark', x, y, z, [k * .85, k * 1.1, k * .85]); },
  olive(S, A, x, y, z, k) { const h = 1.05 * k; wood(S, [[x, y, z], [x + .07 * k, y + h * .4, z], [x - .05 * k, y + h * .75, z + .03], [x + .04 * k, y + h, z]], .055 * k, 0x9a8070); for (const [a, b, c, q] of [[0, 1.12, 0, .85], [.36, .92, .1, .55], [-.34, 1.0, .02, .62], [.08, 1.42, -.05, .5]]) grow(S, A, 'loose', 'sage', x + a * k, y + b * k, z + c * k, q * k); },
  /** An orange tree: one round crown, with fruit over the whole side that shows. */
  citrus(S, A, x, y, z, k) { for (let i = 0; i < 9; i++) S.rnd(); const kept = S.rnd, own = seeded(77 + Math.round(k * 1000)); S.rnd = own; S.in(x, z, F, y, S => {
    const h = .8 * k, up = 1.12 * k; wood(S, [[0, 0, 0], [.03 * k, h * .5, 0], [0, h, 0]], .06 * k, 0x8a5a48);
    for (const [a, b, c, q] of [[0, 1.14, 0, .95], [-.25, 1.0, .05, .62], [.25, 1.0, .05, .62], [-.15, 1.3, 0, .58], [.15, 1.3, 0, .58], [0, .95, .16, .6]]) grow(S, A, 'tuft', 'dark', a * k, b * k - .1, c * k, q * k);
    for (const [a, b] of [[-.8, .1], [-.45, .55], [-.38, -.12], [-.5, -.62], [0, .85], [-.02, .26], [.06, -.4], [.4, .6], [.42, .06], [.82, .16], [.55, -.55], [-.02, -.85]]) { const p = a + (own() - .5) * .14, q = b + (own() - .5) * .14, t = Math.sqrt(Math.max(.05, 1 - p * p - q * q)), R = .54 * k; // right, up and toward the viewer, on the crown
      S.shape(new THREE.SphereGeometry(.068 * k * (.9 + own() * .25), 10, 8), [0xf2a04a, 0xf6b05a, 0xee9444], p * R, up - .06 * k + (q * .766 + t * .643) * R * .92, (t * .766 - q * .643) * R, { line: .5 }); } }); S.rnd = kept; },
};
// ---- pots: [rim, height, outline] for a rim of 1 ----
const POTS = {
  bowl: [.46, .34, [[0, 0], [.42, 0], [.5, .12], [.82, .42], [1, .86], [1.06, .88], [1.06, 1], [.9, 1], [0, .92]]],
  footed: [.4, .62, [[0, 0], [.55, 0], [.55, .1], [.22, .2], [.2, .42], [.7, .6], [1, .9], [1.08, .92], [1.08, 1], [.9, 1], [0, .94]]],
  urn: [.27, .82, [[0, 0], [.6, 0], [.62, .06], [1.0, .36], [1.18, .6], [1.02, .8], [.72, .88], [1.0, .97], [1.0, 1], [.8, 1], [0, .95]]],
  belly: [.29, .52, [[0, 0], [.7, 0], [1.25, .25], [1.38, .52], [1.16, .82], [.95, .9], [1.08, .96], [1.05, 1], [.85, 1], [0, .94]]],
  tall: [.27, .78, [[0, 0], [.7, 0], [.72, .05], [.98, .88], [1.14, .89], [1.14, 1], [.9, 1], [0, .95]]],
  flower: [.33, .46, [[0, 0], [.64, 0], [.9, .7], [1.1, .72], [1.1, 1], [.92, 1], [0, .95]]],
};
const GLAZE = { clay: [0xc4775a, 0xe0a27c], stone: [0xc3b8ab, 0xe0d5c2], cream: [0xe6dac2, 0x5fa6a0], teal: [0x4a9f9a, 0xe0d5b8], blue: [0x587fae, 0xe6dcc6], ochre: [0xd0a256, 0xf0dfb4], plum: [0x8c7aa6, 0xd8cbe0] };
/** A pot of some shape and glaze, with a painted band. Returns how high its soil is. */
export function vessel(S, x, y, z, kind, k, glaze) { const [c, band] = GLAZE[glaze]; if (kind === 'box') { const w = .7 * k, h = .52 * k; S.box(x, y + h / 2, z, w, h, w, c, { cut: .04 }); S.box(x, y + h - .03, z, w + .1 * k, .1 * k, w + .1 * k, band); S.box(x, y + h + .05 * k, z, w - .1 * k, .05, w - .1 * k, 0x6b4a3c, { line: 0 }); return h; }
  if (kind === 'trough') { const w = 1.35 * k, d = .5 * k, h = .42 * k; S.box(x, y + h / 2, z, w, h, d, c, { cut: .05 }); S.box(x, y + h - .03, z, w + .1, .09, d + .1, band); S.box(x, y + h + .03, z, w - .1, .06, d - .1, 0x6b4a3c, { line: 0 }); return h; }
  const [rim, high, line] = POTS[kind], R = rim * k, h = high * k; S.shape(new THREE.LatheGeometry(line.map(p => new THREE.Vector2(p[0] * R, p[1] * h)), 20), c, x, y, z); S.shape(new THREE.CylinderGeometry(R * .88, R * .88, .05, 14), 0x6b4a3c, x, y + h - .015, z, { line: 0 });
  if (glaze !== 'clay' || S.rnd() < .5) { const t = kind === 'urn' ? .6 : kind === 'belly' ? .52 : .7; let i = 1; while (i < line.length - 1 && line[i + 1][1] < t) i++; const [a, b] = [line[i], line[i + 1]], q = (a[0] + (b[0] - a[0]) * (t - a[1]) / (b[1] - a[1] || 1)) * R; S.shape(new THREE.CylinderGeometry(q + .018, q + .012, .09 * k, 20, 1), band, x, y + t * h, z, { line: 0 }); } return h; }
const FITS = { bowl: ['trailing', 'meadow', 'fern', 'blades', 'meadow'], footed: ['trailing', 'trailing', 'blades', 'meadow'], urn: ['trailing', 'iris', 'foxglove', 'fern', 'olive'], belly: ['blades', 'iris', 'lavender', 'olive', 'fern'], tall: ['cypress', 'fern', 'trailing', 'foxglove', 'blades'], flower: ['lavender', 'meadow', 'foxglove', 'citrus', 'fern'], box: ['cypress', 'citrus', 'olive', 'lavender'] };
const SIZE = { bowl: .95, footed: .85, urn: .75, belly: .8, tall: .8, flower: .8, box: 1.05 };
/** A potted plant: any pot, and something that suits it. */
export function potPlant(S, A, x, z, k = 1, y = 0, { kind = S.pick(Object.keys(FITS)), plant, glaze, hue } = {}) { plant ??= S.pick(FITS[kind]); const h = vessel(S, x, y, z, kind, k, glaze ?? S.pick(kind === 'box' ? ['stone', 'cream', 'clay', 'teal'] : ['clay', 'clay', 'stone', 'cream', 'teal', 'blue', 'ochre', 'plum', 'clay'])); PLANTS[plant](S, A, x, y + h - .03, z, k * SIZE[kind] * S.r(.9, 1.15), hue); }
/** In place of the small pots of before: [size there was about half]. */
export const pot = (S, A, x, z, kind, s = 1, y = 0) => potPlant(S, A, x, z, s * .8, y, { kind: S.pick(['bowl', 'footed', 'belly', 'flower']), plant: S.pick(['trailing', 'meadow', 'fern', 'lavender', 'trailing']) });
