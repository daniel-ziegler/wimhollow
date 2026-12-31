// Ways to keep a busy fight clear, on trial in the combat lab (/?test=busy-fight) and off in the game. What others do is in others.ts, and the room between enemies in rules/features/elbow-room.ts.
import { ELBOW, setElbow } from '../rules/features/elbow-room';
import { setShared, SHARED } from '../rules/features/kinds/shared-push';

/** ring: one at your own feet, to find yourself by. honey: puddles of it are see-through, because nothing else covers as much ground. */
export const legible: { ring: boolean; honey: boolean } = { ring: false, honey: false };

/** From the address, by main.ts: `&ring=on`, `&honey=calm`, `&apart=1` and `&kicks=full`. */
export function legibleOf(query: URLSearchParams) {
  const apart = Number.parseFloat(query.get('apart') ?? '');
  if (query.has('ring')) legible.ring = query.get('ring') === 'on';
  if (query.has('honey')) legible.honey = query.get('honey') === 'calm';
  if (apart >= 0 && apart <= 2) setElbow(apart);
  if (query.has('kicks')) setShared(query.get('kicks') !== 'full');
}
/** The same for a link, and nothing for what is as in the game. */
export const legibleText = () => `${legible.ring ? '&ring=on' : ''}${legible.honey ? '&honey=calm' : ''}${ELBOW.much ? `&apart=${ELBOW.much}` : ''}${SHARED.on ? '' : '&kicks=full'}`;
