// What people built or planted shakes when a blow meets it. Only for looks: every browser works it out from the swings it draws.
import * as THREE from 'three';
import type { Game } from '../game';

/** lean: how far one hard blow tips it, in radians. most: however hard it was. quick: how fast it swings to and fro. slows: how soon that is over. */
const WAYS = { stiff: { lean: 0.075, most: 0.13, quick: 34, slows: 12 }, soft: { lean: 0.42, most: 0.55, quick: 17, slows: 5.5 } } as const;
const LASTS = 900; // milliseconds
interface Blow { at: number; way: number; hard: number; horn?: boolean }
/** The two notes of a great horn, as in ui/features/rally.ts: when each begins and ends, in seconds, and how far it swells the horn. */
const NOTES = [{ from: 0.03, to: 0.5, swells: 0.08 }, { from: 0.53, to: 2, swells: 0.15 }] as const;
const HORN_LASTS = 2300;
/** How a horn moves so long after somebody blew into it. swell: how much larger it is. lean: how far it rears up, in radians. */
export function hornAt(t: number): { swell: number; lean: number } {
  let much = 0, most = 0;
  for (const { from, to, swells } of NOTES) if (t > from) { const k = t < to ? 1 - Math.exp(-(t - from) * 16) : Math.exp(-(t - to) * 9); much += swells * k * (t < to ? 1 + 0.35 * Math.exp(-(t - from) * 7) * Math.sin((t - from) * 30) : Math.cos((t - to) * 22)); most = Math.max(most, k); }
  // It trembles for as long as it sounds.
  return { swell: much + 0.008 * most * Math.sin(t * 95), lean: -much * 0.9 + 0.006 * most * Math.sin(t * 71) };
}

const grown = new THREE.Vector3(), at = new THREE.Vector3(), axis = new THREE.Vector3(), turn = new THREE.Matrix4();
/** Tips something over around the point that it stands on. way: where its top goes. */
export function tip(place: THREE.Matrix4, way: number, angle: number): THREE.Matrix4 {
  at.setFromMatrixPosition(place);
  return place.premultiply(turn.makeRotationAxis(axis.set(Math.cos(way), 0, -Math.sin(way)), angle)).setPosition(at);
}

export class Rattle {
  private readonly blows = new Map<number, Blow>();
  private now = 0;
  strike(id: number, way: number, hard: number) { this.blows.set(id, { at: this.now, way, hard }); }
  /** Somebody blows this great horn. way: where its mouth points. */
  sound(id: number, way: number) { this.blows.set(id, { at: this.now, way, hard: 1, horn: true }); }
  frame(now: number) { this.now = now; for (const [id, { at, horn }] of this.blows) if (now - at > (horn ? HORN_LASTS : LASTS)) this.blows.delete(id); }
  /** The things that shake now. */
  get ids(): Iterable<number> { return this.blows.keys(); }
  /** Tips the place of a thing as far as it leans just now. */
  apply(place: THREE.Matrix4, id: number, how: keyof typeof WAYS): THREE.Matrix4 {
    const blow = this.blows.get(id);
    if (!blow) return place;
    if (blow.horn) { const { swell, lean } = hornAt((this.now - blow.at) / 1000); return tip(place, blow.way, lean).scale(grown.set(1 + swell * 0.6, 1 + swell, 1 + swell * 0.6)); }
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
