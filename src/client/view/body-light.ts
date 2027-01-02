// Light on somebody's own body while something makes them stronger, so that it needs nothing around them: the energy of a pendant (features/release.ts), and a friend's protection (features/healing.ts).
// Those two say here how much of it there is, and people.ts draws it over the person with `inkBody` (ink.ts). docs/guide/effects.md says why it looks like this.
import * as THREE from 'three';
import type { Energy } from '../../rules/spirit';
import type { Glow } from './aura';
import { shareOf } from '../others';

/** power, front, draw, flow, guard and covers are explained at `inkBody`. at: where the pendant hangs, in the world, which people.ts works out in each picture. */
export interface BodyLight { kind: Energy; /** In place of the colors of that kind. */ tones?: readonly string[]; power: number; front: number; draw: number; flow: number; guard: number; covers: number; /** How much of the gold light of a ring of Radiance is around them, from 0 to 1 (features/stacks.ts). */ strong: number; /** How much that light does for them, from 0 to 1: the more, the larger and brighter it is, and the more of it runs over their body. Without it, it only lies around them (features/tricks.ts). */ gives?: number; readonly at: THREE.Vector3; seen: boolean }
const all = new Map<number, BodyLight>();
export const lightUp = (who: number): BodyLight => { let own = all.get(who); if (!own) all.set(who, own = { kind: 'yellow', power: 0, front: 0, draw: 0, flow: 0, guard: 0, covers: 0, strong: 0, at: new THREE.Vector3(), seen: false }); return own; };

/** From the edge in. */
export const POWERS: Record<Energy, readonly [string, string, string]> = { yellow: ['#d9822b', '#ffc93c', '#fff6cf'], blue: ['#2f6fd0', '#5cb8ff', '#effaff'], white: ['#7f92c8', '#dbe5ff', '#ffffff'] };
export const GUARD_TONES = ['#3f8f43', '#a5ea7c', '#f3ffdc'] as const;
/** Where a pendant hangs: on the chest, just under the scarf, in the figure's own units. */
const HANGS = [0, 19.5, 6.2] as const;
/** The middle of the face, which stays clear. */
const FACE = [0, 33, 6] as const;

/** Sets the paint of one person, and says whether anything shows. up: their upper body. */
export function lit(paint: THREE.ShaderMaterial, who: number, up: THREE.Object3D, foot: number): boolean {
  const own = all.get(who); if (!own) return false;
  up.updateWorldMatrix(true, false); own.at.set(...HANGS).applyMatrix4(up.matrixWorld); own.seen = true;
  if (own.power < 0.01 && own.guard < 0.01 && own.strong < 0.01) return false;
  const u = paint.uniforms, tones = (name: string, colors: readonly string[]) => (u[name]!.value as THREE.Color[]).forEach((c, i) => c.set(colors[i]!));
  tones('uPowers', own.tones ?? POWERS[own.kind]); tones('uGuards', GUARD_TONES); (u.uFrom!.value as THREE.Vector3).copy(own.at); (u.uFace!.value as THREE.Vector3).set(...FACE).applyMatrix4(up.matrixWorld);
  if (own.gives !== undefined && own.strong > 0.01 && own.power < 0.01) {
    tones('uPowers', POWERS.yellow); u.uFoot!.value = foot; u.uPower!.value = own.strong * (0.16 + 0.97 * own.gives) * shareOf(who); u.uFront!.value = 9; u.uDraw!.value = 0; u.uFlow!.value = performance.now() / 1000; u.uGuard!.value = own.guard * shareOf(who); u.uCovers!.value = own.covers;
    return true;
  }
  u.uFoot!.value = foot; u.uPower!.value = own.power * shareOf(who); u.uFront!.value = own.front; u.uDraw!.value = own.draw; u.uFlow!.value = own.flow; u.uGuard!.value = own.guard * shareOf(who); u.uCovers!.value = own.covers;
  return true;
}
/** What shows around their body (aura.ts): the shell of a protection, or else the soft light of a stronger hit that waits for them, in the colors of the pendant's element if it has one. */
export function glowOf(who: number): Glow | null {
  const own = all.get(who); if (!own) return null;
  if (own.guard > 0.01) return { colors: GUARD_TONES, shown: own.guard * shareOf(who), covers: own.covers, shell: 1 };
  if (own.kind === 'blue' && own.power > 0.01) return { colors: (own.tones ?? POWERS.blue) as Glow['colors'], shown: READY * Math.min(1, own.power / 0.3) * (1 - own.draw) * shareOf(who), covers: 9, shell: 0 };
  if (own.strong > 0.01) return { colors: POWERS.yellow, shown: own.strong * Math.max(.8, shareOf(who)) * (0.72 + 0.28 * Math.min(1, 2 * (own.gives ?? 1))), covers: 9, shell: 0, size: own.gives === undefined ? 1 : 0.72 + 1.03 * own.gives };
  return null;
}
/** How strong the soft light is. */
const READY = 0.8;
export const forgetLight = (who: number) => { all.delete(who); };
