// Asking Claude what someone in the world says, and how often that may be. Only the server can, and only once a key is set there (docs/deploy.md).
// Everywhere else the answer is null, so whoever asks always needs written words of their own as well.
// An answer is only ever words to show. No rule may depend on what is in it, because people can talk it into saying anything.
import type { Adventure } from './adventure';
import type { Player } from './world';

export interface TalkLine { who: 'player' | 'character'; text: string }
export interface Talk {
  /** Who the character is and how it speaks. Never put anything in here that a player typed. */
  character: string;
  /** The talk so far, oldest first. The last line is the player's. */
  lines: readonly TalkLine[];
}
/** What the server does with a talk. Calls back later, once, with what the character says or null. */
export type Think = (talk: Talk, done: (says: string | null) => void) => void;

export const TALK = {
  /** Letters in one line that someone types, and in one answer. */
  typed: 300, answer: 400,
  /** Only this many of the last lines are sent. */
  lines: 12,
  /** Answers for one person within `every`, and for the whole world in a day. */
  each: 20, every: 10 * 60_000, day: 300,
} as const;
const DAY = 24 * 60 * 60_000;

/** One line of plain words, no longer than `most`. */
export const plain = (text: string, most: number): string => [...text.replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, most).join('');

interface Asked { waiting: Set<string>; times: Map<string, number[]> }
const worlds = new WeakMap<Adventure, Asked>();

/** Has Claude answer for a character. `done` gets null, sometimes at once, when that isn't possible or was too often. */
export function talkWith(adventure: Adventure, player: Player, { character, lines }: Talk, done: (says: string | null) => void): void {
  const { think, now } = adventure, key = adventure.key(player);
  let asked = worlds.get(adventure);
  if (!asked) worlds.set(adventure, asked = { waiting: new Set(), times: new Map() });
  const { waiting, times } = asked, mine = (times.get(key) ?? []).filter(at => now - at < TALK.every);
  const day = Math.floor(now / DAY), kept = adventure.recall('talks:day'), today = Array.isArray(kept) && kept[0] === day ? Number(kept[1]) : 0;
  if (!think || waiting.has(key) || mine.length >= TALK.each || today >= TALK.day) { done(null); return; }
  const last = lines.slice(-TALK.lines).map(({ who, text }) => ({ who, text: plain(text, who === 'player' ? TALK.typed : TALK.answer) })).filter(l => l.text);
  // Claude's side of a talk begins and ends with the player.
  while (last[0]?.who === 'character') last.shift();
  if (last.at(-1)?.who !== 'player') { done(null); return; }
  waiting.add(key);
  times.set(key, [...mine, now]);
  adventure.remember('talks:day', [day, today + 1]);
  think({ character, lines: last }, says => {
    waiting.delete(key);
    done((says && plain(says, TALK.answer)) || null);
  });
}
