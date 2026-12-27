// What a hit on an enemy looks like. It answers to both sides: the weapon says which way things fly and which mark it leaves, and what the enemy is made of says what flies.
import * as THREE from 'three';
import { kinOf, type WeaponName } from '../../../rules/features/combat';
import { mixOf } from '../../makings/mix';
import type { Element } from '../../pack/look';
import type { Happening } from '../../fight';
import { COLORS } from '../palette';
import type { Bits } from './bits';

const DUST = [0xe6d9ba];

/** The second tier, whose combos go their own ways. The last of the two-handed one is thrown. */
const ACROSS: { readonly [W in WeaponName]?: readonly (1 | -1 | 0 | null)[] } = { moonsliver: [0, -1, 1, -1, 0], frostfang: [-1, 1, -1, null, 1], bellringer: [1, -1, null], edelweiss_spear: [0, 0, 0, 0, 0, 0, 0], storm_staff: [1, 1, 1, 1, 1, 0], cloud_staff: [1, -1] };
/** Which way a blow goes across whoever it hits: 1 and -1 for a cut from side to side, 0 for one that goes straight in, and null for one that comes down from above. */
export function acrossOf(weapon: WeaponName, move: number): 1 | -1 | 0 | null {
  const own = ACROSS[weapon]; if (own) return own[move] ?? 0;
  if (kinOf(weapon) === 'acorn_maul') return null;
  if (kinOf(weapon) === 'thorn_sword') return move === 2 ? null : move ? -1 : 1;
  if (kinOf(weapon) === 'greatsword') return move >= 3 ? null : move === 1 ? -1 : 1;
  if (weapon === 'harvest_sickle') return move === 1 || move > 2 ? -1 : 1;
  return 0;
}

/** Where such a blow drives whoever it hits: along with the blade, for a cut from side to side. */
export const drivenBy = (dir: number, across: ReturnType<typeof acrossOf>) => dir + (across ?? 0) * 1.05;

/** The enemy's half of a hit. What it is made of is in BODIES (client/makings/matter.ts), and an element works on that: petals fly up as embers, honey breaks like ice.
 * few: only some, where the light of an element shows the rest. */
export function throwOff(bits: Bits, h: Extract<Happening, { t: 'hit' | 'beaten' }>, move: number, few: boolean, element: Element | null = null) {
  const across = h.far ? 0 : acrossOf(h.weapon, move), maul = kinOf(h.weapon) === 'acorn_maul', { body } = mixOf(h.weapon, element, h.kind);
  // A cut takes it along with the blade, a fist drives it straight back, and what comes down from above sends it out all around.
  const [way, spread, speed, much] = across === null ? [h.dir, maul ? Math.PI : 2, maul ? 3.4 : 4.2, 1.35] : across ? [h.dir + across * 0.8, 0.55, 5.4, 1] : [h.dir, 0.5, 5, 0.8];
  for (const p of body.pieces) if (p.many > 0) bits.fling(p, Math.max(1, Math.round(p.many * (few ? 0.65 : 1) * much)), h.x, h.z, way, spread, speed * p.fast, p.colors);
  if (!few) bits.throw('dust', across === null ? 10 : 4, h.x, h.z, across === null ? 0 : way, across === null ? Math.PI : 0.7, across === null ? 2.6 : 1.6, DUST);
}

const LASTS = 170, MOST = 6; // milliseconds, and marks at once
const right = new THREE.Vector3(), up = new THREE.Vector3(), way = new THREE.Vector3();
/** The thin bright line that a blade leaves across whoever it cuts, along the way that it went. */
export class Gashes {
  readonly group = new THREE.Group();
  private readonly all: { mesh: THREE.Group; at: number; size: number }[] = [];
  private next = 0;
  constructor() {
    const line = (wide: number, color: number, order: number) => {
      const s = new THREE.Shape();
      s.moveTo(-1, 0); s.quadraticCurveTo(0.1, wide, 1, 0); s.quadraticCurveTo(0.1, -wide * 0.55, -1, 0);
      const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, side: THREE.DoubleSide, forceSinglePass: true }));
      m.renderOrder = order; return m;
    };
    const outside = line(0.3, COLORS.golds[1], 9), inside = line(0.17, COLORS.golds[3], 10);
    inside.scale.x = 0.9;
    for (let i = 0; i < MOST; i++) { const mesh = new THREE.Group(); mesh.add(...(i ? [outside.clone(), inside.clone()] : [outside, inside])); mesh.visible = false; this.group.add(mesh); this.all.push({ mesh, at: -1e9, size: 1 }); }
  }
  /** facing: the turn towards the camera. across: as in `acrossOf`. */
  show(x: number, y: number, z: number, dir: number, across: 1 | -1 | null, size: number, facing: THREE.Quaternion, now: number) {
    const mark = this.all[this.next++ % MOST]!;
    right.set(1, 0, 0).applyQuaternion(facing); up.set(0, 1, 0).applyQuaternion(facing);
    // A cut to the side runs a little downhill, as an arm does.
    if (across === null) way.set(0, -1, 0); else way.set(Math.cos(dir) * across, -0.25, -Math.sin(dir) * across);
    mark.at = now; mark.size = size;
    mark.mesh.position.set(x, y, z); mark.mesh.quaternion.copy(facing); mark.mesh.rotateZ(Math.atan2(way.dot(up), way.dot(right)));
  }
  frame(now: number) {
    for (const { mesh, at, size } of this.all) {
      const q = (now - at) / LASTS;
      mesh.visible = q >= 0 && q < 1;
      // It shoots out to its full length at once, and then closes.
      if (mesh.visible) mesh.scale.set(size * (0.55 + 0.45 * (1 - (1 - Math.min(1, q * 3)) ** 3)), size * (q < 0.25 ? 1 : 1 - ((q - 0.25) / 0.75) ** 1.5), 1);
    }
  }
}
