// The list for one morning (/?test=tonight): what one night brought, from all lists, the best first. It works like fresh-screens.ts: the same bar, comments and "Next", and `npm run lab:opens -- --parts tonight` tries them all.
// To add a stop, add one line at its place: `stop('its-id', 'What to look at.')` for a line of fresh.ts, fresh-camps.ts, fresh-rest.ts or fresh-screens.ts, or `more(…)` for anything else that has an address.
// A stop with the id of another list keeps its name, text and round, so an answer counts in both and nobody is asked twice.
// For the next such morning, empty it and begin again.
import { FRESH } from './fresh';
import { FRESH_CAMPS } from './fresh-camps';
import { FRESH_REST, type FreshRest } from './fresh-rest';
import { FRESH_SCREENS } from './fresh-screens';

type Stop = FreshRest & { opens: string };
const FIGHTS: readonly Stop[] = FRESH.map(({ id, name, line, about, round, tests, by = 'Tobias' }) => ({ id, name, line, by, where: 'lab', task: '', opens: `test=${id}`, ...(about && { about }), ...(round && { round }), ...(tests && { tests }) }));
const ALL: readonly Stop[] = [...FIGHTS, ...FRESH_CAMPS, ...FRESH_REST.map(f => ({ ...f, opens: f.opens ?? `test=${f.id}` })), ...FRESH_SCREENS];
/** look: the one thing to look at, in place of the longer text there. A line that is gone from its list leaves this one too. */
const stop = (id: string, look?: string): Stop[] => { const f = ALL.find(f => f.id === id); return f ? [{ ...f, ...(look && { line: look }) }] : []; };
const more = (id: string, task: string, name: string, opens: string, line: string, about: string): Stop[] => [{ id: `tonight-${id}`, by: 'Tobias', where: 'lab', task, name, line, about, opens }];

export const FRESH_TONIGHT: readonly Stop[] = [
  ...stop('pandragon', 'Learn which way it sneezes, stop the small red pandas before they feed it, and stand on a flower when it blooms. Do its big attacks get easier once you know them?'),
  ...stop('knightshift', 'He is beaten twice before it counts, and each time he goes harder. Do his big attacks get easier once you know them?'),
  ...stop('mantis-last', 'Press “The tide” and “The clock” at the left. Can you tell from how she holds her scissors what comes, and where to go?'),
  ...stop('halberd', 'Hold left click on the group to rake them into a heap. Then PRESS at one of them and swing it into the others.'),
  ...stop('lantern', 'Hold left click on an enemy and watch the notes bounce on to your friends. PRESS for the next of its three songs, and after Shift for the strong one. Can you tell which song is on?'),
  ...stop('greatbow', 'Move until the line on the ground crosses many enemies, and hold left click. PRESS to pull a loose group into one line. Is finding the line fun?'),
  ...stop('nightglass-shield', 'PRESS to throw a ghost of the shield through the group, then PRESS again to dash to it. Then hold left click for the slashes. Is the dash quick and precise enough?'),
  ...stop('daggers', 'PRESS at an enemy to send a figure of you there, and hold left click while it copies you. PRESS again to dash to it. Is it clear what it does?'),
  ...stop('camp-frozen'),
  ...stop('ember-clogs'),
  ...stop('rare-prismhorn'),
  ...stop('rare-barkguard'),
  ...more('barracks', 'GDXMG', 'Brightbeard’s Barracks: the camp before Brightbeard', 'stage=camp-barracks&party=damage.4.good.best&time=day', 'Beat the camp with your three friends. Does it get you ready for the boss behind it?', 'The way to Brightbeard, in the far west of the world, for four at level 10. In the panel you choose your role and the size of the group.'),
  ...more('larder', 'GDXMG', 'The Pandragon’s Pantry: the camp before the Pandragon', 'stage=camp-larder&party=damage.4.good.best&time=day', 'Beat the camp with your three friends. Knock over a heap of food while you fight beside it: do you see that it heals you and keeps them busy?', 'The way to the Pandragon, in the far south of the world, for four at level 10. In the panel you choose your role and the size of the group.'),
  ...stop('high-mountain'),
  ...more('golden-thread', '9rhBe', 'The Golden Thread: stronger after level 10', 'stage=golden-thread&time=day', 'Press 2 to take the Golden Thread in hand, then E, and stand still for 3 seconds. Then do it again with the Level 2 one, and craft Level 3 yourself. Does it feel like a great moment?', 'New in this round: Golden Threads never end. Each level makes you 2% stronger for good and costs about 1.5 times the one before: 4, 6, 9, 14, 21, 32 Golden silk and so on. The 2% are always of your strength without threads, so they add up and don’t multiply: ten levels are 20%. You take the levels in order, each once. Walking away, attacking or getting hit stops it, and you keep the thread. The animation and its sounds are new, and your friends see them too.'),
  ...stop('new-sounds'),
  ...stop('pull-plants'),
  ...more('terraces', 'XZtrG', 'The Honey Terraces: does it run smoothly now?', 'stage=camp-terraces&party=damage.4.good.later&time=day', 'Fight your way up to the queen, with honey flying everywhere. Only watch for moments in which the picture stops.', 'This was the slowest place in the game. If it still stops somewhere, press F2 there and send the report with your answer.'),
  ...stop('after-end'),
  ...stop('screen-inventory'),
  ...stop('screen-patch'),
];
