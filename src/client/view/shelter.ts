// Where the rain doesn't reach: the home that you are in, whose roof is away so that you see into it. What falls in the picture ends where that roof would be.
import * as THREE from 'three';
import type { Land } from '../../rules/land';
import { covers, isTurned, type Spot } from '../../rules/spots';
import { TALL } from './house';
import { heightAt } from './mountain/ground';
import { roofsAway, storiesAway } from './things';

/** How many tiles it covers each way, and how many squares each tile has, because roofs also lie turned by 45 degrees. */
const WIDE = 48, EACH = 2, SIDE = WIDE * EACH;
const squares = new Uint8Array(SIDE * SIDE), picture = new THREE.DataTexture(squares, SIDE, SIDE, THREE.RedFormat);
/** uDry: the dry squares. uDryBox: its corner, 1 over its width, and how high the floor there is. uDryHigh: how high the room is, 0 where there is none. */
export const SHELTER = { uDry: { value: picture }, uDryBox: { value: new THREE.Vector4() }, uDryHigh: { value: 0 } };
/** isDry: whether a spot on the ground is under that roof. */
export const DRY_GLSL = /* glsl */`uniform sampler2D uDry; uniform vec4 uDryBox; uniform float uDryHigh;
bool isDry(vec2 p) { vec2 at = (p - uDryBox.xy)*uDryBox.z; return uDryHigh > 0. && all(greaterThan(at, vec2(0.))) && all(lessThan(at, vec2(1.))) && texture(uDry, at).r > .5; }`;

let roofs: typeof roofsAway | null = null, above: typeof storiesAway | null = null, standsOn = 0;
/** Call for each picture. It changes only when a roof goes or comes back. */
export function shelter(land: Land, me: Spot & { story?: number }) {
  const story = me.story ?? 0;
  if (roofs === roofsAway && above === storiesAway && standsOn === story) return;
  roofs = roofsAway; above = storiesAway; standsOn = story;
  const over = [...roofs, ...[...above].map(id => land.things.get(id)).filter(t => t?.kind === 'roof' || t?.kind === 'floor').map(t => t!)];
  SHELTER.uDryHigh.value = over.length ? TALL : 0;
  if (!over.length) return;
  const { uDryBox: { value: box } } = SHELTER, x = Math.floor(me.x) - WIDE / 2, z = Math.floor(me.z) - WIDE / 2;
  box.set(x, z, 1 / WIDE, heightAt(me.x, me.z, story));
  squares.fill(0);
  for (const t of over) {
    const reach = isTurned(t) ? 1 : 0.5;
    for (let b = Math.floor((t.z - reach - z) * EACH); b < (t.z + reach - z) * EACH; b++) for (let a = Math.floor((t.x - reach - x) * EACH); a < (t.x + reach - x) * EACH; a++) {
      if (a >= 0 && b >= 0 && a < SIDE && b < SIDE && covers(t, { x: x + (a + 0.5) / EACH, z: z + (b + 0.5) / EACH })) squares[b * SIDE + a] = 255;
    }
  }
  picture.needsUpdate = true;
}
/** The same as isDry in DRY_GLSL. */
export function isDry(x: number, z: number): boolean {
  const { x: left, y: top } = SHELTER.uDryBox.value, a = Math.floor((x - left) * EACH), b = Math.floor((z - top) * EACH);
  return SHELTER.uDryHigh.value > 0 && a >= 0 && b >= 0 && a < SIDE && b < SIDE && squares[b * SIDE + a]! > 0;
}
