// Letters and scribbles cut into the tablet. Each stroke is a groove with two sloping sides: the side turned to the sun is pale, and the other one lies in shadow.
import * as THREE from 'three';
import { noise } from '../../../rules/forest';
import type { Dice } from './breaking';
import type { Flat, Stroke } from './letters';

const color = (hex: number) => new THREE.Color(hex);
const PALE = color(0xf4e4c4), HALF = color(0x7d7077), DARK = color(0x453f50), BOTTOM = color(0x5a5160);
/** Toward the sun, across the front of the tablet. */
const SUN: Flat = [-0.6, 0.8];
/** The color of a groove's side that looks this way. */
const slope = (x: number, y: number) => { const lit = (x * SUN[0] + y * SUN[1]) / (Math.hypot(x, y) || 1); return lit > 0.3 ? PALE : lit > -0.25 ? HALF : DARK; };

class Cut {
  private readonly spots: number[] = [];
  private readonly colors: number[] = [];
  add(points: readonly Flat[], paint: THREE.Color, up = 0) {
    for (let i = 2; i < points.length; i++) for (const [x, y] of [points[0]!, points[i - 1]!, points[i]!]) { this.spots.push(x, y, up); this.colors.push(paint.r, paint.g, paint.b); }
  }
  finish() {
    const g = new THREE.BufferGeometry(), count = this.spots.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.spots, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: count * 3 }, (_, i) => Number(i % 3 === 2)), 3));
    return g;
  }
}

/** The rectangle of the tablet's front that the words fill: left, bottom, right and top. */
export type Box = readonly [left: number, bottom: number, right: number, top: number];
const PAINTS = [PALE, color(0x928280), BOTTOM, DARK].map(c => { const { r, g, b } = c.clone().convertLinearToSRGB(); return [r, g, b].map(n => Math.round(n * 255)); });
const RIM = 0, LIT = 1, HALFWAY = 2, SHADE = 3;

