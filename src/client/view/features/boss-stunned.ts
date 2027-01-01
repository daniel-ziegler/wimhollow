// A boss that is stunned, the same for all of them: it sags down and breathes slowly, a few little stars go around over its head, and just before the end it pulls itself up.
// How each one hangs there is in its own figure, by `slump`, and where its head is in its `crown`. Nothing else comes off it, because Tobias wants only the dazed circle.
import * as THREE from 'three';
import { ease } from '../../../rules/numbers';
import { LittleStars, type LittleStar } from '../little-stars';
import { RIGHT, UP } from '../ruin/picture';

const over = (t: number, from: number, to: number) => ease((t - from) / (to - from));
/** How long before the end it begins to tremble, and how long before it the body gets up. */
const BACK = 1, UPRIGHT = 0.6;
export interface Slump { /** From 0 to 1: how far it hangs down. */ down: number; /** Thrown back by the blow, at the very beginning. */ reel: number; /** From -1 to 1, slowly, as deep as it hangs. */ breath: number; /** Trembling as it gathers itself, from -1 to 1. */ stirs: number }
/** How a stunned body moves. lasts: how long it is stunned, in seconds. */
export function slump(age: number, lasts: number): Slump {
  const down = over(age, 0.12, 0.55) * (1 - over(age, lasts - UPRIGHT, lasts - 0.05));
  return { down, reel: over(age, 0, 0.1) * (1 - over(age, 0.12, 0.42)), breath: Math.sin((age - 0.55) * 2.7) * down, stirs: Math.sin(age * 46) * over(age, lasts - BACK, lasts - UPRIGHT) * down };
}

/** Over what the stars go around: a point of the head, how far above it, and how far out they go. All in the measure of `on`. */
export interface Crown { on: THREE.Object3D; at: readonly [number, number, number]; up: number; wide: number }
const MANY = 4, ROUND = 1.5, TAIL = 0.95;
/** The little stars that go around over a dazed head, each with a short streak along its way. They are in the world's space, so those at the back go behind horns and ears. */
export class DazedStars {
  private readonly stars = new LittleStars(); readonly mesh = this.stars.mesh;
  private readonly all: LittleStar[] = Array.from({ length: MANY }, (_, i) => ({ at: new THREE.Vector3(), tail: new THREE.Vector3(), bend: 0, size: 1, shown: 1, turn: 0, seed: (i * 0.37 + 0.11) % 1 }));
  private readonly head = new THREE.Vector3(); private readonly mid = new THREE.Vector3(); private readonly grown = new THREE.Vector3();
  constructor() { this.mesh.renderOrder = 6; }
  /** age: since it was stunned, or null while it isn't. */
  frame(crown: Crown, age: number | null, lasts: number, now: number) {
    // They spring out of the head as the blow lands, and are gone as it gets up.
    const open = age === null ? 0 : over(age, 0.1, 0.45) * (1 - over(age, lasts - UPRIGHT, lasts - 0.15));
    if (open < 0.02) { this.clear(); return; }
    const { head, mid, all } = this, { on } = crown, big = (on.updateWorldMatrix(true, false), on.getWorldScale(this.grown).y), wide = crown.wide * big * (0.35 + 0.65 * open), turn = age! / ROUND * Math.PI * 2;
    on.localToWorld(head.set(...crown.at)); head.y += crown.up * big; this.mesh.parent?.worldToLocal(head);
    // The circle itself wobbles, like a coin that is about to fall.
    const tips = 0.16, leans = age! * 1.3, spot = (a: number, to: THREE.Vector3) => to.set(Math.sin(a) * wide, Math.sin(a - leans) * wide * tips, Math.cos(a) * wide);
    all.forEach((star, i) => {
      const a = turn + i / MANY * Math.PI * 2; spot(a, star.at); spot(a - TAIL, star.tail).sub(star.at);
      // How far the arc is from a straight line, as you see it.
      spot(a - TAIL / 2, mid).sub(star.at).addScaledVector(star.tail, -0.5); const x = star.tail.dot(RIGHT), y = star.tail.dot(UP), long = Math.hypot(x, y) || 1;
      star.bend = (mid.dot(UP) * x - mid.dot(RIGHT) * y) / long; star.at.add(head); star.size = crown.wide * big * 1.75 * open; star.shown = Math.min(1, open * 1.5); star.turn = Math.sin(age! * 2.4 + i * 2) * 0.35;
    });
    this.stars.show(all, now);
  }
  clear() { this.stars.show([], 0); }
}
