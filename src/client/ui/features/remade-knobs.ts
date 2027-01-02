// The new versions of enemies in the section "Enemies" of ?test=feel: whether they are here in place of today's, and what they are made of.
// The rules are in rules/features/kinds/remade.ts, and each new enemy has a file of its own beside it.
import { MORE, type MoreId } from '../../../rules/features/kinds/more';
import { TIER_IDS } from '../../../rules/features/kinds/ranks';
import type { ImpKind } from '../../../rules/features/kinds';
import { CIRCLE, SPLIT } from '../../../rules/features/toad';
import { STORM } from '../../../rules/features/bosses/bellwether';
import { BLARE, BLARES } from '../../../rules/features/kinds/blarebell';
import { GLUE, GLUES } from '../../../rules/features/kinds/gluehive';
import { IMPS, STACK, STILTS, TOPS } from '../../../rules/features/kinds/lighter';
import { SNARE } from '../../../rules/features/kinds/netter';
import { SAP } from '../../../rules/features/kinds/new-mender';
import { NET, ROCK } from '../../../rules/features/nets';
import { PEAK, PEAKS } from '../../../rules/features/kinds/grumpeak';
import { RARE_ODDS } from '../../../rules/features/drops';
import { LAND } from '../../view/features/land-marks';
import { REMADE, remadeAnew, useRemade } from '../../../rules/features/kinds/remade';
import { CHASE } from '../../../rules/features/kinds/thistle-cub';
import { CLOSERS, type Closer, type CloserKind } from '../../../rules/features/kinds/closers';
import { TURNING } from '../../../rules/features/kinds/turning';
import { LURK } from '../../../rules/features/kinds/thistlurk';
import { WOOL, WOOLS } from '../../../rules/features/kinds/woolgather';
import { button, inWords, isMoved, sliderLine, type Slider } from './feel-knobs';

