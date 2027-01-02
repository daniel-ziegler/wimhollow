// The four songs of the Moonwood Harp as this browser knows them: what everyone plays, who feels which song, and how each looks and sounds. The rules are in rules/songs.ts and rules/features/harp.ts.
// The notes in the world, the sign beside the weapon and the ones by your health are all drawn from `SONG_LOOKS`.
import type { HarpNews } from '../rules/features/harp';
import { moveIn } from '../rules/features/combat';
import { feltNow, SONG, SONGS, type Felt } from '../rules/songs';
import { fightOf, msOf, type Swing } from './fight';
import type { Game } from './game';

const INK = '#1d1830';
/** color: of its note. pale: the light on it, and deep: its shade. note: its shape, in a square of 48. sign: what the song does for friends, a boot with a wing, a sword, a shield or a heart with a cross, in the same square, with holes where two parts overlap. broken: the same for enemies, a boot, a sword and a shield that broke. The Healing Song does nothing to them. tilt: how far both lean, in degrees. */
export interface SongLook { readonly color: string; readonly pale: string; readonly deep: string; readonly note: string; readonly sign: string; readonly broken: string; readonly tilt: number }
export const SONG_LOOKS: readonly SongLook[] = [
  {
    color: '#5cc4ff', pale: '#dff5ff', deep: '#2467a8', note: 'M26 5V35A9 7 0 1 1 21.5 29V5ZM22 5H26C27 14 40 16 36 30 33 23 28 21 24 20Z', tilt: 0,
    sign: 'M21 7H34V23C35 28 45 28 46 35V41H20C22 34 21 28 21 24ZM17 9C12 3 5 2 0 3 1 8 4 11 7 12 5 12 4 12 2 13 4 18 7 20 10 20 9 21 8 21 7 22 9 26 13 28 17 27Z',
    broken: 'M15 2H31V15L26 21 21 14 15 19ZM15 25 21 20 26 27 31 21C33 28 44 28 45 36V43H15Z',
  },
  {
    color: '#ff7fb2', pale: '#ffe3ee', deep: '#a53468', note: 'M14 10 41 5V31A7.5 6 0 1 1 36.5 26V14.5L18.5 18V36A7.5 6 0 1 1 14 31Z', tilt: 38,
    sign: 'M24 0 30 8V29H38V34.5H27.5V46H20.5V34.5H10V29H18V8Z',
    broken: 'M18 17 23 21 30 15V29H38V34.5H27.5V46H20.5V34.5H10V29H18ZM31-4 37 4V9L30 14 25 10V4Z',
  },
  {
    color: '#ffc247', pale: '#fff1c4', deep: '#9a5d12', note: 'M32 4V34A11.5 9 0 1 1 26 26.5V4Z', tilt: 0,
    sign: 'M24 2C29 6 36 8 43 8V23C43 34 35 42 24 46 13 42 5 34 5 23V8C12 8 19 6 24 2ZM24 9V38.5C32 35 37 30 37 23V13.5C32 13 28 11.5 24 9Z',
    broken: 'M20 3C16 6 10 8 3 8V23C3 33 9 40 18 44L15 34 21 27 15 18ZM28 3C32 6 38 8 45 8V23C45 33 38 41 27 45L23 35 29 27 23 18Z',
  },
  {
    color: '#63dc83', pale: '#e0ffe6', deep: '#1f7a45', note: 'M37 4V31C37 38 28 42 21 46 15 41 8 36 9 30 10 24 18 23 21 28 24 24 29 23 32 26V4Z', tilt: 0,
    sign: 'M24 44C12 36 2 28 2 17 2 9 8 4 14 4 18 4 22 6 24 10 26 6 30 4 34 4 40 4 46 9 46 17 46 28 36 36 24 44ZM20.5 13V19.5H14V26.5H20.5V33H27.5V26.5H34V19.5H27.5V13Z',
    broken: 'M22 42C11 34 2 27 2 17 2 9 8 4 14 4 18 4 21 6 23 9L18 18 26 25 20 33ZM27 41C37 34 46 27 46 17 46 9 40 4 34 4 31 4 28 5 26 8L22 17 30 24 24 33Z',
  },
];
const signArt = (song: number, size: number) => { const { sign, tilt, pale, color } = SONG_LOOKS[song]!; return `<g transform="translate(24 24) rotate(${tilt}) scale(${size}) translate(-24 -24)"><path d="${sign}" fill="#fff" fill-rule="evenodd" stroke="${pale}" stroke-width="2" stroke-linejoin="round" paint-order="stroke" style="filter:drop-shadow(0 0 5px ${color}) drop-shadow(0 0 2px ${color})"/></g>`; };
const rays = Array.from({ length: 10 }, (_, i) => `<path d="M24 24 20 -1H28Z" transform="rotate(${i * 36} 24 24)"/>`).join('');
/** What a song does, on a disc of night with the light of the song in it, and its note beside it. ready: the next right click is the strong one. */
export function songArt(song: number, ready = false): string {
  const { color, deep, pale, note } = SONG_LOOKS[song]!, fill = `url(#song-light-${song})`;
  const back = ready ? `<g fill="${color}" stroke="${pale}" stroke-width="1.2" stroke-linejoin="round">${rays}</g><circle cx="24" cy="24" r="18" fill="${fill}" stroke="${pale}" stroke-width="1.8"/>` : `<circle cx="24" cy="24" r="21" fill="${fill}" stroke="${pale}" stroke-width="2.2"/>`;
  const light = `<defs><radialGradient id="song-light-${song}" cy=".42" r=".62"><stop offset="0" stop-color="${color}"/><stop offset=".55" stop-color="${deep}"/><stop offset="1" stop-color="${INK}"/></radialGradient></defs>`;
  const small = `<g transform="translate(31 28) scale(.42)"><path d="${note}" fill="${pale}" stroke="${INK}" stroke-width="7" stroke-linejoin="round" paint-order="stroke"/></g>`;
  return light + `<g style="filter:drop-shadow(0 0 2.5px ${color})">${back}</g>` + signArt(song, ready ? 0.56 : 0.66) + small;
}

