// Someone in an outfit: its shapes, with the face of whoever wears it.
import * as THREE from 'three';
import type { OutfitId } from '../../rules/features/outfits';
import { closedEyes, type Outfit } from './explorer';
import type { HoodId } from './hoods';
import { later } from './later';
import { DESIGNS, PLAIN_FACE, type Shapes } from './outfits/designs';
import { shading } from './outfits/shade';

/** Whose way of swinging each one's hood takes, see hoods.ts. */
const HOODS: Record<OutfitId, HoodId> = { forest_warden: 'pointed', mushroom_sage: 'round', moonmoth: 'pointed' };
const FACE = ['skin', 'blush', 'eye', 'nose'] as const;

/** Working out one outfit takes a moment, so each is kept, and so is each face in it. */
const made = new Map<OutfitId, Shapes>(), making = new Map<OutfitId, Generator<void, Shapes>>(), worn = new Map<string, { shapes: Shapes; lids: THREE.BufferGeometry; hood: HoodId }>();
/** How long the game may stop for it at a time, and how long it goes on in between, in milliseconds. */
const WORKS = 8, RESTS = 8;
/** Works on one for this long, or until it is done. */
function work(id: OutfitId, ms = Infinity): Shapes | null {
  const known = made.get(id), until = performance.now() + ms;
  if (known) return known;
  let job = making.get(id);
  if (!job) making.set(id, job = shading(DESIGNS[id]()));
  do { const { done, value } = job.next(); if (done) { made.set(id, value); making.delete(id); return value; } } while (performance.now() < until);
  return null;
}
const asked = new Set<OutfitId>();
/** Whether an outfit can be shown without a pause. If not, a worker makes it from now on, or else the page bit by bit, one after the other. */
export function isReady(id: OutfitId): boolean {
  if (made.has(id)) return true;
  if (!asked.has(id)) {
    asked.add(id);
    later<Shapes>({ outfit: id }, shapes => { if (made.has(id)) return; if (shapes) made.set(id, shapes); else if (queue.push(id) === 1) setTimeout(goOn, RESTS); });
  }
  return false;
}
/** Makes it ready at once. */
export const finish = (id: OutfitId) => { work(id); };
const queue: OutfitId[] = [];
function goOn() { if (work(queue[0]!, WORKS)) queue.shift(); if (queue.length) setTimeout(goOn, RESTS); }

/** Works it out at once if it isn't ready. */
export function clothes(id: OutfitId, face: Outfit) {
  const key = `${id} ${FACE.map(part => face[part]).join()}`, known = worn.get(key);
  if (known) return known;
  const paints = FACE.map(part => [new THREE.Color(PLAIN_FACE[part]), new THREE.Color(face[part])] as const), done = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  const own = (shape: THREE.BufferGeometry) => {
    let copy = done.get(shape);
    if (copy) return copy;
    const color = (shape.getAttribute('color') as THREE.BufferAttribute).clone();
    for (let i = 0; i < color.count; i++) {
      const to = paints.find(([c]) => Math.abs(c.r - color.getX(i)) + Math.abs(c.g - color.getY(i)) + Math.abs(c.b - color.getZ(i)) < 0.004)?.[1];
      if (to) color.setXYZ(i, to.r, to.g, to.b);
    }
    // Everything but the color is shared.
    copy = new THREE.BufferGeometry();
    for (const [name, values] of Object.entries(shape.attributes)) copy.setAttribute(name, values);
    done.set(shape, copy.setIndex(shape.index).setAttribute('color', color));
    return copy;
  };
  const shapes = Object.fromEntries(Object.entries(work(id)!).map(([name, shape]) => [name, own(shape)])) as Shapes, result = { shapes, lids: closedEyes(face), hood: HOODS[id] };
  worn.set(key, result);
  return result;
}
