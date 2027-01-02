// The four songs of the Moonwood Harp. Its right click goes on to the next one, and whoever a note comes to feels the one that is played. Enemies that it comes to feel the opposite: they walk or attack slower, or a hit does them more harm. The Healing Song does nothing to enemies, but whoever plays it heals more with everything. The first right click after Shift plays it for everyone around, much stronger, for a moment.
// Browser and server both read this: people walk faster to the Running Song, which both have to know.
export type SongId = 'run' | 'dance' | 'guard' | 'heal';
/** much: how much faster they walk or attack, how much less harm a hit does them, or how much more every healing gives them, as a part. strong: the same after Shift. foes and foesStrong: how much slower enemies walk or attack, or how much more harm a hit does them. */
export interface Song { readonly id: SongId; readonly name: string; readonly much: number; readonly strong: number; readonly foes: number; readonly foesStrong: number }
export const SONGS: readonly Song[] = [
  { id: 'run', name: 'Running Song', much: 0.15, strong: 0.4, foes: 0.15, foesStrong: 0.4 },
  { id: 'dance', name: 'Dancing Song', much: 0.13, strong: 0.35, foes: 0.1, foesStrong: 0.3 },
  { id: 'guard', name: 'Guarding Song', much: 0.12, strong: 0.3, foes: 0.06, foesStrong: 0.15 },
  { id: 'heal', name: 'Healing Song', much: 0.2, strong: 0.5, foes: 0, foesStrong: 0 },
];
/** How much more whoever plays the Healing Song heals, with everything they have, as a part. */
export const HEALS_MORE = 0.5;
/** Which one it is, by its place in the list. */
export const HEALING = 3;
/** lasts: for how long somebody feels a song after a note came to them, in milliseconds. rests: for how long nobody can change their song once its first note is out. Until that note they change it as often as they like. chorus: what the right click after Shift does: for how long it is strong, for everyone how near, in tiles, and what it heals. */
export const SONG = { lasts: 5000, rests: 2000, chorus: { lasts: 4000, reach: 8, heals: 12 } } as const;
export const isSong = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < SONGS.length;
/** What somebody feels of one song: until when, and until when it is strong. */
export interface Felt { until: number; strong: number }
export const feltNow = (song: number, felt: Felt | undefined, now: number): number => (!felt || felt.until <= now ? 0 : felt.strong > now ? SONGS[song]!.strong : SONGS[song]!.much);
/** The same for an enemy. */
export const weighsNow = (song: number, felt: Felt | undefined, now: number): number => (!felt || felt.until <= now ? 0 : felt.strong > now ? SONGS[song]!.foesStrong : SONGS[song]!.foes);
