// The grumpy old spirit on its stump. The mushroom cook, an old friend, sends people there with a bowl of soup once they have solved its riddle. They wake it, it is angry, it drinks, and then it shows them what it sells:
// the spirit deer (steed.ts) and the maps that lead to weapons (weapon-maps.ts). Becca asked for all of that. Everyone does it themselves, like the cook's riddle.
// The soup is no item, so nobody can eat or lose it on the way.
import { stand } from './cook';
import { cookStage } from './cook-stage';
import { isDown } from './combat';
import type { Feature } from './feature';
import { far } from '../numbers';
import { hasSpirit, SPIRIT_AT } from '../stump-spirit';
import { isAtSpirit, setSpiritStage, spiritStage, type SpiritStage } from './stump-spirit-stage';

/** now: it has just come to that. */
export interface SpiritNews { stage: SpiritStage | null; now?: true }

export const stumpSpirit: Feature = {
  gear: true,
  open(adventure) { stand(adventure, 'stump_spirit', hasSpirit(adventure.land.map) ? SPIRIT_AT : null); },
  joined(adventure, player) { if (hasSpirit(adventure.land.map)) adventure.news('stumpSpirit', { stage: spiritStage(adventure, player) } satisfies SpiritNews, player); },
  /** { favor }: beside the cook, who hands over the soup. { gives }: beside the stump, to the spirit. */
  ask(adventure, player, { favor, gives }) {
    const stage = spiritStage(adventure, player), [cook] = adventure.thingsOf('mushroom_cook');
    const next = favor === true && stage === null && cookStage(adventure, player) === 'done' && cook && far(cook, player) <= 7 ? 'sent' : gives === true && stage === 'sent' && isAtSpirit(adventure, player) ? 'done' : null;
    if (!next || isDown(adventure, player)) return;
    setSpiritStage(adventure, player, next);
    adventure.news('stumpSpirit', { stage: next, now: true } satisfies SpiritNews, player);
  },
};
