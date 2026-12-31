// The grumpy old spirit on its stump. The mushroom cook, an old friend, sends people there with a bowl of soup once they have solved its riddle. They wake it, it is angry, it drinks, and then it shows them what it sells:
// the Spirit Mount (steed.ts) and the maps that lead to weapons (weapon-maps.ts). Becca asked for all of that. Everyone does it themselves, like the cook's riddle.
// The soup is no item, so nobody can eat or lose it on the way.
import { stand } from './cook';
import { cookStage } from './cook-stage';
import { isDown } from './combat';
import type { Feature } from './feature';
import { far } from '../numbers';
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import { CLEARING, hasSpirit, LEAVES_AT, SPIRIT_AT } from '../stump-spirit';
import { power } from './waystones';
import { isAtSpirit, setSpiritStage, spiritStage, type SpiritStage } from './stump-spirit-stage';

/** now: it has just come to that. */
export interface SpiritNews { stage: SpiritStage | null; /** It has said that its waystone brings them back. */ told: boolean; now?: true }
const toldOf = (adventure: Adventure, player: Player) => `stump-spirit-told:${adventure.key(player)}`;
const newsFor = (adventure: Adventure, player: Player) => ({ stage: spiritStage(adventure, player), told: adventure.recall(toldOf(adventure, player)) === true }) satisfies SpiritNews;

/** Keeps the leaves where they lead from the cook to the spirit, also in a world from when they led somewhere else. */
function layLeaves(adventure: Adventure, spots: typeof LEAVES_AT) {
  const there = [...adventure.thingsOf('leaf_patch')], isOne = (x: number, z: number) => (t: { x: number; z: number }) => far(t, { x, z }) < 0.1;
  for (const old of there) if (!spots.some(([x, z]) => isOne(x, z)(old))) adventure.remove(old);
  spots.forEach(([x, z], i) => {
    if (there.some(isOne(x, z))) return;
    // Tall grass and flowers would hide it. The Hollow's grass is low, and bare spots would show more than the leaves.
    if (!(adventure.land.map.wild?.hollow?.(x, z) ?? 0)) adventure.clearGround(x, z);
    adventure.add('leaf_patch', x, z, { shape: i % 3, turn: i * 3 % 4 });
  });
}
/** Takes the flowers and tall grass away around the stump. Each spot clears a tile and the 8 around it. Nothing changes where that was done before. */
function openClearing(adventure: Adventure) {
  const { right, down, wide, deep } = CLEARING, r = wide - 1, d = deep - 1;
  for (let a = -r; a <= r; a += 0.9) for (let b = -d; b <= d; b += 0.9) if ((a / r) ** 2 + (b / d) ** 2 <= 1.05) { const x = right + a, z = down + b; adventure.clearGround(SPIRIT_AT.x + x * 0.7431 + z * 0.6691, SPIRIT_AT.z - x * 0.6691 + z * 0.7431); }
}
export const stumpSpirit: Feature = {
  gear: true,
  open(adventure) {
    const is = hasSpirit(adventure.land.map);
    stand(adventure, 'stump_spirit', is ? SPIRIT_AT : null);
    if (is) openClearing(adventure);
    layLeaves(adventure, is ? LEAVES_AT : []);
  },
  joined(adventure, player) { if (hasSpirit(adventure.land.map)) adventure.news('stumpSpirit', newsFor(adventure, player), player); },
  /** { favor }: beside the cook, who hands over the soup. { gives }: beside the stump, to the spirit. { stone }: they leave its shop, so the waystone beside it is theirs. { told }: it has said so too. */
  ask(adventure, player, { favor, gives, stone, told }) {
    const stage = spiritStage(adventure, player), [cook] = adventure.thingsOf('mushroom_cook');
    const next = favor === true && stage === null && cookStage(adventure, player) === 'done' && cook && far(cook, player) <= 7 ? 'sent' : gives === true && stage === 'sent' && isAtSpirit(adventure, player) ? 'done' : null;
    if (stage === 'done' && (stone === true || told === true)) {
      power(adventure, player, 'birches');
      if (told === true && adventure.recall(toldOf(adventure, player)) !== true) { adventure.remember(toldOf(adventure, player), true); adventure.news('stumpSpirit', newsFor(adventure, player), player); }
      return;
    }
    if (!next || isDown(adventure, player)) return;
    setSpiritStage(adventure, player, next);
    adventure.news('stumpSpirit', { ...newsFor(adventure, player), now: true } satisfies SpiritNews, player);
  },
};