type Numbers<T> = { [K in keyof T]: T[K] extends number ? K : never }[keyof T];
/** A slider for one number. parts: how many of the slider's units are in one of the number's, such as 0.001 for seconds. */
function slider<T extends object>(kind: string, part: string, of: T, at: Numbers<T> & (string | number), name: string, min: number, max: number, step: number, parts = 1, id = String(at)): Slider {
  const all = of as Record<string | number, number>, get = () => Math.round(all[at]! * parts * 1000) / 1000;
  return { part, key: `${kind}.${id}`, name, min, max, step, was: get(), get, set: value => { all[at] = value / parts; remadeAnew(); } };
}
const S = 0.001, lurk = (at: Numbers<typeof LURK>, name: string, min: number, max: number, step: number, parts = 1) => slider('thistlurk', 'Thistlurk', LURK, at, name, min, max, step, parts);
const cub = (at: Numbers<typeof CHASE>, name: string, min: number, max: number, step: number, parts = 1) => slider('cub', 'Thistle cub', CHASE, at, name, min, max, step, parts);
const { bite, leap } = WOOL, wool = <T extends object>(of: T, at: Numbers<T> & (string | number), name: string, min: number, max: number, step: number, parts = 1, id?: string) => slider('fleecer', 'Woolgather', of, at, name, min, max, step, parts, id);
/** The same for the others: which kind, what its part of the list is called, and an id of its own where two numbers share a name. */
const of = (kind: ImpKind, part: string) => <T extends object>(from: T, at: Numbers<T> & (string | number), id: string, name: string, min: number, max: number, step: number, parts = 1) => slider(kind, part, from, at, name, min, max, step, parts, id);
const peak = of('moletain', 'Grumpeak'), blare = of('oompaw', 'Blarebell'), glue = of('hive', 'Grumblehive'), imp = of('imp', 'Thistle imp'), stack = of('totter', 'Totterstack'), top = of('whirl', 'Whirligill'), stilts = of('bellstilt', 'Bellstilt');
const snare = of('netter', 'Snare imp'), sap = of('mender', 'Healer imp');
const storm = (at: Exclude<keyof typeof STORM, 'keeps' | 'tired'>, name: string, min: number, max: number, step: number) => slider('bellwether', 'Tollstorm', STORM, at, name, min, max, step);
/** What each step has more of than a Grunt. */
const CLIMB: readonly (readonly [MoreId, ImpKind, part: string, name: string, most: number])[] = [
  ['imp', 'imp', 'Thistle imp', 'more slashes in a row', 4], ['cub', 'cub', 'Thistle cub', 'more slashes in a row', 4], ['thistlurk', 'thistlurk', 'Thistlurk', 'more whirls in a row, if it misses', 5], ['whirl', 'whirl', 'Whirligill', 'more runs before it is dizzy', 4],
  ['petals', 'bellstilt', 'Bellstilt', 'more petals at once', 6], ['clouds', 'bellstilt', 'Bellstilt', 'a cloud under you too (1: yes)', 1], ['fleecer', 'fleecer', 'Woolgather', 'more leaps in a row, if it misses', 4], ['bounces', 'oompaw', 'Blarebell', 'more bounces', 3],
  ['blasts', 'oompaw', 'Blarebell', 'more blasts in a row', 3], ['moletain', 'moletain', 'Grumpeak', 'more charges in a row, if it misses', 4], ['rocks', 'netter', 'Snare imp', 'more rocks in a row', 4],
];
const climbs = CLIMB.flatMap(([id, kind, part, name, most]) => TIER_IDS.slice(1).map(tier => slider(kind, part, MORE[id], tier, `${tier[0]!.toUpperCase()}${tier.slice(1)}: ${name}`, 0, most, 1, 1, `more-${id}-${tier}`)));
const closer = (at: 'on' | 'waits' | 'again', name: string, min: number, max: number, step: number, parts = 1) => slider('all', 'All new versions', CLOSERS, at, name, min, max, step, parts, `closers-${at}`);
/** For each of the four: when it comes for someone who shoots, how fast, and how wide it hits. */
const closing = (kind: CloserKind, part: string) => {
  const one = (at: keyof Closer, name: string, min: number, max: number, step: number, parts = 1) => slider(kind, part, CLOSERS[kind], at, name, min, max, step, parts, `closer-${at}`);
  return [one('far', kind === 'oompaw' ? 'Zaps whoever shoots from up to this far, in tiles (0: never)' : 'Comes for whoever shoots from up to this far, in tiles (0: never)', 0, 12, 0.5), one('wind', 'Its warning before that, in seconds', 0.2, 1.6, 0.05, S), one('lock', 'Stops turning this long before, in seconds', 0, 0.6, 0.02, S), ...(kind === 'oompaw' ? [] : [one('speed', 'How fast it comes, in tiles per second', 4, 26, 0.5)]), one('wide', 'How wide it hits then', 0.3, 2, 0.05)];
};
const turning = (at: keyof typeof TURNING, name: string, min: number, max: number, step: number) => slider('all', 'All new versions', TURNING, at, name, min, max, step, 1, `turning-${at}`);
const KNOBS: readonly Slider[] = [
  closer('on', 'They come for whoever shoots, from Elite on (1: yes, 0: as before)', 0, 1, 1), closer('waits', 'Only after so long out of their reach, in seconds', 0, 4, 0.1, S), closer('again', 'From one time to the next, in seconds', 1, 12, 0.5, S),
  ...closing('imp', 'Thistle imp'), ...closing('thistlurk', 'Thistlurk'), ...closing('totter', 'Totterstack'), ...closing('oompaw', 'Blarebell'),
  slider('oompaw', 'Blarebell', CLOSERS.zap, 'lasts', 'Its zap: how long you are slow, in seconds', 0, 6, 0.25, S, 'zap-lasts'), slider('oompaw', 'Blarebell', CLOSERS.zap, 'pace', 'Its zap: how much of your speed you keep', 0, 1, 0.05, 1, 'zap-pace'),
  turning('on', 'They turn slowly (1: yes, 0: as before)', 0, 1, 1), turning('attack', 'How fast they turn during an attack (3: half a turn in a second)', 0, 20, 0.5), turning('tower', 'The same for the Totterstack', 0, 30, 1), turning('free', 'How fast they turn otherwise', 1, 20, 0.5),
  slider('all', 'All new versions', REMADE, 'most', 'How many attack one person at once', 1, 8, 1), slider('all', 'All new versions', REMADE, 'mean', 'How hard they hit (1: as built)', 0.5, 2, 0.05), slider('all', 'All new versions', RARE_ODDS, 'elite', 'How often an Elite drops its rare thing (1: always)', 0, 1, 0.01),
  cub('hp', 'Health', 5, 100, 1), cub('damage', 'Damage', 0, 60, 1), cub('runs', 'Speed (a walk is 4.4)', 2, 9, 0.1), cub('chases', 'Speed with its paw raised', 0, 9, 0.1), cub('near', 'Sees you from, in tiles', 3, 14, 0.5),
  cub('start', 'Raises its paw this near, in tiles', 1, 5, 0.1), cub('wind', 'Warning, in seconds', 0.1, 1.5, 0.01, S), cub('lock', 'Stops turning this long before, in seconds', 0, 0.6, 0.01, S), cub('far', 'How far it slashes, in tiles', 0.8, 4, 0.05), cub('arc', 'How far around it slashes, to each side', 0.3, 3.1, 0.05),
  cub('rest', 'Rests after a hit, in seconds', 0, 3, 0.05, S), cub('again', 'Rests after a miss, in seconds', 0, 3, 0.05, S),
  lurk('hp', 'Health', 5, 100, 1), lurk('damage', 'Damage', 0, 60, 1), lurk('speed', 'Speed', 1, 7, 0.1),
  lurk('wind', 'Warning, in seconds', 0.2, 1.5, 0.05, S), lurk('lock', 'Stops turning this long before, in seconds', 0, 0.6, 0.05, S), lurk('leap', 'How far it whirls, in tiles', 1, 5, 0.1), lurk('wide', 'How wide it cuts, to each side', 0.4, 1.4, 0.05), lurk('times', 'Whirls in a row, if it misses', 1, 5, 1),
  lurk('rest', 'Out of breath, in seconds', 0.2, 3, 0.05, S), lurk('dazed', 'Dazed after it was cracked open, in seconds', 0.2, 4, 0.1, S), lurk('hits', 'Hits until it closes up', 1, 10, 1), lurk('hides', 'Stays closed, in seconds', 0.3, 4, 0.1, S), lurk('shell', 'What small hits do while it is closed', 0, 1, 0.05),
  lurk('first', 'Whirls before it closes up (1: yes, 0: as before)', 0, 1, 1),
  wool(WOOLS, 'hp', 'Health', 30, 400, 5), wool(bite, 'damage', 'Damage of a quick stitch', 0, 60, 1, 1, 'quick'), wool(bite, 'hard', 'Damage of the last stitch', 0, 80, 1), wool(WOOL, 'runs', 'Speed', 1, 8, 0.1),
  wool(bite.warns, 0, '1st stitch: warning, in seconds', 0.2, 1.5, 0.05, S, 'first'), wool(bite.warns, 1, '2nd stitch: warning, in seconds', 0.2, 1.5, 0.05, S, 'second'), wool(bite.warns, 2, 'Last stitch: warning, in seconds', 0.3, 2, 0.05, S, 'third'),
  // What the ground shows goes along with it.
  { ...wool(bite, 'reach', 'How far it stitches', 0.7, 3, 0.05), set: value => { bite.shows = 2 * value / 1.45; bite.reach = value; } },
  wool(WOOL as { last: number }, 'last', 'How much further the last one reaches', 1, 2, 0.05), wool(WOOL as { stuck: number }, 'stuck', 'Stuck after the last one, in seconds', 0.3, 4, 0.1, S),
  wool(leap, 'damage', 'Damage of its leap', 0, 80, 1, 1, 'leap'), wool(leap, 'crouch', 'Warning before its leap, in seconds', 0.3, 1.5, 0.05, S), wool(leap, 'leaps', 'Leaps in a row', 1, 4, 1), wool(WOOL, 'waits', 'Pause before the next attack, in seconds', 0, 4, 0.1, S), wool(WOOL, 'soaks', 'What small hits do through the wool', 0, 1, 0.05),
  peak(PEAKS, 'hp', 'hp', 'Health', 30, 400, 5), peak(PEAK, 'raises', 'raises', 'Slap: warning, in seconds', 0.2, 1.5, 0.05, S), peak(PEAK, 'lane', 'lane', 'Slap: how far to each side it hits, in tiles', 0.4, 1.6, 0.05), peak(PEAK.slam, 'damage', 'slam', 'Damage of its hands', 0, 90, 1), peak(PEAK, 'stone', 'stone', 'Damage of a stone', 0, 80, 1), peak(PEAK.row, 'count', 'count', 'Stones in a row', 1, 10, 1),
  peak(PEAK, 'turns', 'turns', 'How fast it turns to you while it is tired', 0.5, 5, 0.1), peak(PEAK, 'up', 'up', 'Tired after the slap, in seconds', 0.3, 5, 0.05, S), peak(PEAK.charge, 'up', 'charge-up', 'Rests under the ground after a charge, in seconds', 0.2, 3, 0.05, S), peak(PEAK, 'least', 'least', 'Shortest time under the ground, in seconds', 0.1, 2, 0.05, S), peak(PEAK.charge, 'warns', 'warns', 'Charge: warning, in seconds', 0.3, 2, 0.05, S), peak(PEAK.charge, 'speed', 'speed', 'Speed of its charge', 4, 18, 0.5), peak(PEAK.charge, 'long', 'long', 'How far it charges, in tiles', 2, 8, 0.5),
  peak(PEAK.charge, 'damage', 'damage', 'Damage of its charge', 0, 80, 1), peak(PEAK.charge, 'angrier', 'angrier', 'Each further charge in a row, and the slap after it, hits harder by (0.3: 30%)', 0, 2, 0.1), peak(PEAK.charge, 'bumps', 'bumps', 'Stunned when it runs into something, in seconds', 0.5, 6, 0.1, S), peak(PEAK, 'most', 'most', 'Longest time under the ground, in seconds', 0.6, 5, 0.1, S),
  blare(BLARES, 'hp', 'hp', 'Health', 30, 400, 5), blare(BLARE.hits, 'damage', 'damage', 'Damage of its blast', 0, 90, 1), blare(BLARE, 'bounces', 'bounces', 'How often its blast bounces', 0, 4, 1), blare(BLARE, 'grows', 'grows', 'Each bounce: bigger and stronger by (0.1: 10%)', 0, 0.5, 0.01), blare(BLARE, 'longer', 'longer', 'Each bounce: goes further by (0.2: 20%)', 0, 1, 0.05), blare(BLARE.blast, 'warns', 'warns', 'Blast: warning, in seconds', 0.3, 2, 0.05, S), blare(BLARE, 'further', 'further', 'How far its blast goes (1: as the Oompaw)', 0.5, 2, 0.05), blare(BLARE.blast, 'lock', 'lock', 'Stops turning this long before, in seconds', 0.05, 0.8, 0.05, S),
  blare(BLARE.trick, 'chance', 'trick', 'Aims off a stone when that is closer to you than it is (1: always)', 0, 1, 0.05), blare(BLARE.trick, 'waits', 'trick-waits', 'Waits for stones that are coming up, in seconds at most', 0, 4, 0.1, S),
  blare(BLARE, 'gust', 'gust', 'Damage of its burst of air', 0, 60, 1), blare(BLARE, 'parry', 'parry', 'How long a blow can stuff it, in seconds', 0, 0.9, 0.05, S), blare(BLARE.plug, 'lies', 'lies', 'Lies there when stuffed, in seconds', 0.5, 6, 0.1, S), blare(BLARE.blast, 'again', 'again', 'Pause before the next blast, in seconds', 0, 5, 0.1, S), blare(BLARE.toot, 'again', 'toot', 'Burst of air: at the soonest every, in seconds', 1, 15, 0.5, S),
  glue(GLUES, 'hp', 'hp', 'Health', 10, 150, 1), ...(TIER_IDS).map(tier => glue(GLUE.volley.many, tier, `many-${tier}`, `Throws in a row as a ${tier[0]!.toUpperCase()}${tier.slice(1)}`, 1, 10, 1)), glue(GLUE.volley, 'apart', 'apart', 'Time between them, in seconds', 0.15, 1.2, 0.05, S), glue(GLUE.volley, 'ahead', 'ahead', 'How far ahead of you it aims (1: where you will be)', 0, 2, 0.1), glue(GLUE.volley, 'damage', 'damage', 'Damage of a throw', 0, 40, 1),
  glue(GLUE, 'every', 'every', 'From one row of throws to the next, in seconds', 1, 10, 0.2, S), glue(GLUE.fair, 'flies', 'fair-flies', 'From Veteran on: honey in the air, in seconds', 0.3, 2, 0.05, S), glue(GLUE.fair, 'apart', 'fair-apart', 'From Veteran on: time between them, in seconds', 0.15, 1.5, 0.05, S), glue(GLUE.fair, 'every', 'fair-every', 'From Veteran on: from one row to the next, in seconds', 1, 10, 0.2, S), glue(GLUE.fair, 'damage', 'fair-damage', 'From Veteran on: damage of a throw', 0, 40, 1), glue(GLUE, 'swells', 'swells', 'Swells up for, in seconds', 0.4, 3, 0.1, S), glue(GLUE.bursts, 'reach', 'reach', 'How far its honey glues its friends, in tiles', 0, 7, 0.1), glue(GLUE.bursts, 'glued', 'glued', 'They are glued for, in seconds', 0, 6, 0.1, S), glue(GLUE.bursts, 'dazed', 'dazed', 'Sits there after it burst, in seconds', 0.3, 5, 0.1, S),
  imp(IMPS, 'hp', 'hp', 'Health', 5, 100, 1), imp(IMPS, 'damage', 'damage', 'Damage of a slash', 0, 60, 1), imp(IMPS, 'speed', 'speed', 'Speed', 1, 7, 0.1), imp(IMPS, 'runs', 'runs', 'Speed while it winds up', 0, 7, 0.1),
  imp(IMPS, 'wind', 'wind', '1st slash: warning, in seconds', 0.2, 1.5, 0.02, S), imp(IMPS, 'again', 'again', '2nd slash: warning, in seconds', 0.2, 1.5, 0.02, S), imp(IMPS, 'lock', 'lock', 'Stands still this long before each, in seconds', 0, 0.6, 0.02, S),
  imp(IMPS, 'far', 'far', 'How far it slashes, in tiles', 0.8, 4, 0.05), imp(IMPS, 'arc', 'arc', 'How far around it slashes, to each side', 0.3, 3.1, 0.05), imp(IMPS, 'rest', 'rest', 'Out of breath after both, in seconds', 0.2, 3, 0.05, S),
  stack(STACK, 'wind', 'wind', 'First slam: warning, in seconds', 0.2, 1.5, 0.02, S), stack(STACK, 'bounce', 'bounce', 'Second slam: warning, in seconds', 0.2, 1.5, 0.02, S), stack(STACK, 'turns', 'turns', 'Still turns at the start of a slam for, in seconds', 0, 0.6, 0.05, S), stack(STACK, 'size', 'size', 'How long and wide a slam is (1: as today)', 0.6, 1.8, 0.05), stack(STACK, 'damage', 'damage', 'Damage of a slam (1: as today)', 0, 2, 0.05), stack(STACK, 'late', 'late', 'How often the second slam comes late (1: always)', 0, 1, 0.1), stack(STACK, 'waits', 'waits', 'How late, in seconds', 0.5, 2, 0.05, S),
  ...(['scrapper', 'veteran', 'elite', 'master', 'champion'] as const).flatMap(tier => { const name = `${tier[0]!.toUpperCase()}${tier.slice(1)}`; return [stack(STACK.second.quicker, tier, `quicker-${tier}`, `${name}: how much quicker the second slam is`, 1, 3, 0.1), stack(STACK.second.larger, tier, `larger-${tier}`, `${name}: how much larger the second slam is`, 1, 1.6, 0.05), stack(STACK.second.late, tier, `late-${tier}`, `${name}: how often it comes late, next to the lowest tier`, 0, 1, 0.1)]; }),
  ...(['elite', 'master', 'champion'] as const).map(tier => stack(STACK.third.quicker as Record<typeof tier, number>, tier, `third-${tier}`, `${tier[0]!.toUpperCase()}${tier.slice(1)}: how much quicker the third slam is`, 1, 4, 0.1)), stack(STACK.third, 'rests', 'rests', 'Lies there before the third slam, in seconds', 0.2, 0.6, 0.01, S),
  stack(STACK, 'tired', 'tired', 'Lies there after the last slam, in seconds', 0.3, 4, 0.1, S),
  top(TOPS, 'hp', 'hp', 'Health (the Hollow makes it more)', 5, 80, 1), top(TOPS, 'damage', 'damage', 'Damage (the Hollow makes it more)', 0, 50, 1), top(TOPS, 'stuns', 'stuns', 'Batted into enemies, it and they are stunned for, in seconds', 0, 3, 0.05, S),
  top(TOPS, 'rallies', 'rallies', 'Comes right back if it is batted into nothing (1: yes, 0: always dizzy)', 0, 1, 1), top(TOPS, 'flies', 'flies', 'How far the last blow of a combo sends it, in tiles', 1, 8, 0.1),
  top(TOPS, 'back', 'back', 'How far any other hit throws it back, in tiles', 0, 5, 0.1), top(TOPS, 'heavy', 'heavy', 'Sent flying by blows that push at least this much', 0, 7, 0.1),
  stilts(STILTS, 'hp', 'hp', 'Health (the Hollow makes it more)', 10, 120, 1), stilts(STILTS, 'again', 'again', 'From one cloud to the next, in seconds', 2, 15, 0.5, S), stilts(STILTS, 'petal', 'petal', 'Damage of a petal in all', 0, 60, 1), stilts(STILTS, 'hits', 'hits', 'Hits in a row that fell it', 1, 10, 1), stilts(STILTS, 'lies', 'lies', 'Lies there, in seconds', 0.5, 6, 0.1, S), stilts(STILTS, 'safe', 'safe', 'No hit stops it after that for, in seconds', 0, 10, 0.5, S),
  snare(SNARE, 'hp', 'hp', 'Health', 5, 100, 1), snare(SNARE, 'speed', 'speed', 'How fast it runs away', 1, 5, 0.1), snare(SNARE, 'near', 'near', 'Runs when you are this close, in tiles', 1, 6, 0.1), snare(SNARE, 'far', 'far', 'How far it throws, in tiles', 4, 11, 0.5),
  snare(SNARE, 'runs', 'runs', 'Runs for, in seconds', 0.3, 4, 0.1, S), snare(SNARE, 'breath', 'breath', 'Out of breath after that, in seconds', 0.3, 4, 0.1, S),
  snare(SNARE, 'wind', 'wind', 'Whirls its net before a throw, in seconds', 0.3, 2.5, 0.05, S), snare(NET, 'flies', 'flies', 'The net flies for, in seconds', 0.2, 2, 0.05, S), snare(NET, 'wide', 'wide', 'How wide it catches, in tiles to each side', 0.4, 2.5, 0.05),
  snare(SNARE, 'corners', 'corners', 'Throws its net when cornered (1: yes, 0: only runs)', 0, 1, 1),
  snare(NET, 'damage', 'damage', 'Damage of a net', 0, 40, 1), snare(NET, 'cuts', 'cuts', 'Each hit on it takes off this share of the time left', 0, 0.5, 0.01), snare(NET, 'holds', 'holds', 'Held tight at first, in seconds', 0, 3, 0.1, S), snare(NET, 'slow', 'slow', 'Speed in it after that (1: as usual)', 0.1, 1, 0.05),
  snare(NET, 'lasts', 'lasts', 'Falls off by itself after, in seconds', 0.5, 8, 0.1, S), snare(SNARE, 'again', 'again', 'From one throw of it to the next, in seconds', 1, 20, 0.5, S), snare(NET, 'calm', 'calm', 'Nobody nets the same person again for, in seconds', 0, 20, 0.5, S),
  snare(ROCK, 'every', 'rock-every', 'Rock: from one to the next, in seconds', 0.5, 10, 0.1, S), snare(ROCK, 'calm', 'rock-calm', 'Rock: nobody throws at the same person again for, in seconds', 0, 10, 0.1, S), snare(ROCK, 'wind', 'rock-wind', 'Rock: warning, in seconds', 0.2, 2, 0.05, S),
  snare(ROCK, 'fast', 'rock-fast', 'Rock: how fast it flies, in tiles a second', 5, 40, 1), snare(ROCK, 'far', 'rock-far', 'Rock: how far it throws, in tiles', 4, 12, 0.5), snare(ROCK, 'wide', 'rock-wide', 'Rock: how wide it hits, in tiles to each side', 0.3, 2, 0.05), snare(ROCK, 'damage', 'rock-damage', 'Rock: damage', 0, 40, 1),
  snare(NET, 'lies', 'lies', 'A net that misses stays on the ground for, in seconds', 0, 12, 0.5, S), snare(NET, 'drags', 'drags', 'Speed while you walk over it (1: as usual)', 0.1, 1, 0.05),
  snare(NET, 'tangles', 'tangles', 'A net that misses holds its friends for, in seconds', 0, 5, 0.1, S),
  sap(SAP, 'hp', 'hp', 'Health', 5, 100, 1), sap(SAP, 'speed', 'speed', 'How fast it runs away', 0, 6, 0.1), sap(SAP, 'gives', 'gives', 'Beam: heals this share of a friend’s health, twice a second', 0, 1, 0.01), sap(SAP, 'lasts', 'lasts', 'Beam: goes on for, in seconds', 1, 20, 0.5, S),
  sap(SAP, 'rests', 'rests', 'Rests between two beams, in seconds', 0.1, 5, 0.1, S), sap(SAP, 'stopped', 'stopped', 'A hit stops it for, in seconds', 0, 6, 0.1, S), sap(SAP, 'most', 'most', 'What one friend gets in a fight before it only gets a little (1: its whole health)', 0, 10, 0.1),
  sap(SAP, 'many', 'many', 'Large heal: when this many friends are hurt', 1, 5, 1), sap(SAP, 'all', 'all', 'Large heal: heals this share of everyone’s health', 0, 1, 0.01), sap(SAP, 'wide', 'wide', 'Large heal: how far it reaches, in tiles', 1, 12, 0.1), sap(SAP, 'warns', 'warns', 'Large heal: twirls its staff for, in seconds', 0.3, 3, 0.05, S),
  sap(SAP, 'races', 'races', 'Large heal: how fast the wave runs, in tiles a second', 2, 25, 0.5),
  sap(SAP, 'again', 'again', 'Large heal: from one to the next, in seconds', 1, 20, 0.5, S), sap(SAP, 'own', 'own', 'Large heal: heals this share of its own health', 0, 1, 0.01),
  storm('hp', 'Health for one person', 100, 3000, 50), storm('heavy', 'Damage of its branches and its landing', 0, 90, 1), storm('light', 'Damage of lightning and rings', 0, 60, 1), storm('charge', 'Damage of its charge', 0, 120, 1),
  storm('hits', 'Hits until its bell falls silent', 1, 15, 1), storm('more', 'More hits for each further person', 0, 10, 1), storm('shakes', 'How much of its stagger bar that fills (1: all)', 0, 1, 0.05),
  slider('wartlock', 'Wartlock', CIRCLE, 'follows', 'How fast the circles follow (1: as fast as you walk)', 0, 4, 0.05), slider('wartlock', 'Wartlock', SPLIT, 'on', 'Each fireball at a different person (1: yes, 0: all at one)', 0, 1, 1), slider('wartlock', 'Wartlock', SPLIT, 'anew', 'The next one after a throw begins this far into its charge, in seconds', 0, 0.8, 0.05), slider('wartlock', 'Wartlock', SPLIT, 'warns', 'The circles of the others stop this long before the ball lands, in seconds', 0.2, 1, 0.05),
  ...climbs,
];

