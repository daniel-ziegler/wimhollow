// The way to the ruined market. Ondalo gives everyone a moon piece after their first talk, and Wim remembers where it is from and leads them to a door of stone in the cliffs.
// Whoever has a piece opens the door with it, for everyone and for good. Where people have got to with it is kept for each of them. The land is in rules/market.ts.
import type { Adventure } from '../adventure';
import { ARRIVES, doorSpot, fromMarket } from '../market';
import { westBy } from '../moved';
import type { Player } from '../world';
import { isDown } from './combat';
import type { Feature } from './feature';
import { isMarketDue, isTraderOpen } from './meet-trader';

/** go: they have the piece, and Wim leads them to the market. seen: they have been there. */
export type MarketStage = 'go' | 'seen';
/** now: it has just come to that, and they weren't told before. */
export type MarketNews = { stage: MarketStage | null; now?: true; /** Wim still has to show them how it was there (client/memory.ts). */ remembers?: true; /** The story isn't there yet for them (`isMarketDue`), so neither Wim nor the goals speak of it, and Ondalo keeps its gift. */ early?: true; /** Ondalo doesn't talk to them yet (`isTraderOpen`). */ shut?: true };

/** From how far away people can take the gift and use the door, in tiles, with some room for a message that comes late. */
const NEAR = 8, REACH = 4;
const noteOf = (adventure: Adventure, player: Player) => `market:${adventure.key(player)}`;
export const marketStage = (adventure: Adventure, player: Player): MarketStage | null => { const at = adventure.recall(noteOf(adventure, player)); return at === 'go' || at === 'seen' ? at : null; };
const memoryOf = (adventure: Adventure, player: Player) => `memory:${adventure.key(player)}`;
/** They have seen Wim's memory of the market, or are past it. */
export const hasRemembered = (adventure: Adventure, player: Player) => adventure.remember(memoryOf(adventure, player), true);
export const sawMemory = (adventure: Adventure, player: Player) => adventure.recall(memoryOf(adventure, player)) === true;
/** Only on the land with the round temple, which Wim waits in front of. */
const newsOf = (adventure: Adventure, player: Player, stage: MarketStage | null): MarketNews => (!isMarketDue(adventure, player) ? { stage, early: true } : { stage, ...(stage === 'seen' && adventure.land.map.market === 'large' && !sawMemory(adventure, player) && { remembers: true }) });
const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** What each of them was told last of how far the story is for them. */
const heard = new WeakMap<Player, string>();
const howFar = (adventure: Adventure, player: Player) => `${isMarketDue(adventure, player)} ${isTraderOpen(adventure, player)}`;
function tell(adventure: Adventure, player: Player, now = false) {
  const news = newsOf(adventure, player, marketStage(adventure, player));
  heard.set(player, howFar(adventure, player));
  adventure.news('market', { ...news, ...(!isTraderOpen(adventure, player) && { shut: true as const }), ...(now && { now: true as const }) } satisfies MarketNews, player);
}
function moves(adventure: Adventure, player: Player, stage: MarketStage) {
  adventure.remember(noteOf(adventure, player), stage);
  tell(adventure, player, true);
}

/** What Ondalo gives after the first talk with it. */
export function giveMoonPiece(adventure: Adventure, player: Player) {
  if (!adventure.land.map.market || marketStage(adventure, player) !== null) return;
  moves(adventure, player, 'go');
  adventure.give(player, { moon_piece: 1 });
}

export const market: Feature = {
  gear: true,
  open(adventure) {
    const { land } = adventure;
    if (!land.map.market) return;
    // A world that moved here may have something growing where the cliffs are now.
    const first = !adventure.thingsOf('moon_door').length;
    for (const thing of [...adventure.things.values()]) if (/^(wild_|ore_rock|rare_tree|pickup)/.test(thing.kind) && land.inMarket(thing.x, thing.z) && (first || !land.hasRoom(thing.x, thing.z, 0.1))) adventure.remove(thing);
    if (!first) return;
    const { x, z } = doorSpot(westBy(land.map));
    adventure.add('moon_door', x, z);
  },
  joined(adventure, player) { tell(adventure, player); },
  step(adventure) {
    for (const player of adventure.players.values()) if (heard.get(player) !== howFar(adventure, player)) tell(adventure, player);
    if (!adventure.land.map.market) return;
    const arrived = fromMarket(ARRIVES.r, ARRIVES.u, westBy(adventure.land.map));
    for (const player of adventure.players.values()) {
      if (far(player, arrived) > ARRIVES.radius || marketStage(adventure, player) === 'seen') continue;
      moves(adventure, player, 'seen');
      // A friend's piece opened the door, so theirs has nothing left to do.
      adventure.take(player, { moon_piece: 1 });
    }
  },
  ask(adventure, player, { gift, place, remembered }) {
    if (isDown(adventure, player)) return;
    if (remembered === true) {
      if (marketStage(adventure, player) === 'seen') hasRemembered(adventure, player);
    } else if (gift === true) {
      const [trader] = adventure.thingsOf('trader');
      if (trader && far(trader, player) < NEAR && isTraderOpen(adventure, player)) giveMoonPiece(adventure, player);
    } else if (place === true) {
      const [door] = adventure.thingsOf('moon_door');
      if (door && door.state.open !== true && far(door, player) < REACH && adventure.take(player, { moon_piece: 1 })) adventure.change(door, { open: true });
    }
  },
};
