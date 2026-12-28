// Rainy days. Like the time of day, they follow the real time, so the server and every browser know them without a message or a save.
import { DAY, dayOf, ROUND_MS } from './daytime';

/** One day in this many is rainy: 5 is 20%. */
const ONE_IN = 5;
/** How long the rain takes to begin and to stop, in milliseconds. */
const EASES = 25_000;
const lastsOf = (phase: (typeof DAY)[number][0]) => DAY.find(([p]) => p === phase)![1];
/** It begins this long after dawn does, and is over when night comes. In milliseconds since dawn. */
const BEGINS = 20_000, ENDS = lastsOf('dawn') + lastsOf('day') + lastsOf('dusk');

/** A number from 0 up to 1 that looks random, and is the same everywhere for the same days. */
function throwOf(n: number) {
  let h = Math.imul(n ^ 0x5bd1e995, 0x9e3779b1); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
}
/** Whether it rains on a day (`dayOf`). One of every ONE_IN days does, never the last of them: so two rainy days never touch, and at most 7 dry ones lie between two. */
export function isRainyDay(day: number): boolean {
  const group = Math.floor(day / ONE_IN);
  return day - group * ONE_IN === Math.floor(throwOf(group) * (ONE_IN - 1));
}
/** How hard it rains at a moment, from 0 to 1, for drawing it. */
export function rainAt(moment: number): number {
  if (!isRainyDay(dayOf(moment))) return 0;
  const passed = ((moment % ROUND_MS) + ROUND_MS) % ROUND_MS, t = Math.min(1, Math.max(0, Math.min(passed - BEGINS, ENDS - passed) / EASES));
  return t * t * (3 - 2 * t);
}
/** Whether it is raining right now, for the rules. The browser can ask `rainAt(moment())`. */
export const raining = (adventure: { readonly moment: number }) => rainAt(adventure.moment) > 0.5;
/** The next moment of a rainy day, or of a dry one, that has the same time of day as this one or `at` milliseconds since dawn. For pages made for trying. */
export function nextDay(moment: number, rainy: boolean, at = moment - dayOf(moment) * ROUND_MS): number {
  let day = dayOf(moment); if (isRainyDay(day) !== rainy || day * ROUND_MS + at < moment) do day++; while (isRainyDay(day) !== rainy);
  return day * ROUND_MS + at;
}
/** How wet the ground is, from 0 to 1. Puddles stand from soon after the rain begins until a while after it stops. */
const DRIES = 100_000;
export const wetAt = (moment: number) => { const since = moment - dayOf(moment) * ROUND_MS - ENDS; return isRainyDay(dayOf(moment)) ? since < 0 ? (rainAt(moment) > 0.3 ? 1 : 0) : Math.max(0, 1 - since / DRIES) : 0; };
