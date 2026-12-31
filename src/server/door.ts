// Who gets in. Everyone shares one family code. Typing it once gives that browser a signed pass,
// so the code itself isn't kept in the browser. Changing the code cancels every pass.

import { READER } from '../rules/notes';
import { SPEED_READERS } from '../rules/speeds';

export const MIN_CODE_LENGTH = 12;
const PASS_DAYS = 180, RENEW_DAYS = 7;
const COOKIE = 'wimhollow_pass';
const text = new TextEncoder();

/** False means the code hasn't been set, or is too short to be safe. Then nobody gets in. */
export const codeIsSet = (code: string | undefined): code is string => typeof code === 'string' && code.trim().length >= MIN_CODE_LENGTH;

const tidy = (code: string) => code.normalize('NFKC').trim().toLowerCase().replace(/[\s-]+/g, '-');

async function sign(code: string, message: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', text.encode(`wimhollow:${tidy(code)}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, text.encode(message)));
}
/** Takes the same time wherever the first difference is, so timing gives nothing away. */
function same(a: Uint8Array, b: Uint8Array) {
  let difference = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) difference |= a[i]! ^ (b[i] ?? 0);
  return difference === 0;
}
const hex = (bytes: Uint8Array) => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');

export async function codeMatches(code: string, guess: string): Promise<boolean> {
  return same(await sign(code, 'code'), await sign(guess, 'code'));
}

export async function makePassCookie(code: string, now: number, secure: boolean): Promise<string> {
  const until = Math.floor(now / 1000) + PASS_DAYS * 86400;
  const value = `${until}.${hex(await sign(code, `pass:${until}`))}`;
  return `${COOKIE}=${value}; Path=/; Max-Age=${PASS_DAYS * 86400}; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`;
}

export async function hasPass(code: string, cookies: string | null, now: number): Promise<boolean> {
  const match = new RegExp(`(?:^|;\\s*)${COOKIE}=(\\d{1,12})\\.([0-9a-f]{64})(?:;|$)`).exec(cookies ?? '');
  if (!match || Number(match[1]) * 1000 < now) return false;
  return same(text.encode(hex(await sign(code, `pass:${match[1]}`))), text.encode(match[2]!));
}

/** Whether a pass is more than a few days old, so that it is worth a new one. Ask only about one that hasPass took. */
export const isAging = (cookies: string | null, now: number) => Number(new RegExp(`(?:^|;\\s*)${COOKIE}=(\\d{1,12})\\.`).exec(cookies ?? '')?.[1] ?? 0) * 1000 < now + (PASS_DAYS - RENEW_DAYS) * 86400_000;

const NOTE_PASS_DAYS = 60;
/** Lets one test copy write comments here, and nothing else. Only whoever is inside gets one, and a new family code cancels it like every pass. */
export async function makeNotePass(code: string, copy: string, now: number): Promise<string> {
  const until = Math.floor(now / 1000) + NOTE_PASS_DAYS * 86400;
  return `${until}.${hex(await sign(code, `note:${copy}:${until}`))}`;
}
/** header: "Authorization: Bearer <note pass>". */
export async function hasNotePass(code: string, copy: string, header: string | null, now: number): Promise<boolean> {
  const match = /^Bearer (\d{1,12})\.([0-9a-f]{64})$/.exec(header ?? '');
  if (!match || Number(match[1]) * 1000 < now) return false;
  return same(text.encode(hex(await sign(code, `note:${copy}:${match[1]}`))), text.encode(match[2]!));
}

/** Whether a request brings the key that reads notes: "Authorization: Bearer <key>". */
export const readsNotes = (header: string | null) => bringsKey(header, [READER]);
/** Whether it brings a key that reads everyone's frame rates. The one for notes does that too. */
export const readsSpeeds = (header: string | null) => bringsKey(header, [READER, ...SPEED_READERS]);
async function bringsKey(header: string | null, fingerprints: readonly string[]): Promise<boolean> {
  const key = /^Bearer ([0-9a-f]{64})$/.exec(header ?? '')?.[1];
  if (key === undefined) return false;
  const print = text.encode(hex(new Uint8Array(await crypto.subtle.digest('SHA-256', text.encode(key)))));
  return fingerprints.some(known => same(print, text.encode(known)));
}
/** Whether this is the key with that fingerprint. */
export const isKey = async (key: string, print: string): Promise<boolean> => same(text.encode(hex(new Uint8Array(await crypto.subtle.digest('SHA-256', text.encode(key))))), text.encode(print));
