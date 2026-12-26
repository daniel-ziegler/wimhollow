// The clothes and skin of someone who chose their own colors. Their shapes are made once, and choosing another color only paints them again.
import * as THREE from 'three';
import { closedEyes, explorer, outfitOf, type Outfit, type Paints } from './explorer';
import { COLORS } from './palette';

/** Every part has a color of its own here, so that each corner tells which part it belongs to. */
const PATTERN = outfitOf(COLORS.cloaks[0]), PARTS = (Object.keys(PATTERN) as (keyof Outfit)[]).filter((p): p is keyof Paints => p !== 'hood');

export class Dress {
  readonly hood: Outfit['hood'];
  readonly shapes: ReturnType<typeof explorer>;
  readonly lids = closedEyes(PATTERN);
  private readonly painted: { color: THREE.BufferAttribute; parts: Int8Array }[];
  private readonly now = PARTS.map(p => new THREE.Color(PATTERN[p]));
  private worn: Outfit | null = null;
  private left = 0;

  constructor(outfit: Outfit) {
    this.hood = outfit.hood; this.shapes = explorer({ ...PATTERN, hood: outfit.hood });
    const known = this.now.map(c => c.clone());
    this.painted = [...Object.values(this.shapes), this.lids].map(shape => {
      const color = shape.getAttribute('color') as THREE.BufferAttribute;
      return { color, parts: Int8Array.from({ length: color.count }, (_, i) => known.findIndex(c => Math.abs(c.r - color.getX(i)) + Math.abs(c.g - color.getY(i)) + Math.abs(c.b - color.getZ(i)) < 0.002)) };
    });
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
