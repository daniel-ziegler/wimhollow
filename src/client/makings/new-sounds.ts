// All new fight sounds at once, in the game itself: each plays in the version with which the sound lab (?test=sound) begins. The page for combat work (?test=feel) can turn them on, and `&sounds=new` in the address does on any page of the team's, such as a stage or a camp. The game keeps today's until one is in TUNES (tunes.ts).
import { DRY } from './dry-sounds';
import { OWN, YELPS } from './own-sounds';
import { HEARD } from '../ui/sounds/heard';
import { OURS, query } from '../address';

/** offered: this page can turn them on, so it loads all recordings. */
const asked = OURS && query.get('sounds') === 'new';
/** only: the keys that are heard, for whoever goes through them one at a time (client/fresh-sounds.ts). */
export const newSounds: { on: boolean; offered: boolean; only: RegExp | null } = { on: asked, offered: asked, only: null };
/** The Silver Sword went through the lab first, and Tobias approved the first two swings. The blows are in their third round, after "something's wrong" with the second. Moves without a line have the versions below. */
const SWORD: Readonly<Record<string, string>> = { 'swing.moonsliver.0': 'breath', 'thud.moonsliver.heavy': 'clean' };
/** Which version is the new one. '' is today's, where that is still the better one. */
export const newestOf = (key: string): string => SWORD[key] ?? (key.startsWith('swing.moonsliver.') ? 'silk' : /^hit\.moonsliver\./.test(key) ? 'cut' : Object.hasOwn(OWN, key) || Object.hasOwn(YELPS, key) ? 'own' : Object.hasOwn(DRY, key) ? 'dry' : Object.hasOwn(HEARD, key) ? HEARD[key]![0] : '');
