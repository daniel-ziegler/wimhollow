// The fight sounds one at a time, on the page for combat (/?test=feel), the most frequent first. Tobias heard all of them at once on 31 December 2026 and wants to say something about each: "Maybe I will have to go through these one at a time".
// Each is an ordinary entry with the usual comment box, in a fight with one enemy or a few, where only the sounds are heard that it is about (`hears`). The first is /?test=sound-moonsliver, and “Next” goes on from there.
// When a sound changed after a comment, count the `round` of its entry up and say what is new. Sliders and more versions of each sound are in the sound lab (/?test=sound).
import { ALPHA } from '../rules/alpha';
import type { Fresh } from './fresh';

const GEAR = (weapon: string) => `${weapon},-,yellow_pendant,leather_boots`;
/** hears: the keys of the sounds (keyOf in makings/tunes.ts), as a pattern for the whole key. */
const sound = (id: string, name: string, line: string, hears: string, more: Partial<Fresh> = {}): Fresh => ({
  id: `sound-${id}`, name: `Sound: ${name}`, line: `${line} Everything else is silent.`, by: 'Tobias', sounds: true, hears, feel: GEAR('moonsliver'), fight: 'imp.veteran', from: 'late', tests: 'done',
  about: 'You only hear this one here. New in this round: nothing rings or plays a note any more, so that many blows at once don’t turn into a melody. It should sound like what it is, such as steel, wood, cloth or breath. Under “New fight sounds” at the left you can compare it with today’s sound, or hear everything again. Useful to hear: what does it sound like to you, and what should it sound like? The normal game keeps today’s sounds until you like the new ones.', ...more,
});
/** What the four say that were made anew after Tobias's answers. */
const again = (what: string): Partial<Fresh> => ({ round: 2, about: `${what} Under “New fight sounds” at the left you can compare it with today’s sound, or hear the whole fight. Useful to hear: what does it sound like to you, and what should it sound like? The normal game keeps today’s sounds until you like the new ones.` });
/** A weapon: its swings, its blows, and whatever else its attacks make. */
const weapon = (id: string, name: string, more = '') => sound(id, name, 'Hold left click for the whole combo, then PRESS.', `(swing|hit|thud)\\.${id}\\..+${more}`, { feel: GEAR(id) });

export const FRESH_SOUNDS: readonly Fresh[] = ALPHA ? [] : [
  { ...weapon('moonsliver', 'Silver Sword'), ...again('New in this round: only the hits. Each is now one whole sound: a sharp cut, a thump, and a few leaves of what it hits. The last one of the combo is much heavier. The swings stay as they were.') },
  sound('beaten', 'An enemy falls', 'Knock the imps over, one after the other. They come again.', 'beaten\\..+|drop|tuft', { fight: 'imp*3', ...again('New in this round: every enemy falls with a sound of its own, on top of a soft thud. At the right, under Enemies, you can call any other one and knock it over.') }),
  sound('imp', 'The imp', 'Don’t fight. Let it come, and hear it warn you and strike.', '(?!beaten)[a-z]+\\.imp', { fight: 'imp', ...again('New in this round: the imp has a new voice. It snarls while it winds up, you hear its claw as it strikes, and it sniffs at you after it hit you.') }),
  sound('hurt', 'You are hurt', 'Let the imps hit you.', 'bit|fell|flop', { fight: 'imp*2', ...again('New in this round: a soft blow, and right after it a really light grunt.') }),
  sound('dash', 'Your dash', 'Dash past the imp, again and again.', 'dash'),
  weapon('thorn_sword', 'Wooden Sword'),
  weapon('silver_shield', 'Silver Shield', '|thrown|turned|shield-caught|block'),
  weapon('edelweiss_spear', 'Silver Spear', '|feather'),
  weapon('storm_staff', 'Silver Staff', '|shot|lands'),
  weapon('nightglass_daggers', 'Nightglass Daggers', '|scene\\.(nick|fling)'),
  sound('fire', 'Fire on your weapon', 'Hold left click. You only hear what Fire adds to each blow.', 'element\\.fire', { feel: `${GEAR('moonsliver')},fire.weapon` }),
  sound('lightning', 'Lightning on your weapon', 'Hold left click. You only hear what Lightning adds to each blow.', 'element\\.lightning', { feel: `${GEAR('moonsliver')},lightning.weapon` }),
  sound('life', 'Life on your weapon', 'Hold left click. You only hear what Life adds to each blow.', 'element\\.life', { feel: `${GEAR('moonsliver')},life.weapon` }),
  sound('wind', 'Wind on your weapon', 'Hold left click. You only hear what Wind adds to each blow.', 'element\\.wind', { feel: `${GEAR('moonsliver')},wind.weapon` }),
  sound('shadow', 'Shadow on your weapon', 'Hold left click. You only hear what Shadow adds to each blow.', 'element\\.shadow', { feel: `${GEAR('moonsliver')},shadow.weapon` }),
  sound('radiance', 'Radiance on your weapon', 'Hold left click. You only hear what Radiance adds to each blow.', 'element\\.radiance', { feel: `${GEAR('moonsliver')},radiance.weapon` }),
  sound('shift', 'What Shift does', 'Press Shift, wait until it is ready again, and press it once more.', 'release\\..+|shot'),
  sound('healed', 'You are healed', 'Hold left click on the imp. The last blow of each combo heals you.', 'healed', { feel: `${GEAR('harvest_sickle')},life.weapon` }),
  weapon('frostfang', 'Silver Greatsword', '|turn.*'),
  weapon('nightglass_halberd', 'Nightglass Halberd', '|scooped|crashed|slam'),
  weapon('bellringer', 'Silver Hammer', '|toll|slam'),
  weapon('nightglass_shield', 'Nightglass Shield', '|cracks|lets-out|sends|comes|pops|slam'),
  weapon('ramhorn_bow', 'Silver Bow', '|bow\\..+'),
  weapon('emberwood_crossbow', 'Rose Quartz Crossbow', '|bow\\..+'),
  weapon('emberwood_greatbow', 'Emberwood Greatbow', '|bow\\..+'),
  { ...weapon('moonwood_lantern', 'Moonwood Harp', '|hop|song|chorus'), round: 3, line: 'Hold left click for the notes, then PRESS for the next song. Press Shift and PRESS again for the strong one. Everything else is silent.', about: 'You only hear the harp here. New in this round: just one sound for each strum, played on the strings of a real harp. Each song has a chord of its own, bright for walking, tense for attacks, and low and calm for the shield. The third, big strum is a little louder, and the bounces are silent. Useful to hear: does the strum stay pleasant when you hold left click for a long time, and do the three chords fit their songs?' },
  weapon('cloud_staff', 'Silver Wand', '|wave\\..+'),
  weapon('bloom_staff', 'Wooden Staff', '|pulse\\..+'),
  weapon('greatsword', 'Wooden Greatsword', '|scooped|crashed|slam'),
  weapon('acorn_maul', 'Thistle Hammer', '|scooped|crashed|slam'),
  weapon('harvest_sickle', 'Wooden Sickle', '|caught|thrown'),
  weapon('acorn_shield', 'Acorn Shield', '|thrown|turned|shield-caught|block'),
  weapon('willow_bow', 'Wooden Bow', '|bow\\..+'),
];
