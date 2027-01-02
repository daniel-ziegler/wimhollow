// What was changed about single sounds of a fight in the sound lab (?test=sound, client/ui/sounds/): how loud, how high, how long and so on, and which version of it plays.
// Whatever isn't in TUNES sounds as its code makes it. combat-sounds.ts asks here for every sound, by its key: "swing.moonsliver.0", "hit.moonsliver.0", "element.fire", "body.imp", or what happens, such as "dash" or "wind.imp".
import type { Happening } from '../fight';
import { newestOf, newSounds } from './new-sounds';
import { BORROWED, SCENE_SOUNDS } from './scene-sounds';
import type { Sounding, Source } from './sounds';

/** What a sound is made of: a recording, or for those made in code a tone or noise. */
export type Piece = Source | 'tone' | 'noise';
export interface Tune {
  /** 1 is as it is by itself. */ loud: number; pitch: number; long: number;
  /** How different it is from one time to the next. 1 is the usual, 0 always the same. */ vary: number;
  /** More or less of the low and of the high ones, in decibels. */ bass: number; bright: number;
  /** Where the middle of the sound is, in hertz, so that these two have something to work on. */ middle?: number;
  /** So many milliseconds later. */ late: number;
  /** How loud each thing in it is, if not 1. */ parts: Partial<Record<Piece, number>>;
  /** Which version (sound-takes.ts). '' is the first. */ take: string;
}
export const PLAIN: Tune = { loud: 1, pitch: 1, long: 1, vary: 1, bass: 0, bright: 0, late: 0, parts: {}, take: '' };

/** Approved in the sound lab. */
export const TUNES: Readonly<Record<string, Partial<Tune>>> = {
  // The Golden Thread came with its sounds, and nothing in the game sounded like that before.
  'scene.spool': { take: 'thread' }, 'scene.stitch': { take: 'thread' }, 'scene.tighten': { take: 'thread' }, 'scene.threaded': { take: 'thread' }, 'scene.unwound': { take: 'thread' },
};
/** Sounds that the game didn't have before, and that only the sound lab plays until they are approved. Take a key out once it is. */
export const NEW: ReadonlySet<string> = new Set([...['claw', 'smash', 'rush', 'gathers', 'throws', 'pours', 'bursts', 'great', 'quenched'].map(sound => `wartlock.${sound}`), ...SCENE_SOUNDS.filter(sound => !BORROWED[sound]).map(sound => `scene.${sound}`), 'slash.thistlurk.big', 'sends', 'comes', 'arrives', 'pops'].filter(key => !Object.hasOwn(TUNES, key)));
/** What the sound lab is trying right now. Empty everywhere else. */
export const trying = new Map<string, Tune>();
export const shippedOf = (key: string): Tune => ({ ...PLAIN, ...(Object.hasOwn(TUNES, key) ? TUNES[key] : null) });
export const tuneOf = (key: string): Tune => trying.get(key) ?? (Object.hasOwn(TUNES, key) ? shippedOf(key) : newSounds.on ? newestTune(key) : PLAIN);
/** Kept, because it is asked for with every sound. */
const newest = new Map<string, Tune>();
function newestTune(key: string): Tune { let tune = newest.get(key); if (!tune) newest.set(key, tune = { ...PLAIN, take: newestOf(key) }); return tune; }

/** The key of whatever isn't put together from parts. */
export function keyOf(h: Happening): string {
  switch (h.t) {
    case 'swing': return `swing.${h.weapon}.${h.move}`;
    case 'hit': return `hit.${h.weapon}`;
    case 'thud': return `thud.${h.weapon}.${h.heavy ? 'heavy' : 'light'}`;
    case 'bow': return `bow.${h.does}`;
    case 'boss': case 'crag': case 'wartlock': case 'scene': return `${h.t}.${h.sound}`;
    case 'release': return `release.${h.kind}${h.again ? '.again' : ''}`;
    case 'dash': return h.flit ? 'dash.flit' : 'dash';
    case 'drop': return h.weight === 1 ? 'drop' : 'drop.leg';
    case 'wave': case 'bolt': return `${h.t}.${h.n > (h.t === 'bolt' ? 1 : 0) ? 'large' : 'small'}`;
    case 'pulse': return `pulse.${h.n}`;
    case 'turn': return h.n >= h.of ? 'turn.last' : 'turn';
    case 'lands': return h.n ? 'lands' : 'lands.nobody';
    case 'beaten': return `beaten.${h.kind}`;
    default: return 'kind' in h ? `${h.t}.${h.kind}${'big' in h && h.big ? '.big' : ''}` : h.t;
  }
}
/** The same parts with what was changed about them. `pitch`, `vary` and the length of short recordings are for whoever plays them. A longer sound doesn't begin sooner, because there may be no time before it. */
export const tuned = (parts: readonly Sounding[], { loud, long, parts: each }: Tune): Sounding[] => parts.map(p => ({ ...p, at: p.at < 0 && long > 1 ? p.at : p.at * long, loud: p.loud * loud * (each[p.source] ?? 1), ...('long' in p && { long: p.long * long }) }));
