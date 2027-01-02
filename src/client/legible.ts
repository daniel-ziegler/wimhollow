// Ways to keep a busy fight clear, all of them on in the game. `&fights=before` shows it without them, and so does the one switch in the combat lab (/?test=busy-fight). What others do is in others.ts, and the room between enemies in rules/features/elbow-room.ts.
import { ELBOW, setElbow } from '../rules/features/elbow-room';
import { crowd, jolts } from './others';
import { shaking } from './shaking';
import { setShared, SHARED } from '../rules/features/kinds/shared-push';

/** ring: one at your own feet in a fight, to find yourself by. honey: puddles of it are see-through, because nothing else covers as much ground. */
export const legible: { ring: boolean; honey: boolean; /** What big bosses need, see `BIG_BOSS`. */ big: boolean; /** You stay in sight in a heap of people and enemies, see `YOU`. */ you: boolean; /** Fewer and calmer bars in a crowd, see `BARS`. */ bars: boolean } = { ring: true, honey: true, big: true, you: true, bars: true };
/** So that you see yourself and what a boss does while a full group is at it. Your own line shows through a boss too. Your hits light it up by `first` after `rests` milliseconds without one, and in between by `quick`: it is so large that a sword which never stops kept it all white. snap: how long that lasts, next to before: short and bright, a blow is felt and he is still seen between two of them. worn: how much shows of the fire, ice and so on that you leave on it. helps: how much of the pulses of light a friend's healing leaves on you, which hid you. rains: how broad the light is that comes down with each of Brightbeard's falling arrows. A dozen of them fall at once, and their light hid everybody under it. aura, gleam: how much of the light around Brightbeard and on his skin is left while he fights. He was one bright spot with whoever stood at his feet. shine: how bright the light around flames gets at most (`MOST_LIGHT`). Those of a full group added up on a boss until he was white, also between two hits. In the address, as it was before: `&big=before`. */
export const BIG_BOSS = { rests: 900, first: 0.9, quick: 0.7, snap: 0.55, worn: 0.6, helps: 0.35, rains: 0.35, aura: 0.55, gleam: 0.45, shine: 0.2 };

/** Your line and the ring at your feet show through whoever stands in front of you, not only through trees. nearer: so many tiles in front of you something must be to hide you, so that your own weapon doesn't. ring: how much of the ring shows there. around: how much is left of the light that a friend's healing beam puts around you, and short: how many tiles before your middle the beam ends. It drew a pillar of light over you. notes: how much is left, in a fight, of the harp's notes in front of you. sprouts: how many of the leaves are left, in a fight, that a round slash of Life lets grow at its edge, which is where the enemies stand. healed: how much is left, in a fight, of the light around anybody whom Life heals. Your own sword does it with every few hits. flames: how high the flames of the Wartlock's burning ground still are right in front of you, when you stand in it. */
export const YOU = { nearer: 0.35, ring: 0.5, around: 0.2, short: 0.5, healed: 0.3, sprouts: 0.35, notes: 0.3, flames: 0.35 };
/** From `many` health bars on, until there are only `few`, an enemy that nobody has hurt shows none: only the sign that it is after you. The red glow around the others is down to `glow`. */
export const BARS = { many: 6, few: 4, glow: 0.45 };
let wanted = 0, crowded = false;
/** Every enemy that could show its bar counts itself in each picture. */
export const wantsBar = () => { wanted++; };
/** Once in each picture, when all have been counted. */
export function countBars() { crowded = wanted >= (crowded ? BARS.few + 1 : BARS.many); wanted = 0; }
/** Whether there are so many bars that only the ones that say something show. */
export const manyBars = () => legible.bars && crowded;

/** All that keeps a busy fight clear at once, but for how faint others are: that has a slider. */
export function setClear(on: boolean) { legible.ring = legible.honey = legible.big = legible.you = legible.bars = on; setElbow(on ? 1 : 0); setShared(on); crowd.few = shaking.calm = on; jolts.all = !on; }
export const isClear = () => legible.ring && legible.honey && legible.big && legible.you && legible.bars && ELBOW.much > 0 && crowd.few && shaking.calm;

/** From the address, by main.ts: `&fights=before` for all of it, or `&ring=off`, `&honey=full`, `&apart=0`, `&big=before`, `&you=before`, `&bars=before` and `&kicks=full`. */
export function legibleOf(query: URLSearchParams) {
  const apart = Number.parseFloat(query.get('apart') ?? '');
  if (query.get('fights') === 'before') setClear(false);
  if (query.has('ring')) legible.ring = query.get('ring') !== 'off';
  if (query.has('honey')) legible.honey = query.get('honey') !== 'full';
  if (query.has('big')) legible.big = query.get('big') !== 'before';
  if (query.has('you')) legible.you = query.get('you') !== 'before';
  if (query.has('bars')) legible.bars = query.get('bars') !== 'before';
  // `&bigs=first.0.6,quick.0.3,snap.1`: single numbers of `BIG_BOSS`, to compare one change at a time.
  for (const part of (query.get('bigs') ?? '').split(',')) { const [key = '', ...rest] = part.split('.'), n = Number(rest.join('.')); if (Object.hasOwn(BIG_BOSS, key) && rest.length && n >= 0 && n <= 2000) BIG_BOSS[key as keyof typeof BIG_BOSS] = n; }
  if (apart >= 0 && apart <= 2) setElbow(apart);
  if (query.has('kicks')) setShared(query.get('kicks') !== 'full');
}
/** The same for a link, and nothing for what is as in the game. */
export const legibleText = () => `${legible.ring ? '' : '&ring=off'}${legible.honey ? '' : '&honey=full'}${legible.big ? '' : '&big=before'}${legible.you ? '' : '&you=before'}${legible.bars ? '' : '&bars=before'}${ELBOW.much === 1 ? '' : `&apart=${ELBOW.much}`}${SHARED.on ? '' : '&kicks=full'}`;
