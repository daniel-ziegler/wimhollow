// What grows in the ground, as it comes out: the heap of earth it sits in, the roots under it, and how it gives way.
import * as THREE from 'three';
import { chance } from '../../rules/forest';
import type { pullsOf } from '../pulls';
import { tip } from './rattle';
import { join, put } from './shapes';
import { rings, soft, times, type Tones } from './soft';

const EARTH: Tones = [0x5a3a3c, 0x94684e, 0xb98a63], ROOT: Tones = [0xa98a6c, 0xe6d2ac, 0xf6ead0];
/** How far a plant comes up before it is out, in tiles. */
const RISES = 0.3;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** A low heap of turned earth with a few crumbs around it, about 0.6 tiles wide. */
export function mound(): THREE.BufferGeometry {
  const heap = rings(6, 18, (t, a) => { const out = (0.3 + 0.025 * Math.sin(a * 3 + 1) + 0.018 * Math.sin(a * 5)) * (1 - t), up = 0.05 * (1 - (1 - t) ** 2) - 0.012 + 0.008 * Math.sin(a * 4 + t * 9) * (1 - t); return V(-Math.cos(a) * out, up, Math.sin(a) * out); }, (t, a) => V(a, t, 0));
  const crumbs = Array.from({ length: 7 }, (_, i) => { const a = i * 0.9 + chance(i, 3, 61), out = 0.24 + 0.13 * chance(i, 1, 62), r = 0.022 + 0.02 * chance(i, 2, 63); return put(soft(new THREE.IcosahedronGeometry(r, 1), EARTH), [Math.sin(a) * out, r * 0.5, Math.cos(a) * out], [0, a, 0], [1.2, 0.8, 1]); });
  return join([soft(heap, EARTH, c => times(c, 0.88 + c.p.y * 3.4)), ...crumbs]);
}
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