/** The same as a small round sign that is still read over a friend's head: what the song does, and around it a ring that runs out with it (`--left`, from 1 to 0, in harp.css). */
export function songChip(song: number): string {
  const { color, deep, sign, tilt } = SONG_LOOKS[song]!;
  return `<svg viewBox="0 0 48 48" aria-hidden="true" style="--song:${color}"><circle cx="24" cy="24" r="23" fill="${INK}"/><circle cx="24" cy="24" r="16" fill="${deep}"/><circle class="left" cx="24" cy="24" r="19" pathLength="1" transform="rotate(-90 24 24)"/><path transform="translate(24 24) rotate(${tilt}) scale(.56) translate(-24 -24)" d="${sign}" fill="#fff" fill-rule="evenodd"/></svg>`;
}

interface Playing { song: number; ready: boolean }
/** every: how long it lasted when it began, for how much of that is left. */
interface Heard extends Felt { every: number }
interface Songs { /** The song that you asked for last. Until the rules have surely answered, an answer to an earlier press doesn't take you back to that one. */ asked: { song: number; until: number } | null; /** Which song your last note was of, and until when you have to stay on it. */ stays: { song: number; until: number }; /** The swing whose note set off last. */ noted: Swing | null; plays: Map<number, Playing>; feels: Map<number, Map<number, Heard>> }
const all = new WeakMap<Game, Songs>();
const songsOf = (game: Game): Songs => all.get(game) ?? all.set(game, { asked: null, stays: { song: -1, until: 0 }, noted: null, plays: new Map(), feels: new Map() }).get(game)!;
const FIRST: Playing = { song: 0, ready: false };
/** What somebody plays, and whether their next right click is the strong one. */
export const playsNow = (game: Game, who = game.you): Playing => songsOf(game).plays.get(who) ?? FIRST;
/** What somebody feels of each song right now, 0 for nothing, and whether it is the strong one. */
export const feelsNow = (game: Game, who: number, now: number): { song: number; much: number; strong: boolean; left: number; part: number }[] => [...songsOf(game).feels.get(who) ?? []].filter(([, f]) => f.until > now).map(([song, f]) => ({ song, much: feltNow(song, f, now), strong: f.strong > now, left: f.until - now, part: Math.min(1, (f.until - now) / f.every) })).sort((a, b) => a.song - b.song);
export const whoFeels = (game: Game): Iterable<number> => songsOf(game).feels.keys();

/** You ask for a song. People may press again and again, quicker than the answers come. */
export const asksFor = (game: Game, song: number) => { songsOf(game).asked = { song, until: performance.now() + 1500 }; };
/** The song that somebody plays by this news. */
export const songIn = (game: Game, m: HarpNews & { t: 'plays' }): number => { const { asked } = songsOf(game); return m.who === game.you && !m.no && asked && performance.now() < asked.until ? asked.song : m.song; };
export function hearSongs(game: Game, m: HarpNews) {
  const { plays, feels } = songsOf(game), now = performance.now();
  if (m.t === 'plays') { plays.set(m.who, { song: songIn(game, m), ready: m.ready }); 
    // You see your own notes set off first, so the rules only have a say in it when they say no, or as you come back.
    if (m.who === game.you && m.rests && (m.no || songsOf(game).stays.song < 0)) songsOf(game).stays = { song: m.song, until: now + m.rests };
    if (m.no && m.who === game.you) songsOf(game).asked = null;
  }
  else if (m.t === 'feels') {
    const of = feels.get(m.who) ?? feels.set(m.who, new Map()).get(m.who)!;
    if (m.ms) of.set(m.song, { until: now + m.ms, strong: now + m.strong, every: Math.max(SONG.lasts, m.ms) }); else of.delete(m.song);
  }
}
export const forgetSongs = (game: Game) => { all.delete(game); };
/** You walk faster to the Running Song on this side too. Call for each picture. */
export function keepPace(game: Game) {
  const { hastes } = game.land, much = feltNow(0, songsOf(game).feels.get(game.you)?.get(0), performance.now());
  if (much) hastes.set(game.position, 1 + much); else hastes.clear();
}
/** For how long you still have to stay on your song, in milliseconds. Call for each picture too: it sees your notes set off, and the first one of another song than before keeps you on it, as in the rules. */
export function restsFor(game: Game, now: number): number {
  const own = songsOf(game), s = fightOf(game).swings.get(game.you), { song } = playsNow(game);
  if (s?.weapon === 'moonwood_lantern' && own.noted !== s) {
    const late = msOf(s, now) - moveIn(s.weapon, s.move).contact;
    if (late >= 0) { own.noted = s; if (own.stays.song !== song) own.stays = { song, until: now + SONG.rests - late }; }
  }
  return Math.max(0, own.stays.until - now);
}
export const nextSong = (song: number) => (song + 1) % SONGS.length;
