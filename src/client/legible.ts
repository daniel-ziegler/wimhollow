// Ways to keep a busy fight clear, on trial in the combat lab (/?test=busy-fight) and off in the game. What others do is in others.ts, and the room between enemies in rules/features/elbow-room.ts.
import { ELBOW, setElbow } from '../rules/features/elbow-room';
import { setShared, SHARED } from '../rules/features/kinds/shared-push';

/** ring: one at your own feet, to find yourself by. honey: puddles of it are see-through, because nothing else covers as much ground. */
export const legible: { ring: boolean; honey: boolean; /** On in the game: what big bosses need, see `BIG_BOSS`. */ big: boolean } = { ring: false, honey: false, big: true };
/** So that you see yourself and what a boss does while a full group is at it. Your own line shows through a boss too. Your hits light it up by `first` after `rests` milliseconds without one, and in between by `quick`: it is so large that a sword which never stops kept it all white. worn: how much shows of the fire, ice and so on that you leave on it. helps: how much of the pulses of light a friend's healing leaves on you, which hid you. In the address, as it was before: `&big=before`. */
export const BIG_BOSS = { rests: 900, first: 0.6, quick: 0.3, worn: 0.6, helps: 0.35 };

/** From the address, by main.ts: `&ring=on`, `&honey=calm`, `&apart=1` and `&kicks=full`. */
export function legibleOf(query: URLSearchParams) {
  const apart = Number.parseFloat(query.get('apart') ?? '');
  if (query.has('ring')) legible.ring = query.get('ring') === 'on';
  if (query.has('honey')) legible.honey = query.get('honey') === 'calm';
  if (query.has('big')) legible.big = query.get('big') !== 'before';
  if (apart >= 0 && apart <= 2) setElbow(apart);
  if (query.has('kicks')) setShared(query.get('kicks') !== 'full');
}
/** The same for a link, and nothing for what is as in the game. */
export const legibleText = () => `${legible.ring ? '&ring=on' : ''}${legible.honey ? '&honey=calm' : ''}${legible.big ? '' : '&big=before'}${ELBOW.much ? `&apart=${ELBOW.much}` : ''}${SHARED.on ? '' : '&kicks=full'}`;
