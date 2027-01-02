// How computer players get their health back between fights, for every script that lets them hunt. REST=berries: they eat star berries, REST=slow: they only rest, REST=bowl: a Dewberry Bowl works all the time and they eat nothing else, REST=both: that and star berries, REST=trail: they rest as fast as on the first trail, which is how it was everywhere until 31 December 2026.
import { EATS, CALM_HEALS, FOODS } from '../../src/rules/food';
import { FIRST_HEALTH } from '../../src/rules/features/health';
import { HERO } from '../../src/rules/features/combat';

export const WAYS = ['trail', 'slow', 'berries', 'bowl', 'both'] as const;
export type Way = (typeof WAYS)[number];
export const WAY = (process.env.REST ?? 'berries') as Way;
/** Seconds after the last blow until resting heals. */
export const WAIT = HERO.rest / 1000;
const { much, each, times } = FOODS.starberry.heals!, REST = HERO.heals / (HERO.heal / 1000), SLOW = REST / HERO.slower, BOWL = SLOW * (1 + FOODS.dewberry_compote.does!.rests!);
/** One berry at a time: so many seconds to eat it and until it has worked, and what it gives in health. */
const BERRY = { takes: EATS.takes / 1000, works: each * times / 1000, gives: much * times * CALM_HEALS };
/** Parts of all their health in a second. most: how much that is. */
const speed = (way: Way, most: number) => (way === 'trail' ? REST : way === 'slow' ? SLOW : way === 'bowl' ? BOWL : (way === 'both' ? BOWL : SLOW) + BERRY.gives / (BERRY.takes + BERRY.works) / most);
/** Seconds after a fight until they have this part of their health. */
export const restFor = (health: number, needs: number, most: number = FIRST_HEALTH, way = WAY) => (needs <= health ? 0 : WAIT + (needs - health) / speed(way, most));
/** Their health so many seconds after a fight. */
export const rested = (health: number, seconds: number, most: number = FIRST_HEALTH, way = WAY) => Math.min(1, health + Math.max(0, seconds - WAIT) * speed(way, most));
/** How many berries that took. */
export const berriesFor = (before: number, after: number, most: number, way = WAY) => (way === 'berries' || way === 'both' ? Math.max(0, after - before) * (1 - (way === 'both' ? BOWL : SLOW) / speed(way, most)) * most / BERRY.gives : 0);
/** For scripts whose worlds have no first trail but stand for the game after it: rest is as slow there too, unless REST=trail. Nobody eats in them. */
export function restAsLater() { if (WAY !== 'trail') (HERO as { heal: number }).heal *= HERO.slower; }
