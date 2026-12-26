// The clothes and skin of someone who chose their own colors. Their shapes are made once, and choosing another color only paints them again.
import * as THREE from 'three';
import { closedEyes, explorer, headIn, outfitOf, type Outfit, type Paints } from './explorer';
import { COLORS } from './palette';
import { simpler } from './simpler';

/** Every part has a color of its own here, so that each corner tells which part it belongs to. */
const PATTERN = outfitOf(COLORS.cloaks[0]), PARTS = (Object.keys(PATTERN) as (keyof Outfit)[]).filter((p): p is keyof Paints => p !== 'hood');

const FIRST = PARTS.map(p => new THREE.Color(PATTERN[p]));

/** A shape in the colors of the pattern, and which part each of its corners belongs to. */
interface Cut { shape: THREE.BufferGeometry; parts: Int8Array }
type Name = keyof ReturnType<typeof explorer> | 'lids';
/** How close together the corners of clothes are at least, in the figure's own units, of which it is 42 tall. */
const FINE = 0.9;
const cut = (whole: THREE.BufferGeometry): Cut => {
  const shape = simpler(whole, FINE, 0.09);
  const color = shape.getAttribute('color');
  return { shape, parts: Int8Array.from({ length: color.count }, (_, i) => FIRST.findIndex(c => Math.abs(c.r - color.getX(i)) + Math.abs(c.g - color.getY(i)) + Math.abs(c.b - color.getZ(i)) < 0.002)) };
};
const heads = new Map<Outfit['hood'], Cut>();
let rest: Record<Exclude<Name, 'head'>, Cut> | null = null;
/** Making them takes a moment, so everyone's clothes are painted copies of the same ones. Only the head differs, by its hood. */
export function cutFor(hood: Outfit['hood']): Record<Name, Cut> {
  if (!rest) {
    const { head, ...others } = explorer({ ...PATTERN, hood });
    heads.set(hood, cut(head));
    rest = Object.fromEntries(Object.entries({ ...others, lids: closedEyes(PATTERN) }).map(([name, shape]) => [name, cut(shape)])) as NonNullable<typeof rest>;
  }
  let head = heads.get(hood);
  if (!head) heads.set(hood, head = cut(headIn({ ...PATTERN, hood })));
  return { ...rest, head };
}

export class Dress {
  readonly hood: Outfit['hood'];
  readonly shapes: ReturnType<typeof explorer>;
  readonly lids: THREE.BufferGeometry;
  private readonly painted: { color: THREE.BufferAttribute; parts: Int8Array }[];
  private readonly now = FIRST.map(c => c.clone());
  private worn: Outfit | null = null;
  private left = 0;

  constructor(outfit: Outfit) {
    this.hood = outfit.hood;
    const painted: { color: THREE.BufferAttribute; parts: Int8Array }[] = [];
    const { lids, ...shapes } = Object.fromEntries(Object.entries(cutFor(outfit.hood)).map(([name, { shape, parts }]) => {
      // Everything but the color is shared.
      const own = new THREE.BufferGeometry(), color = (shape.getAttribute('color') as THREE.BufferAttribute).clone();
      for (const [key, values] of Object.entries(shape.attributes)) own.setAttribute(key, key === 'color' ? color : values);
      painted.push({ color, parts });
      return [name, own.setIndex(shape.index)];
    })) as Record<Name, THREE.BufferGeometry>;
    this.shapes = shapes; this.lids = lids; this.painted = painted;
    this.wear(outfit, 1);
  }
  /** Call for each picture. The colors change over a moment, when the outfit is another one than before. */
  wear(outfit: Outfit, seconds: number) {
    if (outfit !== this.worn) { this.worn = outfit; this.left = 0.35; }
    if (this.left <= 0) return;
    this.left -= seconds;
    const share = this.left <= 0 ? 1 : 1 - Math.exp(-seconds * 16), to = new THREE.Color();
    PARTS.forEach((p, k) => this.now[k]!.lerp(to.set(outfit[p]), share));
    for (const { color, parts } of this.painted) {
      parts.forEach((p, i) => { const c = this.now[p]; if (c) color.setXYZ(i, c.r, c.g, c.b); });
      color.needsUpdate = true;
    }
  }
  dispose() { for (const shape of [...Object.values(this.shapes), this.lids]) shape.dispose(); }
}