/** Those that have a new version. */
export const REMADE_KINDS: readonly ImpKind[] = ['cub', 'thistlurk', 'fleecer', 'moletain', 'oompaw', 'hive', 'imp', 'totter', 'whirl', 'bellstilt', 'netter', 'mender'];
export const remadeMoved = () => KNOBS.filter(isMoved);
export const remadeWords = () => (REMADE.on ? inWords('', KNOBS) : ['The old versions of the enemies are on']);
/** "on,drawn,cub.creep.5", for the address. drawn: warnings are drawn as what lands there, and not plain red. */
export const remadeText = () => [REMADE.on ? 'on' : 'off', ...(LAND.on ? ['drawn'] : LAND.some ? [] : ['plainest']), ...remadeMoved().map(k => `${k.key}.${Number(k.get().toFixed(3))}`)].join(',');
export function readRemade(text: string | null, on: boolean) {
  const [first, ...moves] = (text ?? '').split(',');
  LAND.on = moves.includes('drawn'); LAND.some = !moves.includes('plainest');
  for (const one of moves) {
    const [kind, key, ...rest] = one.split('.'), value = Number(rest.join('.')), k = KNOBS.find(s => s.key === `${kind}.${key}`);
    if (k && rest.length && Number.isFinite(value)) k.set(Math.min(k.max, Math.max(k.min, value)));
  }
  useRemade(first ? first === 'on' : on);
}
/** The sliders of one of them, or of `all`. changed: after each move. It counts from their next attack, and for health from the next one that comes. */
export function remadeKnobs(kind: ImpKind | 'bellwether' | 'wartlock' | 'all', changed: () => void) {
  const element = document.createElement('div'), mine = KNOBS.filter(k => k.key.startsWith(`${kind}.`));
  element.className = 'feel-knobs';
  const draw = () => element.replaceChildren(...(mine.length > 1 ? [button('Its sliders as they were', () => { for (const k of mine) k.set(k.was); draw(); changed(); })] : []), ...mine.map(k => sliderLine(k, changed)));
  draw();
  return element;
}
