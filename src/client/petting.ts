// What this browser knows about the thistlehogs: where they are drawn, and who pets them. The drawing and the screens share it.
import type { Object3D } from 'three';
import { HOG } from '../rules/features/hogs';
import type { Game } from './game';

/** As it is drawn, a moment behind the news. by: who pets it. full: it wants no treat, or eats one. figure: how it is drawn. */
export interface SeenHog { readonly id: number; x: number; z: number; by: readonly number[]; full: boolean; figure: Object3D }

/** Your own hand moves at once. This long after you ask, the server's word counts, in milliseconds. */
const TRUST_ME = 900;
/** One stroke of a hand. */
const STROKE = 760;
/** How far a hand has gone over the head: from 0 in front to 1 behind, and back. */
export const stroke = (now: number) => 0.5 - 0.5 * Math.cos((now / STROKE) * Math.PI * 2);

class Petting {
  /** The drawing keeps this up to date. */
  readonly hogs = new Map<number, SeenHog>();
  private mine: { hog: number; at: number } | null = null;
  constructor(private readonly game: Game) {}

  welcome() { this.hogs.clear(); this.mine = null; }

  nearest(x: number, z: number, within: number, fits: (hog: SeenHog) => boolean = () => true): SeenHog | null {
    let best: SeenHog | null = null;
    for (const hog of this.hogs.values()) { const gap = Math.hypot(hog.x - x, hog.z - z); if (gap < within && fits(hog)) { best = hog; within = gap; } }
    return best;
  }
  /** How far you are from one. */
  far(hog: SeenHog) { const { x, z } = this.game.position; return Math.hypot(hog.x - x, hog.z - z); }
  /** The one you could pet from here. */
  get inReach() { const { x, z } = this.game.position; return this.nearest(x, z, HOG.reach, hog => this.game.land.reaches(this.game.position, hog)); }

  /** You reach out to one. */
  begin(hog: SeenHog, now: number) { this.mine = { hog: hog.id, at: now }; }

  /** The hog that someone pets right now, or null. */
  petted(who: number, now: number): SeenHog | null {
    const person = this.game.people.get(who);
    if (!person || person.walking) return null;
    if (who === this.game.you && this.mine && now - this.mine.at < TRUST_ME) return this.hogs.get(this.mine.hog) ?? null;
    for (const hog of this.hogs.values()) if (hog.by.includes(who)) return hog;
    return null;
  }
}

const all = new WeakMap<Game, Petting>();
export function pettingIn(game: Game): Petting {
  let petting = all.get(game);
  if (!petting) all.set(game, petting = new Petting(game));
  return petting;
}
