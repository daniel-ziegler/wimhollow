// Whatever an enemy throws is the very thing that it held. Enemies are drawn a moment behind the news of what they throw, so without this
// a second rock would be in the air while the first is still in the hand.
import * as THREE from 'three';
import type { Game } from '../../game';
import { bridgeHigh } from '../decks';

/** Something in a hand. on: the thing itself, which keeps its place in the hand also once it is out of sight. held: whether it is still in there. */
export interface Hand { readonly on: THREE.Object3D; readonly held: boolean }
const all = new WeakMap<Game, { foe(id: number): Hand | null }>();
/** Whoever draws the enemies fills this in, as in cores.ts. */
export const handsOf = (game: Game) => { let hands = all.get(game); if (!hands) all.set(game, hands = { foe: () => null }); return hands; };

/** It never waits longer than this for the hand to open, in seconds. */
const LONGEST = 0.3;
/** One throw: it stays in the hand until the hand lets go, starts right there, and still comes down when the rules say so. */
export class Throw {
  /** Since the news of it, in seconds. */
  age = 0;
  private begun = -1;
  private readonly from: THREE.Vector3;
  /** by: who throws, by id. from: where it starts if nobody can be seen throwing. flies: seconds until it lands. */
  constructor(private readonly game: Game, private readonly by: number, from: { x: number; y: number; z: number }, private readonly to: readonly [x: number, z: number], readonly flies: number) { this.from = new THREE.Vector3(from.x, from.y + bridgeHigh(from.x, from.z), from.z); }
  /** How far it is on its way, from 0 to 1 and more once it is late, or null while it is still in the hand. */
  step(seconds: number, group: THREE.Object3D): number | null {
    this.age += seconds;
    if (this.begun < 0) {
      const hand = handsOf(this.game).foe(this.by);
      if (hand?.held && this.age < Math.min(LONGEST, this.flies * 0.7)) return null;
      if (hand) { hand.on.updateWorldMatrix(true, false); group.updateWorldMatrix(true, false); group.worldToLocal(hand.on.getWorldPosition(this.from)); }
      this.begun = this.age - seconds;
    }
    return (this.age - this.begun) / Math.max(0.05, this.flies - this.begun);
  }
  /** Where it is then. climbs: how much higher than a straight line, in the middle of its way. low: how high it is on the ground. */
  at(t: number, climbs: number, low = 0.1): { x: number; y: number; z: number } {
    const { from, to } = this;
    return { x: from.x + (to[0] - from.x) * t, y: from.y + (low + bridgeHigh(...to) - from.y) * t + 4 * climbs * t * (1 - t), z: from.z + (to[1] - from.z) * t };
  }
  get way() { return Math.atan2(this.to[0] - this.from.x, this.to[1] - this.from.z); }
}
