// The three kinds of trees that people cut. Each is a foot, a trunk that can part anywhere, and a treetop of the forest's own leaves.
import * as THREE from 'three';
import { seeded } from '../../rules/map';
import { TO_CAMERA } from '../mining/rock';
import { Batch, INK_VALUES } from '../view/ink';
import { bare, join, part, put } from '../view/shapes';
import { Builder, crown, type Blob } from '../view/forest/shapes';
import { STYLE } from '../view/forest/style';
import type { Wood } from '../../rules/chopping';

/** How high the trunk goes up into the leaves. */
export const TOP = 2.35;
interface Look { r: number; bark: readonly [number, number, number]; wood: number; ring: number; leaves: readonly number[]; blobs: readonly Blob[]; size: number }
export const LOOKS: Record<Wood, Look> = {
  birch: { r: 0.17, bark: [0xf3ede2, 0xd8cfca, 0x4a3f52], wood: 0xf0d2a0, ring: 0xdba468, leaves: [0xe6ea86, 0xcfe07c, 0xa3c763, 0x7fb258, 0x4f9552, 0x33774c, 0x22624c], blobs: [[0, 2.5, 0, 0.66], [0.16, 3.02, 0.1, 0.62], [-0.2, 3.05, -0.05, 0.56], [0.02, 3.5, 0.02, 0.5]], size: 0.42 },
  oak: { r: 0.24, bark: [0x906548, 0x785240, 0x60423c], wood: 0xdba468, ring: 0xb0714a, leaves: STYLE.leaves, blobs: [[0, 2.7, 0, 0.82], [0.5, 2.55, 0.15, 0.55], [-0.5, 2.6, 0.1, 0.55], [0.05, 3.3, -0.05, 0.66], [0, 2.6, -0.45, 0.55], [0.05, 2.45, 0.5, 0.5]], size: 0.5 },
  redwood: { r: 0.3, bark: [0xb0604c, 0x8a3f38, 0x6a2f35], wood: 0xf0a47c, ring: 0xc8644c, leaves: [0x7fb86a, 0x4f9a62, 0x327a5c, 0x22624c, 0x174a43, 0x123f3e, 0x0f3437], blobs: [[0, 2.35, 0, 0.86], [0.1, 2.95, 0.05, 0.7], [-0.05, 3.5, 0, 0.54], [0, 4, 0, 0.36]], size: 0.44 },
};
const cylinder = (r: number, sides = 16) => new THREE.CylinderGeometry(r, r, 1, sides, 1, true).translate(0, 0.5, 0);
/** What the bark has on it, on a trunk that is one tile high. It stretches with the trunk, so there is little of it. */
function marksOn(wood: Wood) {
  const { r, bark } = LOOKS[wood], random = seeded(wood.length * 31), out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < (wood === 'birch' ? 9 : 11); i++) {
    const a = random() * 6.283, y = 0.05 + random() * 0.85, wide = wood === 'birch' ? 0.5 + random() * 0.7 : 0.13, tall = wood === 'birch' ? 0.016 + random() * 0.018 : 0.1 + random() * 0.2;
    out.push(bare(part(new THREE.CylinderGeometry(r * 1.012, r * 1.012, tall, 6, 1, true, a, wide).translate(0, Math.min(y, 0.98 - tall / 2), 0), bark[2])));
  }
  return out;
}
const disc = (r: number, y: number, color: number) => bare(part(new THREE.CylinderGeometry(r, r, 0.004, 18).translate(0, y, 0), color));
const ends = ({ r, wood, ring }: Look, up: 1 | -1) => [disc(r * 0.93, 0.004 * up, wood), disc(r * 0.62, 0.008 * up, ring), disc(r * 0.52, 0.012 * up, wood), disc(r * 0.24, 0.016 * up, ring)];
/** A cut around the front of a trunk, one tile high and pointed at both sides. Bright wood, darker above where it lies in shade. */
function gash(look: Look, dark: boolean) {
  const at: number[] = [], color: number[] = [], out: number[] = [], sides = 14, half = 1.25, r = look.r * (dark ? 1.03 : 1.045), c = new THREE.Color(), fat = dark ? 1 : 0.8;
  const add = (a: number, y: number, paint: number) => { at.push(Math.sin(a) * r, y, Math.cos(a) * r); c.set(paint); color.push(c.r, c.g, c.b); out.push(Math.sin(a), 0, Math.cos(a)); };
  for (let i = 0; i < sides; i++) {
    const [a, b] = [i, i + 1].map(k => (k / sides * 2 - 1) * half * (dark ? 1 : 0.92)) as [number, number], [p, q] = [i, i + 1].map(k => 0.5 * fat * Math.cos((k / sides - 0.5) * Math.PI) ** 0.7) as [number, number];
    // The upper half looks down and lies in shade, the lower one catches the light.
    for (const [low, high, paint] of dark ? [[-1, 1, 0x3a2438]] as const : [[0.1, 1, look.ring], [-1, 0.1, look.wood]] as const) for (const [x, y] of [[a, low * p], [b, low * q], [b, high * q], [a, low * p], [b, high * q], [a, high * p]] as const) add(x, y, paint);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); g.setAttribute('aOut', new THREE.Float32BufferAttribute(new Array(at.length).fill(0), 3));
  return g;
}
/** Everything one kind of tree is drawn with. Many trees share it. */
export class Kind {
  readonly foot: Batch; readonly trunk: Batch; readonly stumpEnd: Batch; readonly trunkEnd: Batch; readonly heart: Batch; readonly gash: Batch; readonly slit: Batch; readonly wedge: Batch;
  readonly leaves: THREE.InstancedMesh;
  readonly r: number;
  constructor(readonly wood: Wood, most: number) {
    const look = LOOKS[wood], { r, bark } = look; this.r = r;
    const roots = Array.from({ length: 5 }, (_, i) => { const a = i / 5 * 6.283 + 0.4; return part(put(new THREE.ConeGeometry(r * 0.42, 0.34, 6), [Math.sin(a) * r * 0.95, 0.12, Math.cos(a) * r * 0.95], [0, a, 0], [1, 1, 1]), bark[1]); });
    this.foot = new Batch(join([part(new THREE.CylinderGeometry(r, r * 1.35, 0.2, 16, 1, true).translate(0, 0.1, 0), bark[1]), ...roots]));
    this.trunk = new Batch(join([part(cylinder(r), bark[wood === 'birch' ? 0 : 1]), ...marksOn(wood)]));
    this.stumpEnd = new Batch(join(ends(look, 1))); this.trunkEnd = new Batch(join(ends(look, -1)));
    this.heart = new Batch(join(look.blobs.map(([x, y, z, k]) => bare(part(new THREE.IcosahedronGeometry(k * 0.86, 2).translate(x, y, z), look.leaves[5]!)))));
    this.gash = new Batch(gash(look, false)); this.slit = new Batch(gash(look, true));
    this.wedge = new Batch(join([part(put(new THREE.CylinderGeometry(0.02, r * 0.75, 1, 3), [0, 0, 0], [0, 0, Math.PI / 2], [1, 0.42, 1]), look.wood)]));
    const b = new Builder(), sun = INK_VALUES.uToSun.value, away = TO_CAMERA.clone().negate();
    crown(b, look.blobs, false, wood === 'birch' ? 84 : 62, look.size, seeded(41 + wood.length), sun, away, undefined, look.leaves, look.leaves[5]);
    this.leaves = new THREE.InstancedMesh(b.build(), new THREE.MeshBasicMaterial(), most); this.leaves.frustumCulled = false; this.leaves.count = 0;
  }
  get batches() { return [this.foot, this.trunk, this.stumpEnd, this.trunkEnd, this.heart, this.gash, this.slit, this.wedge]; }
}
