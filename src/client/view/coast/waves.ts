// When the waves come up the beaches: at the same moments as in the recording that is heard there (client/shore.ts), so that both always fit together.

/** How long the recording is before it begins again, and when a wave in it reaches the land, in seconds. Each swell is loudest about 0.9 seconds after that, while the water slides up. Another recording needs its own. */
export const SWELLS = { long: 51.18, at: [1.3, 6.9, 10.3, 15.9, 21.5, 26.6, 33.5, 41.6, 46.4] } as const;
/** After this many times the count begins again. The paint tells waves apart by their number up to 97, so nothing jumps there. */
const ROUNDS = 97;

/** How many waves have come by then, and how much of the one on the beach has passed: 4.5 is the middle of the fourth. */
export function tideAt(seconds: number): number {
  const { long, at } = SWELLS, round = Math.floor(seconds / long), into = seconds - round * long;
  let n = at.length - 1;
  while (n >= 0 && at[n]! > into) n--;
  const from = n < 0 ? at.at(-1)! - long : at[n]!, to = n + 1 < at.length ? at[n + 1]! : at[0] + long;
  return (((round % ROUNDS) + ROUNDS) % ROUNDS + 1) * at.length + n + (into - from) / (to - from);
}