/** Cuts lines of text into a clear picture of `sharp` points for each tile, bit by bit. First it works out how deep every point is, and then how the sun falls into the grooves. `size` is the height of a capital. */
export function* carved(lines: readonly { strokes: readonly Stroke[]; up: number }[], size: number, [left, bottom, right, top]: Box, sharp: number): Generator<void, THREE.DataTexture> {
  const wide = Math.round((right - left) * sharp), tall = Math.round((top - bottom) * sharp), deep = new Float32Array(wide * tall), unit = size / 10 * sharp;
  /** Goes over the points around some place and keeps what is deeper there. */
  const dig = (x0: number, y0: number, x1: number, y1: number, depth: (i: number, j: number) => number) => {
    for (let j = Math.max(0, Math.floor(y0)); j <= Math.min(tall - 1, Math.ceil(y1)); j++) for (let i = Math.max(0, Math.floor(x0)); i <= Math.min(wide - 1, Math.ceil(x1)); i++) { const d = depth(i, j); if (d > deep[j * wide + i]!) deep[j * wide + i] = d; }
  };
  /** The edge of a cut is uneven in broad flakes. Finer than this it looks hairy. */
  const flaked = (i: number, j: number) => (noise(i / unit / 1.15, j / unit / 1.15, 3) - 0.5) * 1.5 + (noise(i / unit / 0.5, j / unit / 0.5, 4) - 0.5) * 0.6;
  const groove = ([ax, ay]: Flat, [bx, by]: Flat, from: number, to: number) => {
    const ex = bx - ax, ey = by - ay, long = ex * ex + ey * ey || 1, room = Math.max(from, to) + 0.4 * unit;
    dig(Math.min(ax, bx) - room, Math.min(ay, by) - room, Math.max(ax, bx) + room, Math.max(ay, by) + room, (i, j) => {
      const t = Math.max(0, Math.min(1, ((i - ax) * ex + (j - ay) * ey) / long)), half = from + (to - from) * t, d = half - Math.hypot(i - ax - ex * t, j - ay - ey * t);
      // Flakes add at most this much, so nothing deeper comes of it.
      return d + 0.12 * unit <= deep[j * wide + i]! ? 0 : d + flaked(i, j) * 0.09 * unit * Math.min(1, half / unit * 2.4);
    });
  };
  for (const { strokes, up } of lines) for (const { points, wide: half, dot, salt } of strokes) {
    const [from, to] = points.map(([x, y]): Flat => [(x - left) * sharp, (y + up - bottom) * sharp]) as [Flat, Flat], reach = half * sharp;
    if (dot) { groove(from, to, reach, reach * 0.85); continue; }
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]), steps = Math.max(2, Math.round(long / unit * 2));
    const along = (d: number): Flat => [from[0] + (to[0] - from[0]) * d / long, from[1] + (to[1] - from[1]) * d / long];
    // The blade goes in and comes out a little narrower.
    const thick = (d: number) => reach * (0.93 + 0.14 * noise(d / unit / 2.4, 0, salt)) * Math.min(1, 0.7 + Math.min(d, long - d) / unit * 0.5);
    for (let k = 0; k < steps; k++) groove(along(long * k / steps), along(long * (k + 1) / steps), thick(long * k / steps), thick(long * (k + 1) / steps));
    yield;
  }
  const picture = new Uint8Array(wide * tall * 4), near = Math.max(1, Math.round(unit * 0.12));
  // Clear points have a color too, or a pale seam would show around the letters.
  new Uint32Array(picture.buffer).fill(new Uint32Array(new Uint8Array([...PAINTS[HALFWAY]!, 0]).buffer)[0]!);
  yield;
  const depthAt = (i: number, j: number) => deep[Math.max(0, Math.min(tall - 1, j)) * wide + Math.max(0, Math.min(wide - 1, i))]!;
  for (let j = 0; j < tall; j++) {
    for (let i = 0; i < wide; i++) {
      const d = deep[j * wide + i]!, spot = (j * wide + i) * 4;
      if (d <= 0) continue;
      const x = depthAt(i + near, j) - depthAt(i - near, j), y = depthAt(i, j + near) - depthAt(i, j - near), steep = Math.hypot(x, y), lit = (x * SUN[0] + y * SUN[1]) / (steep || 1);
      // Only the edge of the side turned to the sun is pale, so that the letters stay dark enough to read.
      const paint = lit > 0.3 && steep > near * 0.5 ? d < unit * 0.26 ? RIM : LIT : lit > -0.25 ? HALFWAY : SHADE;
      picture.set(PAINTS[paint]!, spot);
      picture[spot + 3] = Math.min(1, d) * 255;
    }
    if (j % 48 === 0) yield;
  }
  return cutPicture(picture, wide, tall);
}
/** The picture of the cut letters as the tablet wears it. */
export function cutPicture(picture: Uint8Array<ArrayBuffer>, wide: number, tall: number): THREE.DataTexture {
  const texture = new THREE.DataTexture(picture, wide, tall);
  texture.colorSpace = THREE.SRGBColorSpace; texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.generateMipmaps = true; texture.anisotropy = 4; texture.needsUpdate = true;
  return texture;
}

/** Lines of worn scribbles, as wide as the words but impossible to read: `words` says from where to where each one runs. */
export function scribbled(dice: Dice, words: readonly { from: number; to: number; up: number }[], tall: number) {
  const cut = new Cut();
  const stroke = (points: readonly Flat[], wide: number) => {
    const sides = points.map(([x, y], i) => {
      const a = points[Math.max(0, i - 1)]!, b = points[Math.min(points.length - 1, i + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, thick = wide * (i === 0 || i === points.length - 1 ? 0.25 : 1);
      return [x - (b[1] - a[1]) / l * thick, y + (b[0] - a[0]) / l * thick] as const;
    });
    points.slice(1).forEach((q, i) => {
      const p = points[i]!, a = sides[i]!, b = sides[i + 1]!, x = a[0] - p[0], y = a[1] - p[1];
      cut.add([p, q, b, a], slope(-x, -y));
      cut.add([p, [2 * p[0] - a[0], 2 * p[1] - a[1]], [2 * q[0] - b[0], 2 * q[1] - b[1]], q], slope(x, y));
    });
  };
  for (const { from, to, up } of words) {
    const points: Flat[] = [];
    let high = dice.chance(0.5);
    for (let x = from; x < to; x += tall * dice.between(0.16, 0.42)) {
      points.push([x + dice.either(0, tall * 0.1), up + tall * (high ? dice.between(0.5, dice.chance(0.25) ? 1.25 : 0.85) : dice.between(-0.05, 0.3))]);
      high = !high || dice.chance(0.12);
      // The hand lifts, or the stone has worn away.
      if (dice.chance(0.16) && points.length > 2) { stroke(points.splice(0), tall * dice.between(0.1, 0.14)); x += tall * 0.12; }
    }
    if (points.length > 1) stroke(points, tall * 0.12);
  }
  return cut.finish();
}
