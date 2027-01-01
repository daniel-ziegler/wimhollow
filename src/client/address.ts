// What the address asks for. A page made with "npm run try" has it built in, and ?test=knives stands for a whole situation from test-links.ts.
import { ALPHA } from '../rules/alpha';
import { isLone } from '../rules/lone-worlds';
import { ADVENTURES, HOME, isSharedWorld, isWorldName, type WorldName } from '../rules/lands';
import { takesNotes } from '../rules/notes';
import { SPIRIT } from '../rules/spirit';
import { AHEAD, FRESH_CAMPS } from './fresh-camps';
import { FRESH_REST } from './fresh-rest';
import { FRESH_SCREENS } from './fresh-screens';
import { FRESH_TONIGHT } from './fresh-tonight';
import { TEST_LINKS } from './test-links';

const typed = new URLSearchParams(__TRY__ || __LINK__ || location.search);
// The Snufferer's old link opens the boss that took its place.
if (typed.get('test') === 'snufferer') typed.set('test', 'pandragon');
/** Shorter lists that work like the one for everything else: /?test=screens for windows and menus alone, and /?test=tonight for what one night brought. */
const SHORT = { screens: FRESH_SCREENS, tonight: FRESH_TONIGHT }, named = typed.get('test'), short = named === 'screens' || named === 'tonight' ? named : null;
/** What this browser has answered of all lists, as ui/answered.ts keeps it. */
const answers = (): string[] => { try { return JSON.parse(localStorage.getItem('wimhollow-tests-answered') ?? '[]') as string[]; } catch { return []; } };
function restOf(): (typeof FRESH_REST)[number] | null {
  const test = typed.get('test');
  if (__TRY__ || ALPHA || typed.has('alpha') || test === null) return null;
  const done = answers(), waits = (f: { readonly id: string; readonly round?: number; readonly old?: true }) => !f.old && !done.some(d => d.startsWith(`${f.id} `) && Number(d.slice(f.id.length + 1)) >= (f.round ?? 0));
  // The camps stand first in the list for combat, so its plain link opens one of them while any waits, unless something of the usual page comes before them.
  if (short) return SHORT[short].find(f => f.id === typed.get('item')) ?? SHORT[short].find(waits) ?? SHORT[short][0] ?? null;
  if (test !== 'rest') return FRESH_CAMPS.find(f => f.id === test) ?? (test === 'feel' && typed.size === 1 && !AHEAD.some(waits) ? FRESH_CAMPS.find(waits) ?? null : null);
  return [...FRESH_REST, ...FRESH_CAMPS].find(f => f.id === typed.get('item')) ?? FRESH_REST.find(waits) ?? FRESH_REST.find(f => !f.old) ?? null;
}
const rest = restOf();
/** The line of fresh-rest.ts, fresh-screens.ts, fresh-tonight.ts or fresh-camps.ts that this page is about, or null everywhere else. The page is then exactly what that line opens, with the bar of the list at the top. */
export const REST: string | null = rest?.id ?? null;
/** Whether that is a camp, which belongs to the list for combat. */
export const IN_COMBAT = !!rest && !short && FRESH_CAMPS.includes(rest);
/** Which of the shorter lists it belongs to, if any. */
export const IN_SHORT = rest && short;
/** Whether it is about a window, so that the bar stays while that is open. */
export const ON_WINDOW = !!rest && FRESH_SCREENS.some(f => f.id === rest.id);
const said = rest ? new URLSearchParams([...new URLSearchParams(rest.opens), ...[...typed].filter(([key]) => key !== 'test' && key !== 'item')]) : typed;
/** Whether this page is the alpha, or shows what it is like: ?alpha at any address of the game. */
export const AS_ALPHA = ALPHA || (!__TRY__ && said.has('alpha'));
/** All that an address may say in the alpha. `solo` opens a save of this browser again after a reload, and `friends` a world on the server. `skip`, only outside the alpha itself, leaves out Wim's call and the choice of a look, for trying what comes after. Whatever else someone types there, such as ?dev or ?test, does nothing. */
const IN_ALPHA = ['alpha', 'solo', 'friends', ...(ALPHA ? [] : ['skip'])];
const given = AS_ALPHA ? new URLSearchParams([...said].filter(([key]) => IN_ALPHA.includes(key))) : said;
/** The speed check for anyone, which plays by itself: ?speedtest (ui/speed-check.ts). It shows the game as players have it. */
export const CHECKS_SPEED = !__TRY__ && !AS_ALPHA && given.has('speedtest');
/** Whether this page has what only the team uses: notes, the menus that jump around, the whole map. On the prototype, test copies and pages made for trying, but not on the live game or in the alpha. */
export const OURS = !AS_ALPHA && !CHECKS_SPEED && takesNotes(__TRY__ ? '' : location.hostname);
/** Which look of the mouse's arrow the team tries (cursor.ts): ?cursor=sword or ?cursor=spirit. */
export const CURSOR = (OURS && given.get('cursor')) || 'arrow';
/** Whether the team's page looks for moments in which the world goes dark (view/dark.ts): ?dark. */
export const WATCHES_DARK = OURS && given.has('dark');
/** The situation that this page opens in, or null in the ordinary game. '' is one that the address describes by itself. */
export const TEST: string | null = __TRY__ ? null : given.get('test');
/** Which puzzle that stage begins beside instead, asleep and nearly solved: ?stage=cave&puzzle=cairns1. */
export const PUZZLE: string | null = given.get('puzzle');
/** The stage of the game that this page begins at (rules/features/stages.ts), with a menu of all of them: ?stages, or ?stage=canoe. null everywhere else. '' is the first. */
export const STAGE: string | null = !__TRY__ && TEST === null && (given.has('stages') || given.has('stage')) ? given.get('stage') ?? '' : null;
/** The world for friends that this page opens (friends.ts): ?friends=its-id. null everywhere else. */
export const FRIENDS: string | null = AS_ALPHA && TEST === null && STAGE === null ? given.get('friends') : null;
/** Whoever tries something in a saved world goes straight into it: ?alpha&skip. */
export const SKIPS = !ALPHA && AS_ALPHA && given.has('skip');
/** The world of one's own that this page opens, which this browser keeps (solo/): ?solo=its-id. '' is the last one played. null everywhere else, and wherever nothing may be saved. */
export const SOLO: string | null = !__TRY__ && TEST === null && STAGE === null && FRIENDS === null && !given.has('alone') ? given.get('solo') : null;
/** This page opens at the front screen of the alpha (ui/front.ts), where people choose which world of theirs that is. */
export const FRONT = AS_ALPHA && TEST === null && STAGE === null && !given.has('alone') && SOLO === null && FRIENDS === null;
/** Either way it plays a world that people made for themselves, alone or with friends. */
export const KEEPS = SOLO !== null || FRONT || FRIENDS !== null;
/** Where the front screen is. */
export const START = AS_ALPHA && !ALPHA ? `/?alpha${SKIPS ? '&skip' : ''}` : '/';
/** The main menu as seen from any other page. */
export const MAIN_MENU = ALPHA ? '/' : '/?alpha';
function whole(): URLSearchParams {
  // The real game in every other way, but always in this page only.
  if (STAGE !== null) { const all = new URLSearchParams(given); all.set('world', STAGE.startsWith('camp-') ? 'camped' : HOME); all.set('alone', ''); return all; }
  if (CHECKS_SPEED) return new URLSearchParams({ world: given.get('world') ?? HOME, time: 'day', alone: '', speedtest: given.get('speedtest') ?? '' });
  if (TEST === null) return given;
  // Whatever the address says itself goes before what the link stands for.
  const all = new URLSearchParams({ world: 'meadow', time: 'day' });
  for (const [key, value] of [...new URLSearchParams(Object.hasOwn(TEST_LINKS, TEST) ? TEST_LINKS[TEST] : ''), ...given]) all.set(key, value);
  // Always in this page only: a test link never reaches a world that anyone else is in.
  all.set('alone', '');
  return all;
}
export const query = whole();
/** The sound lab (client/ui/sounds/): every sound of a fight one by one. It has a panel of its own in place of what the feel lab shows. */
export const SOUND_LAB = TEST === 'sound';
const asked = query.get('world');
/** The world that this page opens. */
export const WORLD: WorldName = KEEPS ? HOME : isWorldName(asked) && (isSharedWorld(asked) || query.has('alone')) ? asked : __TRY__ ? 'prototype' : HOME;
const shows = query.get('show');
// Before anything asks what goes in which slot. Every world with gear has the newer kind, as on the server (room.ts). These pages for trying things are still about the one before.
SPIRIT.on = shows !== 'offhands' && shows !== 'between' && ADVENTURES[WORLD]?.gear === true;
/** Whether this is a world with nothing in it but what the link names. Then the page also leaves out what takes long and can't come up there. */
export const APART = TEST !== null && isLone(query.get('world'));
/** A page for trying something opens as soon as it can. What the game makes ready behind the loading screen, but nobody needs at once there, is made afterwards. */
export const QUICK = TEST !== null || STAGE !== null;
/** The same as text, for pages that show one thing: `show=mining` and so on, also as `?alone&show=mining`. Empty in the ordinary game. */
export const TRY = __TRY__ || (TEST === null && !(query.has('alone') && shows) ? '' : `?${decodeURIComponent(query.toString())}`);
