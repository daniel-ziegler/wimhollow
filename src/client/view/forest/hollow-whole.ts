// The Mushroom Hollow was made in parts, and where three of them meet on the way to the Puffball Field a few tiles were left green.
// They are drawn purple, so that the pale path runs through without a break. Only for looks: the rules still ask the land itself.
import type { Wild } from '../../../rules/forest';

/** In tiles: a gap has the Hollow on every side this far away. The whole forest never does. */
const AROUND = Array.from({ length: 16 }, (_, i) => [Math.cos(i / 8 * Math.PI) * 12, Math.sin(i / 8 * Math.PI) * 12] as const);

export function wholeHollow(wild: Wild): Wild {
  const { hollow, path } = wild;
  if (!hollow) return wild;
  return { ...wild, hollow: (x, z) => { const h = hollow(x, z); return h > 0.05 && h < 0.95 && path(x, z) < 8 && AROUND.every(([a, b]) => hollow(x + a, z + b) > 0.5) ? 1 : h; } };
}
