// Outfits that go over a player's own clothes. Their shapes are Becca's designs, in outfits/. Only the face is still the player's own.
import * as THREE from 'three';
import { closedEyes, type Outfit, type Part } from './explorer';
import type { HoodId } from './hoods';
import { COLORS } from './palette';
// @ts-expect-error The designs are plain JavaScript.
import { PHASES } from './outfits/phases.js';
// @ts-expect-error The designs are plain JavaScript.
import { FORM, shaded } from './outfits/shade.js';

/** `from`: the design. `hood`: whose way of swinging its hood takes. `health`: what it adds while it is worn. `glow`: the color behind it on its card. */
export const WEAR = {
  forest_warden: { name: 'Forest Warden', from: 'p1_forest', hood: 'pointed', health: 20, glow: '#a3c763' },
  mushroom_sage: { name: 'Mushroom Sage', from: 'p1_mushroom', hood: 'round', health: 20, glow: '#e8a08c' },
  moonmoth: { name: 'Moonmoth', from: 'p1_moth', hood: 'pointed', health: 20, glow: '#c9b6e8' },
} as const satisfies Record<string, { name: string; from: string; hood: HoodId; health: number; glow: string }>;
export type WearId = keyof typeof WEAR;
export const WEAR_IDS = Object.keys(WEAR) as WearId[];
export const FORMED = FORM as (shader: string) => string;

type Shapes = Record<Part | 'armSword', THREE.BufferGeometry>;
/** The colors of the face in the designs, and whose place they take. */
const FACE = [[COLORS.skin, 'skin'], [0xd4775c, 'blush'], [0x5f3537, 'eye'], [0xb06a48, 'nose']] as const;
const made = new Map<WearId, Shapes>(), dressed = new Map<string, { shapes: Shapes; lids: THREE.BufferGeometry; hood: HoodId }>();

export function clothes(id: WearId, face: Outfit) {
  const key = `${id} ${FACE.map(([, part]) => face[part]).join()}`;
  let done = dressed.get(key);
  if (done) return done;
  let shapes = made.get(id);
  if (!shapes) { const look = shaded((PHASES as Record<string, () => Shapes>)[WEAR[id].from]!()) as Shapes; made.set(id, shapes = { ...look, armSword: look.armL }); }
  const known = FACE.map(([c, part]) => [new THREE.Color(c), new THREE.Color(face[part])] as const);
  const own = Object.fromEntries((Object.entries(shapes) as [Part | 'armSword' | 'glow', THREE.BufferGeometry][]).filter(([name]) => name !== 'glow').map(([name, shape]) => {
    const copy = new THREE.BufferGeometry(), color = (shape.getAttribute('color') as THREE.BufferAttribute).clone();
    for (const [k, a] of Object.entries(shape.attributes)) copy.setAttribute(k, a);
    for (let i = 0; i < color.count; i++) { const to = known.find(([c]) => Math.abs(c.r - color.getX(i)) + Math.abs(c.g - color.getY(i)) + Math.abs(c.b - color.getZ(i)) < 0.004)?.[1]; if (to) color.setXYZ(i, to.r, to.g, to.b); }
    return [name, copy.setIndex(shape.index).setAttribute('color', color)];
  })) as Shapes;
  dressed.set(key, done = { shapes: own, lids: closedEyes(face), hood: WEAR[id].hood });
  return done;
}
