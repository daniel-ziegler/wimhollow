// How a blow at a tree or a rock is told apart, before it and after it: perfect is gold with a star, good is teal with a dot, and bad is coral with a cross. Trees, rocks and the words over a blow all take it from here.
import * as THREE from 'three';
import './grades.css';

export type Mark = 'perfect' | 'good' | 'bad';
export const MARKS: Record<Mark, number> = { perfect: 0xffd45f, good: 0x8fd8c4, bad: 0xff7f66 };
export const MARK_INK = 0x1d1830;
/** What it is this far beside the middle, in milliseconds, or in any other measure that all three share. */
export const markAt = (off: number, perfect: number, right: number): Mark => (Math.abs(off) <= perfect ? 'perfect' : Math.abs(off) <= right ? 'good' : 'bad');

/** Corners of each sign, one out from the middle, or a radius for a circle. more: this much bigger all around, for the dark edge. */
function cornersOf(mark: Mark, more = 0): (readonly [number, number])[] | number {
  if (mark === 'good') return 0.72 + more;
  if (mark === 'perfect') return Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2, r = i % 2 ? 0.42 + more : 1 + more * 1.6; return [Math.sin(a) * r, Math.cos(a) * r] as const; });
  const wide = (0.2 + more) * Math.SQRT1_2, long = (0.98 + more) * Math.SQRT1_2;
  return Array.from({ length: 4 }, (_, i) => { const a = i * Math.PI / 2, at = (x: number, y: number) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)] as const; return [at(wide * 2, 0), at(long + wide, long - wide), at(long - wide, long + wide)]; }).flat();
}
/** The sign as a flat shape, one out from its middle, and the dark shape that goes under it. */
export function markShape(mark: Mark, under = false): THREE.BufferGeometry {
  const corners = cornersOf(mark, under ? 0.26 : 0);
  return typeof corners === 'number' ? new THREE.CircleGeometry(corners, 24) : new THREE.ShapeGeometry(new THREE.Shape(corners.map(([x, y]) => new THREE.Vector2(x, y))));
}
/** The same sign in front of a word. */
export function markSign(mark: Mark): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), corners = cornersOf(mark), shape = document.createElementNS(NS, typeof corners === 'number' ? 'circle' : 'polygon');
  if (typeof corners === 'number') shape.setAttribute('r', `${corners}`); else shape.setAttribute('points', corners.map(([x, y]) => `${x.toFixed(2)},${(-y).toFixed(2)}`).join(' '));
  svg.setAttribute('viewBox', '-1.3 -1.3 2.6 2.6'); svg.setAttribute('class', `mark ${mark}`); svg.setAttribute('aria-hidden', 'true'); svg.append(shape);
  return svg;
}
/** A word with its sign, for the moment after a blow. */
export function marked(mark: Mark, word: string): HTMLElement { const e = document.createElement('span'); e.className = `marked ${mark}`; e.append(markSign(mark), word); return e; }
/** All three with their names, for whoever is still learning. */
export function markKey(): HTMLElement { const e = document.createElement('span'); e.className = 'mark-key'; e.append(marked('perfect', 'Perfect'), marked('good', 'Good'), marked('bad', 'Bad')); return e; }
