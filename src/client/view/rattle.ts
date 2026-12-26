// What people built or planted shakes when a blow meets it. Only for looks: every browser works it out from the swings it draws.
import * as THREE from 'three';
import type { Game } from '../game';

/** lean: how far one hard blow tips it, in radians. most: however hard it was. quick: how fast it swings to and fro. slows: how soon that is over. */
const WAYS = { stiff: { lean: 0.075, most: 0.13, quick: 46, slows: 11 }, soft: { lean: 0.42, most: 0.55, quick: 17, slows: 5.5 } } as const;
const LASTS = 900; // milliseconds
interface Blow { at: number; way: number; hard: number }

const at = new THREE.Vector3(), axis = new THREE.Vector3(), turn = new THREE.Matrix4();
/** Tips something over around the point that it stands on. way: where its top goes. */
export function tip(place: THREE.Matrix4, way: number, angle: number): THREE.Matrix4 {
  at.setFromMatrixPosition(place);
  return place.premultiply(turn.makeRotationAxis(axis.set(Math.cos(way), 0, -Math.sin(way)), angle)).setPosition(at);
}

export class Rattle {
  private readonly blows = new Map<number, Blow>();
  private now = 0;
  strike(id: number, way: number, hard: number) { this.blows.set(id, { at: this.now, way, hard }); }
  frame(now: number) { this.now = now; for (const [id, { at }] of this.blows) if (now - at > LASTS) this.blows.delete(id); }
  /** The things that shake now. */
  get ids(): Iterable<number> { return this.blows.keys(); }
  /** Tips the place of a thing as far as it leans just now. */
  apply(place: THREE.Matrix4, id: number, how: keyof typeof WAYS): THREE.Matrix4 {
    const blow = this.blows.get(id);
    if (!blow) return place;
    const { lean, most, quick, slows } = WAYS[how], t = Math.max(0, this.now - blow.at) / 1000;
    return tip(place, blow.way, Math.min(most, lean * blow.hard) * Math.exp(-t * slows) * Math.sin(t * quick));
  }
}

const rattles = new WeakMap<Game, Rattle>();
/** The fight strikes things, and whoever draws them asks how they lean. */
export function rattleOf(game: Game): Rattle {
  let rattle = rattles.get(game);
  if (!rattle) rattles.set(game, rattle = new Rattle());
  return rattle;
}
