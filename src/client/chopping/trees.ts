// What shows where a tree is cut: the bright notch, the wood inside, and the wedges that split out. The trees themselves are the forest's own, see view/forest/held.ts.
import * as THREE from 'three';
import type { RareWood } from '../../rules/chopping';
import type { Scenery } from '../../rules/map';
import { tintOf } from '../view/forest/held';
import { STYLE } from '../view/forest/style';
import { Batch } from '../view/ink';
import { bare, join, part, put } from '../view/shapes';

export type TreeLook = 'green' | 'birch' | 'purple' | RareWood;
interface Look { bark: number; wood: number; ring: number; leaves: readonly number[] }
export const LOOKS: Record<TreeLook, Look> = {
  green: { bark: 0x785240, wood: 0xf0c890, ring: 0xc88a50, leaves: STYLE.leaves },
  birch: { bark: 0xf3ede2, wood: 0xf0d2a0, ring: 0xdba468, leaves: [0xe6ea86, 0xcfe07c, 0xa3c763, 0x7fb258, 0x4f9552] },
  purple: { bark: 0x5a4076, wood: 0xecc6ee, ring: 0xa678c0, leaves: STYLE.hollow.violet },
  golden: { bark: 0x8a5a34, wood: 0xffe08a, ring: 0xe0a040, leaves: STYLE.rare.golden },
  moon: { bark: 0x55608f, wood: 0xe4ecff, ring: 0x9fb0e0, leaves: STYLE.rare.moon },
  ember: { bark: 0x6a3a38, wood: 0xffb070, ring: 0xe0561f, leaves: STYLE.rare.ember },
};
export const TREE_LOOKS = Object.keys(LOOKS) as TreeLook[];
export const lookOf = ({ kind }: Scenery): TreeLook => (kind === 'oak' ? 'green' : kind === 'hollowtree' ? 'purple' : 'birch');
/** The leaves that fly off a tree. */
export const leavesOf = (item: Scenery): readonly number[] => { const { leaves } = LOOKS[lookOf(item)]; return item.kind === 'hollowtree' && tintOf(item) > 0.5 ? STYLE.hollow.pink.slice(0, 5) : leaves.slice(0, 5); };
/** A cut around the front of a trunk, one tile high and for one that is a tile thick to each side, and pointed at both sides. Bright wood, darker above where it lies in shade. */
function gash(look: Look, dark: boolean) {
  const at: number[] = [], color: number[] = [], out: number[] = [], sides = 14, half = 1.25, r = dark ? 1.04 : 1.06, c = new THREE.Color(), fat = dark ? 1 : 0.8;
  const add = (a: number, y: number, paint: number) => { at.push(Math.sin(a) * r, y, Math.cos(a) * r); c.set(paint); color.push(c.r, c.g, c.b); out.push(Math.sin(a), 0, Math.cos(a)); };
  for (let i = 0; i < sides; i++) {
    const [a, b] = [i, i + 1].map(k => (k / sides * 2 - 1) * half * (dark ? 1 : 0.92)) as [number, number], [p, q] = [i, i + 1].map(k => 0.5 * fat * Math.cos((k / sides - 0.5) * Math.PI) ** 0.7) as [number, number];
    // The upper half looks down and lies in shade, the lower one catches the light.
    for (const [low, high, paint] of dark ? [[-1, 1, 0x3a2438]] as const : [[0.1, 1, look.ring], [-1, 0.1, look.wood]] as const) for (const [x, y] of [[a, low * p], [b, low * q], [b, high * q], [a, low * p], [b, high * q], [a, high * p]] as const) add(x, y, paint);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(out, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); g.setAttribute('aOut', new THREE.Float32BufferAttribute(new Array(at.length).fill(0), 3));
  return g;
}
const disc = (r: number, y: number, color: number) => bare(part(new THREE.CylinderGeometry(r, r, 0.004, 24).translate(0, y, 0), color));
/** For all trees that look alike. Each is made for a trunk that is one tile thick to each side, and drawn as large as the tree needs it. */
export class Marks {
  readonly gash: Batch; readonly slit: Batch; readonly end: Batch; readonly wedge: Batch;
  constructor(readonly look: TreeLook) {
    const own = LOOKS[look];
    this.gash = new Batch(gash(own, false)); this.slit = new Batch(gash(own, true));
    this.end = new Batch(join([disc(1, -0.004, own.wood), disc(0.7, -0.012, own.ring), disc(0.6, -0.02, own.wood), disc(0.3, -0.028, own.ring)]));
    this.wedge = new Batch(join([part(put(new THREE.CylinderGeometry(0.02, 0.18, 1, 3), [0, 0, 0], [0, 0, Math.PI / 2], [1, 0.42, 1]), own.wood)]));
  }
  get batches() { return [this.gash, this.slit, this.end, this.wedge]; }
}
