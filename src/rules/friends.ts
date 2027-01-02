// Worlds for friends: someone opens one, and whoever has its invite code comes in (docs/guide/friends.md). What the page and the server both have to know.
import { ALPHA } from './alpha';
import { MAX_PLAYERS } from './config';
import { cleanName } from './protocol';

export const FRIENDS_PATH = '/api/friends';
/** Of the key in the link for whoever tries this version (#team=…): it opens worlds without the family code, which test copies don't have. Only the fingerprint is here, because the repository is public. */
export const TEAM_PRINT = 'cc263ec9b31096c282780014bb9828a800882ab8e3573fe38e426804910c7554';
/** How many can play in one world at the same time. Becca chose 4 for the alpha. The team's own playtests have more people. Never above MAX_PLAYERS. */
export const MOST_FRIENDS = ALPHA ? 4 : MAX_PLAYERS;
/** All that is different in the rules of a world for friends from the one that everyone shares. Strangers play in these: no test tools, no reset, nothing written down for the team, and nobody who answers live. Whatever changes the game itself never goes here, or a playtest in one says nothing about the other (tests/same-worlds.test.ts). */
export const UNLIKE_SHARED = { testing: false, attempts: undefined, think: undefined, startOver: undefined, bringBack: undefined, most: MOST_FRIENDS } as const;
/** How many can have a character in one world, whether they play or not. */
export const MOST_MEMBERS = 24;
/** A world that nobody has visited for this long is deleted. The privacy text says it too (client/ui/small-print.ts). */
export const UNUSED_DAYS = 180;
/** How many worlds one network can open in a day. */
export const WORLDS_A_DAY = 10;
export const LONGEST_TITLE = 24;

/** Nothing that looks like something else, so that people can read a code aloud. */
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', LONG = 8;
/** Gives that many random bytes, which nobody can foresee. */
type Bytes = (many: number) => Uint8Array;
/** About 850 billion codes, and one network has 20 guesses a minute. */
export function newCode(random: Bytes): string {
  let code = '';
  // Bytes above the last whole round of letters are left out, so that every letter is as likely.
  while (code.length < LONG) for (const n of random(16)) if (n < 248 && code.length < LONG) code += LETTERS[n % LETTERS.length];
  return code;
}
/** What somebody typed or pasted, or null if it can't be a code. */
export function readCode(typed: unknown): string | null {
  if (typeof typed !== 'string' || typed.length > 40) return null;
  const code = typed.toUpperCase().replace(/[\s-]/g, '');
  return code.length === LONG && [...code].every(letter => LETTERS.includes(letter)) ? code : null;
}
export const showCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;

const hex = (bytes: Uint8Array) => [...bytes].map(n => n.toString(16).padStart(2, '0')).join('');
export const newWorldId = (random: Bytes) => hex(random(16)), newSecret = (random: Bytes) => hex(random(32));
export const isWorldId = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{32}$/.test(value);
/** Kept by one browser. It is what makes a character somebody's own. */
export const isSecret = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
export function cleanTitle(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 200) return null;
  const title = value.normalize('NFKC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim();
  return title && [...title].length <= LONGEST_TITLE ? title : null;
}
export { cleanName };

/** make, join and back: for anyone. back: with the key of the host's own link. The rest is for whoever has a character there, and all but `state` only for the host. */
export const FRIENDS_ASKS = ['make', 'join', 'back', 'state', 'key', 'remove', 'again', 'renew', 'difficulty', 'delete'] as const;
export type FriendsAsk = (typeof FRIENDS_ASKS)[number];
/** Why something didn't work. */
export type FriendsNo = 'no-world' | 'name-taken' | 'too-many' | 'wait' | 'not-yours' | 'wrong-link' | 'wrong' | 'outside';
/** What people see of the world they are in. The code is only for its host. */
export interface FriendsState { title: string; host: boolean; code: string | null; difficulty: string; people: { name: string; here: boolean; host: boolean }[] }

/** A name for a new character among friends, without letters that nobody can see. Otherwise a second "Ada" could come in, or someone without any name. Not for names that are saved already: they are kept as they were typed. */
export const seenName = (value: unknown) => typeof value === 'string' ? cleanName(value.replace(/\p{Default_Ignorable_Code_Point}/gu, '')) : null;
