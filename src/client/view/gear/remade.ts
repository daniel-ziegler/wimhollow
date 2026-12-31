// A weapon as if it were made of something else, for trying mixes (client/makings/): the parts of its own material take the colors of the other one, and its grip, thread and suns stay.
import * as THREE from 'three';
import { clamp } from '../../../rules/numbers';
import type { Four } from '../../makings/matter';
import { DAWN } from './dawnsilver';

const SILVER = Object.values(DAWN).map(c => new THREE.Color(c)), own = new THREE.Color();
const light = (c: THREE.Color) => c.r * 0.3 + c.g * 0.6 + c.b * 0.1;
/** Silver is found by its own colors. Weapons that grew have many, so there it is all that is above the grip. */
export function remade(shape: THREE.BufferGeometry, silver: boolean, four: Four, bow = false): THREE.BufferGeometry {
  const made = shape.clone(), at = made.getAttribute('position'), color = made.getAttribute('color'), stops = four.map(c => new THREE.Color(c)); made.computeBoundingBox();
  const { min, max } = made.boundingBox!, grip = min.y + (max.y - min.y) * 0.34, meant: [vertex: number, light: number][] = [];
  for (let i = 0; i < at.count; i++) { own.fromBufferAttribute(color, i); if (silver ? SILVER.some(c => Math.hypot(c.r - own.r, c.g - own.g, c.b - own.b) < 0.09) : bow ? Math.abs(at.getY(i) - (min.y + max.y) / 2) > (max.y - min.y) * 0.14 : at.getY(i) > grip) meant.push([i, light(own)]); }
  const lights = meant.map(([, l]) => l), low = lights.reduce((a, b) => Math.min(a, b), 1), high = lights.reduce((a, b) => Math.max(a, b), 0);
  const ramp = (t: number) => { const k = clamp(t) * 3, i = Math.min(2, Math.floor(k)); return own.lerpColors(stops[i]!, stops[i + 1]!, k - i); };
  for (const [i, l] of meant) { const t = (l - low) / Math.max(0.05, high - low); for (const [name, from, wide] of [['aDeep', 0, 0.35], ['color', 0.25, 0.45], ['aPale', 0.5, 0.45]] as const) { const list = made.getAttribute(name), c = ramp(from + wide * t); list?.setXYZ(i, c.r, c.g, c.b); } }
  return made;
}
