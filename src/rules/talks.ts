// Asking Claude about something that someone said in the world, and how often that may be. Only the server can, and only once a key is set there (docs/deploy.md).
// Everywhere else the answer is null, so whoever asks always needs words and a judgement of their own as well.
// People can talk Claude into saying anything. So an answer is either words to show, or it picks one of a few things that the rules allow anyway. It never gives anything.
import type { Adventure } from './adventure';
import type { Player } from './world';

export interface Question {
  /** sort: a quick look at one message. judge: a careful look at an idea. speak: what a character says. */
  kind: 'sort' | 'judge' | 'speak';
  prompt: string;
}
/** Calls back later, once, with the answer or null. */
export type Think = (question: Question, done: (answer: string | null) => void) => void;

export const TALK = {
  /** Letters in one message that someone types, and in one answer. */
  typed: 300, answer: 400,
  /** Messages of one person that Claude answers within `every`, and of the whole world in a day. Each takes up to three questions. */
  each: 20, every: 10 * 60_000, day: 300,
} as const;
const DAY = 24 * 60 * 60_000;

/** One line of plain words, no longer than `most`. The marks around what a player typed in a prompt can't be typed. */
export const plain = (text: string, most: number): string => [...text.replace(/<{2,}|>{2,}/g, ' ').replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, most).join('');

const worlds = new WeakMap<Adventure, Map<string, number[]>>();

/** Call it once for each message that someone sends. Gives what asks Claude about it, or null where that isn't possible or was too often. */
export function askingFor(adventure: Adventure, player: Player): Think | null {
  const { think, now } = adventure, key = adventure.key(player);
  if (!think) return null;
  let times = worlds.get(adventure);
  if (!times) worlds.set(adventure, times = new Map());
  const mine = (times.get(key) ?? []).filter(at => now - at < TALK.every);
  const day = Math.floor(now / DAY), kept = adventure.recall('talks:day'), today = Array.isArray(kept) && kept[0] === day ? Number(kept[1]) : 0;
  if (mine.length >= TALK.each || today >= TALK.day) return null;
  times.set(key, [...mine, now]);
  adventure.remember('talks:day', [day, today + 1]);
  return think;
}

/** What is in an answer that should be JSON, or null. */
export function readJson(answer: string | null): Readonly<Record<string, unknown>> | null {
  const inside = answer?.match(/\{[^{}]*\}/)?.[0];
  if (!inside) return null;
  try { return JSON.parse(inside) as Record<string, unknown>; } catch { return null; }
}
