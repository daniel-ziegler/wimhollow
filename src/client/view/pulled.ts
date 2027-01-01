// What grows in the ground, as it comes out: the roots under it, and how it gives way.
import * as THREE from 'three';
import { chance } from '../../rules/forest';
import type { pullsOf } from '../pulls';
import { tip } from './rattle';
import { join, put } from './shapes';
import { soft, type Tones } from './soft';

const EARTH: Tones = [0x5a3a3c, 0x94684e, 0xb98a63], ROOT: Tones = [0xa98a6c, 0xe6d2ac, 0xf6ead0];
/** How far a plant comes up before it is out, in tiles. */
export const RISES = 0.3;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Thin pale roots with a clod of earth between them. They hang below the foot of a plant, so the ground hides them until it comes out. */
export function roots(): THREE.BufferGeometry {
  const strands = Array.from({ length: 6 }, (_, i) => {
    const a = i * 1.05 + 0.3, long = 0.14 + 0.09 * chance(i, 5, 64), out = 0.05 + 0.06 * chance(i, 6, 65);
    const curve = new THREE.CatmullRomCurve3([V(0, 0.02, 0), V(Math.sin(a) * out, -long * 0.45, Math.cos(a) * out), V(Math.sin(a + 0.5) * out * 1.5, -long, Math.cos(a + 0.5) * out * 1.5)]);
    return soft(new THREE.TubeGeometry(curve, 6, 0.011, 5).toNonIndexed(), ROOT);
  });
  return join([...strands, put(soft(new THREE.IcosahedronGeometry(0.085, 2), EARTH), [0, -0.035, 0], [0, 0, 0], [1.25, 0.75, 1.1])]);
}

const at = new THREE.Vector3(), move = new THREE.Matrix4();
/** Moves a plant that somebody pulls: up out of the earth, stretched, and leaning toward them. */
export function asPulled(place: THREE.Matrix4, { up, long, way, lean }: NonNullable<ReturnType<ReturnType<typeof pullsOf>['stateOf']>>): THREE.Matrix4 {
  tip(place, way, lean);
  at.setFromMatrixPosition(place);
  const thin = 1 - long * 0.45;
  return place.premultiply(move.makeTranslation(-at.x, -at.y, -at.z)).premultiply(move.makeScale(thin, 1 + long, thin)).premultiply(move.makeTranslation(at.x, at.y + RISES * up, at.z));
}
