// The power shard that the Tollstorm leaves behind, and Wim takes in: that is where the power comes from which later rebuilds half of the city (rules/features/mending.ts).
// It is only a scene, which each browser plays for itself with its own Wim. The rules have saved long before that Wim is called back to the market, so whoever leaves in the middle of it has that goal when they come back.
// ui/features/shard.ts says what happens when, and view/features/shard.ts draws it.
import type { Game } from './game';

/** Milliseconds since the last blow: from when until when the shard comes together. */
export const FORMS = { from: 1900, to: 3700 } as const;
/** Milliseconds of the scene with Wim, which stands still while something covers the screen: until he is there, which Becca wants fast, until he is up beside it, until he has all of it, and until he calms down. */
export const TAKES = { there: 500, up: 1200, all: 3400, calm: 4900 } as const;
/** How high it floats. */
export const HIGH = 1.75;

export interface Shard { x: number; z: number; /** When the Tollstorm fell. */ fell: number; /** How far the scene with Wim is, in milliseconds. null: it hasn't begun. */ takes: number | null }
const shards = new WeakMap<Game, Shard>(), falls = new WeakMap<Game, { x: number; z: number; at: number }>();
export const shardOf = (game: Game): Shard | null => shards.get(game) ?? null;
/** You heard that the Tollstorm fell here. */
export const stormFell = (game: Game, { x, z }: { x: number; z: number }) => { falls.set(game, { x, z, at: performance.now() }); };
/** It leaves a shard for you, if it fell just now and not far away. */
export function leaveShard(game: Game, near: number): Shard | null {
  const fell = falls.get(game), me = game.position;
  if (!fell || performance.now() - fell.at > FORMS.from || Math.hypot(me.x - fell.x, me.z - fell.z) > near) return null;
  const shard: Shard = { x: fell.x, z: fell.z, fell: fell.at, takes: null };
  shards.set(game, shard);
  return shard;
}
export const dropShard = (game: Game) => { shards.delete(game); };
