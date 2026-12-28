// What the figures of the mountain's enemies share: putting parts together, the white flash of a hit, and small curves for moving.
import * as THREE from 'three';
import { bare, join, part, put } from '../shapes';
import { eye, MARK, onEgg, softBrow, spot, type Egg } from '../face';
import { flashOf, litPart } from './lit';
import { COLORS } from '../palette';
import { tube } from '../model';
import { clamp } from '../../../rules/numbers';

export type P = readonly [number, number, number];
export const O: P = [0, 0, 0], TAU = Math.PI * 2;
/** Runs a little past its end and back. */
export const past = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
/** Up and down again once, from 0 to 1 and back. */
export const hump = (t: number) => Math.sin(Math.PI * clamp(t));
export const ball = (wide = 16, high = 12) => new THREE.SphereGeometry(1, wide, high);
export const lathe = (points: readonly (readonly [number, number])[], sides = 28) => new THREE.LatheGeometry(points.map(p => new THREE.Vector2(...p)), sides);


export class Beast {
  readonly group = new THREE.Group();
  readonly flash = flashOf();
  /** A group inside another, at a place of its own to turn around. */
  joint(to: THREE.Object3D, at: P = O) { const g = new THREE.Group(); g.rotation.order = 'YXZ'; g.position.set(...at); to.add(g); return g; }
  add(shape: THREE.BufferGeometry, to: THREE.Object3D, at: P = O) {
    const whole = this.joint(to, at);
    whole.add(...litPart(shape, this.flash).children);
    return whole;
  }
  /** White for a moment when it is hit (whiteAt in reacts.ts), or `hot` before it attacks. */
  light(much: number, hot = 0) {
    const white = clamp(much);
    this.flash.color.set(white > hot ? COLORS.golds[3] : COLORS.corals[3]);
    this.flash.opacity = Math.max(white, hot); this.flash.visible = this.flash.opacity > 0.01;
  }
  dispose() { this.flash.dispose(); }
}

export type Mood = 'calm' | 'cross' | 'ouch' | 'shy';
/** A face in the one look of all creatures, on the front of an egg. `apart` is how far the eyes are from the middle, `eyes` how high. */
export function faceOn(egg: Egg, mood: Mood, { apart, eyes, w, h, brow, blush, cheek }: { apart: number; eyes: number; w: number; h: number; brow: number; blush: number; cheek: readonly [x: number, y: number, size: number] }): THREE.BufferGeometry[] {
  const both = (fn: (s: number) => THREE.BufferGeometry[]) => [-1, 1].flatMap(fn);
  const stroke = (turn: number, y: number) => bare(part(put(new THREE.CapsuleGeometry(w * 0.2, w * 1.15, 3, 6), [0, y, 0], [0, 0, turn]), MARK));
  return both(s => [
    ...onEgg(egg, s * apart, eyes, mood === 'ouch' ? w * 0.12 : -w * 0.05, mood === 'ouch' ? [-1, 1].map(q => stroke(Math.PI / 2 + s * q * 0.6, q * w * 0.36)) : eye(w, h)),
    ...(mood === 'cross' ? onEgg(egg, s * apart, eyes, 0, [softBrow(w, h, s, brow, true)]) : []),
    ...onEgg(egg, s * cheek[0], cheek[1], 0, [spot(blush, O, [cheek[2] * (mood === 'shy' ? 1.45 : 1), cheek[2] * (mood === 'shy' ? 0.85 : 0.6), cheek[2] * 0.2])]),
  ]);
}
/** A tiny mouth on the front of an egg, `y` high and `w` to each side. */
export function onFace(egg: Egg, look: 'smile' | 'grin' | 'oh' | 'frown', y: number, w: number): THREE.BufferGeometry[] {
  if (look === 'oh' || look === 'grin') return onEgg(egg, 0, y, 0, [spot(0x5a1f48, O, [w * (look === 'grin' ? 1 : 0.7), w * 0.7, w * 0.25]), spot(COLORS.pinks[2], [0, -w * 0.28, w * 0.1], [w * 0.55, w * 0.3, w * 0.2])]);
  const up = look === 'smile' ? 1 : -1;
  return onEgg(egg, 0, y, 0.004, [strokeOf([[-w, up * w * 0.35, 0], [0, -up * w * 0.3, w * 0.1], [w, up * w * 0.35, 0]], w * 0.22)]);
}
/** A thin line along a curve, for mouths. */
export const strokeOf = (points: readonly P[], thick: number, color = MARK) => bare(part(tube(points, t => thick * (0.6 + 0.4 * Math.sin(Math.PI * t)), 14, 5), color));
export { bare, join, part, put };
