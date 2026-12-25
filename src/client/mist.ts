// How far the mist has closed around you. The drawing and the screen of the mist share it.
import { mistAt } from '../rules/features/mist';
import type { Game } from './game';

/** The mist hides everything a little before it leads you back, so that nobody sees the jump. */
const CLOSES = 0.72, CLOSED = 0.94;
/** In milliseconds. Back at the start it stays shut for a moment and then opens. */
const HOLD = 350, OPEN = 1500, STILL = 700;

export class MistAround {
  /** 0 is clear, and at 1 there is nothing but mist. */
  cover = 0;
  private backAt = -Infinity;
  constructor(private readonly game: Game) {}

  back(now: number) { this.backAt = now; }
  clear() { this.backAt = -Infinity; }
  /** Whether you have only just come back, so that the keys you still hold don't walk you off before you can see. */
  still(now: number) { return now - this.backAt < STILL; }
  frame(now: number) {
    const { position, land, me } = this.game, k = me ? (mistAt(land.map, position.x, position.z) - CLOSES) / (CLOSED - CLOSES) : 0;
    const opening = 1 - (now - this.backAt - HOLD) / OPEN;
    this.cover = Math.min(1, Math.max(0, k, opening));
  }
}

const around = new WeakMap<Game, MistAround>();
export function mistOf(game: Game): MistAround {
  let mist = around.get(game);
  if (!mist) around.set(game, mist = new MistAround(game));
  return mist;
}
