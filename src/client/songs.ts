// The three songs of the Moonwood Harp as this browser knows them: what everyone plays, who feels which song, and how each looks and sounds. The rules are in rules/songs.ts and rules/features/harp.ts.
// The notes in the world, the sign beside the weapon and the ones by your health are all drawn from `SONG_LOOKS`.
import type { HarpNews } from '../rules/features/harp';
import { feltNow, SONGS, type Felt } from '../rules/songs';
import type { Game } from './game';

const INK = '#1d1830';
/** color: of its note. pale: the light on it, and deep: its shade. note: its shape, in a square of 48. base: its lowest tone, in hertz. tune: the tones that its notes play one after the other, in half steps above that. Each is a little melody of its own that goes round, so people hear which song it is without looking. */
export interface SongLook { readonly color: string; readonly pale: string; readonly deep: string; readonly note: string; readonly base: number; readonly tune: readonly number[] }
export const SONG_LOOKS: readonly SongLook[] = [
  { color: '#5cc4ff', pale: '#dff5ff', deep: '#2467a8', note: 'M26 5V35A9 7 0 1 1 21.5 29V5ZM22 5H26C27 14 40 16 36 30 33 23 28 21 24 20Z', base: 392, tune: [0, 4, 7, 12, 9, 12, 14, 16, 12, 9, 7, 4] },
  { color: '#ff7fb2', pale: '#ffe3ee', deep: '#a53468', note: 'M14 10 41 5V31A7.5 6 0 1 1 36.5 26V14.5L18.5 18V36A7.5 6 0 1 1 14 31Z', base: 330, tune: [0, 7, 3, 10, 7, 12, 10, 7, 5, 8, 12, 3] },
  { color: '#ffc247', pale: '#fff1c4', deep: '#9a5d12', note: 'M32 4V34A11.5 9 0 1 1 26 26.5V4Z', base: 196, tune: [0, 7, 12, 7, 5, 9, 12, 9, 7, 11, 14, 7] },
];
/** Somebody's note, however often it came around. */
export const toneOf = (song: number, n: number): number => { const { base, tune } = SONG_LOOKS[song]!; return base * 2 ** (tune[n % tune.length]! / 12); };

const line = (d: string) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`;
const noteArt = (song: number, at = '') => { const { note, pale, color } = SONG_LOOKS[song]!; return `<g transform="${at}"><path d="${note}" fill="#fff" stroke="${pale}" stroke-width="2.5" stroke-linejoin="round" paint-order="stroke" style="filter:drop-shadow(0 0 5px ${color}) drop-shadow(0 0 2px ${color})"/></g>`; };
const rays = Array.from({ length: 10 }, (_, i) => `<path d="M24 24 20 -1H28Z" transform="rotate(${i * 36} 24 24)"/>`).join('');
/** The note of a song and what it does: lines of someone who runs, blades to both sides, or a shield behind it. ready: the next right click is the strong one. */
export function songArt(song: number, ready = false): string {
  const { color, deep, pale } = SONG_LOOKS[song]!, fill = `url(#song-light-${song})`;
  const back = ready ? `<g fill="${color}" stroke="${pale}" stroke-width="1.2" stroke-linejoin="round">${rays}</g><circle cx="24" cy="24" r="16.5" fill="${fill}" stroke="${pale}" stroke-width="1.8"/>` : song === 2 ? `<path d="M24 2 44 8V24C44 36 34 43 24 47 14 43 4 36 4 24V8Z" fill="${fill}" stroke="${pale}" stroke-width="2.2" stroke-linejoin="round"/>` : `<circle cx="${song ? 24 : 28}" cy="24" r="19" fill="${fill}" stroke="${pale}" stroke-width="2.2"/>`;
  const more = ready ? '' : song === 0 ? line('M1 14H11M-1 24H8M1 34H11') : song === 1 ? line('M2 12C-2 20-2 28 2 36M46 12C50 20 50 28 46 36') : '';
  // A disc of night with the light of the song in it.
  const light = `<defs><radialGradient id="song-light-${song}" cy=".42" r=".62"><stop offset="0" stop-color="${color}"/><stop offset=".55" stop-color="${deep}"/><stop offset="1" stop-color="${INK}"/></radialGradient></defs>`;
  return light + `<g style="filter:drop-shadow(0 0 2.5px ${color})">${back}</g>` + more + noteArt(song, ready ? 'translate(9.6 9.6) scale(.6)' : song === 0 ? 'translate(12.5 8.5) scale(.62)' : 'translate(8.6 9) scale(.64)');
}

interface Playing { song: number; ready: boolean }
interface Songs { plays: Map<number, Playing>; feels: Map<number, Map<number, Felt>> }
const all = new WeakMap<Game, Songs>();
const songsOf = (game: Game): Songs => all.get(game) ?? all.set(game, { plays: new Map(), feels: new Map() }).get(game)!;
const FIRST: Playing = { song: 0, ready: false };
/** What somebody plays, and whether their next right click is the strong one. */
export const playsNow = (game: Game, who = game.you): Playing => songsOf(game).plays.get(who) ?? FIRST;
/** What somebody feels of each song right now, 0 for nothing, and whether it is the strong one. */
export const feelsNow = (game: Game, who: number, now: number): { song: number; much: number; strong: boolean; left: number }[] => [...songsOf(game).feels.get(who) ?? []].filter(([, f]) => f.until > now).map(([song, f]) => ({ song, much: feltNow(song, f, now), strong: f.strong > now, left: f.until - now }));
export const whoFeels = (game: Game): Iterable<number> => songsOf(game).feels.keys();

export function hearSongs(game: Game, m: HarpNews) {
  const { plays, feels } = songsOf(game), now = performance.now();
  if (m.t === 'plays') plays.set(m.who, { song: m.song, ready: m.ready });
  else if (m.t === 'feels') {
    const of = feels.get(m.who) ?? feels.set(m.who, new Map()).get(m.who)!;
    if (m.ms) of.set(m.song, { until: now + m.ms, strong: now + m.strong }); else of.delete(m.song);
  }
}
export const forgetSongs = (game: Game) => { all.delete(game); };
/** You walk faster to the Running Song on this side too. Call for each picture. */
export function keepPace(game: Game) {
  const { hastes } = game.land, much = feltNow(0, songsOf(game).feels.get(game.you)?.get(0), performance.now());
  if (much) hastes.set(game.position, 1 + much); else hastes.clear();
}
export const nextSong = (song: number) => (song + 1) % SONGS.length;
