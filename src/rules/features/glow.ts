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
/** What a glow makes of someone's damage. */
export const glowOf = (adventure: Adventure, player: Player): number => BRIGHTER.reduce((n, more) => n * (1 + more(adventure, player)), adventure.gear && glowLeft(adventure, player) ? GLOW.stronger : 1);
/** What else makes everything that somebody does stronger, by this part (healed-more.ts). */
export const BRIGHTER: ((adventure: Adventure, player: Player) => number)[] = [];
