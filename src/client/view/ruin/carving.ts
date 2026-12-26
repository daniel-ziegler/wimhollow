// Letters and scribbles cut into the tablet. Each stroke is a groove with two sloping sides: the side turned to the sun is pale, and the other one lies in shadow.
import * as THREE from 'three';
import type { Dice } from './breaking';

type Flat = readonly [x: number, y: number];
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

/** How far it is from a point to the other side of the letter, looking one way. */
function across(from: Flat, way: Flat, loops: readonly (readonly THREE.Vector2[])[]) {
  let least = Infinity;
  for (const loop of loops) loop.forEach((a, i) => {
    const b = loop[(i + 1) % loop.length]!, ex = b.x - a.x, ey = b.y - a.y, turn = way[0] * ey - way[1] * ex;
    if (Math.abs(turn) < 1e-12) return;
    const far = ((a.x - from[0]) * ey - (a.y - from[1]) * ex) / turn, along = ((a.x - from[0]) * way[1] - (a.y - from[1]) * way[0]) / turn;
    if (far > 1e-4 && along >= 0 && along <= 1) least = Math.min(least, far);
  });
  return least;
}

/** Letters, given as outlines. `wide` is how far a side slopes in from the edge, where the letter has room for it. */
export function carved(lines: readonly { shapes: readonly THREE.Shape[]; up: number }[], wide: number) {
  const cut = new Cut();
  for (const { shapes, up } of lines) for (const shape of shapes) {
    const { shape: rim, holes } = shape.extractPoints(4), loops = [rim, ...holes].map((loop, i) => {
      const points = loop.filter((p, k) => p.distanceTo(loop[(k + 1) % loop.length]!) > 1e-5);
      // With the letter on the left all the way round.
      return THREE.ShapeUtils.isClockWise(points) === (i === 0) ? points.reverse() : points;
    }), all = loops.flat();
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(loops[0]!, loops.slice(1))) cut.add([a!, b!, c!].map(k => [all[k]!.x, all[k]!.y + up] as const), BOTTOM);
    for (const loop of loops) {
      const n = loop.length, inner = loop.map((p, i): Flat => {
        const before = p.clone().sub(loop[(i + n - 1) % n]!).normalize(), after = loop[(i + 1) % n]!.clone().sub(p).normalize(), x = -(before.y + after.y), y = before.x + after.x, l = Math.hypot(x, y) || 1, way: Flat = [x / l, y / l];
        // The pale side is steeper, so that the letter stays dark enough to read.
        const far = Math.min(slope(...way) === PALE ? wide * 0.6 : wide, across([p.x, p.y], way, loops) * 0.47);
        return [p.x + way[0] * far, p.y + way[1] * far];
      });
      loop.forEach((p, i) => { const k = (i + 1) % n, q = loop[k]!; cut.add([[p.x, p.y + up], [q.x, q.y + up], [inner[k]![0], inner[k]![1] + up], [inner[i]![0], inner[i]![1] + up]], slope(p.y - q.y, q.x - p.x), 0.002); });
    }
  }
  return cut.finish();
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
