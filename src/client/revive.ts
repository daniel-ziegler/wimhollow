// How far Wim is with bringing people back, as this browser shows it: how dark your screen is, how many hearts you have again, and whether you can walk yet.
// view/features/revive.ts draws Wim and whoever it brings back, and ui/features/revive.ts has the dark and what Wim says.
import type { Why } from '../rules/features/fell';
import { FALLS, REVIVE } from '../rules/features/revive';
import { between } from '../rules/numbers';
import type { Fight } from './fight';
import { wimRows } from './wim-lines';
import type { Person } from './game';

/** When the last heart is gone: so long until it begins to grow dark, and until all is dark, in milliseconds. */
const DARKENS = 1200, DARK = FALLS - 250;
/** The hearts come back one after the other in this time, in seconds. */
const HEARTS = [REVIVE.flow + 0.7, REVIVE.flow + 2.1] as const;

/** Which way those look who are just getting up, who look at Wim and not where they are headed. Whatever they do next turns them from there. */
export const looksFrom = new Map<number, number>();
/** Seconds since they lay down beside the waterfall. Infinity for whoever is none of Wim's worries. */
export const revivedFor = (fight: Fight, who: number, now: number) => (now - (fight.woke.get(who) ?? -Infinity)) / 1000;
/** Whether you can't do anything yet. */
export const isReviving = (fight: Fight, who: number, now: number) => revivedFor(fight, who, now) < REVIVE.land;
/** Seconds until others are surely drawn where they wake up. Until then they may still be on their way there from where they fell. */
const ARRIVES = 0.8;
/** Whether to draw someone on the ground, or as Wim lifts them up. Nobody else lies there once they walk, also when the news of it came late. */
export function isLying(fight: Fight, { id, walking }: Pick<Person, 'id' | 'walking'>, now: number, own = false): boolean {
  if (fight.down.has(id)) return true;
  const s = revivedFor(fight, id, now);
  if (s >= REVIVE.land || fight.walked.has(id)) return false;
  if (walking && s > ARRIVES && !own) { fight.walked.add(id); return false; }
  return true;
}
/** How black your screen is, and how dark it is around you, from 0 to 1. */
export function darkness(fight: Fight, who: number, now: number): { black: number; around: number } {
  if (fight.down.has(who)) { const ms = now - (fight.fell.get(who) ?? -Infinity); return { black: between(DARKENS, DARK, ms), around: between(200, 1500, ms) }; }
  const s = revivedFor(fight, who, now);
  return { black: 1 - between(0.1, REVIVE.clear, s), around: (1 - 0.55 * between(REVIVE.change + 1.2, REVIVE.change + 2.2, s)) * (1 - between(REVIVE.rise + 0.8, REVIVE.land + 0.8, s)) };
}
/** The health to show for you: none at first, and then heart by heart. */
export function healthShown(fight: Fight, who: number, now: number): number {
  const s = revivedFor(fight, who, now);
  if (s > HEARTS[1]) return fight.health;
  const parts = 5, k = (s - HEARTS[0]) / (HEARTS[1] - HEARTS[0]);
  return Math.round(fight.health * Math.min(1, Math.max(0, Math.floor(k * parts) + 1) / parts));
}

/** What Wim said the last times, so that it says something else. */
const said: string[] = [], KEPT = 4;
/** What Wim says as you stand again. That your food is gone, or the hint about food, comes first, and then only now and then, like whatever else fits how you fell. */
export function wordsFor(fight: Fight): string {
  const isNew = (row: string) => !said.includes(row), pick = (rows: string[]) => rows[Math.floor(Math.random() * rows.length)];
  const eats: Why[] = ['lost', 'hungry'], rowsOf = (whys: readonly Why[]) => whys.flatMap(why => wimRows(`revive.${why}`)).filter(isNew);
  const food = rowsOf(fight.whys.filter(why => eats.includes(why))), fits = rowsOf(fight.whys.filter(why => !eats.includes(why)));
  const any = [...wimRows('revive'), ...wimRows('revive.again')], text = pick(food) ?? (Math.random() < 0.6 ? pick(fits) : undefined) ?? pick(any.filter(isNew)) ?? pick(any)!;
  said.push(text); if (said.length > KEPT) said.shift();
  return text;
}
