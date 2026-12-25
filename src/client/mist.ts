// What the mist does to people: how far it has closed around you, and who sleeps on the ground outside it. The drawing and the screen share it.
import { MIST, mistAt } from '../rules/features/mist';
import { STEP_MS } from '../rules/config';
import type { Game } from './game';

/** The mist hides everything a little before it takes you out, so that nobody sees the jump. */
const CLOSES = 0.72, CLOSED = 0.94;
/** In milliseconds. Outside it stays shut for a moment and then opens slowly, like eyes. */
const HOLD = 1600, OPEN = 1900;
/** Others are drawn a moment behind the news. */
const LATER = 2.5 * STEP_MS;

export class MistAround {
  /** 0 is clear, and at 1 there is nothing but mist. */
  cover = 0;
  /** When each person fell asleep. */
  readonly asleep = new Map<number, number>();
  constructor(private readonly game: Game) {}

  fell(who: number, now: number) { this.asleep.set(who, who === this.game.you ? now : now + LATER); }
  clear() { this.asleep.clear(); }
  /** Whether you are still asleep, or not quite up yet. */
  still(now: number) { return now - (this.asleep.get(this.game.you) ?? -Infinity) < MIST.sleep; }
  frame(now: number) {
    const { position, land, me, you } = this.game, k = me ? (mistAt(land.map, position.x, position.z) - CLOSES) / (CLOSED - CLOSES) : 0;
    const opening = 1 - (now - (this.asleep.get(you) ?? -Infinity) - HOLD) / OPEN;
    this.cover = Math.min(1, Math.max(0, k, opening));
  }
}

const around = new WeakMap<Game, MistAround>();
export function mistOf(game: Game): MistAround {
  let mist = around.get(game);
  if (!mist) around.set(game, mist = new MistAround(game));
  return mist;
}
