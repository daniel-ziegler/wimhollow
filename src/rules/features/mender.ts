// The Mender in the Glowing Deeps. After Wim's memory of the market, Wim knows her broken statue there and leads people to her. She tells them a little, asks for a favor, and gives them the light that clears the mist before the mountain.
// Everyone does it themselves. What she teaches about patches is not here: it only asks `hasMet`.
import type { Adventure } from '../adventure';
import { hasMender, FAVOR, MENDER_AT, MENDER_REACH, statueSpot, YARN_AT } from '../mender';
import { far } from '../numbers';
import type { Player } from '../world';
import { isDown } from './combat';
import { stand } from './cook';
import type { Feature } from './feature';
import { marketStage, sawMemory } from './market';
import { capsOfFriends, hasFreshCaps } from './mender-caps';
import { isRider } from './riding';
import { power } from './waystones';
import { giveLight, hasLight, isMistCleared, type MistNews } from './mist';

/** sent: Wim knows who she is, and they are on the way. asked: she has asked for her favor. done: they have her light, or never needed it. Saved, so never rename them. */
export type MenderStage = 'sent' | 'asked' | 'done';
/** hears: Wim noticed her humming from far away, because they were done with the market before she was there. caps: how many of her glowcaps friends have picked for them. now: it has just come to that. */
export interface MenderNews { stage: MenderStage | null; met: boolean; yarn: number[]; caps?: number; hears?: true; now?: true }
const noteOf = (adventure: Adventure, player: Player) => `mender:${adventure.key(player)}`, metOf = (adventure: Adventure, player: Player) => `mender-met:${adventure.key(player)}`, yarnOf = (adventure: Adventure, player: Player) => `mender-yarn:${adventure.key(player)}`;
export function menderStage(adventure: Adventure, player: Player): MenderStage | null { const at = adventure.recall(noteOf(adventure, player)); return at === 'sent' || at === 'asked' || at === 'done' ? at : null; }
export const setMenderStage = (adventure: Adventure, player: Player, stage: MenderStage) => { adventure.remember(noteOf(adventure, player), stage); };
/** Whether they have talked to her. Also before the market: then she only shows what she sews. */
export const hasMet = (adventure: Adventure, player: Player) => adventure.recall(metOf(adventure, player)) === true;
/** Which pieces of her yarn they have, by their place in YARN_AT. */
function yarn(adventure: Adventure, player: Player): number[] { const has = adventure.recall(yarnOf(adventure, player)); return Array.isArray(has) ? YARN_AT.map((_, i) => i).filter(i => has.includes(i)) : []; }
/** Whether her light is of no use to them. */
const needsNone = (adventure: Adventure, player: Player) => isMistCleared(adventure) || hasLight(adventure, player);
const newsFor = (adventure: Adventure, player: Player): MenderNews => ({ stage: menderStage(adventure, player), met: hasMet(adventure, player), yarn: yarn(adventure, player), caps: capsOfFriends(adventure, player) });
const tell = (adventure: Adventure, player: Player, more: Partial<MenderNews> = {}) => adventure.news('mender', { ...newsFor(adventure, player), ...more, now: true } satisfies MenderNews, player);

export const mender: Feature = {
  gear: true,
  open(adventure) {
    const { map } = adventure.land, is = hasMender(map);
    stand(adventure, 'mender', is ? MENDER_AT : null);
    stand(adventure, 'mender_statue', is ? statueSpot(map) : null);
  },
  joined(adventure, player) {
    if (!hasMender(adventure.land.map)) return;
    // Whoever met her before the waystone stood beside her.
    if (hasMet(adventure, player)) power(adventure, player, 'glow');
    // Whoever was done with the market before she was there, or joined friends who were: nobody sends them back to her statue.
    const hears = menderStage(adventure, player) === null && sawMemory(adventure, player) && needsNone(adventure, player) && !adventure.land.inMarket(player.x, player.z);
    if (hears) setMenderStage(adventure, player, 'sent');
    adventure.news('mender', { ...newsFor(adventure, player), ...(hears && { hears }) } satisfies MenderNews, player);
  },
  step(adventure) {
    if (!hasFreshCaps(adventure)) return;
    for (const player of adventure.players.values()) if (menderStage(adventure, player) === 'asked') adventure.news('mender', { ...newsFor(adventure, player) }, player);
  },
  /** { statue }: Wim has shown them her statue. { met }: they have heard her out. { yarn }: they pick up that piece. { gives }: they bring all that she asked for. */
  ask(adventure, player, { statue, met, yarn: piece, gives }) {
    const { map } = adventure.land;
    if (!hasMender(map) || isDown(adventure, player)) return;
    const stage = menderStage(adventure, player), isBy = (at: { x: number; z: number }, reach: number) => far(at, player) <= reach;
    if (statue === true) {
      if (stage !== null || marketStage(adventure, player) !== 'seen' || !sawMemory(adventure, player) || !(isBy(statueSpot(map), MENDER_REACH.statue) || (isRider(player) && adventure.land.inMarket(player.x, player.z)))) return;
      setMenderStage(adventure, player, 'sent'); tell(adventure, player);
    } else if (met === true) {
      if (!isBy(MENDER_AT, MENDER_REACH.talk) || (hasMet(adventure, player) && stage !== 'sent')) return;
      adventure.remember(metOf(adventure, player), true);
      // The waystone beside her is theirs from now on, which Becca asked for.
      power(adventure, player, 'glow');
      if (stage === 'sent') setMenderStage(adventure, player, needsNone(adventure, player) ? 'done' : 'asked');
      tell(adventure, player);
    } else if (typeof piece === 'number') {
      const at = YARN_AT[piece], has = yarn(adventure, player);
      if (stage !== 'asked' || !at || has.includes(piece) || !isBy(at, MENDER_REACH.yarn)) return;
      adventure.remember(yarnOf(adventure, player), [...has, piece]); tell(adventure, player);
    } else if (gives === true) {
      if (stage !== 'asked' || !isBy(MENDER_AT, MENDER_REACH.talk)) return;
      // A friend cleared the mist in the meantime, so there is nothing left to bring her.
      const none = needsNone(adventure, player);
      // Their own glowcaps first. What friends have picked near her makes up for the rest.
      const own = Math.min(FAVOR.glowcap, adventure.bag(player).glowcap ?? 0);
      if (!none && (yarn(adventure, player).length < YARN_AT.length || own + capsOfFriends(adventure, player) < FAVOR.glowcap)) { tell(adventure, player); return; }
      if (!none && own > 0) adventure.take(player, { glowcap: own });
      setMenderStage(adventure, player, 'done');
      if (!none) { giveLight(adventure, player); adventure.news('mist', { got: 'light' } satisfies MistNews, player); }
      tell(adventure, player);
    }
  },
};
