// All new fight sounds at once, in the game itself: each plays in the version with which the sound lab (?test=sound) begins. The page for combat work (?test=feel) can turn them on, and `&sounds=new` in the address does on any page of the team's, such as a stage or a camp. The game keeps today's until one is in TUNES (tunes.ts).
import { HEARD } from '../ui/sounds/heard';
import { OURS, query } from '../address';

/** offered: this page can turn them on, so it loads all recordings. */
const asked = OURS && query.get('sounds') === 'new';
export const newSounds = { on: asked, offered: asked };
/** The Silver Sword went through the lab first. Moves without a line have the versions below. */
const SWORD: Readonly<Record<string, string>> = { 'swing.moonsliver.0': 'breath', 'hit.moonsliver.1': 'clean' };
/** Which version is the new one. '' is today's, where that is still the better one. */
export const newestOf = (key: string): string => SWORD[key] ?? (key.startsWith('swing.moonsliver.') ? 'silk' : /^hit\.moonsliver\.\d/.test(key) ? 'silver' : Object.hasOwn(HEARD, key) ? HEARD[key]![0] : '');
