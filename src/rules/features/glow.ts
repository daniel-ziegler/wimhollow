// The glow that healing gives a friend: more damage for a while. healing.ts gives it, and combat.ts asks for it. It is never saved.
import type { Adventure } from '../adventure';
import type { Player } from '../world';

/** 1.4 is 40% more damage. A new glow begins the time again and never adds up. */
export const GLOW = { lasts: 4000, stronger: 1.4 } as const;
const all = new WeakMap<Adventure, Map<string, number>>();
const until = (adventure: Adventure) => all.get(adventure) ?? all.set(adventure, new Map()).get(adventure)!;
export const glowLeft = (adventure: Adventure, player: Player): number => Math.max(0, (until(adventure).get(adventure.key(player)) ?? 0) - adventure.now);
export const giveGlow = (adventure: Adventure, player: Player, ms: number) => { until(adventure).set(adventure.key(player), adventure.now + Math.max(ms, glowLeft(adventure, player))); };
export const dimGlow = (adventure: Adventure, player: Player) => { until(adventure).delete(adventure.key(player)); };
/** Someone's next use of energy is stronger, see release.ts: how many times, and until when. It is counted with the glow, so that everything that asks for one has the other. */
const surges = new WeakMap<Player, { until: number; stronger: number }>();
export const surge = (adventure: Adventure, player: Player, ms: number, stronger: number) => { surges.set(player, { until: adventure.now + ms, stronger }); };
const surgeOf = (adventure: Adventure, player: Player) => { const has = surges.get(player); return has && has.until > adventure.now ? has.stronger : 1; };
/** What a glow makes of someone's damage. */
export const glowOf = (adventure: Adventure, player: Player): number => (adventure.gear ? (glowLeft(adventure, player) ? GLOW.stronger : 1) * surgeOf(adventure, player) : 1);
