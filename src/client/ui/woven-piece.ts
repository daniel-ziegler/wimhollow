// How a piece and a seam look on the new board in their finished cloth (patch-fabric.ts). Gear keeps its own cloth, and every picture stays as it is.
import { infoOf, sideOf, squaresOf, type Lying } from '../../rules/open-sides';
import { WAYS, type Element } from '../../rules/patchwork';
import { colorOfPiece, pieceArt, Q } from './open-sides-art';
import { laced, patchCloth, type Laced } from './patch-fabric';

/** sewn: which of its edges have a seam, as "x y way". elements: what it has, or gives. */
export function wovenPiece(p: Lying, sewn: ReadonlySet<string>, elements: readonly Element[]): { below: string; above: string } {
  const old = pieceArt(p, sewn, false, elements);
  if (infoOf(p.id).gear) return old;
  // There the sides go clockwise from the top, and here from the right.
  const below = patchCloth(squaresOf(p), elements, (x, y, fromTop) => { const way = (fromTop + 3) % 4; return sideOf(p, way) === 'closed' ? 'closed' : sewn.has(`${x} ${y} ${way}`) ? 'sewn' : 'open'; });
  return { below, above: elements.length ? `<g filter="url(#patch-cut)">${old.above}</g>` : old.above };
}
const sideOfLace = (p: Lying, elements: readonly Element[]): Laced => (infoOf(p.id).gear ? { gear: colorOfPiece(p.id, elements) } : elements[0] ?? null);
/** Two pieces laced together at this edge of the first. */
export const lacedAt = (x: number, y: number, way: number, from: Lying, to: Lying, of: readonly Element[], its: readonly Element[]): string =>
  `<g transform="translate(${(x + 0.5 + WAYS[way]![0] / 2) * Q} ${(y + 0.5 + WAYS[way]![1] / 2) * Q}) rotate(${way * 90})"><g class="stitch">${laced(sideOfLace(from, of), sideOfLace(to, its))}</g></g>`;
