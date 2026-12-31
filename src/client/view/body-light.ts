// Light on somebody's own body while something makes them stronger, so that it needs nothing around them: the energy of a pendant (features/release.ts).
// That file says here how much of it there is, and people.ts draws it over the person with `inkBody` (ink.ts).
import * as THREE from 'three';
import type { Energy } from '../../rules/spirit';
import type { Glow } from './aura';

/** power, front, draw and flow are explained at `inkBody`. at: where the pendant hangs, in the world, which people.ts works out in each picture. */
export interface BodyLight { kind: Energy; power: number; front: number; draw: number; flow: number; readonly at: THREE.Vector3; seen: boolean }
const all = new Map<number, BodyLight>();
export const lightUp = (who: number): BodyLight => { let own = all.get(who); if (!own) all.set(who, own = { kind: 'yellow', power: 0, front: 0, draw: 0, flow: 0, at: new THREE.Vector3(), seen: false }); return own; };

/** From the edge in. */
export const POWERS: Record<Energy, readonly [string, string, string]> = { yellow: ['#d9822b', '#ffc93c', '#fff6cf'], blue: ['#2f6fd0', '#5cb8ff', '#effaff'] };
/** Where a pendant hangs: on the chest, just under the scarf, in the figure's own units. */
const HANGS = [0, 19.5, 6.2] as const;
/** The middle of the face, which stays clear. */
const FACE = [0, 33, 6] as const;

/** Sets the paint of one person, and says whether anything shows. up: their upper body. */
export function lit(paint: THREE.ShaderMaterial, who: number, up: THREE.Object3D, foot: number): boolean {
  const own = all.get(who); if (!own) return false;
  up.updateWorldMatrix(true, false); own.at.set(...HANGS).applyMatrix4(up.matrixWorld); own.seen = true;
  if (own.power < 0.01) return false;
  const u = paint.uniforms, tones = (name: string, colors: readonly string[]) => (u[name]!.value as THREE.Color[]).forEach((c, i) => c.set(colors[i]!));
  tones('uPowers', POWERS[own.kind]); (u.uFrom!.value as THREE.Vector3).copy(own.at); (u.uFace!.value as THREE.Vector3).set(...FACE).applyMatrix4(up.matrixWorld);
  u.uFoot!.value = foot; u.uPower!.value = own.power; u.uFront!.value = own.front; u.uDraw!.value = own.draw; u.uFlow!.value = own.flow;
  return true;
}
/** How strong the soft light around your own body is, and around somebody else's, so that a group isn't one large glow. */
const READY = 0.8, FRIENDS = 0.3;
/** What shows around their body (aura.ts): the soft light of a stronger hit that waits for them. */
export function glowOf(who: number, yours: boolean): Glow | null {
  const own = all.get(who); if (!own || own.kind !== 'blue' || own.power < 0.01) return null;
  return { colors: POWERS.blue, shown: (yours ? READY : READY * FRIENDS) * Math.min(1, own.power / 0.3) * (1 - own.draw), covers: 9, shell: 0 };
}
export const forgetLight = (who: number) => { all.delete(who); };
